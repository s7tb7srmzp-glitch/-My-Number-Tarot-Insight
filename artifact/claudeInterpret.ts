/**
 * Claude 앱(아티팩트) 버전의 AI 호출.
 *
 * 깃허브 페이지 버전(src/lib/interpretClient.ts)은 사용자의 Anthropic API 키로 직접 호출하지만,
 * 이 버전은 Claude 앱의 `sample` 기능으로 "지금 보고 있는 사람의 Claude 계정"에 묻는다.
 * API 키가 필요 없고, 사용량은 그 사람의 Claude 요금제에서 차감된다.
 *
 * 프롬프트·검수기·폴백은 기존 코드를 그대로 쓴다.
 */
import { computeAllCards } from "@/lib/numerology";
import { systemPromptFor, userPromptFor, reportToolFor } from "@/lib/reportPrompt";
import {
  applyLitePatch,
  buildLiteFallback,
  findLiteIssues,
  hasConsult,
  formatIssues,
  liteToSections,
  normalizeLite,
  verifyLiteData,
  type LiteIssue,
} from "@/lib/liteReport";
import { buildFallbackNarrative } from "@/lib/fallbackNarrative";
import { findReportIssues } from "@/lib/reportValidator";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, InterpretResponse, LiteReport, NarrativeSection } from "@/lib/types";

export type ModelKey = "opus" | "sonnet" | "default";

/** 정식판에서 비교할 모델. model은 사용자가 직접 지정한 모델이고, tier는 그 모델을 쓸 수 없을 때의 대체 등급이다. */
export const MODEL_CHOICES: Record<
  ModelKey,
  { label: string; short: string; model?: string; effort?: "high"; tier: "default" | "complex" }
> = {
  opus: { label: "Opus 5.5 · 높음", short: "Opus", model: "claude-opus-5-5", effort: "high", tier: "complex" },
  sonnet: { label: "Sonnet 5.5 · 높음", short: "Sonnet", model: "claude-sonnet-5-5", effort: "high", tier: "default" },
  default: { label: "기본 등급", short: "기본", tier: "default" },
};

/** 한 번 생성한 결과에 붙는 비교용 기록 */
export type RunMeta = {
  requestedModel?: string;
  modelApplied?: string;
  tierApplied?: string;
  ms: number;
  firstIssues: number;
  rewrites: number;
  finalIssues: number;
  chars: number;
  failed: boolean;
};

export type InterpretResult = InterpretResponse & { cards: AllCardsResult; meta: RunMeta };

type Turn = { role: "user" | "assistant"; content: string };
type SampleFn = (
  input: Turn[],
  options: {
    modelTier?: "default" | "complex" | "quick";
    model?: string;
    effort?: "low" | "medium" | "high";
    cache?: boolean;
    signal?: AbortSignal;
    onText?: (u: { text: string; delta: string }) => void;
  }
) => Promise<{ text: string; truncated: boolean; modelApplied?: string; modelTierApplied?: string }>;
type SampleError = { code: string; message: string; text?: string };

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<unknown> };
  }
}

/** 검수기에서 문제가 나왔을 때 다시 쓰게 하는 최대 횟수 */
const MAX_REWRITES = 2;

export async function getSample(): Promise<SampleFn | null> {
  try {
    return ((await window.claude?.use("sample")) as SampleFn | null) ?? null;
  } catch {
    return null;
  }
}

function isValidReport(
  value: unknown
): value is { sections: NarrativeSection[]; closing: string; summary?: unknown; actions?: unknown } {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.sections) || v.sections.length === 0) return false;
  if (typeof v.closing !== "string" || !v.closing.trim()) return false;
  return v.sections.every(
    (s) =>
      s &&
      typeof s === "object" &&
      typeof (s as NarrativeSection).heading === "string" &&
      (s as NarrativeSection).heading.trim() !== "" &&
      typeof (s as NarrativeSection).body === "string" &&
      (s as NarrativeSection).body.trim() !== ""
  );
}

function cleanList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value
    .filter((v): v is string => typeof v === "string" && v.trim() !== "")
    .map((v) => v.trim());
  return list.length ? list.slice(0, 3) : undefined;
}

/** 답에서 JSON 하나를 꺼낸다: 전체 → 코드 블록 → 첫 { 부터 마지막 } 까지 */
function parseJson(text: string): unknown {
  const tries = [text.trim()];
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) tries.push(fence[1].trim());
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a >= 0 && b > a) tries.push(text.slice(a, b + 1));
  for (const t of tries) {
    try {
      return JSON.parse(t);
    } catch {
      /* 다음 방법 */
    }
  }
  return null;
}

