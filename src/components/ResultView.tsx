import CardBadge from "./CardBadge";
import { groupSections } from "@/lib/sectionGrouping";
import type { AllCardsResult } from "@/lib/numerology";
import { ROLE_PERSONALITY, ROLE_SOUL } from "@/lib/liteReport";
import { getCardById } from "@/lib/cardData";
import { personalYearPeriod } from "@/lib/prompt";
import type { IntakeInput, LiteReport, NarrativeSection } from "@/lib/types";

type Props = {
  input: IntakeInput;
  cards: AllCardsResult;
  sections: NarrativeSection[];
  closing: string;
  usedAI: boolean;
  aiFailureReason?: string;
  qualityWarnings?: string[];
  summary?: string[];
  actions?: string[];
  liteReport?: LiteReport;
  onGenerateReport: () => void;
  generatingReport: boolean;
  onReset: () => void;
};

function SectionBlock({ section }: { section: NarrativeSection }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-base font-medium text-rose-600">{section.heading}</h3>
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">
        {section.body}
      </p>
    </section>
  );
}

function Part({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-sm font-medium text-rose-600">{label}</h4>
      <p className="text-[15px] leading-relaxed text-ink">{text}</p>
    </div>
  );
}

function KeyLine({ text }: { text: string }) {
  return (
    <p className="rounded-xl border-l-4 border-rose-400 bg-rose-50 px-4 py-3 text-base font-medium leading-relaxed text-ink">
      {text}
    </p>
  );
}

/** 라이트 리포트 화면: PDF와 같은 순서·소제목으로 보여준다 */
function LiteBody({ report, cards, input }: { report: LiteReport; cards: AllCardsResult; input: IntakeInput }) {
  const same = cards.personality === cards.soul;
  const Y = getCardById(cards.thisYear);
  const card = "flex flex-col gap-4 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm sm:p-8";
  return (
    <>
      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">한눈에 보는 나의 이야기</h2>
        {["나의 타고난 힘", "반복하기 쉬운 행동 패턴", "올해의 핵심 메시지"].map((t, i) => (
          <Part key={t} label={`${i + 1}. ${t}`} text={report.summary[i]} />
        ))}
      </div>

      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">나를 구성하는 두 가지 카드</h2>
        <div className="flex justify-center gap-5">
          <CardBadge roleLabel="성격카드" cardId={cards.personality} highlight size="lg" />
          <CardBadge roleLabel="영혼카드" cardId={cards.soul} highlight size="lg" />
        </div>
        <p className="text-center text-xs leading-relaxed text-ink-soft">
          성격카드 · {ROLE_PERSONALITY}
          <br />
          영혼카드 · {ROLE_SOUL}
        </p>
        <Part label={same ? "두 카드에 공통으로 나타나는 기질" : "두 카드의 관계"} text={report.relation} />
      </div>

      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">타고난 기질과 행동 패턴</h2>
        <KeyLine text={report.core.highlight} />
        <Part label="생각하는 방식과 원동력" text={report.core.mindset} />
        <Part label="강점이 지나칠 때" text={report.core.strengthChain} />
        <Part label="관계와 갈등에서" text={report.core.relationships} />
        <Part label="힘이 나는 환경" text={report.core.environment} />
      </div>

      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">올해의 카드</h2>
        <div className="flex justify-center">
          <CardBadge roleLabel="올해카드" cardId={cards.thisYear} highlight size="lg" />
        </div>
        <p className="text-center text-xs text-ink-soft">
          적용 기간 {personalYearPeriod(cards.anchorYear, input.birth.month, input.birth.day)} · {Y.yearCardTheme.title} · 키워드{" "}
          {Y.keywords.join(" · ")}
        </p>
        <Part label="올해의 핵심 테마" text={report.year.theme} />
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl border border-rose-100 bg-white p-3">
            <p className="text-xs text-rose-600">활용할 에너지</p>
            <p className="font-medium text-ink">{report.year.energyTraits.join(" · ")}</p>
            <p className="mt-1 leading-relaxed text-ink">{report.year.energyNote}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
            <p className="text-xs text-rose-600">지나칠 때 주의할 점</p>
            <p className="font-medium text-ink">{report.year.excessTraits.join(" · ")}</p>
            <p className="mt-1 leading-relaxed text-ink">{report.year.excessNote}</p>
          </div>
        </div>
      </div>

      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">타고난 기질과 올해의 카드가 만날 때</h2>
        <KeyLine text={report.combo.highlight} />
        <Part label="일과 성장" text={report.combo.work} />
        <Part label="금전과 선택" text={report.combo.money} />
        <Part label="인간관계와 연애" text={report.combo.relationships} />
        <Part label="나 자신과 내면의 변화" text={report.combo.inner} />
        {report.combo.consultNote && <Part label="오늘의 고민과 연결해 보면" text={report.combo.consultNote} />}
      </div>

      <div className={card}>
        <h2 className="text-center text-lg font-medium text-ink">나를 위한 실천 가이드</h2>
        <ul className="flex flex-col gap-2 text-[15px] leading-relaxed text-ink">
          {report.actions.map((a, i) => (
            <li key={i}>☐ {a}</li>
          ))}
        </ul>
        <p className="text-[15px] leading-relaxed text-ink">{report.closing}</p>
        {input.consult?.counselorNote?.trim() && (
          <Part label="상담사의 한마디 (입력한 그대로 실려요)" text={input.consult.counselorNote.trim()} />
        )}
      </div>
    </>
  );
}

