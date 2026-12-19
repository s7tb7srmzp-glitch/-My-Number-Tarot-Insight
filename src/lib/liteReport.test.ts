import { describe, expect, it } from "vitest";
import { computeAllCards } from "./numerology";
import { findLiteIssues, normalizeLite, buildLiteFallback, allCardsHaveThreeKeywords } from "./liteReport";
import { LITE_CASES } from "./__fixtures__/liteCases";

const cardsOf = (c: (typeof LITE_CASES)[number]) =>
  computeAllCards(c.input.birth, new Date(c.refDate[0], c.refDate[1] - 1, c.refDate[2]));

describe("라이트 샘플 사례가 검사기를 통과한다", () => {
  for (const c of LITE_CASES) {
    it(c.key, () => {
      expect(findLiteIssues(c.report, c.input, cardsOf(c))).toEqual([]);
    });
  }
});

describe("검사기가 잘못된 글을 잡는다", () => {
  const base = LITE_CASES[0];
  const cards = cardsOf(base);
  const mutate = (fn: (r: typeof base.report) => void) => {
    const r = structuredClone(base.report);
    fn(r);
    return findLiteIssues(r, base.input, cards).join("\n");
  };
  it("상투어", () => expect(mutate((r) => (r.core.cautions += " 마음의 소리를 들어 보세요."))).toContain("마음의 소리"));
  it("하루 묵혀", () => expect(mutate((r) => (r.actions[1] = "큰 결정은 하루 묵혀 보기"))).toContain("묵혀"));
  it("날짜", () => expect(mutate((r) => (r.year.theme += " 2026년 9월 이후가 중요해요."))).toContain("날짜"));
  it("보장", () => expect(mutate((r) => (r.year.opportunity += " 반드시 성공할 거예요."))).toContain("보장"));
  it("같은 카드 설명이 다른 카드일 때", () => {
    const b = LITE_CASES[2];
    const r = structuredClone(b.report);
    r.core.sameCardNote = "겉모습과 속마음이 같은 카드로 나왔어요. 그래서 한 방향으로 움직여요.";
    expect(findLiteIssues(r, b.input, cardsOf(b)).join("\n")).toContain("sameCardNote");
  });
  it("같은 카드인데 설명 누락", () => expect(mutate((r) => (r.core.sameCardNote = undefined))).toContain("sameCardNote"));
  it("키워드 누락", () => expect(mutate((r) => (r.year.energyKeywords = ["균형"]))).toContain("키워드"));
  it("그림 묘사", () => expect(mutate((r) => (r.core.strengths += " 전차 위에 꼿꼿이 선 인물처럼 갑옷을 입고 나아가요."))).toContain("그림"));
  it("직업 이름", () => expect(mutate((r) => (r.core.environment = "운동선수나 경호 같은 일처럼 몸을 움직이며 집중하는 환경에서 힘이 나요. 역할과 목표가 분명한 곳이 좋아요."))).toContain("직업"));
  it("글자 수 초과", () => expect(mutate((r) => (r.core.strengths = "가".repeat(300)))).toContain("자예요"));
});

describe("normalizeLite", () => {
  it("필수 항목이 없으면 null", () => {
    expect(normalizeLite({})).toBeNull();
    const r = structuredClone(LITE_CASES[0].report) as unknown as Record<string, unknown>;
    expect(normalizeLite(r)).not.toBeNull();
    delete r.closing;
    expect(normalizeLite(r)).toBeNull();
  });
});

describe("기본 문장", () => {
  it("카드 22장 모두 키워드 3개", () => expect(allCardsHaveThreeKeywords()).toBe(true));
  it("모든 생일 유형에서 형식을 만족하는 구조를 돌려준다", () => {
    for (const c of LITE_CASES) {
      const f = buildLiteFallback(c.input, cardsOf(c));
      expect(f.summary).toHaveLength(3);
      expect(f.actions).toHaveLength(3);
    }
  });
});
