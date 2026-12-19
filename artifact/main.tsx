/**
 * Claude 앱(아티팩트) 버전 진입점.
 * 화면 구성은 src/app/page.tsx와 같고, AI 호출과 PDF 저장만 Claude 앱 기능으로 바꿨다.
 * 빌드: artifact/build.sh
 */
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import IntakeForm from "@/components/IntakeForm";
import ResultView from "@/components/ResultView";
import AppHeader from "@/components/AppHeader";
import { buildReportPdfBlob, reportPdfFileName } from "@/lib/generateReportPdf";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, LiteReport, NarrativeSection } from "@/lib/types";
import {
  getInterpretationViaClaude,
  MODEL_CHOICES,
  type ModelKey,
  type Progress,
  type RunMeta,
} from "./claudeInterpret";

/** 한 모델로 만든 리포트 하나 */
type Run = {
  key: ModelKey;
  cards: AllCardsResult;
  sections: NarrativeSection[];
  closing: string;
  usedAI: boolean;
  aiFailureReason?: string;
  qualityWarnings?: string[];
  summary?: string[];
  actions?: string[];
  lite?: LiteReport;
  meta: RunMeta;
};

type ResultStage = { step: "result"; input: IntakeInput; runs: Run[]; active: number };

type Stage =
  | { step: "intake" }
  | { step: "loading"; input: IntakeInput; keys: ModelKey[] }
  | ResultStage;

/** 생성 모델: 한쪽만 / 두 모델 비교 (기본은 Sonnet) */
type Mode = "both" | "opus" | "sonnet";
const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "sonnet", label: "Sonnet 5.5 · 높음 (기본)" },
  { value: "opus", label: "Opus 5.5 · 높음" },
  { value: "both", label: "둘 다 만들어 비교" },
];

function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  return sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`;
}

type Hot = {
  snapshot: (fn: () => unknown) => void;
  ready: (fn: (data: unknown) => void) => void;
  data?: unknown;
};
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

type Downloads = { save: (r: { filename: string; data: Blob }) => Promise<{ status: string }> };

function progressText(p: Progress | null | undefined): string {
  if (!p) return "Claude에게 요청하는 중이에요...";
  if (p.phase === "writing") {
    return p.chars > 0 ? `리포트를 쓰고 있어요 (${p.chars.toLocaleString()}자)` : "카드를 읽고 생각하는 중이에요... (1~2분 걸릴 수 있어요)";
  }
  return p.chars > 0
    ? `검수에서 찾은 ${p.issues}가지를 고쳐 쓰고 있어요 (${p.attempt}/2, ${p.chars.toLocaleString()}자)`
    : `검수에서 ${p.issues}가지 문제를 찾아 다시 쓰게 했어요 (${p.attempt}/2)...`;
}

function ResultArea({
  stage,
  notice,
  generatingReport,
  onSelect,
  onGenerate,
  onReset,
}: {
  stage: ResultStage;
  notice: string | null;
  generatingReport: boolean;
  onSelect: (i: number) => void;
  onGenerate: () => void;
  onReset: () => void;
}) {
  const run = stage.runs[stage.active];
  const compare = stage.runs.length > 1;
  const showMeta = true;
  return (
    <div className="flex w-full flex-col items-center gap-3">
      {notice && <p className="rounded-full bg-rose-50 px-4 py-2 text-sm text-rose-700">{notice}</p>}

      {showMeta && (
        <div className="w-full max-w-3xl rounded-2xl border border-rose-100 bg-white/70 p-4 text-sm text-ink">
          {compare && (
            <div className="mb-3 flex gap-2">
              {stage.runs.map((r, i) => (
                <button
                  key={r.key}
                  onClick={() => onSelect(i)}
                  className={`rounded-full px-4 py-1.5 text-sm ${
                    i === stage.active ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {MODEL_CHOICES[r.key].label}
                </button>
              ))}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left text-xs">
              <thead>
                <tr className="text-ink-soft">
                  <th className="py-1 pr-3 font-normal">항목</th>
                  {stage.runs.map((r) => (
                    <th key={r.key} className="py-1 pr-3 font-medium text-ink">
                      {MODEL_CHOICES[r.key].short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <MetaRow label="실제 응답 모델" cells={stage.runs.map(modelAppliedText)} />
                <MetaRow label="걸린 시간" cells={stage.runs.map((r) => formatDuration(r.meta.ms))} />
                <MetaRow
                  label="첫 답의 검수 지적"
                  cells={stage.runs.map((r) => (r.meta.failed ? "-" : `${r.meta.firstIssues}건`))}
                />
                <MetaRow
                  label="다시 쓴 횟수"
                  cells={stage.runs.map((r) => (r.meta.failed ? "-" : `${r.meta.rewrites}회`))}
                />
                <MetaRow
                  label="최종 남은 지적"
                  cells={stage.runs.map((r) => (r.meta.failed ? "-" : `${r.meta.finalIssues}건`))}
                />
                <MetaRow
                  label="글자 수"
                  cells={stage.runs.map((r) => (r.meta.failed ? "-" : r.meta.chars.toLocaleString()))}
                />
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            검수 지적 수는 자동 검사기가 아는 문제만 센 값이라 글이 좋은지를 대신 말해주지 않아요.
            두 리포트를 PDF로 저장해 직접 읽어보고, 어색한 문장이 더 적은 쪽을 고르세요. 같은 생년월일로 두세 번 비교하면 더 믿을 만해요.
          </p>
        </div>
      )}

      <ResultView
        input={stage.input}
        cards={run.cards}
        sections={run.sections}
        closing={run.closing}
        usedAI={run.usedAI}
        aiFailureReason={run.aiFailureReason}
        qualityWarnings={run.qualityWarnings}
        summary={run.summary}
        actions={run.actions}
        liteReport={run.lite}
        onGenerateReport={onGenerate}
        generatingReport={generatingReport}
        onReset={onReset}
      />
    </div>
  );
}

