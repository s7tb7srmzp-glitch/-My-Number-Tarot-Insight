import { describe, expect, it } from "vitest";
import { computeAllCards } from "./numerology";
import { findLiteIssues, normalizeLite, buildLiteFallback, allCardsHaveThreeKeywords } from "./liteReport";
import { CARD_SYMBOL_MEANING } from "./cardSymbols";
import { CARD_DATA } from "./cardData";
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
  it("그림 묘사", () => expect(mutate((r) => (r.core.strengths += " 삼중관을 쓴 인물이 두 기둥 사이에서 손을 들고 있는 것처럼 보여요."))).toContain("그림"));
  it("직업 이름", () => expect(mutate((r) => (r.core.environment = "변호사나 자문위원 같은 일처럼 기준이 분명한 환경에서 힘이 나요. 역할과 목표가 분명한 곳이 좋아요."))).toContain("직업"));
  it("일반적인 자기계발 조언", () => {
    expect(mutate((r) => (r.actions[0] = "큰 지출은 하루 정도 미루기"))).toContain("일반적인 조언");
    expect(mutate((r) => (r.actions[1] = "우선순위를 정해서 하나만 하기"))).toContain("우선순위");
    expect(mutate((r) => (r.year.choice = "마음을 돌아보는 시간을 가지며 결정을 내리면 좋겠어요. 서두를 이유는 없어요. 흐름을 보면서 정하세요."))).toContain("일반적인 조언");
  });
  it("카드와 무관한 건강·금전 조언", () => {
    expect(mutate((r) => (r.year.opportunity += " 건강도 함께 챙기세요."))).toContain("건강");
    expect(mutate((r) => (r.year.opportunity += " 저축을 늘려 보세요."))).toContain("저축");
  });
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

describe("카드 조합별 차별성", () => {
  it("성격카드가 같아도 올해카드가 다르면 실천 사항·올해 메시지가 겹치지 않는다", () => {
    const [b, d] = LITE_CASES; // 둘 다 성격=영혼=5, 올해카드만 다름
    expect(cardsOf(b).personality).toBe(cardsOf(d).personality);
    expect(cardsOf(b).thisYear).not.toBe(cardsOf(d).thisYear);
    const sets = (c: typeof b) => new Set([...c.report.actions, c.report.year.theme, c.report.year.highlight, c.report.summary[1]]);
    const overlap = [...sets(b)].filter((x) => sets(d).has(x));
    expect(overlap).toEqual([]);
  });
  it("모든 사례의 실천 사항이 서로 다르다", () => {
    const all = LITE_CASES.flatMap((c) => c.report.actions);
    expect(new Set(all).size).toBe(all.length);
  });
  it("카드 22장 모두 그림 상징 해설이 있다", () => {
    for (const c of CARD_DATA) expect(CARD_SYMBOL_MEANING[c.id]?.length).toBeGreaterThan(30);
  });
});