export default function ResultView({
  input,
  cards,
  sections,
  closing,
  usedAI,
  aiFailureReason,
  qualityWarnings,
  summary,
  actions,
  liteReport,
  onGenerateReport,
  generatingReport,
  onReset,
}: Props) {
  const nameLabel = input.name?.trim() ? `${input.name.trim()}님` : "내담자님";
  const lite = input.edition === "lite";

  const {
    core: coreSections,
    flow: flowSections,
    question: questionSections,
    other: otherSections,
  } = groupSections(sections, input.questions);

  let statusNote: string | null = null;
  if (!usedAI) {
    statusNote = aiFailureReason
      ? `AI 호출에 실패해 기본 서사로 보여드리고 있어요. (${aiFailureReason})`
      : "AI 연동 키가 설정되지 않아 기본 서사로 보여드리고 있어요.";
  }

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-10 px-4 pb-16">
      <div className="text-center">
        <p className="text-sm tracking-widest text-rose-500">상담 리포트</p>
        <h1 className="mt-1 text-2xl font-medium text-ink sm:text-3xl">
          {nameLabel}의 이야기
        </h1>
        {statusNote && <p className="mt-2 text-xs text-ink-soft">{statusNote}</p>}
      </div>

      {qualityWarnings && qualityWarnings.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-ink">
          <p className="font-medium">검수가 필요한 부분이 있어요 (PDF에는 표시되지 않아요)</p>
          <ul className="mt-2 list-disc pl-5 text-xs leading-relaxed">
            {qualityWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {!liteReport && summary && summary.length > 0 && (
        <div className="rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm sm:p-8">
          <h2 className="text-center text-lg font-medium text-ink">세 줄 요약</h2>
          <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-relaxed text-ink">
            {summary.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        </div>
      )}

      {lite && liteReport ? (
        <LiteBody report={liteReport} cards={cards} input={input} />
      ) : (
        <>
      {/* 그룹 1: 타고난 나 (성격 + 영혼) */}
      <div className="flex flex-col gap-5 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8">
        <h2 className="text-center text-lg font-medium text-ink">
          타고난 나 — 성격과 영혼
        </h2>
        <div className="flex justify-center gap-5">
          <CardBadge roleLabel="성격카드" cardId={cards.personality} highlight size="lg" />
          <CardBadge roleLabel="영혼카드" cardId={cards.soul} highlight size="lg" />
        </div>
        <div className="flex flex-col gap-6 border-t border-rose-100 pt-5">
          {coreSections.map((s, i) => (
            <SectionBlock key={i} section={s} />
          ))}
        </div>
      </div>

      {/* 그룹 2: 3년의 흐름 스프레드 (작년 - 올해 - 내년) */}
      <div className="flex flex-col gap-5 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8">
        <h2 className="text-center text-lg font-medium text-ink">
          {lite ? "올해의 흐름" : "3년의 흐름 — 작년 · 올해 · 내년"}
        </h2>
        <p className="text-center text-xs text-ink-soft">
          {lite ? "올해카드는" : "이 세 장은"} 1월~12월 달력이 아니라 {nameLabel}의 생일({input.birth.month}월{" "}
          {input.birth.day}일)을 기준으로 나뉘어요. 생일부터 다음 생일 전날까지가 한 해로
          이어집니다.
        </p>
        <div className="flex items-end justify-center gap-3 py-2 sm:gap-5">
          {!lite && (
            <CardBadge
              roleLabel="작년카드"
              cardId={cards.lastYear}
              wrapperClassName="-rotate-6 translate-y-2"
            />
          )}
          <CardBadge
            roleLabel="올해카드"
            cardId={cards.thisYear}
            highlight
            size="lg"
            wrapperClassName="z-10"
          />
          {!lite && (
            <CardBadge
              roleLabel="내년카드"
              cardId={cards.nextYear}
              wrapperClassName="rotate-6 translate-y-2"
            />
          )}
        </div>
        <div className="flex flex-col gap-6 border-t border-rose-100 pt-5">
          {flowSections.map((s, i) => (
            <SectionBlock key={i} section={s} />
          ))}
        </div>
      </div>

        </>
      )}

      {/* 그룹 3: 질문에 대한 답 */}
      {questionSections.length > 0 && (
        <div className="flex flex-col gap-6 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8">
          <h2 className="text-center text-lg font-medium text-ink">
            궁금하셨던 점에 대한 답
          </h2>
          {questionSections.map((s, i) => (
            <SectionBlock key={i} section={s} />
          ))}
        </div>
      )}

      {otherSections.length > 0 && (
        <div className="flex flex-col gap-6 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8">
          {otherSections.map((s, i) => (
            <SectionBlock key={i} section={s} />
          ))}
        </div>
      )}

      {!liteReport && (
        <div className="rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8">
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-soft italic">{closing}</p>
        </div>
      )}

      {!liteReport && actions && actions.length > 0 && (
        <div className="rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm sm:p-8">
          <h2 className="text-center text-lg font-medium text-ink">오늘부터 해볼 세 가지</h2>
          <ul className="mt-3 flex flex-col gap-2 text-[15px] leading-relaxed text-ink">
            {actions.map((a, i) => (
              <li key={i}>□ {a}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <button
          onClick={onGenerateReport}
          disabled={generatingReport}
          className="w-full rounded-full bg-rose-500 px-6 py-3 text-sm font-medium tracking-wide text-white shadow-sm transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {generatingReport ? "리포트를 만들고 있어요..." : "상담 리포트 생성 (PDF)"}
        </button>
        <button
          onClick={onReset}
          className="w-full rounded-full border border-rose-300 px-6 py-3 text-sm font-medium tracking-wide text-rose-600 transition hover:bg-rose-50 sm:w-auto"
        >
          새 상담 시작하기
        </button>
      </div>
    </div>
  );
}
