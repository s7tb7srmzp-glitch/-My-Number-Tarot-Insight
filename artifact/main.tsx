/**
 * Claude 앱(아티팩트) 버전 진입점.
 * 화면 구성은 src/app/page.tsx와 같고, AI 호출과 PDF 저장만 Claude 앱 기능으로 바꿨다.
 * 빌드: artifact/build.sh
 */
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import IntakeForm from "@/components/IntakeForm";
import ResultView from "@/components/ResultView";
import AppHeader from "@/components/AppHeader";
import { buildReportPdfBlob, reportPdfFileName } from "@/lib/generateReportPdf";
import type { AllCardsResult } from "@/lib/numerology";
import type { IntakeInput, NarrativeSection } from "@/lib/types";
import { getInterpretationViaClaude, type Progress } from "./claudeInterpret";

type ResultStage = {
  step: "result";
  input: IntakeInput;
  cards: AllCardsResult;
  sections: NarrativeSection[];
  closing: string;
  usedAI: boolean;
  aiFailureReason?: string;
  qualityWarnings?: string[];
  summary?: string[];
  actions?: string[];
};

type Stage =
  | { step: "intake" }
  | { step: "loading"; input: IntakeInput }
  | ResultStage;

type Hot = {
  snapshot: (fn: () => unknown) => void;
  ready: (fn: (data: unknown) => void) => void;
  data?: unknown;
};
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

type Downloads = { save: (r: { filename: string; data: Blob }) => Promise<{ status: string }> };

function progressText(p: Progress | null): string {
  if (!p) return "Claude에게 요청하는 중이에요...";
  if (p.phase === "writing") {
    return p.chars > 0 ? `리포트를 쓰고 있어요 (${p.chars.toLocaleString()}자)` : "카드를 읽고 생각하는 중이에요... (1~2분 걸릴 수 있어요)";
  }
  return p.chars > 0
    ? `검수에서 찾은 ${p.issues}가지를 고쳐 쓰고 있어요 (${p.attempt}/2, ${p.chars.toLocaleString()}자)`
    : `검수에서 ${p.issues}가지 문제를 찾아 다시 쓰게 했어요 (${p.attempt}/2)...`;
}

function App({ initial }: { initial: Stage }) {
  const [stage, setStage] = useState<Stage>(initial);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const ctlRef = useRef<AbortController | null>(null);
  const stageRef = useRef(stage);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // 새 버전이 배포돼 화면이 다시 열려도 만들어 둔 리포트가 사라지지 않게 한다.
  useEffect(() => {
    hot?.snapshot(() => (stageRef.current.step === "result" ? stageRef.current : { step: "intake" }));
  }, []);

  async function handleIntakeSubmit(input: IntakeInput) {
    const ctl = new AbortController();
    ctlRef.current = ctl;
    setProgress(null);
    setNotice(null);
    setStage({ step: "loading", input });
    try {
      const data = await getInterpretationViaClaude(input, setProgress, ctl.signal);
      if (ctl.signal.aborted) return;
      setStage({ step: "result", input, ...data });
    } catch {
      // 그만두기를 누른 경우
      setStage({ step: "intake" });
    }
  }

  async function handleGenerateReport() {
    if (stage.step !== "result") return;
    setGeneratingReport(true);
    setNotice(null);
    try {
      const downloads = (await window.claude?.use("downloads")) as Downloads | null;
      if (!downloads) {
        setNotice("이 화면에서는 파일을 저장할 수 없어요. claude.ai나 Claude 앱에서 열어주세요.");
        return;
      }
      const blob = await buildReportPdfBlob(
        stage.input,
        stage.cards,
        stage.sections,
        stage.closing,
        stage.summary,
        stage.actions
      );
      await downloads.save({ filename: reportPdfFileName(stage.input), data: blob });
      setNotice("PDF를 저장했어요.");
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === "declined") setNotice("저장을 취소했어요.");
      else if (code === "host_unavailable")
        setNotice("이 앱에서는 파일을 저장할 수 없어요. 브라우저나 컴퓨터에서 열어 저장해주세요.");
      else {
        console.error(e);
        setNotice("PDF를 만드는 중 문제가 생겼어요. 잠시 후 다시 시도해주세요.");
      }
    } finally {
      setGeneratingReport(false);
    }
  }

  function handleReset() {
    ctlRef.current?.abort();
    setNotice(null);
    setStage({ step: "intake" });
  }

  return (
    <>
      <AppHeader onHome={handleReset} showHome={stage.step !== "intake"} />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:py-16">
        {stage.step === "intake" && (
          <div className="flex w-full flex-col items-center gap-4">
            <IntakeForm onSubmit={handleIntakeSubmit} submitting={false} />
            <p className="max-w-md text-center text-xs leading-relaxed text-ink-soft">
              리포트는 지금 쓰고 있는 Claude 계정의 사용량으로 만들어져요. API 키는 필요 없어요.
              처음 한 번은 Claude 사용을 허락하는 창이 떠요.
            </p>
          </div>
        )}

        {stage.step === "loading" && (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-rose-300 border-t-rose-500" />
            <p className="text-sm text-ink">{progressText(progress)}</p>
            <p className="text-xs text-ink-soft">
              검수에서 문제가 나오면 최대 2번까지 스스로 고쳐 써서, 전체 3~6분 걸릴 수 있어요.
            </p>
            <button
              onClick={handleReset}
              className="text-sm text-ink-soft underline underline-offset-2"
            >
              그만두기
            </button>
          </div>
        )}

        {stage.step === "result" && (
          <div className="flex w-full flex-col items-center gap-3">
            {notice && (
              <p className="rounded-full bg-rose-50 px-4 py-2 text-sm text-rose-700">{notice}</p>
            )}
            <ResultView
              input={stage.input}
              cards={stage.cards}
              sections={stage.sections}
              closing={stage.closing}
              usedAI={stage.usedAI}
              aiFailureReason={stage.aiFailureReason}
              qualityWarnings={stage.qualityWarnings}
              summary={stage.summary}
              actions={stage.actions}
              onGenerateReport={handleGenerateReport}
              generatingReport={generatingReport}
              onReset={handleReset}
            />
          </div>
        )}
      </main>
    </>
  );
}

function start(data: unknown) {
  const saved = data as Stage | undefined;
  const initial: Stage = saved && saved.step === "result" ? saved : { step: "intake" };
  createRoot(document.getElementById("root")!).render(<App initial={initial} />);
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
