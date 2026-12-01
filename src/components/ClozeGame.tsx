"use client";

import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Lightbulb,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Quote,
  ArrowRight,
  RotateCcw,
  Keyboard,
  ListChecks,
  Trophy,
  Flame,
} from "lucide-react";
import type { ClozeItem, LessonData } from "@/lib/schema";
import { isClozeTypedAnswerCorrect } from "@/lib/fuzzy";
import type { ClozeAnimEvent } from "./ClozeBridge3D";
import {
  appendGameHistory,
  setKickNotice,
  recordConceptAttempt,
  resolveConceptId,
} from "@/lib/storage";
import { MEMES, pickMeme, type MemeLine } from "@/lib/memes";
import { playCorrect, playWrong, playExplosion, playVictory } from "@/lib/sound";
import MathText from "./MathText";

const ClozeBridge3D = dynamic(() => import("./ClozeBridge3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[152px] w-full items-center justify-center text-xs font-semibold text-[#6E675F] sm:h-[164px]">
      Đang dựng Cầu Chỗ Trống 3D...
    </div>
  ),
});

interface ClozeGameProps {
  lessonId?: string;
  lesson?: LessonData;
  lessonTitle?: string;
  items: ClozeItem[];
  onBack: () => void;
  onEarnXp: (xp: number) => void;
}

const BASE_XP = 20;

