/**
 * 라이트 리포트(타로 상담 후기 보너스) — 구조, 검사, 부분 수정, 기본 문장, 계산 검증.
 *
 * 역할 나누기
 * - 프로그램이 정하는 것: 카드 번호·계산, 생일 기준 기간, 카드 이름·이미지·키워드,
 *   카드 그림 설명(cardData.imagery)과 상징 해설(cardSymbols), 역할 설명 문장, 페이지 구성.
 * - AI가 쓰는 것: 이 파일의 LiteReport 필드(관계 해석, 행동 패턴, 조합 해석, 실천 사항, 마무리).
 *
 * 계산 방식(numerology.ts)과 강의자료 기반 카드 데이터(cardData.ts)는 건드리지 않는다.
 */
import { CARD_DATA, getCardById } from "./cardData";
import { computeAllCards, type AllCardsResult } from "./numerology";
import { personalYearPeriod } from "./prompt";
import { findReportIssues } from "./reportValidator";
import type { ConsultInfo, IntakeInput, LiteReport, NarrativeSection } from "./types";

// ---------------------------------------------------------------------------
// 고정 문장 (프로그램)
// ---------------------------------------------------------------------------

/** 카드 페이지에 고정으로 넣는 역할 설명. 의뢰서의 정의를 따랐다(강의자료 원문과 대조 필요). */
export const ROLE_PERSONALITY = "다른 사람에게 어떤 모습으로 보이고 일에 어떻게 접근하는지 살펴봐요.";
export const ROLE_SOUL = "나를 움직이는 동기와 내가 소중히 여기는 가치를 살펴봐요.";

/** 표지 안내 문구 */
export const LITE_COVER_NOTE =
  "수비학 타로는 객관적인 심리검사나 확정적인 미래 예측이 아니에요. 생년월일의 숫자와 카드의 상징으로 나를 돌아보는 해석이에요.";

/** 마지막 쪽 후기 감사 인사 */
export const LITE_THANKS =
  "후기를 남겨 주셔서 고맙습니다. 오늘 나눈 이야기를 천천히 돌아보실 수 있도록 이 리포트를 준비했어요.";

/** 상담 주제 선택지 */
export const CONSULT_TOPICS = [
  "연애",
  "재회",
  "결혼",
  "인간관계",
  "직업 및 이직",
  "학업 및 진로",
  "금전",
  "가족관계",
  "자기 이해",
] as const;

// ---------------------------------------------------------------------------
// 필드와 분량
// ---------------------------------------------------------------------------

/** 필드별 글자 수 범위(공백 포함). 모바일에서 읽을 수 있는 글자 크기로 각 쪽에 들어가도록 정한 값. */
export const LITE_LIMITS = {
  summary: [18, 62],
  relation: [90, 150],
  "core.highlight": [16, 56],
  "core.mindset": [80, 125],
  "core.strengthChain": [100, 160],
  "core.relationships": [80, 125],
  "core.environment": [45, 90],
  "year.theme": [70, 130],
  "year.energyNote": [25, 70],
  "year.excessNote": [25, 70],
  "combo.highlight": [16, 56],
  "combo.work": [120, 220],
  "combo.money": [120, 220],
  "combo.relationships": [120, 220],
  "combo.inner": [120, 220],
  "combo.consultNote": [100, 220],
  actions: [15, 64],
  closing: [50, 120],
} as const satisfies Record<string, readonly [number, number]>;

export const FIELD_LABELS: Record<string, string> = {
  "summary.0": "한눈에 보기 ① 나의 타고난 힘",
  "summary.1": "한눈에 보기 ② 반복하기 쉬운 행동 패턴",
  "summary.2": "한눈에 보기 ③ 올해의 핵심 메시지",
  relation: "두 카드의 관계",
  "core.highlight": "기질 페이지 핵심 문장",
  "core.mindset": "생각하는 방식과 원동력",
  "core.strengthChain": "강점이 지나칠 때",
  "core.relationships": "관계와 갈등에서",
  "core.environment": "힘이 나는 환경",
  "year.theme": "올해의 핵심 테마",
  "year.energyTraits": "활용할 에너지(짧은 이름)",
  "year.energyNote": "활용할 에너지 설명",
  "year.excessTraits": "지나칠 때 주의할 점(짧은 이름)",
  "year.excessNote": "지나칠 때 주의할 점 설명",
  "combo.highlight": "조합 페이지 핵심 문장",
  "combo.work": "일과 성장",
  "combo.money": "금전과 선택",
  "combo.relationships": "인간관계와 연애",
  "combo.inner": "나 자신과 내면의 변화",
  "combo.consultNote": "오늘의 고민과 연결해 보면",
  "actions.0": "실천 1",
  "actions.1": "실천 2",
  "actions.2": "실천 3",
  closing: "마무리 메시지",
};

const LIST_FIELDS = ["year.energyTraits", "year.excessTraits"];
const TEXT_FIELDS = Object.keys(FIELD_LABELS).filter((f) => !LIST_FIELDS.includes(f));

export type LiteIssue = { field?: string; message: string };

export function getField(r: LiteReport, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), r);
}

function setField(r: LiteReport, path: string, value: unknown) {
  const keys = path.split(".");
  let o = r as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
  o[keys[keys.length - 1]] = value;
}

/** 상담 정보가 하나라도 입력됐는지 */
export function hasConsult(c?: ConsultInfo): boolean {
  return !!c && [c.topic, c.concern, c.message].some((v) => !!v?.trim());
}

