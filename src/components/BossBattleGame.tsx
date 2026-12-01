"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Heart,
  Flame,
  Swords,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Quote,
  ArrowRight,
  RotateCcw,
  Trophy,
} from "lucide-react";
import type { LessonData } from "@/lib/schema";
import type { BossAnimState } from "./BossCanvas3D";
import {
  appendGameHistory,
  setKickNotice,
  recordConceptAttempt,
  resolveConceptId,
} from "@/lib/storage";
import { MEMES, pickMeme, type MemeLine } from "@/lib/memes";
import { playCorrect, playWrong, playExplosion, playVictory } from "@/lib/sound";
import MathText from "./MathText";

const BossCanvas3D = dynamic(() => import("./BossCanvas3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[190px] w-full items-center justify-center text-xs font-semibold text-[#6E675F] sm:h-[210px]">
      Đang triệu hồi Trùm 3D...
    </div>
  ),
});

interface BossBattleGameProps {
  lessonId?: string;
  lesson: LessonData;
  onBack: () => void;
  onEarnXp: (xp: number) => void;
}

interface BattleQuestion {
  id: string;
  kind: "Điền khuyết" | "Trắc nghiệm";
  conceptId: string | null;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  source_quote: string;
  source_verified?: boolean | null;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildInterleavedDeck(lesson: LessonData): BattleQuestion[] {
  const clozeList: BattleQuestion[] = shuffleArray(lesson.cloze).map((c) => ({
    id: `cloze_${c.id}`,
    kind: "Điền khuyết",
    conceptId: resolveConceptId(lesson, c.concept_id, c.source_quote),
    prompt: c.sentence_with_blank,
    options: shuffleArray(c.options),
    correctAnswer: c.answer,
    explanation: c.explanation,
    source_quote: c.source_quote,
    source_verified: c.source_verified,
  }));

  const mcqList: BattleQuestion[] = shuffleArray(lesson.mcq).map((m) => ({
    id: `mcq_${m.id}`,
    kind: "Trắc nghiệm",
    conceptId: resolveConceptId(lesson, m.concept_id, m.source_quote),
    prompt: m.question,
    options: shuffleArray(m.options),
    correctAnswer: m.options[m.correct_index] ?? m.options[0],
    explanation: m.explanation,
    source_quote: m.source_quote,
    source_verified: m.source_verified,
  }));

  const interleaved: BattleQuestion[] = [];
  const maxLen = Math.max(clozeList.length, mcqList.length);
  for (let i = 0; i < maxLen; i++) {
    if (mcqList[i]) interleaved.push(mcqList[i]);
    if (clozeList[i]) interleaved.push(clozeList[i]);
  }
  return interleaved;
}

const MAX_BOSS_HP = 100;
const MAX_HEARTS = 3;
const NORMAL_DAMAGE = 16;
const CRIT_DAMAGE = 26;

export default function BossBattleGame({
  lessonId = "",
  lesson,
  onBack,
  onEarnXp,
}: BossBattleGameProps) {
  const [deck, setDeck] = useState<BattleQuestion[]>(() =>
    buildInterleavedDeck(lesson)
  );
  const [qIndex, setQIndex] = useState(0);
  const [bossHp, setBossHp] = useState(MAX_BOSS_HP);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<"correct" | "wrong" | null>(null);
  const [showCritBanner, setShowCritBanner] = useState(false);
  const [shakeCard, setShakeCard] = useState(false);
  const [isExploding, setIsExploding] = useState(false);

  const [animState, setAnimState] = useState<BossAnimState>("idle");
  const [animTrigger, setAnimTrigger] = useState(0);
  const [meme, setMeme] = useState<MemeLine>(() => pickMeme(MEMES.bossStart));
  const [speechKey, setSpeechKey] = useState(0);
  const [battleStatus, setBattleStatus] = useState<
    "playing" | "won" | "kicking"
  >("playing");

  const historySavedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const currentQ = useMemo(() => {
    if (deck.length === 0) return null;
    return deck[qIndex % deck.length];
  }, [deck, qIndex]);

  function updateMeme(next: MemeLine) {
    setMeme(next);
    setSpeechKey((k) => k + 1);
  }

  function recordHistory(
    outcome: "won" | "lost",
    finalCorrect: number,
    finalAnswered: number,
    finalMaxCombo: number,
    finalHp: number,
    totalXp: number
  ) {
    if (historySavedRef.current) return;
    historySavedRef.current = true;
    const accuracy =
      finalAnswered > 0 ? Math.round((finalCorrect / finalAnswered) * 100) : 0;
    appendGameHistory({
      mode: "Đấu trùm 3D",
      lessonTitle: lesson.title,
      result: outcome === "won" ? "Hạ gục Trùm" : "Thua (Bị đá về sảnh)",
      detail: `Đúng ${finalCorrect}/${finalAnswered} (${accuracy}%), Combo max x${finalMaxCombo}, HP Trùm còn ${finalHp}%`,
      xpEarned: totalXp,
    });
  }

  function handleSelectOption(option: string) {
    if (!currentQ || selectedOption !== null || battleStatus !== "playing") return;

    const isCorrect = option === currentQ.correctAnswer;
    const nextAnswered = answeredCount + 1;
    setSelectedOption(option);
    setAnsweredCount(nextAnswered);
    if (lessonId) {
      recordConceptAttempt(lessonId, currentQ.conceptId, isCorrect);
    }

    if (isCorrect) {
      const nextCombo = combo + 1;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const isCrit = nextCombo >= 2;
      const damage = isCrit ? CRIT_DAMAGE : NORMAL_DAMAGE;
      const nextHp = Math.max(0, bossHp - damage);
      const xpGain = isCrit ? 30 : 20;
      const nextCorrect = correctCount + 1;
      const bonusWinXp = nextHp === 0 ? 50 : 0;
      const nextSessionXp = sessionXp + xpGain + bonusWinXp;

      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setCorrectCount(nextCorrect);
      setBossHp(nextHp);
      setLastResult("correct");
      setShowCritBanner(isCrit);
      setSessionXp(nextSessionXp);
      onEarnXp(xpGain + bonusWinXp);

      if (nextHp === 0) {
        playVictory();
        setAnimState("defeated");
        setAnimTrigger((n) => n + 1);
        updateMeme(pickMeme(MEMES.bossDefeated));
        setBattleStatus("won");
        recordHistory(
          "won",
          nextCorrect,
          nextAnswered,
          nextMaxCombo,
          0,
          nextSessionXp
        );
      } else {
        playCorrect();
        setAnimState(isCrit ? "crit" : "hit");
        setAnimTrigger((n) => n + 1);

        if (nextHp <= 30 && bossHp > 30) {
          updateMeme(pickMeme(MEMES.bossLowHp));
        } else if (isCrit) {
          updateMeme(pickMeme(MEMES.bossCrit, meme.quote));
        } else {
          updateMeme(pickMeme(MEMES.bossHit, meme.quote));
        }
      }
    } else {
      const nextHearts = Math.max(0, hearts - 1);
      setCombo(0);
      setHearts(nextHearts);
      setLastResult("wrong");
      setShowCritBanner(false);
      setShakeCard(true);
      timersRef.current.push(
        window.setTimeout(() => setShakeCard(false), 420)
      );

      if (nextHearts === 0) {
        // Thua cuộc: Boss cười nhạo -> phát nổ lớn -> tự động đá về Sảnh chính kèm điểm X/Y
        const laughMeme = pickMeme(MEMES.bossLaughWin);
        setBattleStatus("kicking");
        setAnimState("laugh_explode");
        setAnimTrigger((n) => n + 1);
        updateMeme(laughMeme);
        recordHistory(
          "lost",
          correctCount,
          nextAnswered,
          maxCombo,
          bossHp,
          sessionXp
        );

        const boomTimer = window.setTimeout(() => {
          playExplosion();
          setIsExploding(true);
        }, 1150);

        const kickTimer = window.setTimeout(() => {
          setKickNotice({
            gameName: "Đấu trùm 3D",
            retryPath: "/play/boss",
            correct: correctCount,
            total: nextAnswered,
            reason:
              "Hết 3 tim! Trùm đất sét đã cười hả hê và cho phát nổ lớn đá bạn về sảnh chính.",
            memeName: laughMeme.memeName,
            memeEra: laughMeme.era,
            quote: laughMeme.quote,
          });
          onBack();
        }, 2300);

        timersRef.current.push(boomTimer, kickTimer);
      } else {
        playWrong();
        setAnimState("attack");
        setAnimTrigger((n) => n + 1);
        updateMeme(pickMeme(MEMES.bossAttack, meme.quote));
      }
    }
  }

  function handleNextQuestion() {
    setSelectedOption(null);
    setLastResult(null);
    setShowCritBanner(false);
    setAnimState("idle");

    if (qIndex + 1 >= deck.length) {
      setDeck(buildInterleavedDeck(lesson));
      setQIndex(0);
    } else {
      setQIndex((i) => i + 1);
    }
  }

  function handleRestart() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    historySavedRef.current = false;
    setDeck(buildInterleavedDeck(lesson));
    setQIndex(0);
    setBossHp(MAX_BOSS_HP);
    setHearts(MAX_HEARTS);
    setCombo(0);
    setMaxCombo(0);
    setAnsweredCount(0);
    setCorrectCount(0);
    setSessionXp(0);
    setSelectedOption(null);
    setLastResult(null);
    setShowCritBanner(false);
    setIsExploding(false);
    setAnimState("idle");
    setAnimTrigger((n) => n + 1);
    setBattleStatus("playing");
    updateMeme(pickMeme(MEMES.bossStart));
  }