function MetaRow({ label, cells }: { label: string; cells: string[] }) {
  return (
    <tr className="border-t border-rose-100">
      <td className="py-1.5 pr-3 text-ink-soft">{label}</td>
      {cells.map((c, i) => (
        <td key={i} className="py-1.5 pr-3">
          {c}
        </td>
      ))}
    </tr>
  );
}

/** 지정한 모델이 실제로 답했는지 알려준다. 확인이 안 되면 그렇다고 쓴다. */
function modelAppliedText(r: Run): string {
  if (r.meta.failed) return "생성 실패";
  const wanted = r.meta.requestedModel;
  if (!wanted) return "기본 등급";
  if (r.meta.modelApplied === wanted) return `${MODEL_CHOICES[r.key].short} 5.5 확인됨`;
  return "확인 안 됨 (대체 모델일 수 있음)";
}

function App({ initial }: { initial: Stage }) {
  const [stage, setStage] = useState<Stage>(initial);
  const [progress, setProgress] = useState<Partial<Record<ModelKey, Progress>>>({});
  const [mode, setMode] = useState<Mode>("sonnet");
  const [generatingReport, setGeneratingReport] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const ctlRef = useRef<AbortController | null>(null);
  const stageRef = useRef(stage);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // 새 버전이 배포돼 화면이 다시 열려도 만들어 둔 리포트가 사라지지 않게 한다.
  useEffect(() => {
    // 상담 고민·메시지 원문은 다시 열 때 필요 없으니 보관하지 않는다(상담사의 한마디는 PDF에 쓰이므로 남긴다).
    hot?.snapshot(() => {
      const st = stageRef.current;
      if (st.step !== "result") return { step: "intake" };
      const c = st.input.consult;
      return { ...st, input: { ...st.input, consult: c?.counselorNote ? { counselorNote: c.counselorNote } : undefined } };
    });
  }, []);

  async function handleIntakeSubmit(input: IntakeInput) {
    const ctl = new AbortController();
    ctlRef.current = ctl;
    setProgress({});
    setNotice(null);
    const keys: ModelKey[] = mode === "both" ? ["opus", "sonnet"] : [mode];
    setStage({ step: "loading", input, keys });
    try {
      const results = await Promise.all(
        keys.map((key) =>
          getInterpretationViaClaude(
            input,
            (p) => setProgress((prev) => ({ ...prev, [key]: p })),
            ctl.signal,
            key
          )
        )
      );
      if (ctl.signal.aborted) return;
      const runs: Run[] = results.map((r, i) => ({
        key: keys[i],
        cards: r.cards,
        sections: r.sections,
        closing: r.closing,
        usedAI: r.usedAI,
        aiFailureReason: r.aiFailureReason,
        qualityWarnings: r.qualityWarnings,
        summary: r.summary,
        actions: r.actions,
        lite: r.lite,
        meta: r.meta,
      }));
      setStage({ step: "result", input, runs, active: 0 });
    } catch {
      // 그만두기를 누른 경우
      setStage({ step: "intake" });
    }
  }

  async function handleGenerateReport() {
    if (stage.step !== "result") return;
    const run = stage.runs[stage.active];
    setGeneratingReport(true);
    setNotice(null);
    try {
      const downloads = (await window.claude?.use("downloads")) as Downloads | null;
      if (!downloads) {
        setNotice("이 화면에서는 파일을 저장할 수 없어요. claude.ai나 Claude 앱에서 열어주세요.");
        return;
      }
      const blob = await buildReportPdfBlob(
        stage.input,
        run.cards,
        run.sections,
        run.closing,
        run.summary,
        run.actions,
        run.lite
      );
      // 비교할 때는 어느 모델로 만든 파일인지 파일명으로 구분한다.
      const baseName = reportPdfFileName(stage.input);
      const filename =
        stage.runs.length > 1 ? baseName.replace(/\.pdf$/, `_${MODEL_CHOICES[run.key].short}.pdf`) : baseName;
      await downloads.save({ filename, data: blob });
      setNotice("PDF를 저장했어요.");
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === "declined") setNotice("저장을 취소했어요.");
      else if (code === "host_unavailable")
        setNotice("이 앱에서는 파일을 저장할 수 없어요. 브라우저나 컴퓨터에서 열어 저장해주세요.");
      else {
        console.error(e);
        setNotice("PDF를 만드는 중 문제가 생겼어요. 잠시 후 다시 시도해주세요.");
      }
    } finally {
      setGeneratingReport(false);
    }
  }

  function handleReset() {
    ctlRef.current?.abort();
    setNotice(null);
    setStage({ step: "intake" });
  }

  return (
    <>
      <AppHeader onHome={handleReset} showHome={stage.step !== "intake"} />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:py-16">
        {stage.step === "intake" && (
          <div className="flex w-full flex-col items-center gap-4">
            <IntakeForm onSubmit={handleIntakeSubmit} submitting={false} />
            <fieldset className="flex w-full max-w-md flex-col gap-2 rounded-2xl border border-rose-100 bg-white/60 px-4 py-3">
              <legend className="px-1 text-xs font-medium text-ink">생성 모델</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {MODE_OPTIONS.map((o) => (
                  <label key={o.value} className="flex items-center gap-1.5 text-sm text-ink">
                    <input
                      type="radio"
                      name="mode"
                      value={o.value}
                      checked={mode === o.value}
                      onChange={() => setMode(o.value)}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-ink-soft">
                둘 다 만들면 사용량이 두 배로 들고, 두 모델이 동시에 쓰기 때문에 3~8분 걸릴 수 있어요.
              </p>
            </fieldset>
            <p className="max-w-md text-center text-xs leading-relaxed text-ink-soft">
              리포트는 지금 쓰고 있는 Claude 계정의 사용량으로 만들어져요. API 키는 필요 없어요.
              처음 한 번은 Claude 사용을 허락하는 창이 떠요.
            </p>
          </div>
        )}

        {stage.step === "loading" && (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-rose-300 border-t-rose-500" />
            {stage.keys.map((key) => (
              <p key={key} className="text-sm text-ink">
                {stage.keys.length > 1 && (
                  <span className="mr-1 font-medium">{MODEL_CHOICES[key].label}:</span>
                )}
                {progressText(progress[key])}
              </p>
            ))}
            <p className="text-xs text-ink-soft">
              검수에서 문제가 나오면 최대 2번까지 스스로 고쳐 써서, 전체 3~6분 걸릴 수 있어요.
            </p>
            <button
              onClick={handleReset}
              className="text-sm text-ink-soft underline underline-offset-2"
            >
              그만두기
            </button>
          </div>
        )}

        {stage.step === "result" && (
          <ResultArea
            stage={stage}
            notice={notice}
            generatingReport={generatingReport}
            onSelect={(i) => setStage({ ...stage, active: i })}
            onGenerate={handleGenerateReport}
            onReset={handleReset}
          />
        )}
      </main>
    </>
  );
}

function start(data: unknown) {
  const saved = data as Stage | undefined;
  // 예전 형식으로 저장된 리포트(runs가 없는 것)는 버린다.
  const initial: Stage =
    saved && saved.step === "result" && Array.isArray((saved as ResultStage).runs)
      ? saved
      : { step: "intake" };
  createRoot(document.getElementById("root")!).render(<App initial={initial} />);
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
