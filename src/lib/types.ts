import type { BirthDate } from "./numerology";

export type IntakeInput = {
  name: string;
  birth: BirthDate;
  /** 상담 기준일 (년도카드 anchor 계산에 사용) */
  consultDate: string; // YYYY-MM-DD
  /** 내담자가 궁금해하는 점, 최대 1개(선택) */
  questions: string[];
  /** 내담자 나이(선택) — AI가 어울리는 분야/조언을 생애주기에 맞게 조정하도록 참고용으로만 쓰인다 */
  age?: number;
  /** 내담자 직업(선택) — AI가 진로/분야 조언을 그 사람 상황에 맞게 조정하도록 참고용으로만 쓰인다 */
  occupation?: string;
  /** 라이트 리포트에 반영할 실제 상담 정보 (선택) */
  consult?: ConsultInfo;
  /** full=정식(성격·영혼 + 3년 흐름 + 질문), lite=라이트(성격·영혼 + 올해카드만, 질문 없음 — 후기 보너스용) */
  edition?: ReportEdition;
};

export type ReportEdition = "full" | "lite";

/**
 * core: 성격/영혼(타고난 나) 설명
 * flow: 작년→올해→내년 흐름/스프레드 설명
 * question: 내담자 질문 하나에 대한 답변 (질문 1개당 섹션 1개)
 */
export type NarrativeGroup = "core" | "flow" | "question";

export type NarrativeSection = {
  heading: string;
  body: string;
  group: NarrativeGroup;
};

/** 라이트 리포트에 반영할 실제 상담 정보 (모두 선택 입력) */
export type ConsultInfo = {
  /** 상담 주제: 연애, 재회, 결혼, 인간관계, 직업 및 이직, 학업 및 진로, 금전, 가족관계, 자기 이해, 기타(직접 입력) */
  topic?: string;
  /** 내담자의 핵심 고민 (한두 문장) */
  concern?: string;
  /** 실제 타로 상담에서 전한 핵심 메시지 (한두 문장) */
  message?: string;
  /** 상담사가 리포트 끝에 직접 전하고 싶은 말 (PDF에 그대로 실린다) */
  counselorNote?: string;
};

/**
 * 라이트 리포트(후기 보너스)의 구조화된 내용. AI가 쓰는 부분만 담는다.
 * 카드 번호·이름·이미지·키워드·그림 설명·적용 기간은 프로그램이 카드 자료에서 직접 넣는다.
 */
export type LiteReport = {
  /** 한눈에 보는 나의 이야기: [나의 타고난 힘, 반복하기 쉬운 행동 패턴, 올해의 핵심 메시지] */
  summary: string[];
  /** 3쪽: 성격카드와 영혼카드의 관계 (같으면 공통으로 강조되는 기질, 다르면 보완·긴장 관계) */
  relation: string;
  /** 4쪽: 타고난 기질과 행동 패턴 */
  core: {
    highlight: string;
    /** 기본적인 사고방식과 자신을 움직이게 하는 동기 */
    mindset: string;
    /** 강점이 발휘되는 조건과, 지나칠 때 약점으로 이어지는 과정 */
    strengthChain: string;
    /** 관계와 갈등에서 나타나기 쉬운 모습, 스트레스를 받기 쉬운 상황 */
    relationships: string;
    /** 강점을 발휘하기 좋은 업무·생활 환경 */
    environment: string;
  };
  /** 5쪽: 올해의 카드 (키워드 자체는 프로그램이 카드 자료에서 넣는다) */
  year: {
    /** 올해의 핵심 테마 */
    theme: string;
    /** 올해 활용할 에너지에 붙인 짧은 이름 1~2개 (카드 키워드가 부정적이어도 긍정적으로 쓸 수 있는 면) */
    energyTraits: string[];
    /** 그 에너지를 올해 어떻게 활용할지 */
    energyNote: string;
    /** 같은 성향이 지나칠 때의 모습을 짧게 이름 붙인 것 1~2개 (예: "지나치게 엄격한 기준") */
    excessTraits: string[];
    excessNote: string;
  };
  /** 6~7쪽: 타고난 기질과 올해의 카드가 만날 때 */
  combo: {
    highlight: string;
    work: string;
    money: string;
    relationships: string;
    inner: string;
    /** 상담 정보가 입력됐을 때만: 상담에서 나눈 고민과 카드가 보여주는 관점 */
    consultNote?: string;
  };
  /** 8쪽: 세 카드 조합을 반영한 실천 사항 3개 */
  actions: string[];
  /** 8쪽: 마무리 메시지 (상담 정보가 있으면 그 고민을 반영) */
  closing: string;
};

export type InterpretResponse = {
  /** 라이트 리포트일 때의 구조화된 내용 (sections는 검사·호환용으로 함께 채워진다) */
  lite?: LiteReport;
  sections: NarrativeSection[];
  closing: string;
  usedAI: boolean;
  /** 표지 다음 페이지에 들어가는 3줄 요약 */
  summary?: string[];
  /** 마지막 페이지 실천 체크리스트 (3개) */
  actions?: string[];
  /** AI 키가 있었지만 실제 호출이 실패해 폴백으로 대체된 경우의 사유 (사용자에게 정확히 안내하기 위함) */
  aiFailureReason?: string;
  /** 자동 재작성 후에도 남은 사실 오류·금지 표현 (상담사 검수용, PDF에는 포함되지 않음) */
  qualityWarnings?: string[];
};
