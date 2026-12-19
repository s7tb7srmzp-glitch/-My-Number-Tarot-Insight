import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { computeAllCards } from "./numerology";
import { CARD_DATA, getCardById } from "./cardData";
import { CARD_SYMBOL_MEANING } from "./cardSymbols";
import { personalYearPeriod } from "./prompt";
import {
  applyLitePatch,
  buildLiteFallback,
  findLiteIssues,
  normalizeLite,
  verifyLiteData,
  type LiteIssue,
} from "./liteReport";
import { buildLiteUserPrompt } from "./litePrompt";
import { LITE_CASES } from "./__fixtures__/liteCases";
import type { LiteReport } from "./types";

const cardsOf = (c: (typeof LITE_CASES)[number]) => computeAllCards(c.input.birth, new Date(c.input.consultDate));
const msgs = (x: LiteIssue[]) => x.map((i) => `[${i.field ?? "-"}] ${i.message}`).join("\n");

describe("가상 내담자 사례(10명 + 비교용 1건): 기준 샘플이 검사기를 통과한다", () => {
  for (const c of LITE_CASES) {
    it(c.key, () => {
      expect(msgs(findLiteIssues(c.report, c.input, cardsOf(c)))).toBe("");
    });
  }
});

describe("계산·데이터 검증", () => {
  it("모든 사례에서 계산·기간·이미지 확인 통과", () => {
    for (const c of LITE_CASES) expect(verifyLiteData(c.input, cardsOf(c))).toEqual([]);
  });
  it("기대한 카드 조합 (사례 설계 확인)", () => {
    const got = Object.fromEntries(LITE_CASES.map((c) => [c.key.slice(0, 3), [cardsOf(c).personality, cardsOf(c).soul, cardsOf(c).thisYear]]));
    expect(got).toEqual({
      K01: [5, 5, 9], K02: [5, 5, 13], K03: [12, 3, 10], K04: [4, 0, 14], K05: [21, 3, 15],
      K06: [4, 4, 15], K07: [7, 7, 16], K08: [19, 1, 14], K09: [10, 1, 11], K10: [14, 5, 10], K11: [5, 5, 13],
    });
  });
  it("생일 전이면 전년도 생일부터 기간이 시작된다 (K02, 12월 28일생, 기준일 12월 19일)", () => {
    const k = LITE_CASES[1];
    const c = cardsOf(k);
    expect(c.anchorYear).toBe(2025);
    expect(personalYearPeriod(c.anchorYear, 12, 28)).toBe("2025.12.28 ~ 2026.12.27");
  });
  it("생일 당일에는 그 해부터 새 기간이 시작된다", () => {
    const c = computeAllCards({ year: 1990, month: 12, day: 28 }, new Date(2026, 11, 28));
    expect(c.anchorYear).toBe(2026);
  });
  it("22장 모두 이미지 파일이 있고 번호와 경로가 맞으며 상징 해설이 있다", () => {
    for (const c of CARD_DATA) {
      expect(c.image).toBe(`/cards/${c.id}.jpg`);
      expect(existsSync(`public/cards/${c.id}.jpg`)).toBe(true);
      expect(CARD_SYMBOL_MEANING[c.id]?.length).toBeGreaterThan(30);
    }
  });
  it("계산을 조작하면 잡아낸다", () => {
    const k = LITE_CASES[0];
    expect(verifyLiteData(k.input, { ...cardsOf(k), thisYear: 3 }).join()).toContain("thisYear");
  });
});

