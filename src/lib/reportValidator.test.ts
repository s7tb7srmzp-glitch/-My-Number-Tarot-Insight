import { describe, expect, it } from "vitest";
import { findReportIssues } from "./reportValidator";
import { computeAllCards } from "./numerology";
import { personalYearPeriod } from "./prompt";
import type { NarrativeSection } from "./types";

// 1986.10.9 / 기준일 2026-12-19 → 성격·영혼 7(전차), 작년 10, 올해 11, 내년 12 (예시 생년월일)
const cards = computeAllCards({ year: 1986, month: 10, day: 9 }, new Date(2026, 11, 19));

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

import report6 from "./__fixtures__/report6.json";

describe("findReportIssues — 실제 리포트 6에서 남았던 문제", () => {
  const sections: NarrativeSection[] = Object.entries(report6 as Record<string, string>).map(
    ([heading, body]) => ({ heading, body, group: "flow" })
  );
  const issues = findReportIssues(sections, "마무리", cards, [
    "내담자",
    "대학원생, 타로 상담사 준비",
  ]);

  it("'예를 들' 오타와 영어 뒤 하이픈을 잡는다", () => {
    expect(issues.some((i) => i.includes("예를 들 → 예를 들어"))).toBe(true);
    expect(issues.some((i) => i.includes("하이픈"))).toBe(true);
  });

  it("한 문장에 직업 분야를 여러 개 나열한 것을 잡는다", () => {
    expect(issues.some((i) => i.includes("유통") && i.includes("정보통신"))).toBe(true);
  });

  it("세 섹션 이상에서 같은 지적이 반복된 것을 잡는다", () => {
    expect(issues.some((i) => i.includes("돌아보는"))).toBe(true);
  });

  it("카드 이름·시기 표현이 반복되는 것은 문제로 보지 않는다", () => {
    expect(issues.some((i) => i.includes("매달린남자") || i.includes("정의의기운"))).toBe(false);
  });
});
