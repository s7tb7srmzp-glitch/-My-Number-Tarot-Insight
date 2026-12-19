"use client";

import { useState } from "react";
import DateSelect from "@/components/DateSelect";
import { CONSULT_TOPICS } from "@/lib/liteReport";
import type { ConsultInfo, IntakeInput, ReportEdition } from "@/lib/types";

type Props = {
  onSubmit: (input: IntakeInput) => void;
  submitting: boolean;
};

const MIN_QUESTION_LENGTH = 10;

function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export default function IntakeForm({ onSubmit, submitting }: Props) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [occupation, setOccupation] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [consultDate, setConsultDate] = useState(todayIso());
  const [question, setQuestion] = useState("");
  const [edition, setEdition] = useState<ReportEdition>("lite");
  const lite = edition === "lite";
  const [error, setError] = useState<string | null>(null);
  // 라이트: 실제 상담 내용 반영 (모두 선택)
  const [topic, setTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [concern, setConcern] = useState("");
  const [consultMessage, setConsultMessage] = useState("");
  const [counselorNote, setCounselorNote] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("이름을 입력해주세요. 리포트 표지와 본문에 들어가요.");
      return;
    }
    const trimmedQuestion = question.trim();
    if (!lite && trimmedQuestion && trimmedQuestion.length < MIN_QUESTION_LENGTH) {
      setError(
        `질문이 너무 짧아요. AI가 사정을 짐작하지 않도록 무엇이 궁금한지 한 문장으로 적어주세요 (${MIN_QUESTION_LENGTH}자 이상, 예: "올해 이직해도 괜찮을까요?").`
      );
      return;
    }
    if (!birthDate) {
      setError("생년월일을 입력해주세요.");
      return;
    }
    const [yStr, mStr, dStr] = birthDate.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    if (!year || !month || !day) {
      setError("생년월일 형식을 확인해주세요.");
      return;
    }

    const trimmedAge = age.trim();
    const parsedAge = trimmedAge ? Number(trimmedAge) : undefined;

    const consult: ConsultInfo = {
      topic: (topic === "기타" ? customTopic.trim() : topic) || undefined,
      concern: concern.trim() || undefined,
      message: consultMessage.trim() || undefined,
      counselorNote: counselorNote.trim() || undefined,
    };
    const hasConsultInput = Object.values(consult).some(Boolean);

    onSubmit({
      name: name.trim(),
      ...(lite && hasConsultInput ? { consult } : {}),
      birth: { year, month, day },
      consultDate: consultDate || todayIso(),
      questions: lite || !trimmedQuestion ? [] : [trimmedQuestion],
      edition,
      age: parsedAge && Number.isFinite(parsedAge) ? parsedAge : undefined,
      occupation: occupation.trim() || undefined,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md mx-auto flex flex-col gap-5 rounded-3xl border border-rose-200 bg-white/70 p-6 shadow-sm backdrop-blur-sm sm:p-8"
    >
      <div className="text-center">
        <p className="text-sm tracking-widest text-rose-500">윤슬의 수비학 타로</p>
        <h1 className="mt-1 text-2xl font-medium text-ink sm:text-3xl">
          나의 숫자, 나의 이야기
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          생년월일을 입력하면 성격 · 영혼 · 작년 · 올해 · 내년 카드를 자동으로 계산해
          당신의 삶이 흘러온 이야기를 들려드려요.
        </p>
      </div>

      <label className="flex flex-col gap-1.5 text-sm text-ink">
        이름
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="상담을 받으실 분의 이름"
          className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
        />
      </label>

      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1.5 text-sm text-ink">
          나이 <span className="text-ink-soft">(선택)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="예: 35"
            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
          />
        </label>
        <label className="flex flex-1 flex-col gap-1.5 text-sm text-ink">
          직업 <span className="text-ink-soft">(선택)</span>
          <input
            type="text"
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
            placeholder="예: 회사원"
            maxLength={40}
            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
          />
        </label>
      </div>
      <p className="-mt-3 text-xs text-ink-soft">
        나이·직업을 알려주시면 조언을 그 상황에 맞게 조정해드려요.
      </p>

      <DateSelect
        label="생년월일"
        required
        value={birthDate}
        onChange={setBirthDate}
      />

      <DateSelect
        label="상담 기준일"
        value={consultDate}
        onChange={(v) => setConsultDate(v || todayIso())}
        hint="올해/작년/내년 카드는 생일을 기준으로 계산돼요. 기본값은 오늘 날짜예요."
        yearFrom={new Date().getFullYear() - 1}
        yearTo={new Date().getFullYear() + 1}
      />

      <fieldset className="flex flex-col gap-2 text-sm text-ink">
        <legend className="mb-1">리포트 종류</legend>
        <div className="flex gap-2">
          {(
            [
              ["full", "정식", "성격·영혼 + 3년 흐름 + 질문 1개 답변"],
              ["lite", "라이트", "기질 + 올해 흐름 + 상담 반영 (후기 보너스용)"],
            ] as const
          ).map(([value, label, desc]) => (
            <label
              key={value}
              className={`flex flex-1 cursor-pointer flex-col rounded-xl border px-3 py-2 ${
                edition === value ? "border-rose-400 bg-rose-50" : "border-rose-200 bg-white"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="edition"
                  value={value}
                  checked={edition === value}
                  onChange={() => setEdition(value)}
                />
                {label}
              </span>
              <span className="mt-0.5 text-xs text-ink-soft">{desc}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {!lite && (
        <label className="flex flex-col gap-1.5 text-sm text-ink">
          <span>
            궁금한 점 <span className="text-ink-soft">(선택, 1개)</span>
          </span>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="예: 올해 이직해도 괜찮을까요?"
            maxLength={120}
            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
          />
          <span className="text-xs text-ink-soft">
            무엇이 궁금한지 한 문장으로 적어주세요. 너무 짧으면 답이 일반론이 돼요.
          </span>
        </label>
      )}

      {lite && (
        <details className="rounded-2xl border border-rose-100 bg-white/60 px-4 py-3 text-sm text-ink">
          <summary className="cursor-pointer font-medium">상담 내용 반영 (선택)</summary>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            한두 문장만 적어도 6~8쪽에 반영돼요. 비워 두면 카드 해석만으로 만들어요. 고민과 상담 메시지는 PDF에 그대로
            실리지 않고, 이 화면을 닫으면 저장되지 않아요.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              상담 주제
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200">
                <option value="">선택 안 함</option>
                {CONSULT_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="기타">기타 (직접 입력)</option>
              </select>
            </label>
            {topic === "기타" && (
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="상담 주제를 적어주세요"
                maxLength={30}
                className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
              />
            )}
            <label className="flex flex-col gap-1">
              내담자의 핵심 고민
              <textarea
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                rows={2}
                maxLength={200}
                placeholder="예: 헤어진 연인과 다시 연락해도 될지 고민"
                className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
              />
            </label>
            <label className="flex flex-col gap-1">
              상담에서 전한 핵심 메시지
              <textarea
                value={consultMessage}
                onChange={(e) => setConsultMessage(e.target.value)}
                rows={2}
                maxLength={200}
                placeholder="예: 서두르기보다 내 감정부터 정리하는 시기라고 전함"
                className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
              />
            </label>
            <label className="flex flex-col gap-1">
              상담사의 한마디 <span className="text-xs text-ink-soft">(PDF 마지막 쪽에 입력한 그대로 실려요)</span>
              <textarea
                value={counselorNote}
                onChange={(e) => setCounselorNote(e.target.value)}
                rows={2}
                maxLength={120}
                placeholder="예: 상담 때 말씀하신 계획, 천천히 해 보셔도 괜찮아요."
                className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
              />
            </label>
          </div>
        </details>
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="mt-2 rounded-full bg-rose-500 px-6 py-3 text-sm font-medium tracking-wide text-white shadow-sm transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "카드를 계산하고 있어요..." : "카드 계산하고 상담 시작하기"}
      </button>
    </form>
  );
}
