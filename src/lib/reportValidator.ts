import { CARD_DATA, getCardById } from "./cardData";
import type { AllCardsResult } from "./numerology";
import type { NarrativeSection } from "./types";

/** 카드 데이터 표를 읽어주는 듯한, 내담자에게 노출되면 안 되는 표현 */
export const BANNED_PHRASES = [
  "명시되어",
  "명시돼",
  "어울리는 분야에는",
  "어울리는 분야로는",
  "어울리는 분야 중",
  "키포인트",
  "keyPoints",
  "조언이 말하",
  "조언이 분명",
  "조언처럼",
  "조언대로",
  "타고난 조언",
  "카드가 말하",
  "특징으로는",
  "한 치의 어긋남",
];

/** 리포트 전체(요약·실천 항목 포함)에서 2번 이상 나오면 안 되는 반복 경고어 */
export const REPEAT_LIMITED_WORDS = ["용두사미", "흐지부지"];

/** 타고난 약점을 가리키는 표현 — core 섹션 밖에서는 한 번까지만 */
const WEAKNESS_MARKERS = [
  "저지르",
  "흐지부지",
  "용두사미",
  "끝맺음",
  "돌아보는 습관",
  "돌아보는 경향",
  "돌아보는 성향",
  "추진하고 돌아",
];

/** 과거 사건·감정을 넘겨짚는 문장 (콜드리딩) */
const COLD_READING = [
  /[가-힣]*(셨|었|았|였|웠|했)을\s?(거예요|것 같아요|것 같습니다|겁니다)/,
  /[가-힣]*(셨|었|았|였|웠|했)을\s?가능성이\s?(커|크|높)/,
];

/** AI 글에서 자주 보이는 문장 습관 (본문에서 줄표, 부정 후 뒤집기, 자기 강조) */
const AI_STYLE_PATTERNS: { re: RegExp; hint: string }[] = [
  { re: /[—–]/, hint: "줄표(—)로 말을 이어붙이는 문장이 있어요. 쉼표나 문장 나누기로 바꿔주세요." },
  {
    re: /(단순히|그저|단지)[^.!?\n]{0,30}(이|가|만)\s?아니라/,
    hint: '"단순히 A가 아니라 B" 식으로 부정했다가 뒤집는 문장이 있어요. B만 직접 서술해주세요.',
  },
  {
    re: /(중요한 것은|핵심은|라는 점에서)[^.!?\n]{0,30}(의미|중요)/,
    hint: "스스로 중요하다고 강조하는 문장이 있어요. 강조어를 빼고 내용만 써주세요.",
  },
];

/** 자료를 읽어주는 듯한 간접 인용 표현 ("~다고 하니", "~라고 하니까") */
const DATA_READING = /[가-힣]+(다|라)고\s?(하니|하니까|하는데|해요|합니다|하죠)/;

/** 짧은 질문에서 내담자의 사정을 추측하는 문장 */
const QUESTION_GUESSING = [
  /수 있다는 생각이 들/,
  /헤아리[기긴]\s?어렵/,
  /물으신 것 같/,
  /궁금하신 것 같/,
];

/** 그림 설명에 없으면 지어낸 동작·관계일 가능성이 큰 표현 */
const IMAGERY_INVENTIONS = ["붙잡", "거느리", "시선", "바라보", "응시", "몰고", "모는"];

const IMAGERY_STOPWORDS = new Set(["아래", "뒤로", "앞에", "위에", "머리", "가진", "입은", "있는", "모습", "다른", "함께"]);

/** 20대 초반·학생에게 맞지 않는 사건 */
const ADULT_ONLY = /이직|실직|승진|퇴직|은퇴|이혼/;

/** 실제로 나왔던 깨진 표현 (맞춤법 전체 검사는 못 하므로 확인된 패턴만) */
const BROKEN_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /예를 들(?![어었면자고])/, label: "예를 들 → 예를 들어" },
  { re: /[A-Za-z]-\s*[가-힣]/, label: "영어 단어 뒤 하이픈 (예: SNS-에)" },
  { re: /뿌리깊까지/, label: "뿌리깊까지 → 뿌리 깊은 곳까지" },
];

export type ReportExtras = {
  summary?: string[];
  actions?: string[];
  age?: number;
  occupation?: string;
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+|\n/).filter((s) => s.trim());
}

const JOSA = /(으로|에서|에게|에는|이며|이고|처럼|까지|부터|이|가|을|를|은|는|의|에|와|과|로|도|만)$/;

/**
 * 같은 문구가 세 섹션 이상에서 반복되는지 찾는다.
 * 글자 단위로 보면 날짜("3월 말부터")나 흔한 어미("~시길 권해드려요")까지 걸려서
 * 어절(띄어쓰기 단위) 4개짜리 묶음으로 비교하고, 숫자가 섞인 묶음은 뺀다.
 */