describe("검사기가 잘못된 글을 잡는다", () => {
  const base = LITE_CASES[8]; // 서지안: 수레바퀴/마법사/정의, 연애 상담
  const cards = cardsOf(base);
  const run = (fn: (r: LiteReport) => void, input = base.input) => {
    const r = structuredClone(base.report);
    fn(r);
    return msgs(findLiteIssues(r, input, cards));
  };
  it("상투어", () => expect(run((r) => (r.closing += " 삶의 나침반이 되어 줄 거예요."))).toContain("나침반"));
  it("가벼운 구어", () => expect(run((r) => (r.actions[1] = "결정이 어려우면 하루 묵혀 두기"))).toContain("묵혀"));
  it("날짜", () => expect(run((r) => (r.year.theme += " 2027년 3월이 중요해요."))).toContain("날짜"));
  it("결과 보장·관계 결과 확정", () => {
    expect(run((r) => (r.combo.work += " 반드시 성공할 거예요."))).toContain("보장");
    expect(run((r) => (r.combo.relationships = r.combo.relationships.replace("맞아요.", "맞아요. 연애는 곧 이루어질 거예요."))))
      .toContain("확정");
  });
  it("나쁜 사건 예고", () => expect(run((r) => (r.combo.inner += " 큰 사고가 생길 거예요."))).toContain("예고"));
  it("카드 키워드 자체를 과도한 성향으로", () => expect(run((r) => (r.year.excessTraits = ["판단"]))).toContain("카드 키워드"));
  it("그림 재묘사", () => expect(run((r) => (r.core.mindset += " 두 기둥 사이에서 저울을 든 모습처럼요."))).toContain("그림"));
  it("알려주지 않은 직업", () => expect(run((r) => (r.core.environment = "회계 감사나 컨설턴트처럼 기준이 분명한 일에서 힘이 나요. 역할이 분명한 곳이 좋아요."))).toContain("직업"));
  it("일반적인 자기계발 조언", () => {
    expect(run((r) => (r.actions[0] = "큰 지출은 하루 정도 미루기"))).toContain("일반적인 조언");
    expect(run((r) => (r.actions[1] = "할 일의 우선순위를 정해서 하나만 하기"))).toContain("우선순위");
  });
  it("카드·상담과 무관한 건강 조언", () => expect(run((r) => (r.combo.inner += " 수면 시간도 챙기세요."))).toContain("수면"));
  it("금전 이야기는 금전 칸 밖에서 근거 없이 쓰지 않는다", () =>
    expect(run((r) => (r.combo.relationships += " 저축도 늘려 보세요."))).toContain("저축"));
  it("상담 정보가 없는데 상담 내용을 지어냄", () => {
    const k = LITE_CASES[0];
    const r = structuredClone(k.report);
    r.closing = "상담에서 나눈 이야기처럼, " + r.closing;
    expect(msgs(findLiteIssues(r, k.input, cardsOf(k)))).toContain("상담 정보가 입력되지 않았는데");
  });
  it("상담 정보가 있는데 consultNote 누락", () => expect(run((r) => (r.combo.consultNote = undefined))).toContain("consultNote"));
  it("두 카드가 같을 때 완전히 일치한다고 단정", () => {
    const k = LITE_CASES[0];
    const r = structuredClone(k.report);
    r.relation = "두 카드가 같으니 겉과 속이 완전히 같아요. " + r.relation.slice(0, 120);
    expect(msgs(findLiteIssues(r, k.input, cardsOf(k)))).toContain("단정");
  });
  it("조합 해석에 올해카드 연결이 없음", () =>
    expect(run((r) => {
      r.combo.highlight = "흐름에 맡기던 선택을 분명히 하는 해예요.";
      r.combo.work = r.combo.work.replace("정의의 흐름", "이 해의 흐름");
      r.combo.relationships = r.combo.relationships.replace("정의의 흐름", "이 해의 흐름");
    })).toContain("연결"));
  it("실천 사항이 본문을 그대로 옮김", () =>
    expect(run((r) => (r.actions[2] = "계약이나 서류가 걸린 일은 꼼꼼하게 확인하는 습관 들이기"))).toContain("옮겼"));
  it("이름 반복", () => expect(run((r) => (r.closing = `서지안님, ${r.closing} 서지안님의 장점이고 서지안님답게.`))).toContain("이름"));
  it("번역투·보고서투 표현 (실제 생성본에서 나온 예)", () => {
    for (const bad of ["속도와 결단이 살아나는 편이에요.", "여러 일을 한꺼번에 쥐고 있어요.", "진행 중인 일 위에 새 일이 얹히면 힘들어요.", "조급함이 올라오기 쉬워요.", "현장형 환경이 맞아요.", "성급한 시비 판정은 피하세요.", "사전 점검을 한 번 끼우면 좋아요.", "정의 카드의 흐름에는 요구가 담겨 있어요."]) {
      expect(run((r) => (r.core.environment = `${bad} 역할이 분명한 곳에서 힘이 잘 나는 편이에요.`))).toContain("어색한 표현");
    }
  });
  it("상투적·어색한 표현 2차 (실제 생성본에서 나온 예)", () => {
    for (const bad of ["같은 방향에서 강조돼요.", "행동이 먼저 움직여요.", "힘이 나뉘어요.", "단단한 방향으로 쓰여요.", "선택의 재료가 돼요.", "관계 안의 조화를 보는 연습이 과제예요."]) {
      expect(run((r) => (r.core.environment = `${bad} 역할이 분명한 곳에서 능력이 잘 드러나는 편이에요.`))).toContain("어색한 표현");
    }
    expect(run((r) => (r.core.environment = "변화가 있는 곳에서 힘이 나는 편이에요. 배운 것을 바로 써 볼 수 있으면 더 좋아요."))).toContain("어색한 표현");
  });
  it("\"힘이 나다\"를 두 번 넘게 쓰면 잡는다", () =>
    expect(run((r) => { r.core.environment = r.core.environment.replace("힘이 잘 나요", "힘이 나요"); r.combo.work += " 그럴 때 힘이 나요."; })).toContain("힘이 나다"));
  it("카드 키워드를 여러 쪽에서 되풀이하면 잡는다", () =>
    expect(run((r) => (r.combo.inner += " 공정한 마음, 공정한 선택, 공정한 관계, 공정한 기준, 공정한 하루예요."))).toContain("키워드"));
  it("지시형 실천 사항", () => {
    expect(run((r) => (r.actions[0] = "새 일은 지금 일을 끝낸 뒤에만 시작하기"))).toContain("지시형");
    expect(run((r) => (r.actions[1] = "계약서는 반드시 두 번 읽고 서명하기"))).toContain("지시형");
  });
  it("마무리에 주의점을 되풀이하면 잡는다", () =>
    expect(run((r) => (r.closing = "가까워지는 관계를 분명히 할지는 내가 바라는 관계의 모습에 달려 있어요. 다만 서두르지 않도록 주의하세요."))).toContain("마무리"));
  it("고치라는 말이 너무 많으면 잡는다", () =>
    expect(run((r) => (r.combo.inner += " 기준을 점검하고 판단을 확인하고 마무리를 살펴보세요. 주의도 확인해요."))).toContain("고치라는 말"));
  it("같은 조언이 여러 영역에 반복", () =>
    expect(run((r) => {
      r.combo.work += " 계약도 꼼꼼히 보세요.";
      r.combo.relationships += " 관계에서도 서류처럼 약속을 남겨 두세요.";
    })).toContain("계약·서류"));
  it("관계 해석을 일반론으로", () => expect(run((r) => (r.combo.relationships += " 상대의 이야기를 끝까지 듣는 것이 좋아요."))).toContain("일반 조언"));
  it("카드 자료에 있어도 건강 이야기는 쓰지 않는다 (정의: 건강 이상)", () =>
    expect(run((r) => (r.combo.inner += " 올해는 건강 이상에도 주의하세요."))).toContain("건강"));
  it("실천 사항이 모두 일·계획 관리", () =>
    expect(run((r) => (r.actions = ["올해 시작한 일을 성과별로 나눠 목록 만들기", "결제 전에 조건을 표로 비교하기", "이번 달 계획을 주 단위로 쪼개 적기"]))).toContain("일·계획 관리"));
  it("정상적인 해석 문장은 막지 않는다: 조건을 설명하는 '때에만', 마무리의 '확인', 같은 카드 설명", () => {
    expect(run((r) => (r.core.environment = "역할이 분명한 곳에서만 능력이 드러나는 편이에요. 목표가 분명할 때에만 속도가 붙어요."))).not.toContain("지시형");
    expect(run((r) => (r.closing = "원칙을 지켜 온 시간은 이미 쌓인 신뢰예요. 올해는 그 신뢰로 무엇을 지킬지 스스로 확인해 볼 수 있어요."))).not.toContain("마무리 메시지에 주의점");
  });
  it("글자 수 초과·미달은 해당 항목에 표시된다", () => {
    const out = findLiteIssues({ ...structuredClone(base.report), relation: "짧아요." }, base.input, cards);
    expect(out.find((i) => i.field === "relation")?.message).toContain("자예요");
  });
});

