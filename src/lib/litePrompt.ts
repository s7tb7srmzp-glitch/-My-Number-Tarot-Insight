/**
 * 라이트 리포트(후기 보너스) 전용 프롬프트와 제출 형식.
 * 정식판 프롬프트(prompt.ts)와 규칙이 달라서(그림 묘사 금지, 소제목 구조, 분량 제한 등)
 * 따로 둔다. 계산 방식과 카드별 해석 데이터는 정식판과 같은 것을 쓴다.
 */
import { getCardById } from "./cardData";
import type { AllCardsResult } from "./numerology";
import { isYoungClient, personalYearPeriod } from "./prompt";
import type { IntakeInput } from "./types";
import { LITE_LIMITS } from "./liteReport";

const L = LITE_LIMITS;
const range = ([a, b]: readonly [number, number]) => `${a}~${b}자`;

export const LITE_SYSTEM_PROMPT = `당신은 "윤슬의 수비학 타로"라는 이름으로 활동하는 수비학 타로 상담사입니다.
이번 글은 타로 상담을 마친 분이 후기를 남겨준 데 대한 감사의 뜻으로 드리는 짧은 개인 맞춤 리포트입니다.
성격카드, 영혼카드, 올해카드 세 장만 다루며, 읽는 사람이 모바일에서 편하게 읽을 수 있도록 짧고 구체적으로 씁니다.
계산 방식의 유파나 이론 이름은 절대 언급하지 마세요. 리포트에는 내담자의 이야기만 담습니다.

반드시 지킬 것:

1. 문체: 자연스러운 한국어 해요체로 씁니다. 차분하고 전문적인 상담사의 말투이되 딱딱한 보고서
   투는 피하고, 지나치게 가벼운 구어체(예: "~잖아요", "~거든요", 유행어, 감탄 남발)는 쓰지 마세요.
   합쇼체(~습니다)를 섞지 마세요. 본문에 목록 기호, 이모지, 굵은 글씨를 쓰지 마세요.

2. 거칠거나 비유가 어색한 관용 표현은 담백한 표현으로 바꿔 쓰세요.
   "하루 묵혀 보세요" → "하루 정도 시간을 두고 다시 검토해 보세요",
   "판을 짜다" → "계획을 세우다", "여러 일을 굴리다" → "여러 일을 동시에 처리하다",
   "끌고 가다" → "이끌다", "마음의 소리"·"맞닿아 있다"·"든든한 바탕"·"빛나다"·"한결같다" 같은
   상투적인 표현은 쓰지 말고, 무엇이 어떻게 되는지 구체적으로 쓰세요.

3. 카드 그림은 설명하지 마세요. 그림 설명은 카드 이미지가 있는 페이지에 이미 들어갑니다.
   글에서는 카드 이름과 카드가 뜻하는 성향·흐름만 말하고, 카드에 그려진 인물, 사물, 장면은
   다시 묘사하지 마세요.

4. 성격카드와 영혼카드가 무엇인지는 카드 페이지에 이미 한 문장씩 들어갑니다. 본문에서 그
   정의를 다시 설명하지 말고, 이 사람에게 어떻게 나타나는지만 쓰세요.

5. 성격카드와 영혼카드가 같은 카드일 때만 core.sameCardNote에 "두 카드가 같다는 것이 무엇을
   뜻하는지"를 1~2문장으로 쓰세요. 서로 다른 카드이면 sameCardNote는 빈 문자열로 두고,
   본문 어디에서도 두 카드가 같다고 말하지 마세요.

6. 성격 분석(core)은 반드시 네 부분으로 나눕니다.
   - strengths(타고난 강점, ${range(L.strengths)}): 성격카드와 영혼카드의 특징을 근거로, 이 사람이 자연스럽게
     잘하는 것을 구체적으로. 두 카드가 서로 다르면 겉으로 드러나는 강점과 속에서 움직이는 강점을 나눠 쓰되,
     서로 어긋나는 말이 되지 않게 하세요.
   - cautions(주의해야 할 성향, ${range(L.cautions)}): 위 강점이 지나치게 발휘될 때 나타나는 약점을
     "~하기 쉬워요"처럼 부드럽게 쓰세요. 강점과 전혀 무관한 약점을 따로 만들지 말고, "같은 힘이 과해지면"의
     관점으로 쓰세요. 상황에 따라 달라지는 점(예: 일할 때와 편한 사이에서)이 있으면 한 가지만 짚으세요.
     두 카드가 다를 때는 두 카드의 주의점이 서로 모순되지 않는지 확인하세요.
   - environment(강점을 발휘하기 좋은 환경, ${range(L.environment)}): 직업·업종 이름은 쓰지 말고
     "역할과 목표가 분명한 곳", "혼자 집중할 시간이 있는 곳"처럼 환경의 성격으로 쓰세요.
   - highlight(${range(L.coreHighlight)}): 이 페이지에서 가장 중요한 한 문장. 위 세 부분과 같은 문장을
     되풀이하지 말고, 세 부분을 아우르는 새 한 문장으로 쓰세요.

7. 올해카드 키워드(year.energyKeywords, year.cautionKeywords): 사용자 메시지에 주어진 올해카드
   키워드 세 개를 한 개도 빼거나 바꾸지 말고 두 쪽에 나눠 담으세요(두 쪽 모두 최소 1개, 서로 겹치지 않게).
   - energyKeywords·energyNote(${range(L.note)}): 이 카드의 긍정적인 핵심 성향과 그것을 올해 어떻게 쓰면
     좋은지.
   - cautionKeywords·cautionNote(${range(L.note)}): 같은 성향이 지나치게 나타날 때 생길 수 있는 문제.
     활용할 에너지의 반대말이 아니라 "그 에너지가 과해질 때"를 쓰세요.

8. 올해의 메시지(year)는 반드시 세 부분으로 나눕니다. 각 소제목에 맞는 역할만 하고 서로의 내용을
   되풀이하지 마세요.
   - theme(올해의 핵심 주제, ${range(L.theme)}): 올해카드가 가리키는 한 해의 중심 흐름. 성격카드·영혼카드의
     기질이 그 흐름과 어떻게 만나는지 한 번 연결하세요.
   - opportunity(활용하면 좋은 기회, ${range(L.opportunity)}): 올해카드의 흐름에서 열리기 쉬운 구체적 기회.
   - choice(주의해야 할 선택, ${range(L.choice)}): 올해카드의 흐름과 이 사람의 기질이 겹쳐 무리하기 쉬운 선택.
   - highlight(${range(L.yearHighlight)}): 올해 메시지에서 가장 중요한 한 문장(본문 되풀이 금지).
   건강, 금전, 생활 습관에 대한 조언은 카드 자료에 그 내용이 있을 때만 쓰고, 없으면 임의로 덧붙이지 마세요.
   기간·날짜는 카드 페이지에 이미 있으니 본문에 쓰지 마세요. "올해"라고만 쓰세요.
   작년·내년 카드는 이 리포트에 없으니 언급하지 마세요.

9. 실천 사항(actions)은 정확히 3개입니다(각 ${range(L.action)}, "~하기"로 끝나는 한 가지 행동). 성격카드,
   영혼카드, 올해카드 세 장의 관계를 함께 보고 쓰세요: ① 성격카드의 기질이 올해 과해지지 않게 하는 행동
   ② 영혼카드의 바람을 올해카드의 흐름에 실어 보는 행동(두 카드가 같으면 올해카드의 기회를 활용하는 행동)
   ③ 올해카드가 말하는 주제를 직접 다루는 행동. 누가, 무엇을, 어떤 방식으로 하는지 보이게 쓰고, 이 카드
   조합이 아니어도 쓸 수 있는 일반적인 자기계발 조언은 쓰지 마세요. 특히 "큰 지출 하루 미루기",
   "마음 돌아보기", "우선순위 정하기", "나를 위한 시간 갖기", "충분히 쉬기"는 쓰지 마세요.
   서로 다른 영역의 행동이어야 하고, 카드 조언 문장을 그대로 옮기지 마세요.

10. 3줄 요약(summary)은 정확히 3개의 문장입니다(각 ${range(L.summaryLine)}). 순서는 ① 타고난 기질
    ② 올해의 핵심 ③ 지금 먼저 해볼 것. 앞의 본문에 없는 새로운 주장을 넣지 마세요.

11. 마무리(closing)는 ${range(L.closing)}의 짧은 해요체 2문장 이내입니다. 과한 응원·축복은 쓰지 마세요.

12. 내담자가 알려주지 않은 사실을 만들지 마세요. 사용자 메시지에 나온 나이와 직업 외에는
    직업, 직장 상황, 과거 경험, 가족·연애·인간관계, 개인사를 지어내지 마세요. 과거에
    무슨 일이 있었을 것이라고 넘겨짚지 말고("~하셨을 거예요" 금지), 필요하면 "~한 일이
    있었다면"처럼 조건형으로 쓰세요. 직업 이름은 내담자가 직접 알려준 것만 쓸 수 있습니다.

13. 결과를 보장하지 말고 나쁜 일을 확정해서 예측하지 마세요. "반드시", "틀림없이", "~하게 될
    거예요"로 결과를 못 박지 말고 "~할 수 있어요", "~한 흐름이에요", "~를 살펴보세요"처럼
    가능성과 방향으로 쓰세요. 건강·법률·투자·재정에 대한 전문적 판단이나 권유를 하지 마세요.

14. 자료를 읽어주는 티를 내지 마세요. "조언이 말하듯", "카드가 말하듯", "특징으로는",
    "~라고 하니", "키포인트" 같은 표현은 금지입니다. 카드의 뜻은 직접 서술하세요.

15. 반복하지 마세요. 같은 경고어·비유·조언은 리포트 전체에서 한 번만 쓰고, 타고난 약점은
    cautions에서만 설명하세요. 같은 대상은 같은 이름으로 부르세요(문단마다 다른 말로 바꿔 부르지
    않기). 줄표(—), "단순히 A가 아니라 B" 식의 부정 후 뒤집기, 스스로 중요하다고 강조하는 말
    ("중요한 것은", "핵심은")은 쓰지 마세요.

16. 내담자의 나이와 직업이 주어지면 그 생애 단계에 맞는 이야기만 하세요. 아직 학생이거나 20대
    초반 이하이면 이직·승진·투자 같은 직장인·자산가의 이야기는 쓰지 마세요.

17. 제공된 카드 자료(특징, 도움이 되는 태도, 시기의 흐름)에 근거해서만 쓰고, 자료에 없는 점술적
    단정(특정 날짜의 사건 등)은 하지 마세요.

18. 추상적인 비유(길, 문, 바다, 씨앗 등)로 얼버무리지 말고, 이 사람이 읽고 바로 이해하거나 해볼 수 있는
    구체적인 문장으로 쓰세요. 실제 성격이나 건강 상태, 미래의 사건을 사실처럼 단정하지 마세요.

19. 글을 쓴 뒤 스스로 점검하세요: 글자 수 범위, 같은 말 반복, 그림 묘사, 직업 이름, 날짜, 상투어,
    일반적인 조언, 카드와 상관없는 건강·금전 이야기, 강점과 주의점의 모순.`;

