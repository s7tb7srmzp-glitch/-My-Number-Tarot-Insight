"use client";

import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, LiteReport, NarrativeSection } from "@/lib/types";

export function reportPdfFileName(input: IntakeInput): string {
  const nameForFile = input.name?.trim() ? input.name.trim() : "상담리포트";
  const editionTag = input.edition === "lite" ? "_라이트" : "";
  return `${nameForFile}_수비학타로상담리포트${editionTag}.pdf`;
}

/** PDF를 만들어 Blob으로 돌려준다 (저장 방식은 호출하는 쪽이 정한다). */
export async function buildReportPdfBlob(
  input: IntakeInput,
  cards: AllCardsResult,
  sections: NarrativeSection[],
  closing: string,
  summary?: string[],
  actions?: string[],
  lite?: LiteReport
) {
  const { default: React } = await import("react");
  const { pdf } = await import("@react-pdf/renderer");
  if (input.edition === "lite" && lite) {
    const { default: LiteReportDocument } = await import("@/components/pdf/LiteReportDocument");
    const liteElement = React.createElement(LiteReportDocument, { input, cards, lite }) as Parameters<typeof pdf>[0];
    return pdf(liteElement).toBlob();
  }
  const { default: ReportDocument } = await import("@/components/pdf/ReportDocument");
  const element = React.createElement(ReportDocument, {
    input,
    cards,
    sections,
    closing,
    summary,
    actions,
  }) as Parameters<typeof pdf>[0];

  return pdf(element).toBlob();
}

export async function downloadReportPdf(
  input: IntakeInput,
  cards: AllCardsResult,
  sections: NarrativeSection[],
  closing: string,
  summary?: string[],
  actions?: string[],
  lite?: LiteReport
) {
  const blob = await buildReportPdfBlob(input, cards, sections, closing, summary, actions, lite);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = reportPdfFileName(input);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
