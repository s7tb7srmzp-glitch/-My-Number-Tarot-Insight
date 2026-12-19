/**
 * 정식판과 라이트판의 프롬프트·제출 형식을 한 곳에서 고른다.
 * 두 클라이언트(깃허브 페이지 / Claude 앱)가 같은 함수를 쓰도록 하기 위한 얇은 연결부다.
 */
import type { AllCardsResult } from "./numerology";
import { SYSTEM_PROMPT, buildReportToolForInput, buildUserPrompt } from "./prompt";
import { LITE_SYSTEM_PROMPT, buildLiteTool, buildLiteUserPrompt } from "./litePrompt";
import type { IntakeInput } from "./types";

export const isLiteInput = (input: IntakeInput) => input.edition === "lite";

export function systemPromptFor(input: IntakeInput): string {
  return isLiteInput(input) ? LITE_SYSTEM_PROMPT : SYSTEM_PROMPT;
}

export function userPromptFor(input: IntakeInput, cards: AllCardsResult): string {
  return isLiteInput(input) ? buildLiteUserPrompt(input, cards) : buildUserPrompt(input, cards);
}

export function reportToolFor(input: IntakeInput) {
  return isLiteInput(input) ? buildLiteTool() : buildReportToolForInput(input);
}