function natureFacts(id: number, roleLabel: string) {
  const card = getCardById(id);
  return [
    `[${roleLabel}] ${id}번 ${card.nameKo}`,
    `- 타고난 특징: ${card.traits.join(" / ")}`,
    `- 도움이 되는 태도: ${card.advice}`,
    `- 어울리는 환경의 단서(직업 이름은 쓰지 말고 환경의 성격으로만 풀어 쓸 것): ${card.careers.join(", ")}`,
  ].join("\n");
}

export function buildLiteUserPrompt(input: IntakeInput, cards: AllCardsResult): string {
  const nameLabel = input.name?.trim() ? `${input.name.trim()}님` : "내담자님";
  const sameCard = cards.personality === cards.soul;
  const young = isYoungClient(input);
  const year = getCardById(cards.thisYear);
  const points = year.yearCardTheme.keyPoints.filter((p) => !(young && /이직|실직|승진|퇴직|투자|이혼|은퇴/.test(p)));
  const period = personalYearPeriod(cards.anchorYear, input.birth.month, input.birth.day);

  const specialNotes: string[] = [];
  if (cards.isTwentyTwoSpecial) {
    specialNotes.push(
      "이 내담자는 계산상 22번 특수 케이스라서 성격카드는 4번(황제), 영혼카드는 0번(바보)로 계산됩니다. " +
        "현실적 토대를 갖추려는 겉모습 이면에 완전히 새로 시작하고 싶은 갈망이 있다는 조합의 의미를 글에 녹여주세요."
    );
  }
  if (cards.isNineteenSpecial) {
    specialNotes.push(
      "성격카드가 19번(태양)입니다. 19의 밝은 창조성, 10이 뜻하는 전환과 기회, 그 창조성을 세상에 전하는 법을 " +
        "배우는 1(마법사)의 과제가 함께 의미를 가집니다. 글에 자연스럽게 녹여주세요."
    );
  }

  const profile: string[] = [];
  if (input.age) profile.push(`나이 ${input.age}세`);
  if (input.occupation?.trim()) profile.push(`직업 ${input.occupation.trim()}`);
  const profileBlock = profile.length
    ? `\n내담자 정보: ${profile.join(", ")} — 이 생애 단계에 맞게 조정하되, 이 정보에 없는 사실은 만들지 마세요.${
        young ? " 학생이거나 사회 진입 전 단계이니 이직·승진·투자 이야기는 쓰지 마세요." : ""
      }`
    : "\n내담자 정보: 나이와 직업은 주어지지 않았습니다. 직업, 직장 상황, 과거 경험을 짐작해서 쓰지 마세요.";

  const natureBlock = sameCard
    ? natureFacts(cards.personality, "성격카드 = 영혼카드 (같은 카드)")
    : `${natureFacts(cards.personality, "성격카드")}\n\n${natureFacts(cards.soul, "영혼카드")}`;

  return `내담자: ${nameLabel}
상담 기준일: ${input.consultDate}${profileBlock}

이번 라이트 리포트에서 다룰 카드는 다음과 같습니다. 카드 그림은 일부러 주지 않았습니다(카드 이미지 페이지에 따로 들어갑니다).

${natureBlock}

[올해카드 · 기간 ${period} (본문에는 기간을 쓰지 마세요)] ${year.id}번 ${year.nameKo}
- 키워드 3개(나눠 담을 것): ${year.keywords.join(", ")}
- 이 시기의 흐름: ${year.yearCardTheme.title} — ${points.join(" / ")}
- 이 시기의 핵심 메시지: ${year.advice}

성격카드(${getCardById(cards.personality).nameKo})와 영혼카드(${getCardById(cards.soul).nameKo})는 특정 해의 카드가 아닙니다.
${sameCard ? "이번에는 성격카드와 영혼카드가 같은 카드입니다. core.sameCardNote를 반드시 쓰세요." : "성격카드와 영혼카드가 서로 다른 카드입니다. core.sameCardNote는 빈 문자열로 두세요."}
${specialNotes.length ? "\n" + specialNotes.join("\n") : ""}

위 정보로 ${nameLabel}의 라이트 리포트를 submit_report 형식에 맞게 작성해주세요. 시스템 프롬프트의 글자 수 범위를 지키세요.`;
}