  if (!currentQ) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-8 text-center">
        <p className="text-sm text-[#6E675F]">
          Bài học này chưa có đủ câu hỏi để mở Đấu trùm 3D.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile mt-4 rounded-2xl border border-[#211F1C] bg-[#2D2B28] px-5 py-3 text-sm font-bold text-[#FFFDF8]"
        >
          Về sảnh chính
        </button>
      </div>
    );
  }

  const accuracy =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return (
    <div
      className={`mx-auto max-w-2xl px-4 pb-10 pt-4 ${
        isExploding ? "animate-screen-explode" : ""
      }`}
    >
      {/* Overlay bùng nổ toàn màn hình trước khi đá về Main Menu */}
      {isExploding && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="animate-flash-boom absolute inset-0 bg-gradient-to-br from-[#FDE6C4] via-[#D97757] to-[#2D2B28]" />
          <div className="animate-bubble-pop relative rounded-3xl border-2 border-[#FFFDF8] bg-[#2D2B28]/95 px-6 py-4 text-center text-[#FFFDF8] shadow-2xl">
            <p className="text-3xl font-black tracking-tight text-[#E2A84B]">
              BÙM!! ĐÁ VĂNG VỀ SẢNH
            </p>
            <p className="mt-1 text-sm font-semibold text-[#F5F2EB]">
              Kết quả: Đúng {correctCount} / {answeredCount} câu
            </p>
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
          {combo >= 2 && battleStatus === "playing" && (
            <span className="animate-bubble-pop inline-flex items-center gap-1 rounded-full bg-[#D97757] px-2.5 py-1 text-xs font-extrabold text-[#FFFDF8] shadow-xs">
              <Flame className="h-3.5 w-3.5" />
              Combo x{combo}
            </span>
          )}
          <div
            className="flex items-center gap-1 rounded-full border border-[#E5DEC9] bg-[#FFFDF8] px-3 py-1.5"
            aria-label={`Còn ${hearts} tim`}
          >
            {Array.from({ length: MAX_HEARTS }).map((_, idx) => (
              <Heart
                key={idx}
                className={`h-4 w-4 transition-all ${
                  idx < hearts
                    ? "fill-[#D97757] text-[#D97757]"
                    : "scale-90 fill-[#E7DFD1] text-[#D7CEBF]"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Khu vực Sân đấu 3D Warm Editorial */}
      <section className="relative mt-3 overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#F5F2EB] p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold text-[#2D2B28]">
          <span className="inline-flex items-center gap-1.5">
            <Swords className="h-3.5 w-3.5 text-[#D97757]" />
            Trùm Ôn Tập
          </span>
          <span>
            HP: {bossHp} / {MAX_BOSS_HP}
          </span>
        </div>
        <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#E5DEC9]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${bossHp}%`,
              backgroundColor: bossHp <= 30 ? "#C85A3F" : "#D97757",
            }}
          />
        </div>

        {/* Bong bóng thoại Trùm kèm nhãn Meme theo thời điểm */}
        <div className="mt-3 flex justify-center">
          <div
            key={speechKey}
            className="animate-bubble-pop relative max-w-md rounded-2xl border border-[#E2D9C5] bg-[#FFFDF8] px-4 py-2.5 text-center shadow-xs"
          >
            <span className="inline-block rounded-full bg-[#F5F2EB] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#B55436]">
              Meme · {meme.memeName} ({meme.era})
            </span>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-[#2D2B28] sm:text-sm">
              “{meme.quote}”
            </p>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#E2D9C5] bg-[#FFFDF8]"
            />
          </div>
        </div>

        {showCritBanner && battleStatus === "playing" && (
          <div className="pointer-events-none absolute right-4 top-20 z-10 animate-bubble-pop rounded-full bg-[#2D2B28] px-3 py-1 text-xs font-extrabold tracking-wide text-[#FDE6C4] shadow-md">
            CHÍ MẠNG x2!
          </div>
        )}

        <div className="mt-1">
          <BossCanvas3D
            hpPercent={bossHp}
            animState={animState}
            animTrigger={animTrigger}
          />
        </div>
      </section>

      {/* Màn hình chiến thắng */}
      {battleStatus === "won" ? (
        <div className="mt-4 rounded-3xl border border-[#E5DEC9] bg-[#FFFDF8] p-6 text-center shadow-sm sm:p-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6B8E78]/15 text-[#4E705B]">
            <Trophy className="h-8 w-8" />
          </div>

          <h2 className="mt-3 text-2xl font-extrabold text-[#211F1C]">
            Chiến thắng! Bạn đã hạ gục Trùm
          </h2>
          <p className="mt-1 text-sm text-[#6E675F]">
            Đã cộng +50 XP thưởng hạ gục Trùm và lưu vào lịch sử CSV.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#F5F2EB] p-3">
              <p className="text-[11px] font-bold text-[#6E675F]">Chính xác</p>
              <p className="mt-1 text-lg font-extrabold text-[#2D2B28]">
                {correctCount}/{answeredCount} ({accuracy}%)
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F2EB] p-3">
              <p className="text-[11px] font-bold text-[#6E675F]">Combo max</p>
              <p className="mt-1 text-lg font-extrabold text-[#D97757]">
                x{maxCombo}
              </p>
            </div>
            <div className="rounded-2xl bg-[#6B8E78]/15 p-3">
              <p className="text-[11px] font-bold text-[#4E705B]">XP thưởng</p>
              <p className="mt-1 text-lg font-extrabold text-[#2D2B28]">
                +{sessionXp}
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
              Đấu lại trận mới
            </button>
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#B95D3E] bg-[#D97757] px-5 text-sm font-bold text-white hover:bg-[#C86849]"
            >
              Về sảnh chính
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`mt-4 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6 ${
            shakeCard ? "animate-shake-gentle border-[#D97757]" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#2D2B28]">
              {currentQ.kind} · Xen kẽ
            </span>
            <span className="text-xs font-semibold text-[#7A7267]">
              Lượt #{answeredCount + (selectedOption ? 0 : 1)}
            </span>
          </div>

          <p className="mt-3 text-base font-bold leading-relaxed text-[#211F1C] sm:text-lg">
            <MathText text={currentQ.prompt} />
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {currentQ.options.map((option) => {
              const isSelected = selectedOption === option;
              const isAnswer = option === currentQ.correctAnswer;

              let style =
                "border-[#E5DEC9] border-b-[#CFC4B0] bg-white text-[#2D2B28] hover:border-[#D97757] hover:bg-[#FAF7F2]";

              if (selectedOption !== null) {
                if (isAnswer) {
                  style =
                    "border-[#6B8E78] border-b-[#4E705B] bg-[#6B8E78]/15 text-[#23382B] font-bold";
                } else if (isSelected && !isAnswer) {
                  style =
                    "border-[#D97757] border-b-[#B55436] bg-[#D97757]/15 text-[#7A2E17] font-bold";
                } else {
                  style =
                    "border-[#ECE5D8] border-b-[#ECE5D8] bg-[#FAF7F2] text-[#A2998D]";
                }
              }

              return (
                <button
                  key={option}
                  type="button"
                  disabled={selectedOption !== null || battleStatus !== "playing"}
                  onClick={() => handleSelectOption(option)}
                  className={`btn-tactile flex min-h-[54px] items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-sm font-semibold sm:text-base ${style}`}
                >
                  <MathText text={option} />
                  {selectedOption !== null && isAnswer && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4E705B]" />
                  )}
                  {selectedOption !== null && isSelected && !isAnswer && (
                    <XCircle className="h-5 w-5 shrink-0 text-[#C85A3F]" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && battleStatus === "playing" && (
            <div className="mt-5 space-y-3 border-t border-[#ECE5D8] pt-4">
              <div
                className={`flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-bold ${
                  lastResult === "correct"
                    ? "bg-[#6B8E78]/15 text-[#23382B]"
                    : "bg-[#D97757]/15 text-[#7A2E17]"
                }`}
              >
                <span>
                  {lastResult === "correct"
                    ? showCritBanner
                      ? `Chí mạng! Trùm mất ${CRIT_DAMAGE} HP`
                      : `Trúng đích! Trùm mất ${NORMAL_DAMAGE} HP`
                    : "Bị Trùm phản công (-1 tim)!"}
                </span>
                {lastResult === "correct" && (
                  <span className="rounded-full bg-[#2D2B28] px-2.5 py-0.5 text-xs font-extrabold text-[#FDE6C4]">
                    +{showCritBanner ? 30 : 20} XP
                  </span>
                )}
              </div>

              <p className="rounded-2xl bg-[#F5F2EB] px-4 py-3 text-sm leading-relaxed text-[#46413B]">
                <span className="font-bold text-[#211F1C]">Giải thích: </span>
                <MathText text={currentQ.explanation} />
              </p>

              <div className="rounded-2xl border border-[#E7DFD1] bg-white p-3.5 text-xs text-[#5C554D]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-bold uppercase text-[#7A7267]">
                    <Quote className="h-3 w-3" />
                    Trích dẫn nguồn
                  </span>
                  {currentQ.source_verified === true && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      ✓ Đã xác thực nguồn
                    </span>
                  )}
                </div>
                <p className="mt-1.5 italic leading-relaxed">
                  “{currentQ.source_quote}”
                </p>
              </div>

              <button
                type="button"
                onClick={handleNextQuestion}
                className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36] sm:text-base"
              >
                Câu tiếp theo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