function formatInstruction(input: IntakeInput): string {
  const schema = reportToolFor(input).input_schema;
  return `[제출 형식 — 이 환경에서는 submit_report 도구가 없습니다]
위에서 "submit_report로 제출"이라고 한 부분은 아래 JSON 하나로 답하는 것으로 대신합니다.
JSON 앞뒤에 다른 글을 쓰지 말고, 아래 스키마에 맞는 JSON 객체 하나만 답하세요.
본문(body) 안에서는 큰따옴표 대신 작은따옴표나 홑낫표를 쓰세요.

${JSON.stringify(schema)}`;
}

export function describeSampleError(e: unknown): string {
  const code = (e as SampleError)?.code;
  switch (code) {
    case "not_granted":
      return "Claude 사용을 허락하지 않아 AI 리포트를 만들 수 없었어요. 다시 시도하면 허락 창이 다시 떠요.";
    case "sampling_disabled":
    case "capability_disabled":
    case "not_declared":
    case "capability_removed":
      return "이 화면에서는 Claude를 부를 수 없어요. claude.ai나 Claude 앱에서 열어주세요.";
    case "rate_limited":
      return (e as SampleError & { reason?: string }).reason === "usage_limit"
        ? "Claude 사용량 한도에 도달했어요. 한도가 풀린 뒤 다시 시도해주세요."
        : "요청이 몰려 잠시 제한됐어요. 조금 뒤에 다시 시도해주세요.";
    case "session_expired":
      return "로그인이 만료됐어요. Claude에 다시 로그인한 뒤 시도해주세요.";
    case "refused":
      return "Claude가 이 요청에 답하지 않았어요. 질문 문구를 바꿔서 다시 시도해주세요.";
    case "prompt_too_large":
      return "요청이 너무 길어요. 질문을 줄여주세요.";
    case "truncated":
      return "리포트가 너무 길어져 도중에 잘렸어요. 다시 시도해주세요.";
    case "bad_format":
      return "AI 답이 리포트 형식이 아니었어요. 다시 시도해주세요.";
    default:
      return "Claude 연결 중 일시적인 문제가 생겼어요. 다시 시도해주세요.";
  }
}

/** AI를 쓰지 못할 때의 기본 문장. 라이트는 라이트 전용 구조로 만든다. */
function fallbackFor(input: IntakeInput, cards: AllCardsResult): InterpretResponse {
  const base = buildFallbackNarrative(input, cards);
  if (input.edition !== "lite") return base;
  const lite = buildLiteFallback(input, cards);
  return { ...base, lite, sections: liteToSections(lite), summary: lite.summary, actions: lite.actions, closing: lite.closing };
}

export type Progress = { phase: "writing" | "rewriting"; attempt: number; chars: number; issues?: number };