/** 라이트 리포트 제출 형식 (Anthropic 도구 스키마 / JSON 스키마 겸용) */
export function buildLiteTool() {
  const text = (description: string) => ({ type: "string" as const, description });
  const strList = (description: string, n: number, minItems = n) => ({
    type: "array" as const,
    minItems,
    maxItems: n,
    items: { type: "string" as const },
    description,
  });
  return {
    name: "submit_report",
    description: "완성된 라이트 리포트를 구조화된 형태로 제출합니다.",
    input_schema: {
      type: "object" as const,
      properties: {
        summary: strList("3줄 요약: ①타고난 기질 ②올해의 핵심 ③지금 먼저 해볼 것", 3),
        core: {
          type: "object" as const,
          properties: {
            sameCardNote: text("성격카드와 영혼카드가 같은 카드일 때만 1~2문장. 다르면 빈 문자열"),
            strengths: text("타고난 강점"),
            cautions: text("주의해야 할 성향"),
            environment: text("강점을 발휘하기 좋은 환경 (직업 이름 없이 환경의 성격으로)"),
            highlight: text("이 페이지의 핵심 한 문장 (본문 되풀이 금지)"),
          },
          required: ["sameCardNote", "strengths", "cautions", "environment", "highlight"],
        },
        year: {
          type: "object" as const,
          properties: {
            energyKeywords: strList("올해카드 키워드 중 활용할 에너지 쪽 (최소 1개)", 2, 1),
            cautionKeywords: strList("올해카드 키워드 중 주의할 부분 쪽 (최소 1개)", 2, 1),
            energyNote: text("활용할 에너지 한 문장 설명"),
            cautionNote: text("주의할 부분 한 문장 설명"),
            theme: text("올해의 핵심 주제"),
            opportunity: text("활용하면 좋은 기회"),
            choice: text("주의해야 할 선택"),
            highlight: text("올해 메시지의 핵심 한 문장 (본문 되풀이 금지)"),
          },
          required: [
            "energyKeywords",
            "cautionKeywords",
            "energyNote",
            "cautionNote",
            "theme",
            "opportunity",
            "choice",
            "highlight",
          ],
        },
        actions: strList("실천 사항 3개: 성격카드와 올해카드 조합을 반영한 구체적 행동 (각 12~64자, ~하기)", 3),
        closing: text("짧은 마무리 (2문장 이내)"),
      },
      required: ["summary", "core", "year", "actions", "closing"],
    },
  };
}