describe("부분 수정 병합", () => {
  const base = LITE_CASES[0].report;
  it("고친 항목만 바꾼다", () => {
    const next = applyLitePatch(base, { fields: { "core.mindset": "새 문장이에요.", "actions.1": "새 실천 하기", "year.excessTraits": ["새 이름"] } })!;
    expect(next.core.mindset).toBe("새 문장이에요.");
    expect(next.actions[1]).toBe("새 실천 하기");
    expect(next.year.excessTraits).toEqual(["새 이름"]);
    expect(next.core.strengthChain).toBe(base.core.strengthChain);
    expect(next.actions[0]).toBe(base.actions[0]);
  });
  it("전체를 다시 보내면 전체를 받는다", () => {
    expect(applyLitePatch(base, LITE_CASES[1].report)).toEqual(normalizeLite(LITE_CASES[1].report));
  });
  it("알 수 없는 항목만 오면 null", () => expect(applyLitePatch(base, { fields: { foo: "x" } })).toBeNull());
});

describe("정규화·기본 문장·프롬프트", () => {
  it("필수 항목이 없으면 null", () => {
    expect(normalizeLite({})).toBeNull();
    const r = structuredClone(LITE_CASES[0].report) as unknown as Record<string, unknown>;
    expect(normalizeLite(r)).not.toBeNull();
    delete r.relation;
    expect(normalizeLite(r)).toBeNull();
  });
  it("기본 문장은 모든 사례에서 구조를 만족한다", () => {
    for (const c of LITE_CASES) expect(normalizeLite(buildLiteFallback(c.input, cardsOf(c)))).not.toBeNull();
  });
  it("상담 정보가 있으면 프롬프트에 들어가고, 상담사의 한마디는 AI에게 보내지 않는다", () => {
    const k = LITE_CASES[2];
    const p = buildLiteUserPrompt(k.input, cardsOf(k));
    expect(p).toContain(k.input.consult!.concern!);
    expect(p).not.toContain(k.input.consult!.counselorNote!);
    expect(buildLiteUserPrompt(LITE_CASES[0].input, cardsOf(LITE_CASES[0]))).toContain("[실제 상담 정보] 없음");
  });
  it("카드 그림은 프롬프트에 주지 않는다", () => {
    const k = LITE_CASES[6];
    expect(buildLiteUserPrompt(k.input, cardsOf(k))).not.toContain(getCardById(16).imagery);
  });
});

