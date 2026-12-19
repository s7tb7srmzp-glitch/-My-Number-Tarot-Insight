/** 프롬프트·분량 규칙·카드 데이터를 사람이 읽는 문서로 내보낸다: npx tsx --tsconfig tsconfig.json scripts/export-lite-rules.ts > docs/lite-v3/04_프롬프트와_카드데이터.md */
import { CARD_DATA } from "../src/lib/cardData";
import { CARD_SYMBOL_MEANING } from "../src/lib/cardSymbols";
import { LITE_SYSTEM_PROMPT } from "../src/lib/litePrompt";
import { FIELD_LABELS, LITE_LIMITS, ROLE_PERSONALITY, ROLE_SOUL, LITE_COVER_NOTE, LITE_THANKS } from "../src/lib/liteReport";

const out: string[] = [];
out.push("# 라이트 리포트 프롬프트·생성 규칙·카드 데이터\n");
out.push("이 문서는 코드에서 자동으로 뽑았어요. 고칠 때는 문서가 아니라 괄호 안의 파일을 고치세요.\n");
out.push("## 1. 시스템 프롬프트 (src/lib/litePrompt.ts)\n\n```text\n" + LITE_SYSTEM_PROMPT + "\n```\n");
out.push("## 2. 항목별 글자 수 범위 (src/lib/liteReport.ts LITE_LIMITS)\n\n| 항목 | 이름 | 글자 수(공백 포함) |\n|---|---|---|");
for (const [k, label] of Object.entries(FIELD_LABELS)) {
  const key = k.replace(/\.\d$/, "") as keyof typeof LITE_LIMITS;
  const r = LITE_LIMITS[key];
  out.push(`| ${k} | ${label} | ${r ? `${r[0]}~${r[1]}` : "각 3~14자, 1~2개"} |`);
}
out.push("\n## 3. 프로그램이 고정으로 넣는 문장 (src/lib/liteReport.ts)\n");
out.push(`- 성격카드 역할: ${ROLE_PERSONALITY}\n- 영혼카드 역할: ${ROLE_SOUL}\n- 표지 안내: ${LITE_COVER_NOTE}\n- 후기 감사: ${LITE_THANKS}\n`);
out.push("## 4. 카드별 데이터\n");
out.push("- **강의자료 기반(검증됨)**: 키워드, 그림 설명, 특징, 도움이 되는 태도, 올해의 흐름 (src/lib/cardData.ts) — 이번 작업에서 바꾸지 않았어요.");
out.push("- **AI가 새로 쓴 것(미검증)**: 상징 해설 (src/lib/cardSymbols.ts) — 강의자료와 대조가 필요해요.\n");
for (const c of CARD_DATA) {
  out.push(`### ${c.id}. ${c.nameKo}\n`);
  out.push(`- 키워드: ${c.keywords.join(", ")}`);
  out.push(`- 그림 설명(강의자료 기반): ${c.imagery}`);
  out.push(`- 상징 해설(AI 작성, 미검증): ${CARD_SYMBOL_MEANING[c.id]}`);
  out.push(`- 특징: ${c.traits.join(" / ")}`);
  out.push(`- 도움이 되는 태도: ${c.advice}`);
  out.push(`- 올해카드일 때: ${c.yearCardTheme.title} — ${c.yearCardTheme.keyPoints.join(" / ")}\n`);
}
console.log(out.join("\n"));
