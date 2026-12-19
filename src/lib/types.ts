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

/**
 * 라이트 리포트(후기 보너스)의 구조화된 내용.
 * 소제목 단위로 나뉘어 있어서 PDF가 각 부분을 따로 배치한다.
 */
export type LiteReport = {
  /** 3줄 요약: 타고난 기질 / 올해의 핵심 / 지금 먼저 할 것 */
  summary: string[];
  core: {
    /** 성격카드와 영혼카드가 같은 카드일 때만 있다 */
    sameCardNote?: string;
    strengths: string;
    cautions: string;
    environment: string;
    /** 이 페이지에서 가장 중요한 한 문장 (본문에서 되풀이하지 않는다) */
    highlight: string;
  };
  year: {
    /** 올해카드 키워드 3개 중 활용할 에너지 쪽 */
    energyKeywords: string[];
    /** 올해카드 키워드 3개 중 주의할 부분 쪽 */
    cautionKeywords: string[];
    energyNote: string;
    cautionNote: string;
    theme: string;
    opportunity: string;
    choice: string;
    highlight: string;
  };
  /** 성격카드와 올해카드의 조합을 반영한 실천 사항 3개 */
  actions: string[];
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
