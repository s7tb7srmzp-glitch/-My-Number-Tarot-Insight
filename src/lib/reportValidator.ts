import { CARD_DATA, getCardById } from "./cardData";
import type { AllCardsResult } from "./numerology";
import type { NarrativeSection } from "./types";

/** 카드 데이터 표를 읽어주는 듯한, 내담자에게 노출되면 안 되는 표현 */
export const BANNED_PHRASES = [
  "명시되어",
  "명시돼",
  "어울리는 분야에는",
  "어울리는 분야로는",
  "키포인트",
  "keyPoints",
];

/** 리포트 전체에서 2번 이상 나오면 안 되는 반복 경고어 */
export const REPEAT_LIMITED_WORDS = ["용두사미"];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * AI가 만든 리포트에서 사실 오류·금지 표현을 찾는다.
 * 반환값이 비어 있으면 통과. 각 항목은 AI에게 그대로 되돌려 줄 수 있는 지적 문장이다.
 */
/** 실제로 나왔던 깨진 표현 (맞춤법 전체 검사는 못 하므로 확인된 패턴만) */
const BROKEN_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /예를 들(?![어었면자고])/, label: "예를 들 → 예를 들어" },
  { re: /[A-Za-z]-\s*[가-힣]/, label: "영어 단어 뒤 하이픈 (예: SNS-에)" },
];

/** 같은 문구가 세 섹션 이상에서 반복되는지 찾는다 (카드 이름·시기 표현은 제외). */
function findRepeatedPhrases(
  sections: NarrativeSection[],
  ignore: string[],
  n = 7
): string[] {
  const owners = new Map<string, Set<number>>();
  sections.forEach((sec, idx) => {
    const t = sec.body.replace(/[\s.,'"·()“”‘’!?]/g, "");
    for (let i = 0; i + n <= t.length; i++) {
      const g = t.slice(i, i + n);
      if (ignore.some((w) => g.includes(w))) continue;
      if (!owners.has(g)) owners.set(g, new Set());
      owners.get(g)!.add(idx);
    }
  });
  const hits = [...owners].filter(([, set]) => set.size >= 3).map(([g]) => g);
  // 겹치는 n-gram은 같은 문구이므로 앞 5글자가 같은 것끼리는 하나만 남긴다
  const distinct: string[] = [];
  for (const g of hits) {
    if (!distinct.some((d) => d.slice(1) === g.slice(0, -1) || d.includes(g.slice(0, 5)) || g.includes(d.slice(-5)))) {
      distinct.push(g);
    }
  }
  return distinct.slice(0, 3);
}

export function findReportIssues(
  sections: NarrativeSection[],
  closing: string,
  cards: AllCardsResult,
  /** 반복 검사에서 빼줄 내담자 고유 단어 (이름, 직업, 질문에 나온 단어 등) */
  contextWords: string[] = []
): string[] {
  const issues: string[] = [];
  const fullText = [...sections.map((s) => `${s.heading}\n${s.body}`), closing].join("\n");

  for (const phrase of BANNED_PHRASES) {
    if (fullText.includes(phrase)) {
      issues.push(`금지 표현 "${phrase}"이(가) 들어 있어요. 카드 자료를 읽어주는 투의 표현을 빼고 자연스러운 말로 바꿔주세요.`);
    }
  }

  for (const word of REPEAT_LIMITED_WORDS) {
    const count = fullText.split(word).length - 1;
    if (count > 1) {
      issues.push(`"${word}"가 ${count}번 반복돼요. 리포트 전체에서 한 번만 쓰고 나머지는 다른 근거로 바꿔주세요.`);
    }
  }

  // "○○의 해 / ○○의 시기 / ○○의 한 해" — 실제 년도카드가 아닌 카드를 시기에 붙여 부른 경우
  const yearCardNames = new Set(
    [cards.lastYear, cards.thisYear, cards.nextYear].map((id) => getCardById(id).nameKo)
  );
  for (const card of CARD_DATA) {
    if (yearCardNames.has(card.nameKo)) continue;
    const re = new RegExp(`(?<![가-힣])${escapeRegExp(card.nameKo)}(\\s?카드)?의\\s?(한\\s?)?(해|시기)`, "g");
    const match = fullText.match(re);
    if (match) {
      issues.push(
        `"${match[0]}"라는 표현이 있지만 ${card.nameKo}는 작년·올해·내년 어느 해의 카드도 아니에요. ` +
          `작년=${getCardById(cards.lastYear).nameKo}, 올해=${getCardById(cards.thisYear).nameKo}, ` +
          `내년=${getCardById(cards.nextYear).nameKo}에 맞게 고쳐주세요.`
      );
    }
  }

  for (const { re, label } of BROKEN_PATTERNS) {
    const m = fullText.match(re);
    if (m) issues.push(`잘못된 표기가 있어요: "${m[0]}" (${label}). 바르게 고쳐주세요.`);
  }

  // 어울리는 분야를 한 문장에 2개 이상 나열한 경우
  const careerTokens = [
    ...new Set(
      [cards.personality, cards.soul]
        .flatMap((id) => getCardById(id).careers)
        .flatMap((c) => c.split(/[·\/]/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    ),
  ];
  for (const sentence of fullText.split(/(?<=[.?!])\s+|\n/)) {
    const found = careerTokens.filter((t) => sentence.includes(t));
    if (found.length >= 2) {
      issues.push(`한 문장에 어울리는 분야를 여러 개 나열했어요(${found.join(", ")}). 1개만 골라 이유와 함께 써주세요.`);
      break;
    }
  }

  const ignore = [
    ...CARD_DATA.flatMap((c) => [c.nameKo, ...c.nameKo.split(" ").filter((w) => w.length >= 2)]),
    "기운", "시기", "카드", "올해", "내년", "작년", "내후년", "월부터", "전까지",
    ...contextWords
      .flatMap((w) => w.split(/[\s,?!.]+/))
      .flatMap((w) => [w, w.slice(0, -1)])
      .filter((w) => w.length >= 2),
  ];
  for (const phrase of findRepeatedPhrases(sections, ignore)) {
    issues.push(`"${phrase}" 같은 내용이 세 섹션 이상에서 거의 같은 말로 반복돼요. 한 곳(가장 알맞은 섹션)에서만 설명하고 나머지는 다른 근거로 바꿔주세요.`);
  }

  // 내후년 이후에 어떤 카드/기운이 "다시 찾아온다"는 예언
  if (/내후년[^.。\n]{0,40}(다시\s?찾아|돌아올|돌아오)/.test(fullText)) {
    issues.push("내후년 이후의 카드는 계산되지 않았는데 무언가가 다시 찾아온다고 예언하는 문장이 있어요. 빼거나 타고난 기질 이야기로 바꿔주세요.");
  }

  return issues;
}