export default function ClozeGame({
  lessonId = "",
  lesson,
  lessonTitle = "Bài học MemoQuest",
  items,
  onBack,
  onEarnXp,
}: ClozeGameProps) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<"choice" | "type">("choice");
  const [typedAnswer, setTypedAnswer] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [earnedXpForQuestion, setEarnedXpForQuestion] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isExploding, setIsExploding] = useState(false);

  // Trạng thái tiểu cảnh 3D Cầu Chỗ Trống
  const [animEvent, setAnimEvent] = useState<ClozeAnimEvent>("idle");
  const [animTrigger, setAnimTrigger] = useState(0);
  const [meme, setMeme] = useState<MemeLine>({
    quote: "Cầu hở một nhịp kìa, điền chuẩn để qua cầu nhé!",
    memeName: "Vào Việc Thôi",
    era: "2022",
  });
  const [speechKey, setSpeechKey] = useState(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const current = items[index];
  if (!current) return null;

  const maxAllowedWrong = Math.floor(items.length / 2);

  function setBubble(nextMeme: MemeLine) {
    setMeme(nextMeme);
    setSpeechKey((k) => k + 1);
  }

  function triggerBridgeExplosionAndKick(
    finalCorrect: number,
    finalXp: number,
    reasonText: string
  ) {
    const explodeMeme = pickMeme(MEMES.clozeExplode);
    playExplosion();
    setAnimEvent("explode");
    setAnimTrigger((n) => n + 1);
    setBubble(explodeMeme);
    setIsExploding(true);

    appendGameHistory({
      mode: "Điền khuyết",
      lessonTitle,
      result: "Cầu nổ (< 50%)",
      detail: `Đúng ${finalCorrect}/${items.length} câu — Bé đất sét đập tường thứ 4`,
      xpEarned: finalXp,
    });

    const kickTimer = window.setTimeout(() => {
      setKickNotice({
        gameName: "Điền khuyết (Cầu Chỗ Trống)",
        retryPath: "/play/cloze",
        correct: finalCorrect,
        total: items.length,
        reason: reasonText,
        memeName: explodeMeme.memeName,
        memeEra: explodeMeme.era,
        quote: explodeMeme.quote,
      });
      onBack();
    }, 2400);
    timersRef.current.push(kickTimer);
  }

  function handleUseHint() {
    if (usedHint || submitted || isExploding) return;
    setUsedHint(true);
    setAnimEvent("hint");
    setAnimTrigger((n) => n + 1);
    setBubble(pickMeme(MEMES.clozeHint));
  }

  function evaluateAnswer(userAnswer: string) {
    if (submitted || isExploding) return;
    const correct = isClozeTypedAnswerCorrect(userAnswer, current.answer);
    const xpGain = correct ? (usedHint ? BASE_XP / 2 : BASE_XP) : 0;

    setSelectedOption(userAnswer);
    setSubmitted(true);
    setIsCorrect(correct);
    setEarnedXpForQuestion(xpGain);

    // Ghi nhận thống kê lỗ hổng kiến thức theo concept_id
    if (lessonId && lesson) {
      const cid = resolveConceptId(lesson, current.concept_id, current.source_quote);
      recordConceptAttempt(lessonId, cid, correct);
    }

    if (correct) {
      playCorrect();
      const nextStreak = streak + 1;
      const nextCorrect = correctCount + 1;
      const nextXp = sessionXp + xpGain;
      setStreak(nextStreak);
      setCorrectCount(nextCorrect);
      setSessionXp(nextXp);
      onEarnXp(xpGain);
      setAnimEvent("correct");
      setAnimTrigger((n) => n + 1);
      setBubble(pickMeme(MEMES.clozeCorrect, meme.quote));
    } else {
      const nextWrong = wrongCount + 1;
      setStreak(0);
      setWrongCount(nextWrong);

      // Nếu sai quá nhiều (chắc chắn không thể đạt >= 50% tổng số câu) -> Nổ cầu & văng đập màn hình!
      if (nextWrong > maxAllowedWrong) {
        triggerBridgeExplosionAndKick(
          correctCount,
          sessionXp,
          `Bạn đã sai ${nextWrong}/${items.length} câu (dưới 50%). Bé đất sét quá tức làm nổ tung cây cầu và đập thẳng vào màn hình bạn!`
        );
      } else {
        playWrong();
        setAnimEvent("wrong");
        setAnimTrigger((n) => n + 1);
        // Chọn câu thoại cằn nhằn tăng dần theo độ tức
        const angryIndex = Math.min(
          MEMES.clozeWrongAnnoyed.length - 1,
          nextWrong - 1
        );
        setBubble(MEMES.clozeWrongAnnoyed[angryIndex]);
      }
    }
  }

  function handleTypedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!typedAnswer.trim()) return;
    evaluateAnswer(typedAnswer);
  }

  function handleNext() {
    if (isExploding) return;
    if (index + 1 >= items.length) {
      // Kiểm tra điểm cuối vòng: nếu dưới 50% -> nổ cầu đập tường thứ 4 & kick ra sảnh
      if (correctCount / items.length < 0.5) {
        triggerBridgeExplosionAndKick(
          correctCount,
          sessionXp,
          `Tổng điểm dưới 50% (${correctCount}/${items.length} câu). Cây cầu phát nổ và Bé đất sét bay thẳng vào bức tường thứ 4!`
        );
        return;
      }

      appendGameHistory({
        mode: "Điền khuyết",
        lessonTitle,
        result: `Qua cầu (${correctCount}/${items.length})`,
        detail: `Độ chính xác ${Math.round((correctCount / items.length) * 100)}%`,
        xpEarned: sessionXp,
      });
      playVictory();
      setFinished(true);
      return;
    }

    setIndex((i) => i + 1);
    setTypedAnswer("");
    setSelectedOption(null);
    setUsedHint(false);
    setSubmitted(false);
    setIsCorrect(false);
    setEarnedXpForQuestion(0);
    setAnimEvent("idle");
    setBubble({
      quote:
        wrongCount >= 2
          ? "Đỏ hết cả mặt rồi đó nha, câu này nhớ trả lời đúng giùm!"
          : "Tiếp tục lấp nhịp cầu kế tiếp nào!",
      memeName: wrongCount >= 2 ? "Sắp Hết Cứu" : "Tiếp Tục",
      era: "2024",
    });
  }

  function handleRestart() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIndex(0);
    setTypedAnswer("");
    setSelectedOption(null);
    setUsedHint(false);
    setSubmitted(false);
    setIsCorrect(false);
    setEarnedXpForQuestion(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setSessionXp(0);
    setFinished(false);
    setIsExploding(false);
    setAnimEvent("idle");
    setAnimTrigger((n) => n + 1);
    setBubble({
      quote: "Cầu hở một nhịp kìa, điền chuẩn để qua cầu nhé!",
      memeName: "Vào Việc Thôi",
      era: "2022",
    });
  }

  const sentenceParts = current.sentence_with_blank.split("_____");

  if (finished) {
    const accuracy = Math.round((correctCount / items.length) * 100);
    return (
      <div className="mx-auto max-w-2xl px-4 pb-10 pt-6">
        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6B8E78]/15 text-[#4E705B]">
            <Trophy className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold text-[#211F1C]">
            Hoàn thành vòng Điền khuyết!
          </h2>
          <p className="mt-1 text-sm text-[#6E675F]">
            Bé đất sét đã qua cầu an toàn qua {items.length} nhịp thử thách.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#6B8E78]/15 p-4">
              <p className="text-xs font-semibold text-[#3D5B48]">Độ chính xác</p>
              <p className="mt-1 text-2xl font-extrabold text-[#23382B]">
                {correctCount}/{items.length} ({accuracy}%)
              </p>
            </div>
            <div className="rounded-2xl bg-[#E2A84B]/20 p-4">
              <p className="text-xs font-semibold text-[#8A5F16]">XP nhận được</p>
              <p className="mt-1 text-2xl font-extrabold text-[#4A3208]">
                +{sessionXp} XP
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleRestart}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#D8CFC0] border-b-[#B9AE9C] bg-white px-5 py-3 text-sm font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại vòng này
            </button>
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 py-3 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36]"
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
      {/* Hiệu ứng Nổ cầu + Bé đất sét văng đập vào bức tường thứ 4 (mặt người chơi) */}
      {isExploding && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="animate-flash-boom absolute inset-0 bg-gradient-to-br from-[#FDE6C4] via-[#D93829] to-[#2D2B28]" />
          {/* Đường nứt kính màn hình (Bức tường thứ 4) */}
          <svg
            viewBox="0 0 400 400"
            className="absolute inset-0 h-full w-full opacity-70"
            aria-hidden="true"
          >
            <g stroke="#FFFDF8" strokeWidth="2.5" strokeLinecap="round" fill="none">
              <path d="M200 200 L120 90 L70 40" />
              <path d="M200 200 L295 110 L360 75" />
              <path d="M200 200 L315 260 L375 330" />
              <path d="M200 200 L95 270 L35 340" />
              <path d="M200 200 L205 65" />
              <path d="M200 200 L185 350" />
              <circle cx="200" cy="200" r="46" strokeDasharray="12 8" opacity="0.7" />
            </g>
          </svg>

          {/* Mặt Bé Đất Sét đỏ rực đập bẹp dí lên màn hình người chơi */}
          <div className="animate-fourth-wall relative flex flex-col items-center">
            <svg
              viewBox="0 0 220 220"
              className="h-56 w-56 drop-shadow-2xl sm:h-64 sm:w-64"
              aria-label="Bé đất sét đập vào màn hình"
            >
              <ellipse cx="110" cy="112" rx="88" ry="82" fill="#D93829" stroke="#8E1C12" strokeWidth="5" />
              {/* Băng đô cam đất bị xô lệch */}
              <rect x="26" y="54" width="168" height="22" rx="10" fill="#D97757" transform="rotate(-6 110 65)" />
              {/* Mắt lồi choáng váng xoáy tròn */}
              <circle cx="76" cy="108" r="24" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="3.5" />
              <circle cx="80" cy="108" r="9" fill="#2D2B28" />
              <circle cx="144" cy="108" r="18" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="3.5" />
              <circle cx="140" cy="108" r="7" fill="#2D2B28" />
              {/* Lông mày cau có */}
              <line x1="52" y1="78" x2="96" y2="92" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              <line x1="168" y1="78" x2="124" y2="92" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              {/* Miệng bẹp dí kêu to */}
              <ellipse cx="110" cy="152" rx="28" ry="18" fill="#2D2B28" />
            </svg>
            <div className="mt-2 max-w-xs rounded-2xl border-2 border-[#FFFDF8] bg-[#2D2B28]/95 px-4 py-2.5 text-center text-[#FFFDF8] shadow-xl">
              <p className="text-base font-black text-[#E2A84B]">
                BÙM!! NỔ CẦU ĐẬP TƯỜNG THỨ 4
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#F5F2EB]">
                Đúng {correctCount}/{items.length} câu (&lt; 50%) — Đang đá về sảnh...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Bar */}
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
            Câu {index + 1} / {items.length}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E7DFD1]">
        <div
          className="h-full rounded-full bg-[#D97757] transition-all duration-300"
          style={{ width: `${((index + (submitted ? 1 : 0)) / items.length) * 100}%` }}
        />
      </div>

      {/* Tiểu cảnh 3D: Cầu Chỗ Trống */}
      <section className="relative mt-3 overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#F5F2EB] px-3 pb-1 pt-2.5 shadow-sm">
        <div className="flex items-start justify-between gap-2 px-1">
          <div
            key={speechKey}
            className="animate-bubble-pop max-w-[82%] rounded-2xl border border-[#E2D9C5] bg-[#FFFDF8] px-3 py-1.5 shadow-2xs"
          >
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#B55436]">
              Meme · {meme.memeName} ({meme.era})
            </span>
            <p className="text-xs font-semibold text-[#2D2B28]">“{meme.quote}”</p>
          </div>
          {streak >= 2 && (
            <span className="animate-bubble-pop rounded-full bg-[#6B8E78] px-2.5 py-1 text-[11px] font-extrabold text-[#FFFDF8]">
              Chuỗi x{streak}
            </span>
          )}
        </div>
        <ClozeBridge3D
          event={animEvent}
          eventTrigger={animTrigger}
          streak={streak}
          wrongCount={wrongCount}
          showHint={usedHint}
        />
      </section>

      {/* Mode Switcher */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[#E5DEC9] bg-[#F5F2EB] p-1">
          <button
            type="button"
            disabled={submitted}
            onClick={() => setMode("choice")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
              mode === "choice"
                ? "bg-[#FFFDF8] text-[#2D2B28] shadow-xs"
                : "text-[#7A7267]"
            } disabled:opacity-60`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            4 đáp án
          </button>
          <button
            type="button"
            disabled={submitted}
            onClick={() => setMode("type")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
              mode === "type"
                ? "bg-[#FFFDF8] text-[#2D2B28] shadow-xs"
                : "text-[#7A7267]"
            } disabled:opacity-60`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            Gõ tay
          </button>
        </div>

        <button
          type="button"
          disabled={usedHint || submitted}
          onClick={handleUseHint}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E7C986] bg-[#FDF5E2] px-3 text-xs font-bold text-[#8A5F16] transition hover:bg-[#F9EBC8] disabled:opacity-50"
        >
          <Lightbulb className="h-4 w-4 text-[#C68923]" />
          {usedHint ? "Đã mở gợi ý (-50% XP)" : "Gợi ý (-50% điểm)"}
        </button>
      </div>

      {/* Question Card */}
      <div className="mt-3 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-[#C56444]">
          Điền từ còn thiếu vào chỗ trống
        </p>

        <p className="mt-3 text-lg font-bold leading-relaxed text-[#211F1C] sm:text-xl">
          {sentenceParts.length > 1 ? (
            <>
              <MathText text={sentenceParts[0]} />
              <span
                className={`mx-1 inline-block rounded-lg border-b-2 px-2.5 py-0.5 ${
                  submitted
                    ? isCorrect
                      ? "border-[#6B8E78] bg-[#6B8E78]/20 text-[#23382B]"
                      : "border-[#D93829] bg-[#D93829]/15 text-[#8E1C12]"
                    : "border-[#D97757] bg-[#F5F2EB] text-[#B55436]"
                }`}
              >
                {submitted ? <MathText text={current.answer} /> : "_____"}
              </span>
              <MathText text={sentenceParts.slice(1).join("_____")} />
            </>
          ) : (
            <MathText text={current.sentence_with_blank} />
          )}
        </p>

        {usedHint && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#E7C986] bg-[#FDF5E2] px-4 py-3 text-sm text-[#6B4810]">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#C68923]" />
            <span>
              <span className="font-bold">Gợi ý: </span>
              {current.hint}
            </span>
          </div>
        )}

        {mode === "choice" ? (
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {current.options.map((option) => {
              const isSelected = selectedOption === option;
              const isAnswer = isClozeTypedAnswerCorrect(option, current.answer);
              let btnStyle =
                "border-[#E5DEC9] border-b-[#CFC4B0] bg-white text-[#2D2B28] hover:border-[#D97757] hover:bg-[#FAF7F2]";

              if (submitted) {
                if (isAnswer) {
                  btnStyle =
                    "border-[#6B8E78] border-b-[#4E705B] bg-[#6B8E78]/15 text-[#23382B] font-bold";
                } else if (isSelected && !isAnswer) {
                  btnStyle =
                    "border-[#D93829] border-b-[#9E2318] bg-[#D93829]/15 text-[#8E1C12] font-bold";
                } else {
                  btnStyle =
                    "border-[#ECE5D8] border-b-[#ECE5D8] bg-[#FAF7F2] text-[#A2998D]";
                }
              }

              return (
                <button
                  key={option}
                  type="button"
                  disabled={submitted || isExploding}
                  onClick={() => evaluateAnswer(option)}
                  className={`btn-tactile flex min-h-[54px] items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold sm:text-base ${btnStyle}`}
                >
                  <MathText text={option} />
                  {submitted && isAnswer && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4E705B]" />
                  )}
                  {submitted && isSelected && !isAnswer && (
                    <XCircle className="h-5 w-5 shrink-0 text-[#C85A3F]" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <form onSubmit={handleTypedSubmit} className="mt-5 space-y-3">
            <input
              type="text"
              value={typedAnswer}
              disabled={submitted || isExploding}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Gõ từ khóa còn thiếu..."
              className="min-h-[52px] w-full rounded-2xl border-2 border-[#E5DEC9] bg-white px-4 text-base font-semibold text-[#211F1C] focus:border-[#D97757] focus:outline-none disabled:opacity-70"
            />
            {!submitted && (
              <button
                type="submit"
                disabled={!typedAnswer.trim() || isExploding}
                className="btn-tactile flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36] disabled:border-[#CFC4B0] disabled:bg-[#E5DEC9] disabled:text-[#8E8579]"
              >
                Kiểm tra đáp án
              </button>
            )}
          </form>
        )}

        {submitted && !isExploding && (
          <div className="mt-5 space-y-3 border-t border-[#ECE5D8] pt-5">
            <div
              className={`flex items-center justify-between rounded-2xl px-4 py-3 ${
                isCorrect
                  ? "bg-[#6B8E78]/15 text-[#23382B]"
                  : "bg-[#D93829]/12 text-[#8E1C12]"
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {isCorrect ? (
                  <CheckCircle2 className="h-5 w-5 text-[#4E705B]" />
                ) : (
                  <XCircle className="h-5 w-5 text-[#D93829]" />
                )}
                <span>
                  {isCorrect
                    ? "Chính xác!"
                    : `Chưa đúng. Đáp án đúng là: ${current.answer}`}
                </span>
              </div>
              {earnedXpForQuestion > 0 && (
                <span className="rounded-full bg-[#2D2B28] px-2.5 py-0.5 text-xs font-extrabold text-[#FDE6C4]">
                  +{earnedXpForQuestion} XP
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-[#F5F2EB] p-4 text-sm leading-relaxed text-[#46413B]">
              <p className="font-bold text-[#211F1C]">Giải thích:</p>
              <p className="mt-1">
                <MathText text={current.explanation} />
              </p>
            </div>

            <div className="rounded-2xl border border-[#E7DFD1] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#7A7267]">
                  <Quote className="h-3.5 w-3.5" />
                  Trích dẫn nguồn
                </span>
                {current.source_verified === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    ✓ Đã xác thực nguồn
                  </span>
                )}
                {current.source_verified === false && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    Cần đối chiếu lại bản gốc
                  </span>
                )}
                {current.source_verified === null && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Trích từ Ảnh / PDF
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm italic leading-relaxed text-[#5C554D]">
                “{current.source_quote}”
              </p>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] shadow-sm hover:bg-[#3D3A36] sm:text-base"
            >
              {index + 1 >= items.length ? "Xem tổng kết" : "Câu tiếp theo"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
