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
    expect(issues.some((i) => i.includes("타고난 약점"))).toBe(true);
  });

  it("카드 이름·시기 표현이 반복되는 것은 문제로 보지 않는다", () => {
    expect(issues.some((i) => i.includes("매달린남자") || i.includes("정의의기운"))).toBe(false);
  });
});

describe("findReportIssues — 7차 리포트(가족 시험본)에서 나온 문제", () => {
  const core = (body: string): NarrativeSection => ({ heading: "성격과 영혼(타고난 나)", body, group: "core" });
  const q = (body: string): NarrativeSection => ({ heading: "질문", body, group: "question" });

  it("날짜 표현과 흔한 어미는 반복으로 오탐하지 않는다", () => {
    const issues = findReportIssues(
      [
        sec("2026년 3월 말부터 2027년 3월 말까지는 힘을 다스리는 시기예요. 천천히 해보시길 권해드려요."),
        sec("2025년 3월 말부터 2026년 3월 말까지는 변화가 컸던 시기예요. 기록해보시길 권해드려요."),
        sec("2027년 3월 말부터 2028년 3월 말까지는 숨을 고르는 시기예요. 쉬어가시길 권해드려요."),
      ],
      "마무리",
      cards
    );
    expect(issues.filter((i) => i.includes("반복돼요"))).toEqual([]);
  });

  it("자료 항목 이름을 꺼내 쓴 표현을 잡는다", () => {
    const issues = findReportIssues([sec("조언이 분명히 말해주듯 냉정한 판단이 필요해요.")], "마무리", cards);
    expect(issues.some((i) => i.includes("조언이 분명"))).toBe(true);
  });

  it("과거 감정을 넘겨짚는 콜드리딩 문장을 잡는다", () => {
    const issues = findReportIssues(
      [sec("익숙했던 틀이 흔들리는 시간이었을 가능성이 커요.")],
      "마음이 많이 소란스러우셨을 것 같아요.",
      cards
    );
    expect(issues.some((i) => i.includes("넘겨짚"))).toBe(true);
  });

  it("짧은 질문에서 사정을 추측한 답변을 잡는다", () => {
    const issues = findReportIssues(
      [q("남겨주신 내용이 짧아 다 헤아리긴 어렵지만, 막연한 불안일 수 있다는 생각이 들어요.")],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("추측"))).toBe(true);
  });

  it("그림 설명에 없는 동작을 덧붙인 묘사를 잡는다", () => {
    const issues = findReportIssues(
      [core("검은 스핑크스와 흰 스핑크스가 양쪽에서 전차를 붙잡고 있듯, 속으로는 두 마음이 당겨요.")],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("붙잡"))).toBe(true);
  });

  it("그림 설명에 있는 내용만 쓴 묘사는 통과시킨다", () => {
    const issues = findReportIssues(
      [core("갑옷 입은 인물이 전차 위에 꼿꼿이 서 있고 앞에는 검은 스핑크스와 흰 스핑크스가 앉아 있어요.")],
      "마무리",
      cards
    );
    expect(issues).toEqual([]);
  });

  it("20세 내담자에게 이직 같은 직장인 사건이 나오면 잡는다", () => {
    const issues = findReportIssues([sec("이직이나 이별처럼 계획을 흔드는 일이 있었다면 다시 시작할 자리예요.")], "마무리", cards, [], { age: 20 });
    expect(issues.some((i) => i.includes("이직"))).toBe(true);
  });

  it("요약에 다시 쓴 경고어와 흐름 섹션의 직업 이름을 잡는다", () => {
    const issues = findReportIssues(
      [core("용두사미가 되지 않게 한 방향을 끌고 가세요."), sec("올해는 유통 쪽에서 속도를 내기 좋아요.")],
      "마무리",
      cards,
      [],
      { summary: ["용두사미를 경계해야 하는 기질이에요"] }
    );
    expect(issues.some((i) => i.includes("용두사미"))).toBe(true);
    expect(issues.some((i) => i.includes("직업 이름"))).toBe(true);
  });

  it("자료를 읽어주는 '~라고 하니' 표현을 잡는다", () => {
    const issues = findReportIssues([sec("이직, 승진 같은 변화가 찾아올 수 있다고 하니 마음의 준비를 해두세요.")], "마무리", cards);
    expect(issues.some((i) => i.includes("자료를 읽어주는"))).toBe(true);
  });

  it("일반적인 서술은 '~다고 하니' 검사에 걸리지 않는다", () => {
    const issues = findReportIssues([sec("올해는 속도를 늦추고 정리하는 시간이 어울려요.")], "마무리", cards);
    expect(issues.some((i) => i.includes("자료를 읽어주는"))).toBe(false);
  });

  it("본문의 줄표와 '단순히 ~가 아니라' 구문을 잡는다", () => {
    const issues = findReportIssues(
      [sec("올해는 속도가 아니라 방향이 문제예요 — 천천히 가세요."), sec("단순히 쉬는 시간이 아니라 정리하는 시간이에요.")],
      "마무리",
      cards
    );
    expect(issues.some((i) => i.includes("줄표"))).toBe(true);
    expect(issues.some((i) => i.includes("부정했다가 뒤집는"))).toBe(true);
  });

  it("평범한 '~가 아니라' 문장은 AI 습관 검사에 걸리지 않는다", () => {
    const issues = findReportIssues([sec("올해는 속도가 아니라 방향을 보는 해예요.")], "마무리", cards);
    expect(issues.some((i) => i.includes("부정했다가") || i.includes("줄표"))).toBe(false);
  });
});
