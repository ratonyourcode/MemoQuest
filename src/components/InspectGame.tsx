"use client";

import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  CalendarClock,
  FastForward,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Quote,
  ArrowRight,
  Sparkles,
  Flame,
  Stamp,
} from "lucide-react";
import type { FactCheckItem } from "@/lib/schema";
import {
  type LeitnerDeckState,
  LEITNER_INTERVAL_DAYS,
  reviewLeitnerCard,
  getDueFactChecks,
  countFactChecksByBox,
} from "@/lib/leitner";
import type { BoothAnimEvent } from "./StampBooth3D";
import {
  appendGameHistory,
  setKickNotice,
  recordConceptAttempt,
} from "@/lib/storage";
import { MEMES, pickMeme, type MemeLine } from "@/lib/memes";
import {
  playStamp,
  playCorrect,
  playWrong,
  playExplosion,
  playVictory,
} from "@/lib/sound";
import MathText from "./MathText";

const StampBooth3D = dynamic(() => import("./StampBooth3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[152px] w-full items-center justify-center text-xs font-semibold text-[#6E675F] sm:h-[164px]">
      Đang mở Trạm Soi Bẫy 3D...
    </div>
  ),
});

interface InspectGameProps {
  lessonId?: string;
  lessonTitle: string;
  factChecks: FactCheckItem[];
  deck: LeitnerDeckState;
  onUpdateDeck: (nextDeck: LeitnerDeckState) => void;
  onBack: () => void;
  onEarnXp: (xp: number) => void;
}

