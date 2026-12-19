/**
 * 라이트 리포트(타로 상담 후기 보너스)의 구조·검사·기본 문장.
 *
 * 정식판과 달리 소제목 단위로 나뉜 구조화된 내용을 쓴다. 이 파일에는
 * - 카드 페이지에 고정으로 들어가는 역할 설명,
 * - AI가 보낸 JSON을 LiteReport로 바로잡는 함수,
 * - 라이트에 맞춘 검사기(findLiteIssues),
 * - AI를 못 쓸 때의 기본 문장(buildLiteFallback)
 * 이 있다. 계산 방식과 카드별 해석 데이터(cardData.ts)는 건드리지 않는다.
 */
import { CARD_DATA, getCardById } from "./cardData";
import type { AllCardsResult } from "./numerology";
import { findReportIssues } from "./reportValidator";
import type { IntakeInput, LiteReport, NarrativeSection } from "./types";

/** 수비학을 처음 접하는 사람도 이해하도록 카드 페이지에 고정으로 넣는 역할 설명 (한 문장씩) */
export const ROLE_PERSONALITY =
  "성격카드는 다른 사람에게 보이는 나의 모습과, 일을 대하는 기본 태도를 보여주는 카드예요.";
export const ROLE_SOUL =
  "영혼카드는 겉으로 잘 드러나지 않는 마음 깊은 곳의 바람과 동기를 보여주는 카드예요.";

/** 각 부분의 글자 수 범위 (공백 포함). 한 페이지에 들어가는 분량을 지키기 위한 값. */
export const LITE_LIMITS = {
  summaryLine: [14, 56],
  sameCardNote: [40, 110],
  strengths: [70, 170],
  cautions: [65, 150],
  environment: [55, 130],
  coreHighlight: [14, 56],
  note: [12, 56],
  theme: [70, 170],
  opportunity: [70, 170],
  choice: [70, 170],
  yearHighlight: [14, 56],
  action: [12, 56],
  closing: [20, 110],
} as const satisfies Record<string, readonly [number, number]>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string" && x.trim() !== "")
        .map((x) => x.trim())
        .slice(0, max)
    : [];

/** AI가 돌려준 JSON을 LiteReport로 바로잡는다. 꼭 필요한 글이 하나라도 비면 null. */
export function normalizeLite(raw: unknown): LiteReport | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const core = (r.core && typeof r.core === "object" ? r.core : {}) as Record<string, unknown>;
  const year = (r.year && typeof r.year === "object" ? r.year : {}) as Record<string, unknown>;

  const report: LiteReport = {
    summary: list(r.summary, 3),
    core: {
      sameCardNote: str(core.sameCardNote) || undefined,
      strengths: str(core.strengths),
      cautions: str(core.cautions),
      environment: str(core.environment),
      highlight: str(core.highlight),
    },
    year: {
      energyKeywords: list(year.energyKeywords, 3),
      cautionKeywords: list(year.cautionKeywords, 3),
      energyNote: str(year.energyNote),
      cautionNote: str(year.cautionNote),
      theme: str(year.theme),
      opportunity: str(year.opportunity),
      choice: str(year.choice),
      highlight: str(year.highlight),
    },
    actions: list(r.actions, 3),
    closing: str(r.closing),
  };

  const required = [
    report.core.strengths,
    report.core.cautions,
    report.core.environment,
    report.core.highlight,
    report.year.energyNote,
    report.year.cautionNote,
    report.year.theme,
    report.year.opportunity,
    report.year.choice,
    report.year.highlight,
    report.closing,
  ];
  if (required.some((t) => !t)) return null;
  if (report.summary.length !== 3 || report.actions.length !== 3) return null;
  return report;
}

/** 검사기·화면 호환용으로 core/flow 섹션 두 개로 합친다. */
export function liteCoreText(r: LiteReport): string {
  return [r.core.sameCardNote, r.core.strengths, r.core.cautions, r.core.environment, r.core.highlight]
    .filter(Boolean)
    .join(" ");
}
export function liteYearText(r: LiteReport): string {
  return [
    r.year.energyNote,
    r.year.cautionNote,
    r.year.theme,
    r.year.opportunity,
    r.year.choice,
    r.year.highlight,
  ].join(" ");
}
export function liteToSections(r: LiteReport): NarrativeSection[] {
  return [
    { heading: "성격과 영혼(타고난 나)", body: liteCoreText(r), group: "core" },
    { heading: "올해의 메시지", body: liteYearText(r), group: "flow" },
  ];
}

