"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Zap,
  Flame,
  Download,
  Clock,
  Trophy,
  Swords,
  Link2,
  Brain,
  TrainFront,
  Stamp,
  ArrowRight,
  Target,
  ClipboardCheck,
} from "lucide-react";
import type { LessonData } from "@/lib/schema";
import {
  countFactChecksByBox,
  createInitialInspectDeck,
} from "@/lib/leitner";
import {
  type UserProgress,
  type GameHistoryEntry,
  type ConceptStat,
  loadProgress,
  loadGameHistory,
  loadActiveLesson,
  loadInspectDeck,
  loadConceptStats,
} from "@/lib/storage";
import { exportLessonToCsv } from "@/lib/csv";
import MathText from "@/components/MathText";
import LeaderboardPanel from "@/components/LeaderboardPanel";

export default function HistoryPage() {
  const [progress, setProgress] = useState<UserProgress>({
    xp: 0,
    streak: 0,
    lastActiveDate: null,
  });
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [conceptStats, setConceptStats] = useState<Record<string, ConceptStat>>(
    {}
  );
  const [boxCounts, setBoxCounts] = useState<Record<1 | 2 | 3, number>>({
    1: 0,
    2: 0,
    3: 0,
  });

  useEffect(() => {
    function syncAll() {
      setProgress(loadProgress());
      setHistory(loadGameHistory());
      const stored = loadActiveLesson();
      if (stored) {
        setLesson(stored.data);
        setConceptStats(loadConceptStats(stored.id));
        const factChecks = stored.data.fact_checks ?? [];
        const deck =
          loadInspectDeck(stored.id) ?? createInitialInspectDeck(factChecks);
        setBoxCounts(countFactChecksByBox(factChecks, deck));
      } else {
        setLesson(null);
        setConceptStats({});
        setBoxCounts({ 1: 0, 2: 0, 3: 0 });
      }
    }

    syncAll();
    window.addEventListener("memoquest_auth_change", syncAll);
    return () => window.removeEventListener("memoquest_auth_change", syncAll);
  }, []);

  const totalCards = boxCounts[1] + boxCounts[2] + boxCounts[3];

  // Đếm số khái niệm yếu (< 70% thành thạo)
  const weakConceptCount = lesson
    ? lesson.concepts.filter((c) => {
        const st = conceptStats[c.id];
        if (!st) return false;
        const tot = st.correct + st.wrong;
        return tot > 0 && st.correct / tot < 0.7;
      }).length
    : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#211F1C]">
            Lịch sử & Bản đồ Lỗ hổng Kiến thức
          </h1>
          <p className="mt-1 text-sm text-[#6E675F]">
            Theo dõi XP, mức độ thành thạo từng khái niệm, tiến độ Trạm Soi Bẫy
            và xuất báo cáo CSV (có username & lớp).
          </p>
        </div>

        {lesson && (
          <button
            type="button"
            onClick={() => exportLessonToCsv(lesson)}
            className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-4 text-xs font-bold text-[#FFFDF8] hover:bg-[#3D3A36] sm:text-sm"
          >
            <Download className="h-4 w-4 text-[#E2A84B]" />
            Xuất CSV (UTF-8 BOM)
          </button>
        )}
      </div>

      {/* Thẻ chỉ số tổng quan */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A5F16]">
            <Zap className="h-4 w-4 fill-[#E2A84B] text-[#E2A84B]" />
            Tổng điểm kinh nghiệm
          </div>
          <p className="mt-2 text-3xl font-black text-[#211F1C]">
            {progress.xp}{" "}
            <span className="text-sm font-bold text-[#7A7267]">XP</span>
          </p>
        </div>

        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#B55436]">
            <Flame className="h-4 w-4 fill-[#D97757] text-[#D97757]" />
            Chuỗi ngày học
          </div>
          <p className="mt-2 text-3xl font-black text-[#211F1C]">
            {progress.streak}{" "}
            <span className="text-sm font-bold text-[#7A7267]">ngày</span>
          </p>
        </div>

        <div className="col-span-2 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:col-span-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#4E705B]">
            <Trophy className="h-4 w-4 text-[#6B8E78]" />
            Số lượt chơi / thi đã ghi
          </div>
          <p className="mt-2 text-3xl font-black text-[#211F1C]">
            {history.length}{" "}
            <span className="text-sm font-bold text-[#7A7267]">lượt</span>
          </p>
        </div>
      </div>

      {/* Bản đồ Lỗ hổng Kiến thức cho bài học hiện tại */}
      {lesson && lesson.concepts.length > 0 && (
        <section className="mt-5 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-[#211F1C]">
                <Target className="h-4 w-4 text-[#D97757]" />
                Bản đồ lỗ hổng kiến thức
              </h2>
              <p className="mt-0.5 text-xs text-[#6E675F]">
                Tự động ghi nhận số lần Đúng / Sai theo từng khái niệm trong bài:{" "}
                <strong className="text-[#211F1C]">{lesson.title}</strong>
              </p>
            </div>

            <Link
              href="/play/exam?focus=weak"
              className="btn-tactile inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-4 text-xs font-extrabold text-[#FFFDF8] hover:bg-[#C86849]"
            >
              <Target className="h-3.5 w-3.5" />
              Luyện tập trung các khái niệm yếu
              {weakConceptCount > 0 ? ` (${weakConceptCount})` : ""}
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {lesson.concepts.map((concept) => {
              const st = conceptStats[concept.id];
              const total = st ? st.correct + st.wrong : 0;
              const pct = total > 0 ? Math.round((st.correct / total) * 100) : null;

              let barColor = "bg-[#D5C9B6]";
              let statusText = "Chưa kiểm tra";
              let statusClass = "bg-[#F5F2EB] text-[#7A7267]";

              if (pct !== null) {
                if (pct < 50) {
                  barColor = "bg-[#D93829]";
                  statusText = "Cần ôn gấp";
                  statusClass = "bg-[#D93829]/12 text-[#8E1C12]";
                } else if (pct < 80) {
                  barColor = "bg-[#E2A84B]";
                  statusText = "Chưa vững";
                  statusClass = "bg-[#FDF5E2] text-[#8A5F16]";
                } else {
                  barColor = "bg-[#6B8E78]";
                  statusText = "Đã nắm chắc";
                  statusClass = "bg-[#6B8E78]/15 text-[#23382B]";
                }
              }

              return (
                <div
                  key={concept.id}
                  className="rounded-2xl border border-[#ECE5D8] bg-[#FAF7F2] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-[#211F1C] sm:text-sm">
                      <MathText text={concept.term} />
                    </p>
                    <div className="flex items-center gap-2">
                      {pct !== null && (
                        <span className="text-xs font-bold text-[#5C554D]">
                          {st.correct}/{total} ({pct}%)
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusClass}`}
                      >
                        {statusText}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E7DFD1]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Phân bố 3 cấp độ Leitner của Trạm Soi Bẫy */}
      {lesson && totalCards > 0 && (
        <section className="mt-5 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-[#211F1C]">
              <Stamp className="h-4 w-4 text-[#6B8E78]" />
              Tiến độ Trạm Soi Bẫy (Leitner)
            </h2>
            <Link
              href="/play/inspect"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#4E705B] hover:underline"
            >
              Soi tiếp <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-[#F5F2EB]">
            <div
              style={{ width: `${(boxCounts[1] / totalCards) * 100}%` }}
              className="bg-[#D97757] transition-all"
            />
            <div
              style={{ width: `${(boxCounts[2] / totalCards) * 100}%` }}
              className="bg-[#E2A84B] transition-all"
            />
            <div
              style={{ width: `${(boxCounts[3] / totalCards) * 100}%` }}
              className="bg-[#6B8E78] transition-all"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold">
            <div className="text-[#B55436]">
              Cấp 1 (1 ngày): {boxCounts[1]} hồ sơ
            </div>
            <div className="text-center text-[#9A6B19]">
              Cấp 2 (2 ngày): {boxCounts[2]} hồ sơ
            </div>
            <div className="text-right text-[#4E705B]">
              Cấp 3 (4 ngày): {boxCounts[3]} hồ sơ
            </div>
          </div>
        </section>
      )}

      {/* Danh sách lịch sử các lượt chơi */}
      <section className="mt-5 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:p-6">
        <h2 className="text-base font-extrabold text-[#211F1C]">
          Nhật ký trận đấu & kiểm tra gần đây
        </h2>

        {history.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-[#F5F2EB] p-6 text-center">
            <p className="text-sm font-semibold text-[#5C554D]">
              Chưa có lượt chơi nào được ghi lại cho tài khoản hiện tại.
            </p>
            <p className="mt-1 text-xs text-[#7A7267]">
              Hoàn thành minigame 3D hoặc Kiểm tra 15 phút để xem nhật ký tại
              đây.
            </p>
            <Link
              href="/hub"
              className="btn-tactile mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-4 text-xs font-bold text-white"
            >
              Về Sảnh chính chơi ngay
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#ECE5D8]">
            {history.map((item) => {
              const Icon =
                item.mode === "Đấu trùm 3D"
                  ? Swords
                  : item.mode === "Đoàn Tàu Thứ Tự"
                    ? TrainFront
                    : item.mode === "Trạm Soi Bẫy"
                      ? Stamp
                      : item.mode === "Kiểm tra 15 phút"
                        ? ClipboardCheck
                        : item.mode === "Ghép cặp"
                          ? Link2
                          : Brain;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EB] text-[#2D2B28]">
                      <Icon className="h-4 w-4 text-[#D97757]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#211F1C]">
                          {item.mode}
                        </span>
                        <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[11px] font-bold text-[#5C554D]">
                          {item.result}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#5C554D]">
                        {item.detail}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#8E8579]">
                        <Clock className="h-3 w-3" />
                        {item.playedAt} · {item.lessonTitle}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-extrabold text-[#8A5F16]">
                    +{item.xpEarned} XP
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Bảng xếp hạng thi đua Lớp học */}
      <div className="mt-5">
        <LeaderboardPanel />
      </div>
    </div>
  );
}