// ---------------------------------------------------------------------------
// 정규화·병합
// ---------------------------------------------------------------------------

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string" && x.trim() !== "")
        .map((x) => x.trim())
        .slice(0, max)
    : [];
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** AI가 돌려준 JSON을 LiteReport로 바로잡는다. 꼭 필요한 글이 하나라도 비면 null. */
export function normalizeLite(raw: unknown): LiteReport | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const core = obj(r.core);
  const year = obj(r.year);
  const combo = obj(r.combo);
  const report: LiteReport = {
    summary: list(r.summary, 3),
    relation: str(r.relation),
    core: {
      highlight: str(core.highlight),
      mindset: str(core.mindset),
      strengthChain: str(core.strengthChain),
      relationships: str(core.relationships),
      environment: str(core.environment),
    },
    year: {
      theme: str(year.theme),
      energyTraits: list(year.energyTraits, 2),
      energyNote: str(year.energyNote),
      excessTraits: list(year.excessTraits, 2),
      excessNote: str(year.excessNote),
    },
    combo: {
      highlight: str(combo.highlight),
      work: str(combo.work),
      money: str(combo.money),
      relationships: str(combo.relationships),
      inner: str(combo.inner),
      consultNote: str(combo.consultNote) || undefined,
    },
    actions: list(r.actions, 3),
    closing: str(r.closing),
  };
  const required = TEXT_FIELDS.filter((f) => f !== "combo.consultNote" && !/^(summary|actions)\./.test(f));
  if (required.some((f) => !getField(report, f))) return null;
  if (report.summary.length !== 3 || report.actions.length !== 3 || report.year.excessTraits.length === 0 || report.year.energyTraits.length === 0) return null;
  return report;
}

/**
 * 부분 수정 결과를 합친다. AI가 {"fields": {"core.mindset": "..."}} 형태로 고친 항목만 보내면
 * 그 항목만 바꾸고, 전체 리포트를 다시 보냈으면 전체를 받아들인다.
 */
export function applyLitePatch(base: LiteReport, raw: unknown): LiteReport | null {
  const whole = normalizeLite(raw);
  if (whole) return whole;
  const fields = obj(obj(raw).fields ?? raw);
  const next: LiteReport = structuredClone(base);
  let changed = 0;
  for (const [path, value] of Object.entries(fields)) {
    if (!(path in FIELD_LABELS)) continue;
    if (LIST_FIELDS.includes(path)) {
      const v = list(value, 2);
      if (v.length) {
        setField(next, path, v);
        changed++;
      }
    } else if (typeof value === "string" && (value.trim() || path === "combo.consultNote")) {
      setField(next, path, value.trim() || undefined);
      changed++;
    }
  }
  return changed ? next : null;
}

/** 검사기·화면 호환용 섹션 (쪽 단위로 나눠 반복 검사가 쪽 사이에서도 작동하게 한다) */
export function liteToSections(r: LiteReport): NarrativeSection[] {
  return [
    { heading: "두 카드의 관계", body: r.relation, group: "core" },
    {
      heading: "타고난 기질과 행동 패턴",
      body: [r.core.highlight, r.core.mindset, r.core.strengthChain, r.core.relationships, r.core.environment].join(" "),
      group: "core",
    },
    { heading: "올해의 카드", body: [r.year.theme, r.year.energyNote, r.year.excessNote].join(" "), group: "flow" },
    { heading: "일과 성장 · 금전과 선택", body: [r.combo.highlight, r.combo.work, r.combo.money].join(" "), group: "flow" },
    {
      heading: "인간관계와 연애 · 나 자신과 내면의 변화",
      body: [r.combo.relationships, r.combo.inner, r.combo.consultNote ?? ""].join(" ").trim(),
      group: "flow",
    },
  ];
}

// ---------------------------------------------------------------------------
// 검사기
// ---------------------------------------------------------------------------

/** 의미 없이 반복되기 쉬운 상투 표현과 어색한 구어 */
const STOCK_EXPRESSIONS = [
  "마음의 소리",
  "삶의 나침반",
  "나침반이 되어",
  "내면에서 빛나",
  "가능성의 문",
  "문이 열려",
  "든든한 바탕",
  "든든한",
  "자신의 방향을 찾아",
  "마음의 흐름",
  "좋은 결과로 이어질",
  "응원하겠습니다",
  "응원할게요",
  "맞닿아",
  "빛나",
  "빛을 발",
  "묵혀",
  "판을 짜",
  "판을 짠",
  "굴려",
  "굴리",
  "끌고 가",
  "소란",
  "한결같",
];

/**
 * 번역문·보고서처럼 딱딱하거나 어색한 표현 (실제 생성본에서 나온 예).
 * 문체 검사는 이 표 하나로 모은다(희정님 v3.1의 추가 패턴 포함). 카드가 같다는 설명처럼 정상적인 해석 문장은 막지 않도록
 * 문제가 된 구절만 정확히 잡는다. 둘째 값은 AI에게 보여 주는 바꾸기 예시.
 */