// ---------------------------------------------------------------------------
// 검사기
// ---------------------------------------------------------------------------

/** 상투적이거나 지나치게 구어적인 표현 (반복을 줄이기 위해 라이트에서는 쓰지 않는다) */
const STOCK_EXPRESSIONS = [
  "마음의 소리",
  "맞닿아",
  "든든한",
  "빛나",
  "빛이 나",
  "빛을 발",
  "하루 묵혀",
  "묵혀",
  "판을 짜",
  "판을 짠",
  "굴려",
  "굴리",
  "끌고 가",
  "소란",
  "한결같",
  "손잡이",
];

/** 지나치게 가벼운 구어체 */
const COLLOQUIAL = [/잖아요/, /거든요/, /랍니다/, /[ㅋㅎ]{2,}/, /이랑 /, /했죠[.?!]/];

/** 결과를 보장하거나 부정적인 사건을 확정하는 표현 */
const GUARANTEES = [
  /(반드시|틀림없이|100\s?%|무조건|꼭)[^.!?\n]{0,25}(될|좋아질|성공|이뤄|풀릴|생길|올)/,
  /(보장|장담)(해요|합니다|할게요|할 수)/,
  /(반드시|틀림없이|꼭|분명히)[^.!?\n]{0,25}(실패|이별|손해|손실|사고|병|다치|잃)/,
  /(실패|이별|손해|손실|사고|이혼|파산)[^.!?\n]{0,12}(하게 될|겪게 될|당하게 될)/,
];

/** 어느 리포트에나 습관처럼 붙는 일반적인 자기계발 조언 (카드 조합과 상관없이 쓰이는 문장) */
const GENERIC_ADVICE: [RegExp, string][] = [
  [/(큰|중요한)\s?(지출|결정|소비|선택)[^.!?\n]{0,14}(미루|하루|며칠|시간을\s?두|묵)/, "큰 결정·지출을 미루라는 조언"],
  [/(하루|며칠|이틀)\s?(정도\s?)?(시간을\s?)?(두|미루|쉬|지난)/, "하루·며칠 시간을 두라는 조언"],
  [/마음을\s?(돌아|들여다|살펴)/, "마음을 돌아보라는 조언"],
  [/우선순위/, "우선순위 정하기"],
  [/나만을\s?위한\s?시간|나를\s?위한\s?시간/, "나만을 위한 시간 갖기"],
  [/시간을\s?두고\s?(다시\s?)?(검토|확인|생각)/, "시간을 두고 다시 검토하기"],
  [/(충분히|푹)\s?(쉬|휴식)/, "충분히 쉬라는 조언"],
];

/** 카드 자료에 근거가 없으면 임의로 덧붙이지 않는 주제(건강·금전·생활) */
const OFF_TOPIC_WORDS = ["건강", "수면", "운동", "식사", "식단", "병원", "지출", "소비", "저축", "투자", "재정", "금전", "돈", "생활 습관", "생활습관"];

/** 라이트에는 올해카드만 있다 */
const OTHER_YEAR_CARDS = /(작년|내년|내후년)\s?(의\s?)?(카드|해)(?![가-힣])/;

/** 날짜·기간은 카드 페이지에 있으니 본문에서 되풀이하지 않는다 */
const DATE_IN_BODY = /\d{4}\s?[년.]\s?\d{1,2}|\d{1,2}월\s?\d{1,2}일/;

/** 역할 설명은 카드 페이지에 고정 문장이 있으니 본문에서 다시 설명하지 않는다 */
const ROLE_REDEFINED = /(성격카드|영혼카드)(는|란|가)[^.!?\n]{0,36}(보여주는|나타내는|뜻하는|의미하는)\s?카드/;

const JOSA_END = /(으로|에서|에게|에는|이며|이고|처럼|까지|부터|이|가|을|를|은|는|의|에|와|과|로|도|만)$/;

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+|\n/).filter((s) => s.trim());
}

function inRange(text: string, [min, max]: readonly [number, number]): boolean {
  return text.length >= min && text.length <= max;
}

/**
 * 라이트 리포트의 문제를 찾는다. 비어 있으면 통과.
 * 각 항목은 AI에게 그대로 되돌려 줄 수 있는 지적 문장이다.
 */
