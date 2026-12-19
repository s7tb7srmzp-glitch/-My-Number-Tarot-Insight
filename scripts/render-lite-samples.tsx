/**
 * 라이트 리포트 검증용 PDF 렌더링.
 *   NEXT_PUBLIC_BASE_PATH=$PWD/public npx tsx --tsconfig tsconfig.json scripts/render-lite-samples.tsx <출력폴더> [sweep]
 * - 가상 내담자 10명의 샘플 PDF를 만든다.
 * - sweep을 주면 모든 필드를 최대 글자 수로 채우고 긴 이름·긴 상담사 메시지를 넣은 뒤,
 *   성격·영혼·올해카드 조합을 바꿔 가며 렌더링해 쪽수를 출력한다(8쪽이 아니면 넘침).
 */
import React from "react";
import { mkdirSync } from "node:fs";
import { renderToFile, pdf } from "@react-pdf/renderer";
import LiteReportDocument from "../src/components/pdf/LiteReportDocument";
import { computeAllCards } from "../src/lib/numerology";
import { LITE_CASES } from "../src/lib/__fixtures__/liteCases";
import { LITE_LIMITS } from "../src/lib/liteReport";
import type { LiteReport } from "../src/lib/types";

const out = process.argv[2] ?? "/tmp/lite-samples";
const sweep = process.argv[3] === "sweep";
mkdirSync(out, { recursive: true });

const filler = "목표가 분명할 때는 빠른 실행이 강점이 되지만 목표가 늘어나면 힘이 나뉘어 마무리가 어려워질 수 있어요. ";
const fill = (n: number) => filler.repeat(10).slice(0, n - 1) + ".";
const L = LITE_LIMITS;
const trait = "가나다라마바사아자차카타파하".slice(0, 14);
const MAX: LiteReport = {
  summary: [fill(L.summary[1]), fill(L.summary[1]), fill(L.summary[1])],
  relation: fill(L.relation[1]),
  core: {
    highlight: fill(L["core.highlight"][1]),
    mindset: fill(L["core.mindset"][1]),
    strengthChain: fill(L["core.strengthChain"][1]),
    relationships: fill(L["core.relationships"][1]),
    environment: fill(L["core.environment"][1]),
  },
  year: { theme: fill(L["year.theme"][1]), energyTraits: [trait, trait], energyNote: fill(L["year.energyNote"][1]), excessTraits: [trait, trait], excessNote: fill(L["year.excessNote"][1]) },
  combo: {
    highlight: fill(L["combo.highlight"][1]),
    work: fill(L["combo.work"][1]),
    money: fill(L["combo.money"][1]),
    relationships: fill(L["combo.relationships"][1]),
    inner: fill(L["combo.inner"][1]),
    consultNote: fill(L["combo.consultNote"][1]),
  },
  actions: [fill(L.actions[1]), fill(L.actions[1]), fill(L.actions[1])],
  closing: fill(L.closing[1]),
};

async function pageCount(el: React.ReactElement) {
  const buf = await pdf(el as Parameters<typeof pdf>[0]).toBuffer();
  const chunks: Buffer[] = [];
  for await (const c of buf as unknown as AsyncIterable<Buffer>) chunks.push(c);
  return (Buffer.concat(chunks).toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}

(async () => {
  for (const c of LITE_CASES) {
    const cards = computeAllCards(c.input.birth, new Date(c.input.consultDate));
    await renderToFile(<LiteReportDocument input={c.input} cards={cards} lite={c.report} />, `${out}/${c.key}.pdf`);
    console.log("sample", c.key);
  }
  if (!sweep) return;
  const base = LITE_CASES[7];
  const c0 = computeAllCards(base.input.birth, new Date(base.input.consultDate));
  const longInput = { ...base.input, name: "남궁아리스텔라하윤 마리아", consult: { ...base.input.consult, counselorNote: "가나다라 마바사 ".repeat(15).slice(0, 120) } };
  const counts: Record<number, number> = {};
  const bad: string[] = [];
  const MAX_NO_CONSULT: LiteReport = { ...MAX, combo: { ...MAX.combo, consultNote: undefined } };
  for (const variant of [MAX, MAX_NO_CONSULT])
  for (let p = 0; p < 22; p++)
    for (let s = 0; s < 22; s++) {
      if (s !== p && s % 3 !== p % 3) continue; // 같은 카드 + 일부 다른 카드 조합
      const cards = { ...c0, personality: p, soul: s, thisYear: (p * 7 + s * 3) % 22 };
      const n = await pageCount(<LiteReportDocument input={longInput} cards={cards} lite={variant} />);
      counts[n] = (counts[n] ?? 0) + 1;
      if (n !== 8) bad.push(`P${p} S${s} Y${cards.thisYear}: ${n}쪽`);
    }
  console.log("최대 분량 전수 렌더링 쪽수:", JSON.stringify(counts));
  if (bad.length) console.log("넘침:", bad.slice(0, 20).join(" | "));
  await renderToFile(<LiteReportDocument input={longInput} cards={{ ...c0, personality: 10, soul: 1, thisYear: 10 }} lite={MAX} />, `${out}/MAX_최대분량_긴이름.pdf`);
})();