export async function getInterpretationViaClaude(
  rawInput: IntakeInput,
  onProgress: (p: Progress) => void,
  signal: AbortSignal,
  modelKey: ModelKey = "default"
): Promise<InterpretResult> {
  const choice = MODEL_CHOICES[modelKey];
  const startedAt = Date.now();
  const applied: { model?: string; tier?: string } = {};
  const counts = { firstIssues: 0, rewrites: 0 };
  const makeMeta = (chars: number, finalIssues: number, failed: boolean): RunMeta => ({
    requestedModel: choice.model,
    modelApplied: applied.model,
    tierApplied: applied.tier,
    ms: Date.now() - startedAt,
    firstIssues: counts.firstIssues,
    rewrites: counts.rewrites,
    finalIssues,
    chars,
    failed,
  });
  if (rawInput.edition === "lite") return getLiteViaClaude({ ...rawInput, questions: [] }, onProgress, signal, modelKey);
  const input: IntakeInput = rawInput;
  const consultDate = input.consultDate ? new Date(input.consultDate) : new Date();
  const cards = computeAllCards(input.birth, consultDate);

  const sample = await getSample();
  if (!sample) {
    return {
      cards,
      ...fallbackFor(input, cards),
      aiFailureReason: "Claude 앱 밖에서 열려서 AI를 부를 수 없어요. 기본 문장으로 만들었어요.",
      meta: makeMeta(0, 0, true),
    };
  }

  const turns: Turn[] = [
    {
      role: "user",
      content: `${systemPromptFor(input)}\n\n---\n\n${userPromptFor(input, cards)}\n\n---\n\n${formatInstruction(input)}`,
    },
  ];

  const isLite = input.edition === "lite";
  const ask = async (phase: Progress["phase"], attempt: number, issues?: number) => {
    const { text, truncated, modelApplied, modelTierApplied } = await sample(turns, {
      modelTier: choice.tier,
      ...(choice.model ? { model: choice.model, effort: choice.effort } : {}),
      cache: false,
      signal,
      onText: ({ text: t }) => onProgress({ phase, attempt, chars: t.length, issues }),
    });
    applied.model = modelApplied;
    applied.tier = modelTierApplied;
    if (truncated) throw { code: "truncated", message: "truncated" };
    const parsed = parseJson(text);
    if (isLite) {
      const lite = normalizeLite(parsed);
      if (!lite) throw { code: "bad_format", message: "bad format" };
      const report = { sections: liteToSections(lite), closing: lite.closing, summary: lite.summary, actions: lite.actions };
      return { text, report, lite };
    }
    const report = parsed;
    if (!isValidReport(report)) throw { code: "bad_format", message: "bad format" };
    return { text, report, lite: undefined as LiteReport | undefined };
  };

  const contextWords = [input.name, input.occupation ?? "", ...input.questions];
  const check = (r: { sections: NarrativeSection[]; closing: string; summary?: unknown; actions?: unknown; lite?: LiteReport }) =>
    findReportIssues(r.sections, r.closing, cards, contextWords, {
      summary: cleanList(r.summary),
      actions: cleanList(r.actions),
      age: input.age,
      occupation: input.occupation,
    });

  try {
    onProgress({ phase: "writing", attempt: 0, chars: 0 });
    let { text, report, lite } = await ask("writing", 0);
    let issues = check({ ...report, lite });
    counts.firstIssues = issues.length;

    for (let attempt = 1; attempt <= MAX_REWRITES && issues.length > 0; attempt++) {
      try {
        turns.push(
          { role: "assistant", content: text },
          {
            role: "user",
            content:
              "제출된 리포트에서 다음 문제가 발견됐어요. 문제가 된 문장만 고치고 나머지 내용과 분량은 유지한 채, " +
              "3줄 요약과 실천 항목까지 포함한 리포트 전체를 같은 JSON 형식으로 다시 답해주세요.\n- " +
              issues.join("\n- "),
          }
        );
        counts.rewrites = attempt;
        onProgress({ phase: "rewriting", attempt, chars: 0, issues: issues.length });
        const retry = await ask("rewriting", attempt, issues.length);
        const retryIssues = check({ ...retry.report, lite: retry.lite });
        if (retryIssues.length > issues.length) break;
        ({ text, report, lite } = retry);
        issues = retryIssues;
      } catch (retryError) {
        if ((retryError as SampleError)?.code === "cancelled") throw retryError;
        console.error("자동 수정 재요청 실패, 이전 결과를 사용합니다:", retryError);
        break;
      }
    }

    return {
      cards,
      sections: report.sections,
      closing: report.closing,
      summary: cleanList(report.summary),
      actions: cleanList(report.actions),
      ...(lite ? { lite } : {}),
      usedAI: true,
      qualityWarnings: issues.length ? issues : undefined,
      meta: makeMeta(text.length, issues.length, false),
    };
  } catch (error) {
    if ((error as SampleError)?.code === "cancelled") throw error;
    console.error("AI 해석 생성 실패, 기본 문장으로 대체합니다:", error);
    return {
      cards,
      ...fallbackFor(input, cards),
      aiFailureReason: describeSampleError(error),
      meta: makeMeta(0, 0, true),
    };
  }
}

/**
 * 라이트 리포트 생성: 한 번 쓰고, 검사기가 찾은 문제는 해당 항목만 고쳐 받는다(전체를 다시 쓰지 않는다).
 * 계산·기간·이미지 검증은 프로그램이 따로 하고, 문제가 있으면 검수 박스에 표시한다.
 */