describe("카드 조합별 차별성", () => {
  const texts = (c: (typeof LITE_CASES)[number]) => [
    ...c.report.summary, c.report.relation, ...Object.values(c.report.core), c.report.year.theme, c.report.year.energyNote,
    c.report.year.excessNote, c.report.combo.highlight, c.report.combo.work, c.report.combo.money, c.report.combo.relationships,
    c.report.combo.inner, ...c.report.actions, c.report.closing,
  ];
  it("서로 다른 사례끼리 같은 문장이 없다", () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const c of LITE_CASES.filter((x) => !x.key.startsWith("K11"))) for (const t of texts(c)) for (const s of t.split(/(?<=[.?!])\s+/)) {
      const prev = seen.get(s);
      if (prev && prev !== c.key) dup.push(`${s} (${prev}, ${c.key})`);
      seen.set(s, c.key);
    }
    expect(dup).toEqual([]);
  });
  it("성격카드가 같고 올해카드가 다른 두 사례의 올해 해석·실천이 겹치지 않는다 (K01·K02)", () => {
    const [a, b] = [LITE_CASES[0], LITE_CASES[1]];
    const pick = (c: typeof a) => [c.report.year.theme, c.report.combo.highlight, c.report.summary[2], ...c.report.actions];
    expect(pick(a).filter((x) => pick(b).includes(x))).toEqual([]);
  });
  it("모든 사례의 실천 사항이 서로 다르다", () => {
    const all = LITE_CASES.flatMap((c) => c.report.actions);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("상담 정보 반영 차이 (같은 사람 K02 상담 있음 / K11 상담 없음)", () => {
  const [withC, without] = [LITE_CASES[1], LITE_CASES.find((c) => c.key.startsWith("K11"))!];
  it("상담 있음: 상담 문단이 있고, 상담 문단과 일 영역이 그 고민(옮길지)을 다룬다", () => {
    expect(withC.report.combo.consultNote).toBeTruthy();
    expect(withC.report.combo.consultNote).toMatch(/옮길지/);
    expect(withC.report.combo.work).toMatch(/옮길지|머물지/);
  });
  it("상담 없음: 상담 문단이 없고, 이직을 가정하지 않는다", () => {
    expect(without.report.combo.consultNote).toBeUndefined();
    expect(JSON.stringify(without.report)).not.toMatch(/옮길|이직|상담에서/);
  });
  it("두 리포트의 마무리·실천 사항이 다르다", () => {
    expect(withC.report.closing).not.toBe(without.report.closing);
    expect(withC.report.actions.filter((a) => without.report.actions.includes(a))).toEqual([]);
  });
});

it("어색한 표현과 지나친 제약을 해당 항목에서만 교정한다 (희정님 v3.1 추가 규칙)", () => {
  const c = LITE_CASES[0];
  const report = structuredClone(c.report);
  report.relation += " 속도가 자연스럽게 느껴질 수 있어요.";
  report.actions[0] = "계약서에서 조건 부분만 따로 읽고 확인하기";
  const issues = findLiteIssues(report, c.input, cardsOf(c));
  expect(issues.some(i => i.field === "relation" && i.message.includes("쉬운 말"))).toBe(true);
  expect(issues.some(i => i.field === "actions.0" && i.message.includes("순서를"))).toBe(true);
});