export function findLiteIssues(
  report: LiteReport,
  input: IntakeInput,
  cards: AllCardsResult
): string[] {
  const issues: string[] = [];
  const sameCard = cards.personality === cards.soul;
  const yearCard = getCardById(cards.thisYear);

  // 1) 분량·형식
  const lengthChecks: [string, string, readonly [number, number]][] = [
    ["성격 분석의 타고난 강점", report.core.strengths, LITE_LIMITS.strengths],
    ["성격 분석의 주의해야 할 성향", report.core.cautions, LITE_LIMITS.cautions],
    ["성격 분석의 강점을 발휘하기 좋은 환경", report.core.environment, LITE_LIMITS.environment],
    ["성격 페이지 핵심 문장", report.core.highlight, LITE_LIMITS.coreHighlight],
    ["활용할 에너지 설명", report.year.energyNote, LITE_LIMITS.note],
    ["주의할 부분 설명", report.year.cautionNote, LITE_LIMITS.note],
    ["올해의 핵심 주제", report.year.theme, LITE_LIMITS.theme],
    ["활용하면 좋은 기회", report.year.opportunity, LITE_LIMITS.opportunity],
    ["주의해야 할 선택", report.year.choice, LITE_LIMITS.choice],
    ["올해 메시지 핵심 문장", report.year.highlight, LITE_LIMITS.yearHighlight],
    ["마무리 글", report.closing, LITE_LIMITS.closing],
  ];
  if (report.core.sameCardNote) {
    lengthChecks.push(["두 카드가 같을 때의 해석", report.core.sameCardNote, LITE_LIMITS.sameCardNote]);
  }
  report.summary.forEach((s, i) => lengthChecks.push([`3줄 요약 ${i + 1}번`, s, LITE_LIMITS.summaryLine]));
  report.actions.forEach((s, i) => lengthChecks.push([`실천 사항 ${i + 1}번`, s, LITE_LIMITS.action]));
  for (const [label, text, range] of lengthChecks) {
    if (!inRange(text, range)) {
      issues.push(`${label}이(가) ${text.length}자예요. ${range[0]}~${range[1]}자로 맞춰주세요. (한 페이지에 들어가야 해요.)`);
    }
  }
  for (const [label, text] of [
    ["성격 페이지 핵심 문장", report.core.highlight],
    ["올해 메시지 핵심 문장", report.year.highlight],
  ] as const) {
    if (splitSentences(text).length > 1) issues.push(`${label}은 한 문장이어야 해요.`);
  }

  // 2) 같은 카드 해석은 두 카드가 같을 때만
  if (sameCard && !report.core.sameCardNote) {
    issues.push("성격카드와 영혼카드가 같은 카드인데 두 카드가 같다는 것의 해석(sameCardNote)이 없어요. 1~2문장으로 써주세요.");
  }
  if (!sameCard && report.core.sameCardNote) {
    issues.push("성격카드와 영혼카드가 서로 다른 카드인데 sameCardNote를 썼어요. 비워주세요.");
  }
  const coreText = liteCoreText(report);
  if (!sameCard && /(성격카드와 영혼카드|두 카드)[^.!?\n]{0,14}(같|모두|동일)/.test(coreText)) {
    issues.push("두 카드가 다른데 '같은 카드'라는 취지로 썼어요. 서로 다른 카드로 서술해주세요.");
  }

  // 3) 올해카드 키워드 나누기: 카드의 키워드 3개를 빠짐없이, 겹치지 않게 두 쪽에 나눠 담는다
  const expected = [...yearCard.keywords].sort().join("|");
  const given = [...report.year.energyKeywords, ...report.year.cautionKeywords].sort().join("|");
  if (expected !== given || report.year.energyKeywords.length === 0 || report.year.cautionKeywords.length === 0) {
    issues.push(
      `올해카드 키워드는 "${yearCard.keywords.join(", ")}" 세 개를 한 개도 빼거나 바꾸지 말고 ` +
        "energyKeywords와 cautionKeywords에 나눠 담아주세요. 두 쪽 모두 최소 1개는 있어야 하고 서로 겹치면 안 돼요."
    );
  }

  // 4) 정식판 검사기를 합친 글에 적용 (금지 표현, 반복, 사실 오류, 콜드리딩, AI투 등)
  const contextWords = [input.name, input.occupation ?? ""];
  issues.push(
    ...findReportIssues(liteToSections(report), report.closing, cards, contextWords, {
      summary: report.summary,
      actions: report.actions,
      age: input.age,
      occupation: input.occupation,
    })
  );

  const bodyPieces = [coreText, liteYearText(report), report.closing, ...report.summary, ...report.actions];
  const allText = bodyPieces.join("\n");
  const sentences = splitSentences(allText);

  // 5) 표현: 상투어, 구어체, 보장·확정
  for (const phrase of STOCK_EXPRESSIONS) {
    if (allText.includes(phrase)) {
      issues.push(`"${phrase}" 같은 상투적이거나 지나치게 구어적인 표현이 있어요. 구체적이고 담백한 말로 바꿔주세요.`);
    }
  }
  for (const re of COLLOQUIAL) {
    const m = allText.match(re);
    if (m) issues.push(`"${m[0].trim()}"처럼 지나치게 가벼운 말투가 있어요. 차분한 해요체로 바꿔주세요.`);
  }
  for (const re of GUARANTEES) {
    const hit = sentences.find((s) => re.test(s));
    if (hit) {
      issues.push(
        `"${hit.slice(0, 30)}…"처럼 결과를 보장하거나 안 좋은 일을 확정하는 문장이 있어요. "~할 수 있어요", "~한 흐름이에요"처럼 가능성과 흐름으로 바꿔주세요.`
      );
      break;
    }
  }
  const formal = sentences.filter((s) => /(습니다|입니다)[.!]?$/.test(s.trim())).length;
  if (formal >= 3) issues.push("합쇼체(~습니다)와 해요체가 섞여 있어요. 해요체로 통일해주세요.");

  // 6) 중복·범위: 날짜, 다른 해의 카드, 역할 설명
  if (DATE_IN_BODY.test(allText)) {
    issues.push("본문에 날짜나 기간이 들어 있어요. 올해카드의 기간은 카드 페이지에 있으니 본문에서는 빼주세요.");
  }
  if (OTHER_YEAR_CARDS.test(allText)) {
    issues.push("작년·내년 카드를 언급했어요. 이 리포트는 성격카드, 영혼카드, 올해카드만 다뤄요.");
  }
  if (ROLE_REDEFINED.test(allText)) {
    issues.push("성격카드·영혼카드가 무엇인지 다시 설명하고 있어요. 그 설명은 카드 페이지에 이미 있으니 해석만 써주세요.");
  }

  // 7) 카드 그림 묘사는 카드 이미지 페이지에만
  const involved = [...new Set([cards.personality, cards.soul, cards.thisYear])].map((id) => getCardById(id));
  const involvedNames = new Set(involved.flatMap((c) => [c.nameKo, ...c.nameKo.split(" ")]));
  const imageryNouns = [
    ...new Set(
      involved
        .map((c) => c.imagery)
        .join(" ")
        .replace(/[,.]/g, " ")
        .split(/\s+/)
        .map((w) => w.replace(JOSA_END, ""))
        .filter(
          (w) =>
            w.length >= 2 &&
            !/[요다고며서아어이]$/.test(w) &&
            !["아래", "뒤로", "앞에", "위에", "머리", "가진", "입은", "있는", "모습", "다른", "함께"].includes(w) &&
            !involvedNames.has(w)
        )
    ),
  ];
  const imagerySentence = sentences.find((s) => {
    const hits = imageryNouns.filter((n) => s.includes(n));
    return hits.length >= 2 || hits.some((n) => n.length >= 3);
  });
  if (imagerySentence) {
    issues.push(
      `"${imagerySentence.slice(0, 30)}…"처럼 카드 그림을 묘사하는 문장이 있어요. 그림 설명은 카드 이미지 페이지에만 있고, 해석 글에서는 그림을 다시 묘사하지 말고 카드가 뜻하는 성향과 흐름만 써주세요.`
    );
  }

  // 8) 내담자가 알려주지 않은 직업을 만들어내지 않는다 (카드 자료의 직업 이름이 그대로 나오는 경우)
  const careerTokens = [
    ...new Set(
      [cards.personality, cards.soul, cards.thisYear]
        .flatMap((id) => getCardById(id).careers)
        .flatMap((c) => c.split(/[·\/]/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 3)
    ),
  ];
  const occupation = input.occupation ?? "";
  const careerHit = careerTokens.find((t) => allText.includes(t) && !occupation.includes(t));
  if (careerHit) {
    issues.push(
      `내담자가 알려주지 않은 직업·분야 이름("${careerHit}")이 나와요. 직업 이름 대신 "혼자 집중할 수 있는 환경"처럼 일하는 환경의 성격으로 써주세요.`
    );
  }

  // 8-2) 카드와 상관없는 일반 조언·주제 (건강, 금전, 생활 조언은 카드 자료에 있을 때만)
  for (const [re, label] of GENERIC_ADVICE) {
    if (re.test(allText)) {
      issues.push(`"${label}"은 어느 리포트에나 붙는 일반적인 조언이에요. 이 카드 조합에서만 나올 수 있는 구체적인 행동이나 상황으로 바꿔주세요.`);
    }
  }
  const cardText = [cards.personality, cards.soul, cards.thisYear]
    .map((id) => {
      const c = getCardById(id);
      return [c.keywords.join(" "), c.traits.join(" "), c.advice, c.yearCardTheme.title, c.yearCardTheme.keyPoints.join(" ")].join(" ");
    })
    .join(" ");
  const offTopic = OFF_TOPIC_WORDS.find((w) => allText.includes(w) && !cardText.includes(w) && !input.questions.join(" ").includes(w));
  if (offTopic) {
    issues.push(`"${offTopic}" 이야기는 이 카드들의 의미에서 나온 내용이 아니에요. 카드와 직접 관련 없는 건강·금전·생활 조언은 빼주세요.`);
  }

  // 9) 실천 사항: 서로 다르고, 카드 조언 문장을 그대로 베끼지 않는다
  const advicePool = [cards.personality, cards.soul, cards.thisYear].map((id) => getCardById(id).advice);
  if (new Set(report.actions).size < report.actions.length) {
    issues.push("실천 사항에 같은 항목이 있어요. 서로 다른 세 가지 행동으로 써주세요.");
  }
  if (report.actions.some((a) => advicePool.some((adv) => adv.includes(a) || a.includes(adv)))) {
    issues.push("실천 사항이 카드 조언 문장을 그대로 옮긴 것 같아요. 성격카드와 올해카드의 조합에 맞는 구체적 행동으로 다시 써주세요.");
  }

  return [...new Set(issues)];
}

// ---------------------------------------------------------------------------
// 기본 문장 (AI를 쓰지 못할 때)
// ---------------------------------------------------------------------------

function hasBatchim(word: string): boolean {
  const code = word.trim().slice(-1).charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}
const copula = (w: string) => `${w}${hasBatchim(w) ? "이에요" : "예요"}`;

/** AI를 쓰지 못할 때 카드 자료만으로 채우는 라이트 리포트. AI 글만큼 매끄럽지는 않다. */
export function buildLiteFallback(_input: IntakeInput, cards: AllCardsResult): LiteReport {
  const personality = getCardById(cards.personality);
  const soul = getCardById(cards.soul);
  const year = getCardById(cards.thisYear);
  const sameCard = cards.personality === cards.soul;
  const points = year.yearCardTheme.keyPoints;
  const sentence = (t: string) => (/[.!?요]$/.test(t) ? t : `${copula(t)}.`);

  const strengths = [...personality.traits.slice(0, 3)].map((t) => sentence(t)).join(" ");
  const soulLine = sameCard
    ? ""
    : ` 마음 깊은 곳에서는 ${soul.traits.slice(0, 2).join(", ")} 같은 면이 함께 움직여요.`;

  return {
    summary: [
      `타고난 기질은 ${personality.keywords.join(", ")} 쪽에 가까워요.`,
      `올해는 ${year.yearCardTheme.title}.`,
      `${year.advice}`,
    ],
    core: {
      sameCardNote: sameCard
        ? "겉으로 보이는 모습과 마음 깊은 곳의 바람이 같은 카드로 나왔어요. 겉과 속이 비슷한 방향을 향하는 편이에요."
        : undefined,
      strengths: (strengths + soulLine).trim(),
      cautions: `이 기질은 한 방향으로 치우치기 쉬운 면이 있어요. ${personality.advice}`,
      environment: `${personality.traits[0]}을(를) 살릴 수 있도록 역할과 목표가 분명한 환경에서 힘을 내기 쉬워요.`,
      highlight: personality.advice,
    },
    year: {
      energyKeywords: [...year.keywords],
      cautionKeywords: [],
      energyNote: points[0] ?? year.yearCardTheme.title,
      cautionNote: points[points.length - 1] ?? year.advice,
      theme: `올해는 ${year.yearCardTheme.title}. ${points[0] ?? ""}`.trim(),
      opportunity: points[1] ?? year.advice,
      choice: points[2] ?? year.advice,
      highlight: year.advice,
    },
    actions: points.slice(0, 3).length === 3 ? points.slice(0, 3) : [year.advice, personality.advice, soul.advice],
    closing: "오늘 이야기가 올해를 보내는 데 참고가 되기를 바라요.",
  };
}

/** 카드 데이터 전체에서 라이트가 요구하는 키워드 수(3개)가 지켜지는지 확인하는 테스트용 보조 */
export function allCardsHaveThreeKeywords(): boolean {
  return CARD_DATA.every((c) => c.keywords.length === 3);
}
