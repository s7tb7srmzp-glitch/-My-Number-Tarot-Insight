import { CARD_DATA, getCardById } from "./cardData";
import type { AllCardsResult } from "./numerology";
import type { NarrativeSection } from "./types";

/** 카드 데이터 표를 읽어주는 듯한, 내담자에게 노출되면 안 되는 표현 */
export const BANNED_PHRASES = [
  "명시되어",
  "명시돼",
  "어울리는 분야에는",
  "어울리는 분야로는",
  "키포인트",
  "keyPoints",
];

/** 리포트 전체에서 2번 이상 나오면 안 되는 반복 경고어 */
export const REPEAT_LIMITED_WORDS = ["용두사미"];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * AI가 만든 리포트에서 사실 오류·금지 표현을 찾는다.
 * 반환값이 비어 있으면 통과. 각 항목은 AI에게 그대로 되돌려 줄 수 있는 지적 문장이다.
 */
export function findReportIssues(
  sections: NarrativeSection[],
  closing: string,
  cards: AllCardsResult
): string[] {
  const issues: string[] = [];
  const fullText = [...sections.map((s) => `${s.heading}\n${s.body}`), closing].join("\n");

  for (const phrase of BANNED_PHRASES) {
    if (fullText.includes(phrase)) {
      issues.push(`금지 표현 "${phrase}"이(가) 들어 있어요. 카드 자료를 읽어주는 투의 표현을 빼고 자연스러운 말로 바꿔주세요.`);
    }
  }

  for (const word of REPEAT_LIMITED_WORDS) {
    const count = fullText.split(word).length - 1;
    if (count > 1) {
      issues.push(`"${word}"가 ${count}번 반복돼요. 리포트 전체에서 한 번만 쓰고 나머지는 다른 근거로 바꿔주세요.`);
    }
  }

  // "○○의 해 / ○○의 시기 / ○○의 한 해" — 실제 년도카드가 아닌 카드를 시기에 붙여 부른 경우
  const yearCardNames = new Set(
    [cards.lastYear, cards.thisYear, cards.nextYear].map((id) => getCardById(id).nameKo)
  );
  for (const card of CARD_DATA) {
    if (yearCardNames.has(card.nameKo)) continue;
    const re = new RegExp(`(?<![가-힣])${escapeRegExp(card.nameKo)}(\\s?카드)?의\\s?(한\\s?)?(해|시기)`, "g");
    const match = fullText.match(re);
    if (match) {
      issues.push(
        `"${match[0]}"라는 표현이 있지만 ${card.nameKo}는 작년·올해·내년 어느 해의 카드도 아니에요. ` +
          `작년=${getCardById(cards.lastYear).nameKo}, 올해=${getCardById(cards.thisYear).nameKo}, ` +
          `내년=${getCardById(cards.nextYear).nameKo}에 맞게 고쳐주세요.`
      );
    }
  }

  // 내후년 이후에 어떤 카드/기운이 "다시 찾아온다"는 예언
  if (/내후년[^.。\n]{0,40}(다시\s?찾아|돌아올|돌아오)/.test(fullText)) {
    issues.push("내후년 이후의 카드는 계산되지 않았는데 무언가가 다시 찾아온다고 예언하는 문장이 있어요. 빼거나 타고난 기질 이야기로 바꿔주세요.");
  }

  return issues;
}
