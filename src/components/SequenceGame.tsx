"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  TrainFront,
  CheckCircle2,
  XCircle,
  Quote,
  ArrowRight,
  RotateCcw,
  Trophy,
  Flame,
  Undo2,
} from "lucide-react";
import type { SequenceItem } from "@/lib/schema";
import type { TrainAnimEvent } from "./TrainSequence3D";
import {
  appendGameHistory,
  setKickNotice,
  recordConceptAttempt,
} from "@/lib/storage";
import { MEMES, pickMeme, type MemeLine } from "@/lib/memes";
import { playCorrect, playWrong, playExplosion, playVictory } from "@/lib/sound";
import MathText from "./MathText";

const TrainSequence3D = dynamic(() => import("./TrainSequence3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[152px] w-full items-center justify-center text-xs font-semibold text-[#6E675F] sm:h-[164px]">
      Đang lắp đường ray 3D...
    </div>
  ),
});

interface SequenceGameProps {
  lessonId?: string;
  lessonTitle: string;
  sequences: SequenceItem[];
  onBack: () => void;
  onEarnXp: (xp: number) => void;
}

interface ShuffledStep {
  origIndex: number;
  text: string;
}

function shuffleSteps(steps: string[]): ShuffledStep[] {
  const indexed = steps.map((text, origIndex) => ({ origIndex, text }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  // Đảm bảo không vô tình giữ nguyên thứ tự gốc 0,1,2,3
  if (indexed.every((item, idx) => item.origIndex === idx) && indexed.length > 1) {
    [indexed[0], indexed[1]] = [indexed[1], indexed[0]];
  }
  return indexed;
}

export default function SequenceGame({
  lessonId = "",
  lessonTitle,
  sequences,
  onBack,
  onEarnXp,
}: SequenceGameProps) {
  const [index, setIndex] = useState(0);
  const [pool, setPool] = useState<ShuffledStep[]>(() =>
    sequences[0] ? shuffleSteps(sequences[0].steps) : []
  );
  const [slots, setSlots] = useState<(ShuffledStep | null)[]>([
    null,
    null,
    null,
    null,
  ]);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isExploding, setIsExploding] = useState(false);

  const [animEvent, setAnimEvent] = useState<TrainAnimEvent>("idle");
  const [animTrigger, setAnimTrigger] = useState(0);
  const [meme, setMeme] = useState<MemeLine>({
    quote: "Chạm lần lượt 4 bước để lắp toa tàu từ 1 → 4 rồi bấm Khởi hành nhé!",
    memeName: "Bác Lái Tàu",
    era: "3D",
  });
  const [speechKey, setSpeechKey] = useState(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const current = sequences[index];
  if (!current) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-8 text-center">
        <p className="text-sm text-[#6E675F]">
          Bài học này chưa có dữ liệu chuỗi trình tự (sequences).
        </p>
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile mt-4 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 py-3 text-sm font-bold text-[#FFFDF8]"
        >
          Về sảnh chính
        </button>
      </div>
    );
  }

  const filledCount = slots.filter(Boolean).length;
  const maxAllowedWrong = Math.floor(sequences.length / 2);

  function setBubble(next: MemeLine) {
    setMeme(next);
    setSpeechKey((k) => k + 1);
  }

  function triggerTrainDerailAndKick(
    finalCorrect: number,
    finalXp: number,
    reason: string
  ) {
    const explodeMeme = pickMeme(MEMES.trainExplode);
    playExplosion();
    setAnimEvent("explode");
    setAnimTrigger((n) => n + 1);
    setBubble(explodeMeme);
    setIsExploding(true);

    appendGameHistory({
      mode: "Đoàn Tàu Thứ Tự",
      lessonTitle,
      result: `Trật ray (${finalCorrect}/${sequences.length} chuyến)`,
      detail: `Đúng ${finalCorrect}/${sequences.length} chuyến tàu (< 50%) — Bác Lái Tàu đập tường thứ 4`,
      xpEarned: finalXp,
    });

    const kickTimer = window.setTimeout(() => {
      setKickNotice({
        gameName: "Đoàn Tàu Thứ Tự 3D",
        retryPath: "/play/sequence",
        correct: finalCorrect,
        total: sequences.length,
        reason,
        memeName: explodeMeme.memeName,
        memeEra: explodeMeme.era,
        quote: explodeMeme.quote,
      });
      onBack();
    }, 2400);
    timersRef.current.push(kickTimer);
  }

  function handleSelectStep(step: ShuffledStep) {
    if (submitted || isExploding) return;
    if (slots.some((s) => s?.origIndex === step.origIndex)) return;
    const nextEmpty = slots.findIndex((s) => s === null);
    if (nextEmpty === -1) return;
    const nextSlots = [...slots];
    nextSlots[nextEmpty] = step;
    setSlots(nextSlots);
  }

  function handleRemoveSlot(slotIdx: number) {
    if (submitted || isExploding) return;
    const nextSlots = [...slots];
    nextSlots[slotIdx] = null;
    setSlots(nextSlots);
  }

  function handleClearSlots() {
    if (submitted || isExploding) return;
    setSlots([null, null, null, null]);
  }

  function handleDepart() {
    if (submitted || isExploding || filledCount < 4) return;
    const allCorrect = slots.every((s, idx) => s?.origIndex === idx);
    setSubmitted(true);
    setIsCorrect(allCorrect);
    if (lessonId) {
      recordConceptAttempt(lessonId, current.concept_id, allCorrect);
    }

    if (allCorrect) {
      playCorrect();
      const nextCorrect = correctCount + 1;
      const nextXp = sessionXp + 30;
      setCorrectCount(nextCorrect);
      setSessionXp(nextXp);
      onEarnXp(30);
      setAnimEvent("correct");
      setAnimTrigger((n) => n + 1);
      setBubble(pickMeme(MEMES.trainCorrect, meme.quote));
    } else {
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);

      if (nextWrong > maxAllowedWrong) {
        triggerTrainDerailAndKick(
          correctCount,
          sessionXp,
          `Bạn lắp sai quá giới hạn (${nextWrong}/${sequences.length} chuyến). Đoàn tàu trật ray nổ tung và Bác Lái Tàu bay thẳng vào màn hình!`
        );
      } else {
        playWrong();
        setAnimEvent("wrong");
        setAnimTrigger((n) => n + 1);
        const idx = Math.min(MEMES.trainWrong.length - 1, nextWrong - 1);
        setBubble(MEMES.trainWrong[idx]);
      }
    }
  }

  function handleNext() {
    if (isExploding) return;
    if (index + 1 >= sequences.length) {
      if (correctCount / sequences.length < 0.5) {
        triggerTrainDerailAndKick(
          correctCount,
          sessionXp,
          `Đúng dưới 50% (${correctCount}/${sequences.length} chuyến tàu). Cả đoàn tàu trật ray phát nổ lớn!`
        );
        return;
      }

      appendGameHistory({
        mode: "Đoàn Tàu Thứ Tự",
        lessonTitle,
        result: `Về ga (${correctCount}/${sequences.length} chuyến)`,
        detail: `Độ chính xác ${Math.round((correctCount / sequences.length) * 100)}%`,
        xpEarned: sessionXp,
      });
      playVictory();
      setFinished(true);
      return;
    }

    const nextIdx = index + 1;
    setIndex(nextIdx);
    setPool(shuffleSteps(sequences[nextIdx].steps));
    setSlots([null, null, null, null]);
    setSubmitted(false);
    setIsCorrect(false);
    setAnimEvent("idle");
    setBubble({
      quote: "Chuyến tàu tiếp theo đã vào ga! Lắp chuẩn 4 toa nha!",
      memeName: "Chuyến Kế Tiếp",
      era: "3D",
    });
  }

  function handleRestart() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIndex(0);
    setPool(shuffleSteps(sequences[0].steps));
    setSlots([null, null, null, null]);
    setSubmitted(false);
    setIsCorrect(false);
    setCorrectCount(0);
    setWrongCount(0);
    setSessionXp(0);
    setFinished(false);
    setIsExploding(false);
    setAnimEvent("idle");
    setAnimTrigger((n) => n + 1);
    setBubble({
      quote: "Chạm lần lượt 4 bước để lắp toa tàu từ 1 → 4 rồi bấm Khởi hành nhé!",
      memeName: "Bác Lái Tàu",
      era: "3D",
    });
  }

  if (finished) {
    const accuracy = Math.round((correctCount / sequences.length) * 100);
    return (
      <div className="mx-auto max-w-2xl px-4 pb-10 pt-6">
        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6B8E78]/15 text-[#4E705B]">
            <Trophy className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold text-[#211F1C]">
            Đoàn tàu về ga an toàn!
          </h2>
          <p className="mt-1 text-sm text-[#6E675F]">
            Kết quả đã được cộng XP và ghi vào lịch sử xuất CSV.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#6B8E78]/15 p-4">
              <p className="text-xs font-semibold text-[#3D5B48]">Chuyến tàu chuẩn</p>
              <p className="mt-1 text-2xl font-extrabold text-[#23382B]">
                {correctCount}/{sequences.length} ({accuracy}%)
              </p>
            </div>
            <div className="rounded-2xl bg-[#E2A84B]/20 p-4">
              <p className="text-xs font-semibold text-[#8A5F16]">XP thưởng</p>
              <p className="mt-1 text-2xl font-extrabold text-[#4A3208]">
                +{sessionXp} XP
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleRestart}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#D8CFC0] border-b-[#B9AE9C] bg-white px-5 text-sm font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
            >
              <RotateCcw className="h-4 w-4" />
              Chạy lại tuyến này
            </button>
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36]"
            >
              Về sảnh chính
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mx-auto max-w-2xl px-4 pb-10 pt-4 ${
        isExploding ? "animate-screen-explode" : ""
      }`}
    >
      {/* Overlay Bác Lái Tàu văng đập bức tường thứ 4 khi tàu trật ray nổ tung */}
      {isExploding && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="animate-flash-boom absolute inset-0 bg-gradient-to-br from-[#FDE6C4] via-[#D93829] to-[#2D2B28]" />
          <svg
            viewBox="0 0 400 400"
            className="absolute inset-0 h-full w-full opacity-70"
            aria-hidden="true"
          >
            <g stroke="#FFFDF8" strokeWidth="2.5" strokeLinecap="round" fill="none">
              <path d="M200 200 L110 80 L50 30" />
              <path d="M200 200 L300 100 L370 60" />
              <path d="M200 200 L320 270 L380 340" />
              <path d="M200 200 L90 280 L30 350" />
              <circle cx="200" cy="200" r="50" strokeDasharray="12 8" opacity="0.7" />
            </g>
          </svg>
          <div className="animate-fourth-wall relative flex flex-col items-center">
            <svg
              viewBox="0 0 220 220"
              className="h-56 w-56 drop-shadow-2xl sm:h-64 sm:w-64"
              aria-label="Bác Lái Tàu đập vào màn hình"
            >
              <ellipse cx="110" cy="118" rx="84" ry="76" fill="#D93829" stroke="#8E1C12" strokeWidth="5" />
              {/* Mũ lái tàu bị lệch */}
              <rect x="40" y="34" width="140" height="30" rx="10" fill="#2D2B28" transform="rotate(-8 110 49)" />
              <rect x="94" y="42" width="32" height="12" rx="4" fill="#E2A84B" transform="rotate(-8 110 49)" />
              {/* Mắt lồi choáng váng */}
              <circle cx="76" cy="112" r="24" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="3.5" />
              <circle cx="80" cy="112" r="9" fill="#2D2B28" />
              <circle cx="144" cy="112" r="18" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="3.5" />
              <circle cx="140" cy="112" r="7" fill="#2D2B28" />
              <line x1="52" y1="84" x2="96" y2="96" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              <line x1="168" y1="84" x2="124" y2="96" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              {/* Miệng ngậm còi */}
              <ellipse cx="110" cy="156" rx="22" ry="15" fill="#2D2B28" />
              <rect x="116" y="150" width="34" height="12" rx="5" fill="#E2A84B" />
            </svg>
            <div className="mt-2 max-w-xs rounded-2xl border-2 border-[#FFFDF8] bg-[#2D2B28]/95 px-4 py-2.5 text-center text-[#FFFDF8] shadow-xl">
              <p className="text-base font-black text-[#E2A84B]">
                BÙM!! TÀU TRẬT RAY ĐẬP TƯỜNG THỨ 4
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#F5F2EB]">
                Đúng {correctCount}/{sequences.length} chuyến tàu — Đang về sảnh...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E7DFD1] bg-[#FFFDF8] px-3 py-2 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Sảnh chính
        </button>

        <div className="flex items-center gap-2">
          {wrongCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D93829]/12 px-2.5 py-1 text-xs font-extrabold text-[#B8281C]">
              <Flame className="h-3.5 w-3.5" />
              Độ tức: {wrongCount}/{maxAllowedWrong + 1}
            </span>
          )}
          <span className="rounded-full border border-[#E5DEC9] bg-[#FFFDF8] px-3 py-1 text-xs font-bold text-[#2D2B28]">
            Chuyến {index + 1} / {sequences.length}
          </span>
        </div>
      </div>

      {/* Thanh tiến độ */}
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E7DFD1]">
        <div
          className="h-full rounded-full bg-[#E2A84B] transition-all duration-300"
          style={{
            width: `${((index + (submitted ? 1 : 0)) / sequences.length) * 100}%`,
          }}
        />
      </div>

      {/* Tiểu cảnh 3D: Đoàn Tàu Thứ Tự */}
      <section className="mt-3 overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#F5F2EB] px-3 pb-1 pt-2.5 shadow-sm">
        <div className="flex justify-center">
          <div
            key={speechKey}
            className="animate-bubble-pop max-w-md rounded-2xl border border-[#E2D9C5] bg-[#FFFDF8] px-3.5 py-1.5 text-center shadow-2xs"
          >
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#B55436]">
              Meme · {meme.memeName} ({meme.era})
            </span>
            <p className="text-xs font-semibold text-[#2D2B28]">“{meme.quote}”</p>
          </div>
        </div>
        <TrainSequence3D
          event={animEvent}
          eventTrigger={animTrigger}
          filledCount={filledCount}
          wrongCount={wrongCount}
        />
      </section>

      {/* Khu vực lắp 4 toa tàu */}
      <div className="mt-3 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#9A6B19]">
              Xếp thứ tự chuẩn (Toa 1 → Toa 4)
            </p>
            <h2 className="mt-1 text-base font-extrabold text-[#211F1C] sm:text-lg">
              {current.title}
            </h2>
          </div>
          {!submitted && filledCount > 0 && (
            <button
              type="button"
              onClick={handleClearSlots}
              className="inline-flex items-center gap-1 rounded-xl bg-[#F5F2EB] px-2.5 py-1.5 text-xs font-bold text-[#5C554D] hover:bg-[#EAE3D5]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Xếp lại
            </button>
          )}
        </div>

        {/* 4 khe toa tàu */}
        <div className="mt-4 space-y-2">
          {slots.map((slot, slotIdx) => {
            const slotIsRight =
              submitted && slot !== null && slot.origIndex === slotIdx;
            const slotIsWrong =
              submitted && slot !== null && slot.origIndex !== slotIdx;

            let slotClass =
              "border-dashed border-[#D5C9B6] bg-[#FAF7F2] text-[#8E8579]";
            if (slot) {
              slotClass =
                "border-solid border-[#E2A84B] bg-[#FDF5E2] text-[#211F1C]";
            }
            if (slotIsRight) {
              slotClass =
                "border-solid border-[#6B8E78] bg-[#6B8E78]/15 text-[#23382B]";
            } else if (slotIsWrong) {
              slotClass =
                "border-solid border-[#D93829] bg-[#D93829]/12 text-[#8E1C12]";
            }

            return (
              <button
                key={slotIdx}
                type="button"
                disabled={!slot || submitted || isExploding}
                onClick={() => handleRemoveSlot(slotIdx)}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${slotClass}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2D2B28] text-xs font-extrabold text-[#FFFDF8]">
                  {slotIdx + 1}
                </span>
                <span className="flex-1">
                  {slot ? (
                    <MathText text={slot.text} />
                  ) : (
                    `Chạm một bước bên dưới để lắp vào Toa ${slotIdx + 1}...`
                  )}
                </span>
                {slotIsRight && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4E705B]" />
                )}
                {slotIsWrong && (
                  <XCircle className="h-4 w-4 shrink-0 text-[#D93829]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Kho 4 mảnh bước bị xáo trộn */}
        {!submitted && (
          <div className="mt-4">
            <p className="text-xs font-bold text-[#7A7267]">
              Các bước cần lắp (chạm theo thứ tự):
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {pool.map((step) => {
                const used = slots.some((s) => s?.origIndex === step.origIndex);
                return (
                  <button
                    key={step.origIndex}
                    type="button"
                    disabled={used || isExploding}
                    onClick={() => handleSelectStep(step)}
                    className={`btn-tactile rounded-2xl border px-4 py-3 text-left text-xs font-bold transition sm:text-sm ${
                      used
                        ? "border-[#ECE5D8] border-b-[#ECE5D8] bg-[#FAF7F2] text-[#B3AA9D] line-through"
                        : "border-[#E5DEC9] border-b-[#CFC4B0] bg-white text-[#2D2B28] hover:border-[#D97757] hover:bg-[#FAF7F2]"
                    }`}
                  >
                    <MathText text={step.text} />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={filledCount < 4 || isExploding}
              onClick={handleDepart}
              className="btn-tactile mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-5 text-sm font-extrabold text-[#FFFDF8] hover:bg-[#C86849] disabled:border-[#CFC4B0] disabled:bg-[#E5DEC9] disabled:text-[#8E8579] sm:text-base"
            >
              <TrainFront className="h-5 w-5" />
              Khởi hành! ({filledCount}/4 toa)
            </button>
          </div>
        )}

        {/* Kết quả + Thứ tự chuẩn + Giải thích */}
        {submitted && !isExploding && (
          <div className="mt-5 space-y-3 border-t border-[#ECE5D8] pt-4">
            <div
              className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold ${
                isCorrect
                  ? "bg-[#6B8E78]/15 text-[#23382B]"
                  : "bg-[#D93829]/12 text-[#8E1C12]"
              }`}
            >
              <span>
                {isCorrect
                  ? "Tuyệt vời! 4 toa khớp nối chuẩn xác 100%!"
                  : "Sai thứ tự toa rồi! Xem lại trình tự đúng bên dưới:"}
              </span>
              {isCorrect && (
                <span className="rounded-full bg-[#2D2B28] px-2.5 py-0.5 text-xs font-extrabold text-[#FDE6C4]">
                  +30 XP
                </span>
              )}
            </div>

            {!isCorrect && (
              <ol className="space-y-1.5 rounded-2xl bg-[#F5F2EB] p-4 text-xs font-semibold text-[#2D2B28] sm:text-sm">
                {current.steps.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-extrabold text-[#4E705B]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            )}

            <p className="rounded-2xl bg-[#F5F2EB] p-3.5 text-sm leading-relaxed text-[#46413B]">
              <span className="font-bold text-[#211F1C]">Giải thích: </span>
              <MathText text={current.explanation} />
            </p>

            <div className="rounded-2xl border border-[#E7DFD1] bg-white p-3.5 text-xs text-[#5C554D]">
              <span className="inline-flex items-center gap-1 font-bold uppercase text-[#7A7267]">
                <Quote className="h-3 w-3" />
                Trích dẫn nguồn
              </span>
              <p className="mt-1.5 italic leading-relaxed">
                “{current.source_quote}”
              </p>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36] sm:text-base"
            >
              {index + 1 >= sequences.length ? "Xem tổng kết" : "Chuyến tàu tiếp theo"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