const STIFF_PHRASES: [RegExp, string][] = [
  [/살아나는 편/, "\"~이 살아나는 편이에요\" → \"~할 때 능력이 잘 드러나요\""],
  [/쥐고|움켜/, "\"일을 쥐고\" → \"일을 맡고\""],
  [/얹히|얹혀|얹으/, "\"새 일이 얹히면\" → \"새 일이 더해지면\""],
  [/올라오기 쉬|올라오는 편/, "\"조급함이 올라오기 쉬워요\" → \"마음이 급해지기 쉬워요\""],
  [/현장형|실무형|관계형|성장형/, "\"현장형 환경\" → \"직접 움직이며 일할 수 있는 환경\""],
  [/시비 (?:판정|가르기)|시비를 가/, "\"성급한 시비 판정\" → \"옳고 그름을 서둘러 가리는 것\""],
  [/끼우면|끼워 넣|끼워 두/, "\"사전 점검을 한 번 끼우면\" → \"시작하기 전에 한 번 더 살펴보면\""],
  [/요구가 담겨|요구하는 (해|흐름|시기)|요구(하고|해요|합니다|한다)/, "\"카드의 흐름에는 요구가 담겨 있어요\" → \"올해는 ~하기 좋은 흐름이에요\""],
  [/사전 점검|사후 점검/, "\"사전 점검\" → \"시작하기 전에 살펴보기\""],
  [/힘이 나는 편/, "\"~할 때 힘이 나는 편이에요\" → \"~할 때 능력이 잘 드러나요\""],
  [/같은 방향(에서|으로) 강조/, "\"같은 방향에서 강조돼요\" → \"겉과 속에서 함께 나타나기 쉬워요\""],
  [/행동이 먼저 움직/, "\"행동이 먼저 움직여요\" → \"생각보다 행동이 앞서요\""],
  [/힘이 (?:덜 )?나뉘/, "\"힘이 나뉘어요\" → \"하나하나에 쏟을 시간이 줄어요\""],
  [/(?:더 )?단단한 방향으로 쓰/, "\"단단한 방향으로 쓰여요\" → \"~하는 데 도움이 돼요\""],
  [/선택의 재료/, "\"선택의 재료가 돼요\" → \"결정할 때 참고가 돼요\""],
  [/보는 연습이 과제|연습이 (올해의 )?과제/, "\"~을 보는 연습이 과제예요\" → \"올해는 ~해 보면 좋아요\""],
  [/전차의 결을 닮/, "\"전차의 결을 닮은 속도\" → \"전차처럼 앞으로 나아가는 힘\""],
  [/속도가 자연스럽게 느껴/, "\"속도가 자연스럽게 느껴져요\" → \"빠르게 움직이는 것이 편해요\""],
  [/조화를 맞추는 힘/, "\"조화를 맞추는 힘\" → \"서로 다른 입장을 조율하는 힘\""],
];

/** 생활을 지나치게 제한하는 지시형 표현. "~할 때에만"처럼 조건을 설명하는 문장은 지시가 아니므로 제외한다 */
const DIRECTIVE = /반드시|(?:뒤|후)에만|해야 (?:해요|합니다|한다|돼요)|하지 마세요|절대(?!적)/;
/** 실천 사항에서 순서·범위를 강제하는 표현(희정님 v3.1) */
const ACTION_FORCED = /조건 부분만|서명 전에.{0,15}만 따로 소리 내어/;
/** 마무리에서 되풀이하지 않을 주의·교정 표현. "확인"·"경계"는 일반 단어라 제외한다 */
const CLOSING_CAUTION = /주의|조심|점검|피하|않도록|지나치/;

/** 고치라는 말(행동 교정 지침)이 리포트 전체에서 너무 많으면 질책처럼 읽힌다 */
const CORRECTIVE = /점검|확인|주의|살펴/g;
const CORRECTIVE_MAX = 6;

/** 생활 영역마다 되풀이되기 쉬운 조언 주제 */
const REPEAT_TOPICS: [RegExp, string][] = [
  [/계약|서류/, "계약·서류"],
  [/지출|비용|소비/, "지출·비용"],
  [/점검|확인/, "점검·확인"],
  [/성급|서두르|서둘러/, "서두르지 않기"],
];

/** 관계 해석을 일반론으로 끝내는 표현 */
const GENERIC_RELATION = /이야기를\s?(끝까지|잘|충분히)\s?듣|성급하게 판단하지|섣불리 판단|경청/;

const COLLOQUIAL = [/잖아요/, /거든요/, /랍니다/, /[ㅋㅎ]{2,}/, /했죠[.?!]/];

/** 결과를 보장하거나, 사건·질병·관계 결과를 확정하는 표현 */
const CERTAINTY: [RegExp, string][] = [
  [/(반드시|틀림없이|100\s?%|무조건|꼭)[^.!?\n]{0,25}(될|좋아질|성공|이뤄|이루어|풀릴|생길|올 거|만나)/, "결과를 보장하는 표현"],
  [/(보장|장담)(해요|합니다|할게요|할 수)/, "결과를 보장하는 표현"],
  [/걱정할 필요(가)? 없/, "근거 없는 안심"],
  [/(재회|결혼|승진|취업|합격|이직|연애|만남|성사)[^.!?\n]{0,15}(하게 될 거|할 거예요|될 거예요|이루어질 거|성공할 거|가능할 거예요)/, "관계·진로의 결과를 확정하는 표현"],
  [/(사고|질병|병에|병이|이별|파산|손실|실패|이혼)[^.!?\n]{0,15}(생길 거|일어날 거|겪게 될|찾아올 거|하게 될 거|당하게)/, "나쁜 사건을 예고하는 표현"],
  [/(반드시|틀림없이|분명히)[^.!?\n]{0,15}(실패|이별|손해|사고|다치|잃)/, "나쁜 사건을 예고하는 표현"],
  [/당신은|그대는/, "단정하는 2인칭 표현"],
  [/(틀림없이|분명히)\s?[^.!?\n]{0,12}(사람|성격)이에요/, "성격을 단정하는 표현"],
];