export default function InspectGame({
  lessonId = "",
  lessonTitle,
  factChecks,
  deck,
  onUpdateDeck,
  onBack,
  onEarnXp,
}: InspectGameProps) {
  const dueItems = getDueFactChecks(factChecks, deck);
  const boxCounts = countFactChecksByBox(factChecks, deck);
  const demoEnabled = deck.demoOffsetDays > 0;

  // Giữ cố định hồ sơ đang mở trong khi người chơi đọc giải thích trước khi bấm Hồ sơ tiếp theo
  const [activeItem, setActiveItem] = useState<FactCheckItem | null>(
    () => dueItems[0] ?? null
  );
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const [sessionTotal, setSessionTotal] = useState(() =>
    Math.max(1, dueItems.length)
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [isExploding, setIsExploding] = useState(false);

  const [animEvent, setAnimEvent] = useState<BoothAnimEvent>("idle");
  const [animTrigger, setAnimTrigger] = useState(0);
  const [meme, setMeme] = useState<MemeLine>({
    quote: "Soi kỹ từng chữ nha! Đóng mộc XANH nếu chuẩn, mộc ĐỎ nếu bị gài bẫy.",
    memeName: "Cán Bộ Soi Lỗi",
    era: "Leitner 3D",
  });
  const [speechKey, setSpeechKey] = useState(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Nếu chưa chọn activeItem nhưng có hồ sơ đến hạn (ví dụ sau khi tua +1 ngày)
  useEffect(() => {
    if (!activeItem && !submitted && dueItems.length > 0) {
      setActiveItem(dueItems[0]);
      setSessionTotal(dueItems.length);
      setCorrectCount(0);
      setWrongCount(0);
      setSessionXp(0);
    }
  }, [activeItem, submitted, dueItems]);

  const maxAllowedWrong = Math.floor(sessionTotal / 2);

  function setBubble(next: MemeLine) {
    setMeme(next);
    setSpeechKey((k) => k + 1);
  }

  function triggerBoothExplodeAndKick(
    finalCorrect: number,
    finalReviewed: number,
    finalXp: number,
    reason: string
  ) {
    const explodeMeme = pickMeme(MEMES.boothExplode);
    playExplosion();
    setAnimEvent("explode");
    setAnimTrigger((n) => n + 1);
    setBubble(explodeMeme);
    setIsExploding(true);

    appendGameHistory({
      mode: "Trạm Soi Bẫy",
      lessonTitle,
      result: `Sập trạm (${finalCorrect}/${finalReviewed} hồ sơ)`,
      detail: `Soi chuẩn ${finalCorrect}/${finalReviewed} hồ sơ (< 50%) — Cán bộ đập tường thứ 4`,
      xpEarned: finalXp,
    });

    const kickTimer = window.setTimeout(() => {
      setKickNotice({
        gameName: "Trạm Soi Bẫy 3D",
        retryPath: "/play/inspect",
        correct: finalCorrect,
        total: finalReviewed,
        reason,
        memeName: explodeMeme.memeName,
        memeEra: explodeMeme.era,
        quote: explodeMeme.quote,
      });
      onBack();
    }, 2400);
    timersRef.current.push(kickTimer);
  }

  function handleStamp(chooseTrue: boolean) {
    if (!activeItem || submitted || isExploding) return;

    const correct = chooseTrue === activeItem.is_true;
    setSubmitted(true);
    setIsCorrect(correct);
    playStamp();
    if (lessonId) {
      recordConceptAttempt(lessonId, activeItem.concept_id, correct);
    }

    // Cập nhật ngay vào lõi Spaced Repetition Leitner 1–2–4 ngày
    const nextDeck = reviewLeitnerCard(deck, activeItem.id, correct);
    onUpdateDeck(nextDeck);

    if (correct) {
      playCorrect();
      const nextCorrect = correctCount + 1;
      const nextXp = sessionXp + 20;
      setCorrectCount(nextCorrect);
      setSessionXp(nextXp);
      onEarnXp(20);
      setAnimEvent(chooseTrue ? "correct_green" : "correct_red");
      setAnimTrigger((n) => n + 1);
      setBubble(pickMeme(MEMES.boothCorrect, meme.quote));
    } else {
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      onEarnXp(5);

      if (nextWrong > maxAllowedWrong) {
        triggerBoothExplodeAndKick(
          correctCount,
          correctCount + nextWrong,
          sessionXp + 5,
          `Bạn đóng mộc sai quá nhiều (${nextWrong}/${sessionTotal} hồ sơ). Cả trạm kiểm duyệt phát nổ và Cán bộ bay thẳng vào màn hình!`
        );
      } else {
        playWrong();
        setAnimEvent("wrong");
        setAnimTrigger((n) => n + 1);
        const idx = Math.min(MEMES.boothWrong.length - 1, nextWrong - 1);
        setBubble(MEMES.boothWrong[idx]);
      }
    }
  }

  function handleNextDossier() {
    if (isExploding) return;
    const remaining = getDueFactChecks(factChecks, deck);
    if (remaining.length === 0) {
      const reviewed = correctCount + wrongCount;
      if (reviewed > 0 && correctCount / reviewed < 0.5) {
        triggerBoothExplodeAndKick(
          correctCount,
          reviewed,
          sessionXp,
          `Tỷ lệ soi chuẩn dưới 50% (${correctCount}/${reviewed} hồ sơ). Trạm kiểm duyệt phát nổ tung giấy tờ!`
        );
        return;
      }

      if (reviewed > 0) {
        playVictory();
        appendGameHistory({
          mode: "Trạm Soi Bẫy",
          lessonTitle,
          result: `Hoàn ca (${correctCount}/${reviewed} hồ sơ)`,
          detail: `Soi chuẩn ${Math.round((correctCount / reviewed) * 100)}% · Đã cập nhật lịch Leitner 1–2–4 ngày`,
          xpEarned: sessionXp,
        });
      }
      setActiveItem(null);
      setSubmitted(false);
      setAnimEvent("idle");
      return;
    }

    setActiveItem(remaining[0]);
    setSubmitted(false);
    setIsCorrect(false);
    setAnimEvent("idle");
    setBubble({
      quote: "Hồ sơ kế tiếp đã lên bàn! Coi chừng gài bẫy câu chữ đó nha.",
      memeName: "Soi Kỹ Vào",
      era: "Leitner 3D",
    });
  }

  function handleToggleDemo() {
    if (isExploding) return;
    const nextOffset = demoEnabled ? 0 : 1;
    const nextDeck = { ...deck, demoOffsetDays: nextOffset };
    onUpdateDeck(nextDeck);
    if (nextOffset > 0) {
      setAnimEvent("nextDay");
      setAnimTrigger((n) => n + 1);
      setBubble({
        quote: "Ngày mới tới rồi! Chồng hồ sơ đến hạn đang nhảy tưng tưng đòi soi kìa!",
        memeName: "Vòng Quay Thời Gian",
        era: "+1 Ngày",
      });
    } else {
      setBubble({
        quote: "Đã quay về ngày hiện tại.",
        memeName: "Thời Gian Thực",
        era: "Demo",
      });
    }
  }

  function handleAddOneDay() {
    if (isExploding) return;
    const nextOffset = deck.demoOffsetDays + 1;
    const nextDeck = { ...deck, demoOffsetDays: nextOffset };
    onUpdateDeck(nextDeck);
    setAnimEvent("nextDay");
    setAnimTrigger((n) => n + 1);
    setBubble({
      quote: `Đã tua nhanh +${nextOffset} ngày! Hồ sơ đến lịch ôn đã quay lại bàn kiểm duyệt.`,
      memeName: "Vòng Quay Thời Gian",
      era: `+${nextOffset} Ngày`,
    });
  }

  return (
    <div
      className={`mx-auto max-w-2xl px-4 pb-10 pt-4 ${
        isExploding ? "animate-screen-explode" : ""
      }`}
    >
      {/* Overlay Cán Bộ Soi Lỗi đập tường thứ 4 với kính lệch xệch */}
      {isExploding && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="animate-flash-boom absolute inset-0 bg-gradient-to-br from-[#FDE6C4] via-[#D93829] to-[#2D2B28]" />
          <svg
            viewBox="0 0 400 400"
            className="absolute inset-0 h-full w-full opacity-70"
            aria-hidden="true"
          >
            <g stroke="#FFFDF8" strokeWidth="2.5" strokeLinecap="round" fill="none">
              <path d="M200 200 L105 90 L45 35" />
              <path d="M200 200 L295 105 L365 65" />
              <path d="M200 200 L315 265 L380 335" />
              <path d="M200 200 L85 275 L35 345" />
              <circle cx="200" cy="200" r="48" strokeDasharray="12 8" opacity="0.7" />
            </g>
          </svg>
          <div className="animate-fourth-wall relative flex flex-col items-center">
            <svg
              viewBox="0 0 220 220"
              className="h-56 w-56 drop-shadow-2xl sm:h-64 sm:w-64"
              aria-label="Cán bộ soi lỗi đập vào màn hình"
            >
              <ellipse cx="110" cy="112" rx="86" ry="80" fill="#D93829" stroke="#8E1C12" strokeWidth="5" />
              {/* Kính tròn to bị lệch xệch */}
              <g transform="rotate(14 110 104)">
                <circle cx="76" cy="104" r="27" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="5.5" />
                <circle cx="80" cy="104" r="9" fill="#2D2B28" />
                <circle cx="144" cy="104" r="24" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="5.5" />
                <circle cx="140" cy="104" r="8" fill="#2D2B28" />
                <line x1="103" y1="104" x2="120" y2="104" stroke="#2D2B28" strokeWidth="5" />
              </g>
              <line x1="50" y1="70" x2="96" y2="84" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              <line x1="170" y1="70" x2="124" y2="84" stroke="#2D2B28" strokeWidth="6" strokeLinecap="round" />
              <ellipse cx="110" cy="156" rx="28" ry="17" fill="#2D2B28" />
            </svg>
            <div className="mt-2 max-w-xs rounded-2xl border-2 border-[#FFFDF8] bg-[#2D2B28]/95 px-4 py-2.5 text-center text-[#FFFDF8] shadow-xl">
              <p className="text-base font-black text-[#E2A84B]">
                BÙM!! SẬP TRẠM ĐẬP TƯỜNG THỨ 4
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#F5F2EB]">
                Soi chuẩn {correctCount}/{correctCount + wrongCount} hồ sơ — Đang về sảnh...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78]/15 px-3 py-1 text-xs font-bold text-[#2C4736]">
            <CalendarClock className="h-3.5 w-3.5" />
            Cần soi hôm nay: {dueItems.length}
          </span>
        </div>
      </div>

      {/* 3 Cấp độ Leitner (1–2–4 ngày) */}
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {([1, 2, 3] as const).map((level) => (
          <div
            key={level}
            className={`rounded-2xl border p-2.5 text-center ${
              level === 1
                ? "border-[#E5C9BE] bg-[#D97757]/10"
                : level === 2
                  ? "border-[#EBD6A7] bg-[#E2A84B]/15"
                  : "border-[#C7D9CE] bg-[#6B8E78]/15"
            }`}
          >
            <p className="text-xs font-bold text-[#2D2B28]">Cấp {level}</p>
            <p className="mt-0.5 text-xl font-extrabold text-[#2D2B28]">
              {boxCounts[level]}
            </p>
            <p className="text-[11px] font-medium text-[#6E675F]">
              Chu kỳ {LEITNER_INTERVAL_DAYS[level]} ngày
            </p>
          </div>
        ))}
      </div>

      {/* Công tắc Chế độ Demo (+1 ngày) */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5DEC9] bg-[#FFFDF8] px-4 py-2.5 shadow-2xs">
        <div>
          <p className="text-sm font-bold text-[#211F1C]">
            Chế độ Demo (+1 ngày)
          </p>
          <p className="text-xs text-[#6E675F]">
            {demoEnabled
              ? `Đang giả lập: +${deck.demoOffsetDays} ngày — Hồ sơ đến hạn tự bật lại`
              : "Tua nhanh ngày mới để kiểm tra chu kỳ Leitner 1–2–4 ngày"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {demoEnabled && (
            <button
              type="button"
              onClick={handleAddOneDay}
              className="btn-tactile inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#1E1C1A] bg-[#2D2B28] px-3 text-xs font-bold text-[#FFFDF8] hover:bg-[#3D3A36]"
            >
              <FastForward className="h-3.5 w-3.5 text-[#E2A84B]" />
              +1 ngày nữa
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={demoEnabled}
            onClick={handleToggleDemo}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              demoEnabled ? "bg-[#D97757]" : "bg-[#D5C9B6]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                demoEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Tiểu cảnh 3D: Trạm Soi Bẫy */}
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
        <StampBooth3D
          event={animEvent}
          eventTrigger={animTrigger}
          dueCount={dueItems.length}
          wrongCount={wrongCount}
        />
      </section>

      {/* Tờ Hồ Sơ Kiến Thức */}
      {activeItem ? (
        <div className="mt-4 rounded-3xl border-2 border-[#E5DEC9] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[#2D2B28]">
              <Stamp className="h-3.5 w-3.5 text-[#D97757]" />
              Hồ sơ kiến thức · Cấp {deck.cards[activeItem.id]?.box ?? 1}
            </span>
            <span className="text-xs font-semibold text-[#7A7267]">
              Chuẩn Đúng/Sai GDPT 2018
            </span>
          </div>

          <p className="mt-4 rounded-2xl border border-dashed border-[#D5C9B6] bg-[#FAF7F2] p-4 text-base font-bold leading-relaxed text-[#211F1C] sm:text-lg">
            “<MathText text={activeItem.statement} />”
          </p>

          {/* 2 Nút Đóng mộc XANH / ĐỎ Tactile 3D */}
          {!submitted ? (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isExploding}
                onClick={() => handleStamp(true)}
                className="btn-tactile flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border border-[#4E705B] bg-[#6B8E78] px-4 py-3 text-sm font-extrabold text-[#FFFDF8] hover:bg-[#5B7D67]"
              >
                <CheckCircle2 className="h-5 w-5" />
                Đóng mộc XANH (Chuẩn xác)
              </button>
              <button
                type="button"
                disabled={isExploding}
                onClick={() => handleStamp(false)}
                className="btn-tactile flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-4 py-3 text-sm font-extrabold text-[#FFFDF8] hover:bg-[#C86849]"
              >
                <XCircle className="h-5 w-5" />
                Đóng mộc ĐỎ (Bị gài bẫy)
              </button>
            </div>
          ) : (
            !isExploding && (
              <div className="mt-5 space-y-3 border-t border-[#ECE5D8] pt-4">
                <div
                  className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold ${
                    isCorrect
                      ? "bg-[#6B8E78]/15 text-[#23382B]"
                      : "bg-[#D93829]/12 text-[#8E1C12]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-[#4E705B]" />
                    ) : (
                      <XCircle className="h-5 w-5 text-[#D93829]" />
                    )}
                    <span>
                      {isCorrect
                        ? "Soi chuẩn xác! Hồ sơ được thăng cấp Leitner."
                        : "Đóng mộc nhầm rồi! Hồ sơ quay về Cấp 1 (ôn lại ngày mai)."}
                    </span>
                  </div>
                  {isCorrect && (
                    <span className="rounded-full bg-[#2D2B28] px-2.5 py-0.5 text-xs font-extrabold text-[#FDE6C4]">
                      +20 XP
                    </span>
                  )}
                </div>

                <div className="rounded-2xl bg-[#F5F2EB] p-4 text-sm leading-relaxed text-[#46413B]">
                  <p className="font-bold text-[#211F1C]">
                    Phân tích bẫy ({activeItem.is_true ? "ĐÚNG" : "SAI"}):
                  </p>
                  <p className="mt-1">
                    <MathText text={activeItem.trap_explanation} />
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E7DFD1] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#7A7267]">
                      <Quote className="h-3.5 w-3.5" />
                      Trích dẫn nguồn
                    </span>
                    {activeItem.source_verified === true && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        ✓ Đã xác thực nguồn
                      </span>
                    )}
                    {activeItem.source_verified === false && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        Cần đối chiếu lại bản gốc
                      </span>
                    )}
                    {activeItem.source_verified === null && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Trích từ Ảnh / PDF
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm italic leading-relaxed text-[#5C554D]">
                    “{activeItem.source_quote}”
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNextDossier}
                  className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36] sm:text-base"
                >
                  {dueItems.length === 0 ? "Hoàn tất ca kiểm duyệt" : "Hồ sơ tiếp theo"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl border border-[#C7D9CE] bg-[#FFFDF8] p-7 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6B8E78]/15 text-[#4E705B]">
            <Sparkles className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-xl font-extrabold text-[#211F1C]">
            Sạch bóng hồ sơ cần soi hôm nay!
          </h3>
          <p className="mt-2 text-sm text-[#5C554D]">
            Toàn bộ phát biểu Đúng/Sai đã được xếp lịch ôn theo chu kỳ Leitner
            1–2–4 ngày. Bật <strong>Chế độ Demo (+1 ngày)</strong> để xem Mặt
            Trời & Mặt Trăng quay qua cửa sổ và nhận hồ sơ mới!
          </p>
          <button
            type="button"
            onClick={handleAddOneDay}
            className="btn-tactile mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#C86849]"
          >
            <FastForward className="h-4 w-4" />
            Tua nhanh +1 ngày (Demo)
          </button>
        </div>
      )}
    </div>
  );
}