function findRepeatedPhrases(sections: NarrativeSection[], ignore: Set<string>, n = 4): string[] {
  const owners = new Map<string, Set<number>>();
  sections.forEach((sec, idx) => {
    const words = sec.body
      .replace(/[.,'"·()“”‘’!?]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.replace(JOSA, ""));
    for (let i = 0; i + n <= words.length; i++) {
      const gram = words.slice(i, i + n);
      if (gram.some((w) => /\d/.test(w))) continue;
      const content = gram.filter((w) => w.length >= 2 && !ignore.has(w));
      if (content.length < 3) continue;
      const key = gram.join(" ");
      if (!owners.has(key)) owners.set(key, new Set());
      owners.get(key)!.add(idx);
    }
  });
  return [...owners].filter(([, set]) => set.size >= 3).map(([g]) => g).slice(0, 2);
}

/**
 * AI가 만든 리포트에서 사실 오류·금지 표현을 찾는다.
 * 반환값이 비어 있으면 통과. 각 항목은 AI에게 그대로 되돌려 줄 수 있는 지적 문장이다.
 */
export function findReportIssues(
  sections: NarrativeSection[],
  closing: string,
  cards: AllCardsResult,
  /** 반복 검사에서 빼줄 내담자 고유 단어 (이름, 직업, 질문에 나온 단어 등) */
  contextWords: string[] = [],
  extras: ReportExtras = {}
): string[] {
  const issues: string[] = [];
  const summary = extras.summary ?? [];
  const actions = extras.actions ?? [];
  const fullText = [
    ...sections.map((s) => `${s.heading}\n${s.body}`),
    closing,
    ...summary,
    ...actions,
  ].join("\n");
  const sentences = splitSentences(fullText);
  const flowSections = sections.filter((s) => s.group === "flow");
  const nonCorePieces = [
    ...sections.filter((s) => s.group !== "core").map((s) => s.body),
    closing,
    ...summary,
    ...actions,
  ];

  for (const phrase of BANNED_PHRASES) {
    if (fullText.includes(phrase)) {
      issues.push(`금지 표현 "${phrase}"이(가) 들어 있어요. 카드 자료를 읽어주는 투의 표현을 빼고 자연스러운 말로 바꿔주세요.`);
    }
  }

  for (const word of REPEAT_LIMITED_WORDS) {
    const count = fullText.split(word).length - 1;
    if (count > 1) {
      issues.push(`"${word}"가 요약·본문·실천 항목을 합쳐 ${count}번 나와요. 리포트 전체에서 한 번만 쓰고 나머지는 다른 근거로 바꿔주세요.`);
    }
  }

  // 타고난 약점을 core 밖에서 두 번 이상 다시 설명
  const weaknessOutside = nonCorePieces.filter((t) => WEAKNESS_MARKERS.some((m) => t.includes(m)));
  if (weaknessOutside.length >= 2) {
    const marker = WEAKNESS_MARKERS.find((m) => weaknessOutside.join("\n").includes(m));
    issues.push(
      `타고난 약점("${marker}" 등)을 core 섹션 밖에서 ${weaknessOutside.length}번 다시 설명했어요. ` +
        `core에서 한 번만 설명하고, 다른 곳은 그 해 카드나 질문 상황 같은 다른 근거로 채워주세요.`
    );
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

  // 직업 이름: 한 문장에 2개 이상 나열 / 흐름·요약·실천 항목에 등장
  const careerTokens = [
    ...new Set(
      [cards.personality, cards.soul]
        .flatMap((id) => getCardById(id).careers)
        .flatMap((c) => c.split(/[·\/]/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    ),
  ];
  for (const sentence of sentences) {
    const found = careerTokens.filter((t) => sentence.includes(t));
    if (found.length >= 2) {
      issues.push(`한 문장에 어울리는 분야를 여러 개 나열했어요(${found.join(", ")}). 1개만 골라 이유와 함께 쓰거나, 직업 이름 대신 일의 성격으로 표현해주세요.`);
      break;
    }
  }
  const careerInFlow = [...flowSections.map((s) => s.body), ...summary, ...actions]
    .flatMap((t) => careerTokens.filter((c) => t.includes(c)));
  if (careerInFlow.length) {
    issues.push(`흐름 섹션·요약·실천 항목에 직업 이름("${careerInFlow[0]}")이 들어 있어요. 이 부분에서는 직업 이름을 빼고 일의 성격으로 표현해주세요.`);
  }

  // 콜드리딩: 과거 사건·감정을 넘겨짚는 문장
  for (const re of COLD_READING) {
    const hit = sentences.find((s) => re.test(s));
    if (hit) {
      const m = hit.match(re)!;
      issues.push(`"${m[0]}"처럼 내담자가 말하지 않은 과거 사건이나 감정을 넘겨짚는 표현이 있어요. "~한 일이 있었다면"처럼 조건형으로 바꾸거나 카드의 흐름 설명으로 바꿔주세요.`);
      break;
    }
  }

  // AI 글 습관 (줄표, 부정 후 뒤집기, 자기 강조)
  for (const { re, hint } of AI_STYLE_PATTERNS) {
    if (sentences.some((s) => re.test(s))) issues.push(hint);
  }

  // 자료를 읽어주는 투 ("~라고 하니")
  {
    const hit = sentences.find((s) => DATA_READING.test(s));
    if (hit) {
      const m = hit.match(DATA_READING)!;
      issues.push(`"${m[0]}"처럼 자료를 읽어주는 투의 표현이 있어요. "~라고 하니" 없이 카드의 뜻을 직접 서술형으로 바꿔주세요.`);
    }
  }

  // 질문 답변에서 사정 추측
  const questionText = sections.filter((s) => s.group === "question").map((s) => s.body).join("\n");
  for (const re of QUESTION_GUESSING) {
    const m = questionText.match(re);
    if (m) {
      issues.push(`질문 답변에 "${m[0]}"처럼 내담자의 사정을 추측하는 표현이 있어요. 질문 문장에 적힌 범위 안에서만 답해주세요.`);
      break;
    }
  }

  // 그림 묘사에 주어진 설명에 없는 동작·관계를 덧붙였는지
  const involved = [
    ...new Set([cards.personality, cards.soul, cards.lastYear, cards.thisYear, cards.nextYear]),
  ].map((id) => getCardById(id));
  const imageryText = involved.map((c) => c.imagery).join(" ");
  const involvedNames = new Set(involved.flatMap((c) => [c.nameKo, ...c.nameKo.split(" ")]));
  const imageryNouns = [
    ...new Set(
      imageryText
        .replace(/[,.]/g, " ")
        .split(/\s+/)
        .map((w) => w.replace(JOSA, ""))
        .filter(
          (w) =>
            w.length >= 2 &&
            !/[요다고며서아어이]$/.test(w) &&
            !IMAGERY_STOPWORDS.has(w) &&
            !involvedNames.has(w)
        )
    ),
  ];
  const inventedWords = IMAGERY_INVENTIONS.filter((w) => !imageryText.includes(w));
  for (const sentence of sentences) {
    const hits = imageryNouns.filter((n) => sentence.includes(n));
    // 그림 묘사 문장: 그림 속 사물 2개 이상, 또는 3글자 이상 고유한 사물(예: 스핑크스) 1개
    if (hits.length < 2 && !hits.some((n) => n.length >= 3)) continue;
    const word = inventedWords.find((w) => sentence.includes(w));
    if (word) {
      issues.push(`카드 그림을 묘사하는 문장에 그림 설명에 없는 "${word}" 표현이 있어요. 주어진 그림 설명에 있는 내용만 쓰고, 그림이 하지 않는 동작을 덧붙이지 마세요.`);
      break;
    }
  }

  // 생애 단계에 맞지 않는 사건
  const young =
    (extras.age !== undefined && extras.age <= 22) || /학생/.test(extras.occupation ?? "");
  if (young) {
    const m = fullText.match(ADULT_ONLY);
    if (m) {
      issues.push(`내담자가 20대 초반(또는 학생)인데 "${m[0]}" 같은 직장인의 사건이 들어 있어요. 이 생애 단계에 맞는 이야기로 바꿔주세요.`);
    }
  }

  const ignore = new Set([
    ...CARD_DATA.flatMap((c) => [c.nameKo, ...c.nameKo.split(" ")]),
    "기운", "시기", "카드", "올해", "내년", "작년", "내후년", "흐름", "그림",
    ...contextWords
      .flatMap((w) => w.split(/[\s,?!.]+/))
      .flatMap((w) => [w, w.replace(JOSA, "")])
      .filter((w) => w.length >= 2),
  ]);
  for (const phrase of findRepeatedPhrases(sections, ignore)) {
    issues.push(`"${phrase}" 같은 내용이 세 섹션 이상에서 거의 같은 말로 반복돼요. 한 곳(가장 알맞은 섹션)에서만 설명하고 나머지는 다른 근거로 바꿔주세요.`);
  }

  // 내후년 이후에 어떤 카드/기운이 "다시 찾아온다"는 예언
  if (/내후년[^.。\n]{0,40}(다시\s?찾아|돌아올|돌아오)/.test(fullText)) {
    issues.push("내후년 이후의 카드는 계산되지 않았는데 무언가가 다시 찾아온다고 예언하는 문장이 있어요. 빼거나 타고난 기질 이야기로 바꿔주세요.");
  }

  return issues;
}