/** 어느 리포트에나 습관처럼 붙는 일반적인 자기계발 조언 */
const GENERIC_ADVICE: [RegExp, string][] = [
  [/(큰|중요한)\s?(지출|결정|소비|선택)[^.!?\n]{0,14}(미루|하루|며칠|시간을\s?두|묵)/, "큰 결정·지출을 미루라는 조언"],
  [/(하루|며칠|이틀)\s?(정도\s?)?(시간을\s?)?(두고|미루|쉬어|지난 뒤)/, "하루·며칠 시간을 두라는 조언"],
  [/마음을\s?(돌아|들여다|살펴)/, "마음을 돌아보라는 조언"],
  [/우선순위/, "우선순위 정하기"],
  [/나만을\s?위한\s?시간|나를\s?위한\s?시간/, "나를 위한 시간 갖기"],
  [/(충분히|푹)\s?(쉬|휴식)/, "충분히 쉬라는 조언"],
  [/감사\s?일기|명상(을|하)/, "감사 일기·명상 같은 일반 습관"],
];

/** 카드 자료나 상담 내용에 근거가 없으면 덧붙이지 않는 주제 */
const HEALTH_WORDS = ["건강", "수면", "운동", "식사", "식단", "병원", "피로", "질병", "안전사고", "해로운 습관", "몸 관리", "신체", "컨디션", "휴식"];
const BODY_WORD = /(?<![가-힣])몸(과|을|이|의|도|은)?(?![가-힣])/;
const MONEY_WORDS = ["지출", "소비", "저축", "투자", "재정", "금전", "돈", "계약", "대출"];

/** 두 글자 직업 이름 중 일상어와 겹치지 않는 것만 검사한다(상담·돌봄·교육·기획 같은 말은 제외) */
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const JOB_NOUNS_2 = ["강사", "작가", "기자", "법관", "교사", "코치", "감독", "군인", "경찰", "경호", "심판"];

const OTHER_YEAR_CARDS = /(작년|내년|내후년)\s?(의\s?)?(카드|해)(?![가-힣])/;
const DATE_IN_BODY = /\d{4}\s?[년.]\s?\d{1,2}|\d{1,2}월\s?\d{1,2}일/;
const ROLE_REDEFINED = /(성격카드|영혼카드)(는|란)[^.!?\n]{0,30}(보여주는|나타내는|뜻하는|의미하는)\s?카드/;
const FAKE_CONSULT = /상담(에서|때|중에|하면서)|나눈 이야기|말씀하신|이야기하신/;
const JOSA_END = /(으로|에서|에게|에는|이며|이고|처럼|까지|부터|이|가|을|를|은|는|의|에|와|과|로|도|만)$/;

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+|\n/).filter((s) => s.trim());
}

function allTextFields(r: LiteReport): [string, string][] {
  return TEXT_FIELDS.map((f) => [f, getField(r, f)] as [string, unknown]).filter(
    (x): x is [string, string] => typeof x[1] === "string" && x[1] !== ""
  );
}

/** 지적 문장 속 따옴표 안의 글이 어느 필드에 있는지 찾는다 */
function locate(r: LiteReport, message: string): string | undefined {
  const quoted = [...message.matchAll(/"([^"]{4,})"/g)].map((m) => m[1].replace(/…$/, ""));
  for (const q of quoted) {
    const hit = allTextFields(r).find(([, t]) => t.includes(q));
    if (hit) return hit[0];
  }
  return undefined;
}

/**
 * 라이트 리포트의 문제를 찾는다. 비어 있으면 통과.
 * field가 있으면 그 항목만 고치면 되는 문제이고, 없으면 여러 항목에 걸친 문제다.
 */
