"use client";

import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  RotateCcw,
  Award,
  Quote,
  ShieldCheck,
  Target,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { LessonData } from "@/lib/schema";
import {
  appendGameHistory,
  loadConceptStats,
  recordConceptAttempt,
  resolveConceptId,
} from "@/lib/storage";
import { playVictory, playWrong } from "@/lib/sound";
import MathText from "./MathText";

interface Exam15MinGameProps {
  lessonId: string;
  lesson: LessonData;
  focusWeak?: boolean;
  onBack: () => void;
  onEarnXp: (xp: number) => void;
}

interface ExamQuestion {
  id: string;
  kind: "Trắc nghiệm" | "Điền khuyết" | "Đúng / Sai";
  conceptId: string | null;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  source_quote: string;
  source_verified?: boolean | null;
}

const EXAM_DURATION_SECONDS = 15 * 60; // 15 phút

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildExamQuestions(
  lessonId: string,
  lesson: LessonData,
  focusWeak: boolean
): { questions: ExamQuestion[]; weakFilteredCount: number } {
  const all: ExamQuestion[] = [];

  for (const m of lesson.mcq) {
    all.push({
      id: `mcq_${m.id}`,
      kind: "Trắc nghiệm",
      conceptId: resolveConceptId(lesson, m.concept_id, m.source_quote),
      prompt: m.question,
      options: shuffleArray(m.options),
      correctAnswer: m.options[m.correct_index] ?? m.options[0],
      explanation: m.explanation,
      source_quote: m.source_quote,
      source_verified: m.source_verified,
    });
  }

  for (const c of lesson.cloze) {
    all.push({
      id: `cloze_${c.id}`,
      kind: "Điền khuyết",
      conceptId: resolveConceptId(lesson, c.concept_id, c.source_quote),
      prompt: c.sentence_with_blank,
      options: shuffleArray(c.options),
      correctAnswer: c.answer,
      explanation: c.explanation,
      source_quote: c.source_quote,
      source_verified: c.source_verified,
    });
  }

  for (const fc of lesson.fact_checks ?? []) {
    all.push({
      id: `fc_${fc.id}`,
      kind: "Đúng / Sai",
      conceptId: resolveConceptId(lesson, fc.concept_id, fc.source_quote),
      prompt: `Nhận định sau ĐÚNG hay SAI? "${fc.statement}"`,
      options: ["ĐÚNG (Chuẩn xác)", "SAI (Bị gài bẫy)"],
      correctAnswer: fc.is_true ? "ĐÚNG (Chuẩn xác)" : "SAI (Bị gài bẫy)",
      explanation: fc.trap_explanation,
      source_quote: fc.source_quote,
      source_verified: fc.source_verified,
    });
  }

  if (focusWeak) {
    const stats = loadConceptStats(lessonId);
    const weakConceptIds = new Set<string>();
    for (const concept of lesson.concepts) {
      const st = stats[concept.id];
      if (!st) continue;
      const total = st.correct + st.wrong;
      if (total > 0 && st.correct / total < 0.7) {
        weakConceptIds.add(concept.id);
      }
    }

    if (weakConceptIds.size > 0) {
      const filtered = all.filter(
        (q) => q.conceptId && weakConceptIds.has(q.conceptId)
      );
      if (filtered.length > 0) {
        return {
          questions: shuffleArray(filtered).slice(0, 15),
          weakFilteredCount: weakConceptIds.size,
        };
      }
    }
  }

  return {
    questions: shuffleArray(all).slice(0, 15),
    weakFilteredCount: 0,
  };
}

