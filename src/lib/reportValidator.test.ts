import { describe, expect, it } from "vitest";
import { findReportIssues } from "./reportValidator";
import { computeAllCards } from "./numerology";
import { personalYearPeriod } from "./prompt";
import type { NarrativeSection } from "./types";

// 1977.9.10 / 기준일 2026-12-19 → 성격·영혼 7(전차), 작년 10, 올해 11, 내년 12
const cards = computeAllCards({ year: 1977, month: 9, day: 10 }, new Date(2026, 11, 19));

const sec = (body: string): NarrativeSection => ({ heading: "올해의 메시지", body, group: "flow" });

describe("findReportIssues", () => {
  it("실제 리포트에서 나왔던 '전차의 해' 오류를 잡는다", () => {
    const issues = findReportIssues(
      [sec("자기 투자라는 명목으로 지출이 늘어나기 쉬운 전차의 해 이후 올해는 지갑을 점검하세요.")],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("전차의 해"))).toBe(true);
  });

  it("실제 년도카드를 시기에 붙인 표현은 통과시킨다", () => {
    const issues = findReportIssues(
      [sec("올해 정의의 해에는 균형이 중요하고, 작년 운명의 수레바퀴의 해에는 변화가 컸어요.")],
      "매달린 남자의 시기를 준비하세요.",
      cards
    );
    expect(issues).toEqual([]);
  });

  it("데이터 노출 표현과 반복 경고어를 잡는다", () => {
    const issues = findReportIssues(
      [
        sec("정의 카드의 어울리는 분야에는 중재자와 심판이 명시되어 있고, 용두사미를 조심하세요."),
        sec("여기서도 용두사미가 되지 않게 하세요."),
      ],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("명시되어"))).toBe(true);
    expect(issues.some((i) => i.includes("어울리는 분야에는"))).toBe(true);
    expect(issues.some((i) => i.includes("용두사미"))).toBe(true);
  });

  it("내후년 이후 '다시 찾아올' 예언을 잡는다", () => {
    const issues = findReportIssues(
      [sec("내후년 이후 다시 찾아올 전차의 추진력을 쓸 기반이 마련될 거예요.")],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("내후년"))).toBe(true);
  });

  it("다른 단어 안에 들어간 카드 이름(예: 전달의 시기)은 오탐하지 않는다", () => {
    const issues = findReportIssues([sec("마음을 전달의 시기에 맞춰 보세요.")], "마무리", cards);
    expect(issues).toEqual([]);
  });
});

describe("personalYearPeriod", () => {
  it("생일부터 다음 생일 전날까지를 표시한다", () => {
    expect(personalYearPeriod(2026, 9, 10)).toBe("2026.9.10 ~ 2027.9.9");
    expect(personalYearPeriod(2025, 3, 1)).toBe("2025.3.1 ~ 2026.2.28");
  });
});