export function findLiteIssues(report: LiteReport, input: IntakeInput, cards: AllCardsResult): LiteIssue[] {
  const issues: LiteIssue[] = [];
  const add = (message: string, field?: string) => issues.push({ field, message });
  const sameCard = cards.personality === cards.soul;
  const consult = hasConsult(input.consult);
  const consultText = [input.consult?.topic, input.consult?.concern, input.consult?.message].filter(Boolean).join(" ");
  const fields = allTextFields(report);
  const allText = fields.map(([, t]) => t).join("\n");
  const P = getCardById(cards.personality);
  const S = getCardById(cards.soul);
  const Y = getCardById(cards.thisYear);
  const involved = [...new Map([P, S, Y].map((c) => [c.id, c])).values()];

  // 라이트 문체 검수. 직접 치환하지 않고 기존 부분 교정 경로로 보낸다(고칠 항목만 다시 쓰게 한다).
  for (const [re, hint] of STIFF_PHRASES) {
    const hit = fields.find(([, t]) => re.test(t));
    if (hit) add(`어색한 표현 "${hit[1].match(re)![0]}"이 있어요. 누가 어떤 행동을 하는지 쉬운 말로, 상담사가 말하듯 자연스럽게 바꿔주세요(예: ${hint}).`, hit[0]);
  }
  for (const [field, value] of fields) {
    if (field.startsWith("actions.") && ACTION_FORCED.test(value))
      add("순서를 강제하거나 일부만 확인하도록 하지 말고 스스로 선택할 수 있는 행동을 제안하세요.", field);
  }

  // 1) 분량
  for (const [f, t] of fields) {
    const key = f.replace(/\.\d$/, "") as keyof typeof LITE_LIMITS;
    const range = LITE_LIMITS[key];
    if (range && (t.length < range[0] || t.length > range[1])) {
      add(`${FIELD_LABELS[f]}이(가) ${t.length}자예요. ${range[0]}~${range[1]}자로 맞춰주세요.`, f);
    }
  }
  for (const f of ["core.highlight", "combo.highlight"]) {
    if (splitSentences(String(getField(report, f))).length > 1) add(`${FIELD_LABELS[f]}은 한 문장이어야 해요.`, f);
  }
  if (consult && !report.combo.consultNote) {
    add("상담 정보가 입력됐는데 상담에서 나눈 고민과 카드의 관점(combo.consultNote)이 비어 있어요. 써주세요.", "combo.consultNote");
  }

  // 2) 올해카드의 과도한 성향: 카드 키워드(긍정·중립) 자체를 주의할 것으로 분류하지 않는다
  const allKeywords = new Set(CARD_DATA.flatMap((c) => c.keywords));
  for (const t of report.year.excessTraits) {
    if (allKeywords.has(t)) {
      add(`지나칠 때 주의할 점에 카드 키워드("${t}") 자체를 넣었어요. 키워드가 지나칠 때의 모습(예: "지나치게 엄격한 기준")으로 이름 붙여주세요.`, "year.excessTraits");
    } else if (t.length < 3 || t.length > 14) {
      add(`지나칠 때 주의할 점 "${t}"은(는) 3~14자의 짧은 이름으로 써주세요.`, "year.excessTraits");
    }
  }

  for (const t of report.year.energyTraits) {
    if (t.length < 3 || t.length > 14) add(`활용할 에너지 "${t}"은(는) 3~14자의 짧은 이름으로 써주세요.`, "year.energyTraits");
  }
  if (report.year.energyTraits.some((t) => report.year.excessTraits.includes(t))) {
    add("활용할 에너지와 지나칠 때 주의할 점에 같은 이름이 있어요. 긍정적인 면과 지나칠 때의 모습으로 나눠주세요.", "year.excessTraits");
  }

  // 3) 두 카드의 관계
  if (sameCard && /(완전히|반드시|항상|100\s?%)\s?[^.!?\n]{0,8}(같|일치)/.test(report.relation)) {
    add("두 카드가 같다고 해서 겉과 속이 반드시 일치한다고 단정했어요. 공통으로 강조되는 기질로 설명하고, 사람마다 다르게 나타날 수 있다는 여지를 두세요.", "relation");
  }
  if (!sameCard && /같은 카드|두 카드가 같/.test(report.relation)) {
    add("성격카드와 영혼카드가 서로 다른데 같은 카드처럼 썼어요. 보완하거나 긴장하는 관계로 설명해주세요.", "relation");
  }

  // 4) 상담 정보: 없는데 지어내지 않는다
  if (!consult) {
    if (report.combo.consultNote) add("상담 정보가 입력되지 않았는데 consultNote를 썼어요. 비워주세요.", "combo.consultNote");
    const fake = fields.find(([, t]) => FAKE_CONSULT.test(t));
    if (fake) {
      add(`상담 정보가 입력되지 않았는데 상담에서 나눈 이야기처럼 쓴 부분이 있어요("${fake[1].match(FAKE_CONSULT)![0]}"). 카드 해석만으로 써주세요.`, fake[0]);
    }
  }

  // 5) 정식판 검사기 공용 규칙 (금지 표현, 콜드리딩, AI투, 반복, 그림 동작 지어내기 등)
  const occupationText = `${input.occupation ?? ""} ${consultText}`;
  const ageForCheck = /이직|승진|퇴직/.test(consultText) ? undefined : input.age;
  const shared = findReportIssues(
    liteToSections(report),
    report.closing,
    cards,
    [input.name, input.occupation ?? "", consultText],
    { summary: report.summary, actions: report.actions, age: ageForCheck, occupation: input.occupation }
  ).filter((m) => !/직업 이름\(|분야를 여러 개/.test(m)); // 직업 이름은 아래에서 라이트 기준으로 따로 검사
  for (const m of shared) add(m, locate(report, m));

  // 6) 표현
  for (const phrase of STOCK_EXPRESSIONS) {
    const hit = fields.find(([, t]) => t.includes(phrase));
    if (hit) add(`"${phrase}" 같은 상투적이거나 어색한 표현이 있어요. 무엇을 어떻게 하는지 구체적으로 바꿔주세요.`, hit[0]);
  }
  for (const re of COLLOQUIAL) {
    const hit = fields.find(([, t]) => re.test(t));
    if (hit) add(`"${hit[1].match(re)![0]}"처럼 지나치게 가벼운 말투가 있어요. 차분한 해요체로 바꿔주세요.`, hit[0]);
  }
  for (const [re, label] of CERTAINTY) {
    const hit = fields.find(([, t]) => re.test(t));
    if (hit) {
      add(`${label}이 있어요("${hit[1].match(re)![0]}"). 가능성과 경향으로 쓰고, 내담자가 스스로 판단할 여지를 남겨주세요.`, hit[0]);
    }
  }
  for (const [f, t] of fields) {
    if (splitSentences(t).filter((s) => /(습니다|입니다)[.!]?$/.test(s.trim())).length >= 2) {
      add("합쇼체(~습니다)가 섞여 있어요. 해요체로 통일해주세요.", f);
    }
  }
  // 같은 어미가 네 문장 이어지면 단조롭다
  for (const [f, t] of fields) {
    const ends = splitSentences(t).map((s) => s.replace(/[.!?\s]+$/, "").slice(-3));
    for (let i = 0; i + 3 < ends.length; i++) {
      if (ends[i] === ends[i + 1] && ends[i] === ends[i + 2] && ends[i] === ends[i + 3]) {
        add(`"~${ends[i]}"로 끝나는 문장이 네 번 이어져요. 문장 끝을 자연스럽게 바꿔주세요.`, f);
        break;
      }
    }
  }
  if (input.name?.trim()) {
    const count = allText.split(input.name.trim()).length - 1;
    if (count > 2) add(`이름이 본문에 ${count}번 나와요. 두 번 이하로 줄여주세요.`);
  }

  // 7) 범위: 날짜, 다른 해의 카드, 역할 재설명
  const dateHit = fields.find(([, t]) => DATE_IN_BODY.test(t));
  if (dateHit) add('본문에 날짜나 기간이 들어 있어요. 기간은 카드 페이지에 있으니 본문에서는 "올해"라고만 써주세요.', dateHit[0]);
  const otherYear = fields.find(([, t]) => OTHER_YEAR_CARDS.test(t));
  if (otherYear) add("작년·내년 카드를 언급했어요. 이 리포트는 성격카드, 영혼카드, 올해카드만 다뤄요.", otherYear[0]);
  const roleHit = fields.find(([, t]) => ROLE_REDEFINED.test(t));
  if (roleHit) add("성격카드·영혼카드의 정의를 다시 설명하고 있어요. 정의는 카드 페이지에 있으니 해석만 써주세요.", roleHit[0]);

  // 8) 카드 그림 묘사는 프로그램이 카드 페이지에 넣는다
  const involvedNames = new Set(involved.flatMap((c) => [c.nameKo, ...c.nameKo.split(" ")]));
  const imageryNouns = [
    ...new Set(
      involved
        .map((c) => c.imagery)
        .join(" ")
        .replace(/[,.·]/g, " ")
        .split(/\s+/)
        .map((w) => w.replace(JOSA_END, ""))
        .filter(
          (w) =>
            w.length >= 2 &&
            !/[요다고며서아어이]$/.test(w) &&
            !["아래", "뒤로", "앞에", "위에", "머리", "가진", "입은", "있는", "모습", "다른", "함께", "하나", "작은"].includes(w) &&
            !involvedNames.has(w)
        )
    ),
  ];
  for (const [f, t] of fields) {
    const s = splitSentences(t).find((x) => {
      // 단어 앞부분이 일치할 때만 센다 ("기다리며" 속의 "다리"는 그림 낱말이 아니다)
      const hits = imageryNouns.filter((n) => new RegExp(`(?<![가-힣])${esc(n)}`).test(x));
      return hits.length >= 2 || hits.some((n) => n.length >= 3);
    });
    if (s) {
      add(`"${s.slice(0, 28)}…"처럼 카드 그림을 다시 묘사했어요. 그림과 상징 설명은 카드 페이지에 있으니, 본문에서는 성향과 흐름만 써주세요.`, f);
      break;
    }
  }

  // 9) 알려주지 않은 직업 이름 (카드 자료의 "어울리는 분야"를 내담자 직업처럼 쓰지 않는다)
  const careerTokens = [
    ...new Set(
      involved
        .flatMap((c) => c.careers)
        .flatMap((c) => c.split(/[·\/]/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 3 || JOB_NOUNS_2.includes(t))
    ),
  ];
  for (const [f, t] of fields) {
    const token = careerTokens.find((c) => new RegExp(`(?<![가-힣])${esc(c)}`).test(t) && !occupationText.includes(c));
    if (token) {
      add(`내담자가 알려주지 않은 직업 이름("${token}")이 있어요. 일하는 환경의 성격으로 바꿔주세요.`, f);
      break;
    }
  }

  // 10) 일반적인 자기계발 조언
  for (const [re, label] of GENERIC_ADVICE) {
    const hit = fields.find(([, t]) => re.test(t));
    if (hit) add(`"${label}"은 어느 리포트에나 붙는 일반적인 조언이에요. 이 카드 조합에서 나오는 구체적인 행동으로 바꿔주세요.`, hit[0]);
  }

  // 11) 카드·상담과 무관한 건강·금전 조언 (금전은 "금전과 선택" 칸에서는 쓸 수 있다)
  const cardText = involved
    .map((c) => [c.keywords.join(" "), c.traits.join(" "), c.advice, c.yearCardTheme.title, c.yearCardTheme.keyPoints.join(" ")].join(" "))
    .join(" ");
  const grounded = (w: string) => cardText.includes(w) || consultText.includes(w);
  // 건강·몸·습관은 카드 자료에 있어도 쓰지 않는다(AI에게도 넘기지 않는다). 상담에서 내담자가 직접 꺼낸 경우만 예외.
  for (const [f, t] of fields) {
    const w = HEALTH_WORDS.find((x) => t.includes(x) && !consultText.includes(x)) ?? (BODY_WORD.test(t.replace(/몸을 맡기/g, "")) && !/몸/.test(consultText) ? "몸" : undefined);
    if (w) {
      add(`"${w}" 이야기는 내담자가 꺼낸 내용이 아니에요. 건강·몸·생활 습관 이야기는 빼고, 가치관이나 선택에 대한 이야기로 바꿔주세요.`, f);
      break;
    }
  }
  for (const [f, t] of fields) {
    if (f === "combo.money") continue;
    const w = MONEY_WORDS.find((x) => new RegExp(`(?<![가-힣])${x}`).test(t) && !grounded(x));
    if (w) {
      add(`"${w}" 이야기는 "금전과 선택" 칸 밖에서는 카드나 상담 내용에 근거가 있을 때만 써주세요.`, f);
      break;
    }
  }

  // 12) 조합 해석: 세 카드를 이어 붙이지 않고 관계를 짚었는지
  const comboText = [report.combo.highlight, report.combo.work, report.combo.money, report.combo.relationships, report.combo.inner].join(" ");
  const mentionsNature = [P.nameKo, S.nameKo, "성격카드", "영혼카드", "타고난"].some((n) => comboText.includes(n));
  const mentionsYear = [Y.nameKo, "올해카드"].some((n) => comboText.includes(n));
  if (!mentionsNature || !mentionsYear) {
    add(
      `조합 해석(일과 성장 등 네 영역)에 ${!mentionsNature ? "타고난 카드" : "올해카드"}와의 연결이 드러나지 않아요. ` +
        `적어도 한 영역에서 ${P.nameKo}${sameCard ? "" : `·${S.nameKo}`}의 기질이 ${Y.nameKo}의 흐름과 어떻게 만나는지 짚어주세요.`,
      "combo.highlight"
    );
  }

  // 12-2) 문체·정서 균형: 반복 표현, 교정 지침의 과다, 영역 간 같은 조언, 관계 일반론, 지시형, 마무리
  const himCount = (allText.match(/힘이 나|힘이 돼/g) ?? []).length;
  if (himCount > 1) add(`"힘이 나다/힘이 되다"가 ${himCount}번 나와요. 한 번만 쓰고 나머지는 무엇이 어떻게 좋아지는지 구체적으로 바꿔주세요.`);
  const cardNames = new Set(CARD_DATA.map((c) => c.nameKo));
  for (const kw of new Set(involved.flatMap((c) => c.keywords))) {
    if (cardNames.has(kw)) continue;
    const n = allText.split(kw).length - 1;
    if (n > 5) {
      add(`카드 키워드 "${kw}"가 ${n}번 나와요(5번 이하). 같은 특성을 되풀이하기보다 동기·가치관·문제 해결 방식·감정·스트레스 상황처럼 다른 관점으로 바꿔주세요.`);
    }
  }
  for (const [f, t] of fields) {
    const m = t.match(DIRECTIVE);
    if (m) add(`"${m[0]}"처럼 생활을 지나치게 제한하는 지시형 표현이 있어요. 내담자가 상황에 맞게 고를 수 있는 제안으로 바꿔주세요.`, f);
  }
  if (CLOSING_CAUTION.test(report.closing)) {
    add("마무리 메시지에 주의점이나 고칠 점이 다시 나와요. 기질이 올해 어떤 자원이 될 수 있는지, 무엇을 중요하게 여길지 생각해 보게 하는 내용으로 바꿔주세요.", "closing");
  }
  const corrective = (allText.match(CORRECTIVE) ?? []).length;
  if (corrective > CORRECTIVE_MAX) {
    add(
      `"점검·확인·주의·살펴" 같은 고치라는 말이 ${corrective}번 나와요(${CORRECTIVE_MAX}번 이하). ` +
        "고칠 점을 나열하기보다 그 기질이 왜 그렇게 움직이는지, 무엇을 잘하는지를 이해하는 문장으로 일부를 바꿔주세요."
    );
  }
  const areaFields = ["combo.work", "combo.money", "combo.relationships", "combo.inner", "combo.consultNote", "actions.0", "actions.1", "actions.2"];
  for (const [re, label] of REPEAT_TOPICS) {
    const where = areaFields.filter((f) => re.test(String(getField(report, f) ?? "")));
    if (where.length >= 3) {
      add(`"${label}" 이야기가 ${where.map((f) => FIELD_LABELS[f]).join(", ")}에 반복돼요. 가장 알맞은 한 곳에만 두고, 나머지 영역은 그 영역만의 관점으로 써주세요.`);
    }
  }
  if (GENERIC_RELATION.test(report.combo.relationships)) {
    add(
      "인간관계와 연애를 \"이야기를 잘 들으라\", \"성급하게 판단하지 말라\" 같은 일반 조언으로 썼어요. 이 조합이 관계에서 중요하게 여기는 것, 요구를 표현하는 방식, 기대가 어긋날 때의 반응, 경계 중 관련 있는 것을 써주세요.",
      "combo.relationships"
    );
  }
  const PEOPLE_SELF = /사람|동료|친구|가족|상대|선배|대화|말하|말로|묻기|요청|부탁|함께|마음|스스로|좋아하|즐거|감정/;
  if (!report.actions.some((a) => PEOPLE_SELF.test(a))) {
    add("실천 사항 세 가지가 모두 일·계획 관리에 몰려 있어요. 이 조합과 관련 있으면 하나는 관계나 자기 이해에 관한 행동으로 바꿔주세요.", "actions.2");
  }
  // 13) 반복: 요약·실천 사항이 본문 문장을 그대로 옮기지 않는다
  const bodyCompact = fields
    .filter(([f]) => !/^(summary|actions)\./.test(f) && f !== "closing")
    .map(([, t]) => t)
    .join(" ")
    .replace(/\s/g, "");
  const windows = (t: string) => {
    const c = t.replace(/\s/g, "");
    const out: string[] = [];
    for (let i = 0; i + 12 <= c.length; i += 3) out.push(c.slice(i, i + 12));
    return out;
  };
  [...report.summary.map((t, i) => [`summary.${i}`, t]), ...report.actions.map((t, i) => [`actions.${i}`, t]), ["closing", report.closing]].forEach(([f, t]) => {
    if (windows(t).some((w) => bodyCompact.includes(w))) add(`${FIELD_LABELS[f]}이(가) 본문 문장을 거의 그대로 옮겼어요. 새로운 표현으로 써주세요.`, f);
  });
  if (new Set(report.actions).size < report.actions.length) add("실천 사항에 같은 항목이 있어요. 서로 다른 세 가지로 써주세요.");
  const advicePool = involved.map((c) => c.advice);
  report.actions.forEach((a, i) => {
    if (advicePool.some((adv) => adv.includes(a) || a.includes(adv))) {
      add("실천 사항이 카드 조언 문장을 그대로 옮겼어요. 세 카드의 조합에 맞는 구체적 행동으로 써주세요.", `actions.${i}`);
    }
  });

  const seen = new Set<string>();
  return issues.filter((x) => {
    const k = `${x.field ?? ""}|${x.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** 지적을 AI에게 보낼 문장으로 */
export function formatIssues(issues: LiteIssue[]): string {
  return issues.map((i) => (i.field ? `[${i.field}] ${i.message}` : `[전체] ${i.message}`)).join("\n- ");
}

// ---------------------------------------------------------------------------
// 계산·데이터 검증 (프로그램이 맡은 부분)
// ---------------------------------------------------------------------------

/** 카드 계산, 기간, 카드 번호·이미지·이름의 일치를 다시 확인한다. 문제가 없으면 빈 배열. */
export function verifyLiteData(input: IntakeInput, cards: AllCardsResult): string[] {
  const problems: string[] = [];
  const ref = new Date(input.consultDate);
  const again = computeAllCards(input.birth, ref);
  for (const k of ["personality", "soul", "thisYear", "anchorYear"] as const) {
    if (again[k] !== cards[k]) problems.push(`${k} 계산이 다시 계산한 값(${again[k]})과 달라요(${cards[k]}).`);
  }
  for (const id of [cards.personality, cards.soul, cards.thisYear]) {
    const c = CARD_DATA.find((x) => x.id === id);
    if (!c) problems.push(`${id}번 카드 자료를 찾지 못했어요.`);
    else if (c.image !== `/cards/${id}.jpg`) problems.push(`${id}번 카드의 이미지 경로(${c.image})가 번호와 맞지 않아요.`);
  }
  const period = personalYearPeriod(cards.anchorYear, input.birth.month, input.birth.day);
  const [startStr, endStr] = period.split(" ~ ");
  const toDate = (s: string) => {
    const [y, m, d] = s.split(".").map(Number);
    return new Date(y, m - 1, d);
  };
  const refDay = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  if (!(toDate(startStr) <= refDay && refDay <= toDate(endStr))) {
    problems.push(`상담 기준일(${input.consultDate})이 올해카드 적용 기간(${period}) 안에 있지 않아요.`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// 기본 문장 (AI를 쓰지 못할 때)
// ---------------------------------------------------------------------------

/** AI를 쓰지 못할 때 카드 자료만으로 채우는 라이트 리포트. 문장이 기계적이므로 검수 후 사용. */
export function buildLiteFallback(input: IntakeInput, cards: AllCardsResult): LiteReport {
  const P = getCardById(cards.personality);
  const S = getCardById(cards.soul);
  const Y = getCardById(cards.thisYear);
  const same = cards.personality === cards.soul;
  const pts = Y.yearCardTheme.keyPoints;
  return {
    summary: [
      `${P.keywords.slice(0, 2).join(", ")}이 드러날 때 힘을 내는 기질이에요.`,
      `${P.traits[P.traits.length - 1]} 쪽으로 기울 수 있어요.`,
      `올해는 ${Y.yearCardTheme.title}예요.`,
    ],
    relation: same
      ? `두 카드가 같아서 ${P.keywords.join(", ")}의 기질이 겉과 속에서 함께 강조돼요. 다만 실제로 드러나는 정도는 사람과 상황에 따라 달라요.`
      : `겉으로는 ${P.keywords.join(", ")}의 모습이, 속으로는 ${S.keywords.join(", ")}을 바라는 마음이 움직여요. 두 면이 서로를 보완하기도 하고 부딪치기도 해요.`,
    core: {
      highlight: P.advice.split(/(?<=[.요])\s/)[0],
      mindset: `${P.traits[0]}. ${S.traits[0]}.`,
      strengthChain: `${P.traits[1] ?? P.traits[0]}. 이 힘이 지나치면 ${P.traits[P.traits.length - 1]} 쪽으로 기울 수 있어요.`,
      relationships: `${S.traits[1] ?? S.traits[0]}. ${S.advice}`,
      environment: `${P.keywords[0]}을 살릴 수 있도록 역할과 목표가 분명한 환경에서 힘을 내기 쉬워요.`,
    },
    year: {
      theme: `${Y.yearCardTheme.title}. ${pts[0] ?? ""}`.trim(),
      energyTraits: [Y.keywords[0]],
      energyNote: pts[1] ?? Y.advice,
      excessTraits: [`지나친 ${Y.keywords[0]}`],
      excessNote: pts[pts.length - 1] ?? Y.advice,
    },
    combo: {
      highlight: Y.advice.split(/(?<=[.요])\s/)[0],
      work: pts[0] ?? Y.advice,
      money: pts.find((p) => /돈|금전|지출|재정|투자|수익/.test(p)) ?? "금전에 대해서는 카드 자료에 특별한 언급이 없어요.",
      relationships: pts.find((p) => /관계|사람/.test(p)) ?? S.advice,
      inner: P.advice,
      consultNote: hasConsult(input.consult) ? "상담에서 나눈 고민은 상담사가 직접 정리해 드릴게요." : undefined,
    },
    actions: [0, 1, 2].map((i) => pts[i] ?? [P.advice, S.advice, Y.advice][i]),
    closing: "카드 자료를 바탕으로 정리한 기본 리포트예요. 올해를 보내며 참고해 주세요.",
  };
}