function formatCountdown(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function classifyScore(score10: number): {
  label: string;
  badgeClass: string;
} {
  if (score10 >= 9) {
    return { label: "Xuất sắc", badgeClass: "bg-[#6B8E78] text-[#FFFDF8]" };
  }
  if (score10 >= 8) {
    return { label: "Giỏi", badgeClass: "bg-[#6B8E78]/20 text-[#23382B]" };
  }
  if (score10 >= 6.5) {
    return { label: "Khá", badgeClass: "bg-[#FDF5E2] text-[#8A5F16]" };
  }
  if (score10 >= 5) {
    return { label: "Đạt", badgeClass: "bg-[#F5F2EB] text-[#2D2B28]" };
  }
  return {
    label: "Cần cố gắng",
    badgeClass: "bg-[#D93829]/15 text-[#8E1C12]",
  };
}

export default function Exam15MinGame({
  lessonId,
  lesson,
  focusWeak = false,
  onBack,
  onEarnXp,
}: Exam15MinGameProps) {
  const [examData, setExamData] = useState(() =>
    buildExamQuestions(lessonId, lesson, focusWeak)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(
    EXAM_DURATION_SECONDS
  );
  const [submitted, setSubmitted] = useState(false);
  const [score10, setScore10] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);
  const submittedRef = useRef(false);

  const questions = examData.questions;
  const currentQ = questions[currentIdx];

  function finalizeExam(currentAnswers: Record<string, string>, autoByTimeout = false) {
    if (submittedRef.current || questions.length === 0) return;
    submittedRef.current = true;

    let right = 0;
    for (const q of questions) {
      const userAns = currentAnswers[q.id];
      const ok = userAns === q.correctAnswer;
      if (ok) right += 1;
      recordConceptAttempt(lessonId, q.conceptId, ok);
    }

    // Thang điểm 10 làm tròn đến 0.25
    const rounded10 = Math.round((right / questions.length) * 40) / 4;
    const rank = classifyScore(rounded10).label;
    const xp = Math.max(20, Math.round(rounded10 * 12));

    setCorrectCount(right);
    setScore10(rounded10);
    setEarnedXp(xp);
    setSubmitted(true);
    onEarnXp(xp);

    if (rounded10 >= 5) {
      playVictory();
    } else {
      playWrong();
    }

    appendGameHistory({
      mode: "Kiểm tra 15 phút",
      lessonTitle: lesson.title,
      result: `${rounded10.toFixed(2)} / 10 (${rank})`,
      detail: `${focusWeak ? "[Ôn khái niệm yếu] " : ""}Đúng ${right}/${questions.length} câu${autoByTimeout ? " (Hết giờ)" : ""}`,
      xpEarned: xp,
    });
  }

  // Đồng hồ đếm ngược 15:00 — tự nộp bài khi về 00:00
  useEffect(() => {
    if (submitted || questions.length === 0) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submitted, questions.length]);

  useEffect(() => {
    if (remainingSeconds === 0 && !submittedRef.current && questions.length > 0) {
      finalizeExam(answers, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds]);

  function handleSelectOption(qId: string, option: string) {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: option }));
  }

  function handleRestart() {
    submittedRef.current = false;
    setExamData(buildExamQuestions(lessonId, lesson, focusWeak));
    setCurrentIdx(0);
    setAnswers({});
    setRemainingSeconds(EXAM_DURATION_SECONDS);
    setSubmitted(false);
    setScore10(0);
    setCorrectCount(0);
    setEarnedXp(0);
  }

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-sm text-[#6E675F]">
          Bài học này chưa có câu hỏi để mở đề Kiểm tra 15 phút.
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

  // Màn hình kết quả sau khi nộp bài
  if (submitted) {
    const rank = classifyScore(score10);
    const wrongQuestions = questions.filter(
      (q) => answers[q.id] !== q.correctAnswer
    );

    return (
      <div className="mx-auto max-w-3xl px-4 pb-12 pt-5">
        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FDF5E2] text-[#8A5F16]">
            <Award className="h-9 w-9" />
          </div>
          <p className="mt-3 text-xs font-extrabold uppercase tracking-wider text-[#7A7267]">
            Kết quả Kiểm tra 15 phút
          </p>
          <div className="mt-2 flex items-center justify-center gap-3">
            <span className="text-4xl font-black text-[#211F1C] sm:text-5xl">
              {score10.toFixed(2)}
            </span>
            <span className="text-lg font-bold text-[#7A7267]">/ 10</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${rank.badgeClass}`}
            >
              Xếp loại: {rank.label}
            </span>
            <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#2D2B28]">
              Đúng {correctCount}/{questions.length} câu
            </span>
            <span className="rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-extrabold text-[#8A5F16]">
              +{earnedXp} XP
            </span>
          </div>

          <p className="mt-3 text-xs text-[#6E675F]">
            Điểm đã được lưu vào Lịch sử CSV và cập nhật Bản đồ lỗ hổng kiến
            thức.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleRestart}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#D8CFC0] border-b-[#B9AE9C] bg-white px-5 text-sm font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
            >
              <RotateCcw className="h-4 w-4" />
              Làm đề 15 phút mới
            </button>
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36]"
            >
              Về Sảnh chính
            </button>
          </div>
        </div>

        {/* Chi tiết các câu sai */}
        <section className="mt-6">
          <h2 className="text-base font-extrabold text-[#211F1C]">
            {wrongQuestions.length === 0
              ? "Hoàn hảo! Bạn không sai câu nào!"
              : `Xem lại ${wrongQuestions.length} câu chưa đúng`}
          </h2>

          <div className="mt-3 space-y-3.5">
            {wrongQuestions.map((q) => {
              const userAns = answers[q.id];
              return (
                <div
                  key={q.id}
                  className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[11px] font-bold text-[#5C554D]">
                      {q.kind}
                    </span>
                    {q.source_verified === true && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        ✓ Đã xác thực nguồn
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-sm font-bold text-[#211F1C] sm:text-base">
                    <MathText text={q.prompt} />
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 sm:text-sm">
                    <div className="flex items-center gap-1.5 rounded-xl bg-[#D93829]/12 px-3 py-2 font-semibold text-[#8E1C12]">
                      <XCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Bạn chọn:{" "}
                        {userAns ? (
                          <MathText text={userAns} />
                        ) : (
                          "Chưa chọn đáp án"
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-xl bg-[#6B8E78]/15 px-3 py-2 font-bold text-[#23382B]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Đáp án đúng: <MathText text={q.correctAnswer} />
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 rounded-xl bg-[#F5F2EB] p-3 text-xs leading-relaxed text-[#46413B] sm:text-sm">
                    <span className="font-bold text-[#211F1C]">Giải thích: </span>
                    <MathText text={q.explanation} />
                  </p>

                  <p className="mt-2 flex items-start gap-1.5 text-xs italic text-[#6E675F]">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>“{q.source_quote}”</span>
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-12 pt-4">
      {/* Header phòng thi nghiêm túc */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7DFD1] bg-[#FFFDF8] px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
          >
            <ArrowLeft className="h-4 w-4" />
            Thoát
          </button>
          <div>
            <p className="text-xs font-extrabold text-[#211F1C] sm:text-sm">
              {focusWeak && examData.weakFilteredCount > 0
                ? "Ôn tập trung khái niệm yếu"
                : "Kiểm tra 15 phút (Thang điểm 10)"}
            </p>
            <p className="text-[11px] text-[#7A7267]">
              Đã làm {answeredCount}/{questions.length} câu · Chỉ chấm sau khi
              nộp bài
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-black tabular-nums ${
              remainingSeconds <= 120
                ? "bg-[#D93829]/15 text-[#B8281C]"
                : "bg-[#2D2B28] text-[#FDE6C4]"
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatCountdown(remainingSeconds)}
          </span>
          <button
            type="button"
            onClick={() => finalizeExam(answers, false)}
            className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-3.5 text-xs font-extrabold text-[#FFFDF8] hover:bg-[#C86849]"
          >
            <Send className="h-3.5 w-3.5" />
            Nộp bài
          </button>
        </div>
      </div>

      {focusWeak && examData.weakFilteredCount > 0 && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#E7C986] bg-[#FDF5E2] px-4 py-2.5 text-xs font-bold text-[#8A5F16]">
          <Target className="h-4 w-4 shrink-0" />
          Đang lọc riêng câu hỏi thuộc {examData.weakFilteredCount} khái niệm
          dưới 70% thành thạo.
        </div>
      )}

      {/* Bảng điều hướng số câu */}
      <div className="mt-3 rounded-2xl border border-[#E7DFD1] bg-[#FFFDF8] p-3.5 shadow-2xs">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#7A7267]">
          Phiếu trả lời ({answeredCount}/{questions.length})
        </p>
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {questions.map((q, idx) => {
            const isCurrent = idx === currentIdx;
            const isDone = Boolean(answers[q.id]);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`flex h-9 items-center justify-center rounded-xl text-xs font-extrabold transition ${
                  isCurrent
                    ? "bg-[#2D2B28] text-[#FDE6C4] ring-2 ring-[#D97757]"
                    : isDone
                      ? "bg-[#6B8E78] text-[#FFFDF8]"
                      : "bg-[#F5F2EB] text-[#6E675F] hover:bg-[#EAE3D5]"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Câu hỏi hiện tại */}
      {currentQ && (
        <div className="mt-4 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#2D2B28]">
              Câu {currentIdx + 1} / {questions.length} · {currentQ.kind}
            </span>
            {answers[currentQ.id] ? (
              <span className="text-xs font-bold text-[#4E705B]">
                ✓ Đã chọn đáp án
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#8E8579]">
                Chưa chọn
              </span>
            )}
          </div>

          <p className="mt-4 text-base font-bold leading-relaxed text-[#211F1C] sm:text-lg">
            <MathText text={currentQ.prompt} />
          </p>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {currentQ.options.map((opt) => {
              const selected = answers[currentQ.id] === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelectOption(currentQ.id, opt)}
                  className={`btn-tactile flex min-h-[54px] items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-sm font-semibold sm:text-base ${
                    selected
                      ? "border-[#D97757] border-b-[#B55436] bg-[#FDF5E2] font-bold text-[#211F1C] ring-2 ring-[#D97757]/25"
                      : "border-[#E5DEC9] border-b-[#CFC4B0] bg-white text-[#2D2B28] hover:border-[#D97757]"
                  }`}
                >
                  <MathText text={opt} />
                  {selected && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D97757]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Điều hướng trước / sau & Nộp bài */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#ECE5D8] pt-4">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-4 text-xs font-bold text-[#2D2B28] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Câu trước
            </button>

            {currentIdx + 1 < questions.length ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                }
                className="btn-tactile inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#1E1C1A] bg-[#2D2B28] px-5 text-xs font-bold text-[#FFFDF8]"
              >
                Câu sau
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finalizeExam(answers, false)}
                className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-5 text-xs font-extrabold text-[#FFFDF8]"
              >
                <Send className="h-4 w-4" />
                Nộp bài & Chấm điểm
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