async function getLiteViaClaude(
  input: IntakeInput,
  onProgress: (p: Progress) => void,
  signal: AbortSignal,
  modelKey: ModelKey
): Promise<InterpretResult> {
  const choice = MODEL_CHOICES[modelKey];
  const startedAt = Date.now();
  const applied: { model?: string; tier?: string } = {};
  const counts = { firstIssues: 0, rewrites: 0 };
  const consultDate = input.consultDate ? new Date(input.consultDate) : new Date();
  const cards = computeAllCards(input.birth, consultDate);
  const dataProblems = verifyLiteData(input, cards).map((p) => `[계산 확인] ${p}`);
  const meta = (chars: number, finalIssues: number, failed: boolean): RunMeta => ({
    requestedModel: choice.model,
    modelApplied: applied.model,
    tierApplied: applied.tier,
    ms: Date.now() - startedAt,
    firstIssues: counts.firstIssues,
    rewrites: counts.rewrites,
    finalIssues,
    chars,
    failed,
  });
  const packResult = (lite: LiteReport, usedAI: boolean, warnings: string[], chars: number, failure?: string): InterpretResult => ({
    cards,
    lite,
    sections: liteToSections(lite),
    closing: lite.closing,
    summary: lite.summary,
    actions: lite.actions,
    usedAI,
    aiFailureReason: failure,
    qualityWarnings: warnings.length ? warnings : undefined,
    meta: meta(chars, warnings.length, !usedAI),
  });

  const sample = await getSample();
  if (!sample) {
    return packResult(
      buildLiteFallback(input, cards),
      false,
      dataProblems,
      0,
      "Claude 앱 밖에서 열려서 AI를 부를 수 없어요. 카드 자료로 만든 기본 문장이에요."
    );
  }

  const turns: Turn[] = [
    {
      role: "user",
      content: `${systemPromptFor(input)}\n\n---\n\n${userPromptFor(input, cards)}\n\n---\n\n${formatInstruction(input)}`,
    },
  ];
  const ask = async (phase: Progress["phase"], attempt: number, issues?: number) => {
    const { text, truncated, modelApplied, modelTierApplied } = await sample(turns, {
      modelTier: choice.tier,
      ...(choice.model ? { model: choice.model, effort: choice.effort } : {}),
      cache: false,
      signal,
      onText: ({ text: t }) => onProgress({ phase, attempt, chars: t.length, issues }),
    });
    applied.model = modelApplied;
    applied.tier = modelTierApplied;
    if (truncated) throw { code: "truncated", message: "truncated" };
    return { text, parsed: parseJson(text) };
  };
  const check = (r: LiteReport): LiteIssue[] => findLiteIssues(r, input, cards);

  try {
    onProgress({ phase: "writing", attempt: 0, chars: 0 });
    const first = await ask("writing", 0);
    let lite = normalizeLite(first.parsed);
    if (!lite) throw { code: "bad_format", message: "bad format" };
    let text = first.text;
    let issues = check(lite);
    counts.firstIssues = issues.length;

    for (let attempt = 1; attempt <= MAX_REWRITES && issues.length > 0; attempt++) {
      try {
        const targets = [...new Set(issues.map((i) => i.field).filter(Boolean))];
        turns.push(
          { role: "assistant", content: text },
          {
            role: "user",
            content:
              "검수에서 아래 문제가 나왔어요. 문제가 있는 항목만 고치고, 나머지 항목은 보내지 마세요.\n" +
              '답은 {"fields": {"항목 경로": "고친 글"}} 형태의 JSON 하나로만 해주세요. ' +
              '항목 경로는 대괄호 안의 이름(예: "core.mindset", "actions.1")을 그대로 쓰고, ' +
              'year.excessTraits는 문자열 배열로 보내세요. [전체]로 표시된 문제는 관련된 항목을 골라 고쳐 주세요.\n' +
              (targets.length ? `고칠 항목: ${targets.join(", ")}\n` : "") +
              "- " +
              formatIssues(issues),
          }
        );
        counts.rewrites = attempt;
        onProgress({ phase: "rewriting", attempt, chars: 0, issues: issues.length });
        const retry = await ask("rewriting", attempt, issues.length);
        const patched = applyLitePatch(lite, retry.parsed);
        if (!patched) break;
        const retryIssues = check(patched);
        if (retryIssues.length > issues.length) break;
        lite = patched;
        text = JSON.stringify(lite);
        issues = retryIssues;
      } catch (retryError) {
        if ((retryError as SampleError)?.code === "cancelled") throw retryError;
        console.error("부분 수정 재요청 실패, 이전 결과를 사용합니다:", retryError);
        break;
      }
    }
    // 상담 정보가 입력되지 않았으면 맞춤형 상담 문단은 어떤 경우에도 싣지 않는다(마지막 안전장치).
    if (!hasConsult(input.consult) && lite.combo.consultNote) {
      lite = { ...lite, combo: { ...lite.combo, consultNote: undefined } };
      issues = check(lite);
    }
    const warnings = [...dataProblems, ...issues.map((i) => (i.field ? `[${i.field}] ${i.message}` : i.message))];
    return packResult(lite, true, warnings, JSON.stringify(lite).length);
  } catch (error) {
    if ((error as SampleError)?.code === "cancelled") throw error;
    console.error("AI 해석 생성 실패, 기본 문장으로 대체합니다:", error);
    return packResult(buildLiteFallback(input, cards), false, dataProblems, 0, describeSampleError(error));
  }
}
