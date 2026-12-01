"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Flame,
  Zap,
  Download,
  FilePlus2,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  BookOpen,
  RotateCcw,
  X,
  BarChart3,
  AlertOctagon,
  Share2,
  Upload,
  Trash2,
  FolderOpen,
  Volume2,
  Network,
  BookMarked,
  ClipboardCheck,
  Clock,
  Globe,
  CloudUpload,
} from "lucide-react";
import { SUBJECT_OPTIONS, type LessonData } from "@/lib/schema";
import {
  createInitialInspectDeck,
  getDueFactChecks,
} from "@/lib/leitner";
import {
  type UserProgress,
  type KickNotice,
  type StoredLesson,
  loadProgress,
  loadLessonLibrary,
  loadActiveLesson,
  saveLessonToLibrary,
  selectActiveLesson,
  deleteLessonFromLibrary,
  exportSharedLessonFile,
  importSharedLessonFile,
  loadInspectDeck,
  saveInspectDeck,
  consumeKickNotice,
} from "@/lib/storage";
import { getCurrentUser } from "@/lib/auth";
import { publishDeckToPublicLibrary } from "@/lib/supabase";
import { exportLessonToCsv } from "@/lib/csv";
import { speakText } from "@/lib/speech";
import ConceptsPanel from "./ConceptsPanel";
import CommunityLibraryPanel from "./CommunityLibraryPanel";
import LeaderboardPanel from "./LeaderboardPanel";

const MindmapView = dynamic(() => import("./MindmapView"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[180px] items-center justify-center rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] text-xs font-semibold text-[#7A7267]">
      Đang tải Sơ đồ tư duy...
    </div>
  ),
});

function ClozeIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <rect x="4" y="24" width="11" height="8" rx="2.5" fill="#D97757" />
      <rect x="25" y="24" width="11" height="8" rx="2.5" fill="#D97757" />
      <rect x="15.5" y="10" width="9" height="8" rx="2.5" fill="#6B8E78" />
      <path d="M20 19 V24" stroke="#2D2B28" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="2 2" />
    </svg>
  );
}

function TrainIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <rect x="4" y="28" width="32" height="3" rx="1.5" fill="#2D2B28" opacity="0.25" />
      <rect x="6" y="16" width="11" height="10" rx="2.5" fill="#E2A84B" />
      <rect x="19" y="12" width="15" height="14" rx="3" fill="#D97757" />
      <rect x="28" y="7" width="4" height="6" rx="1" fill="#2D2B28" />
      <circle cx="11.5" cy="27.5" r="2.5" fill="#2D2B28" />
      <circle cx="24" cy="27.5" r="2.5" fill="#2D2B28" />
      <circle cx="31" cy="27.5" r="2.5" fill="#2D2B28" />
    </svg>
  );
}

function StampBoothIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <rect x="7" y="10" width="26" height="20" rx="3.5" fill="#FFFDF8" stroke="#2D2B28" strokeWidth="2" />
      <circle cx="20" cy="20" r="6" fill="#6B8E78" />
      <path d="M17.2 20 L19.2 22 L23 18" fill="none" stroke="#FFFDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BossIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <path
        d="M20 6 L32 12 L34 25 L26 34 L14 34 L6 25 L8 12 Z"
        fill="#D97757"
      />
      <circle cx="15" cy="20" r="2.6" fill="#2D2B28" />
      <circle cx="25" cy="20" r="2.6" fill="#2D2B28" />
      <path d="M12 14 L18 16.5 M28 14 L22 16.5" stroke="#2D2B28" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function HomeHub() {
  const [ready, setReady] = useState(false);
  const [library, setLibrary] = useState<StoredLesson[]>([]);
  const [activeLesson, setActiveLesson] = useState<StoredLesson | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>("Tất cả");
  const [libraryTab, setLibraryTab] = useState<"personal" | "community">(
    "personal"
  );
  const [publishing, setPublishing] = useState(false);
  const [lessonTab, setLessonTab] = useState<"overview" | "mindmap" | "concepts">(
    "overview"
  );
  const [dueInspectCount, setDueInspectCount] = useState(0);
  const [progress, setProgress] = useState<UserProgress>({
    xp: 0,
    streak: 0,
    lastActiveDate: null,
  });
  const [kickNotice, setKickNoticeState] = useState<KickNotice | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  async function hydrateAll() {
    setProgress(loadProgress());
    const notice = consumeKickNotice();
    if (notice) setKickNoticeState(notice);

    let stored = loadActiveLesson();
    // Tự làm mới bài mẫu offline nếu thiếu sequences/fact_checks/mindmap_code
    if (
      stored &&
      stored.isOfflineSample &&
      (!stored.data.sequences?.length ||
        !stored.data.fact_checks?.length ||
        !stored.data.mindmap_code)
    ) {
      try {
        const res = await fetch("/sample.json");
        if (res.ok) {
          const fresh = (await res.json()) as LessonData;
          stored = {
            ...stored,
            data: fresh,
            subject: stored.subject || "Sinh học",
            savedAt: Date.now(),
          };
          saveLessonToLibrary(stored);
        }
      } catch {
        // Bỏ qua khi ngoại tuyến
      }
    }

    const libs = loadLessonLibrary();
    setLibrary(libs);
    const current = loadActiveLesson();
    setActiveLesson(current);

    if (current) {
      const factChecks = current.data.fact_checks ?? [];
      const inspectDeck =
        loadInspectDeck(current.id) ?? createInitialInspectDeck(factChecks);
      setDueInspectCount(getDueFactChecks(factChecks, inspectDeck).length);
    } else {
      setDueInspectCount(0);
    }
    setReady(true);
  }

  useEffect(() => {
    hydrateAll();
    const onAuthChange = () => {
      setSubjectFilter("Tất cả");
      setLessonTab("overview");
      hydrateAll();
    };
    window.addEventListener("memoquest_auth_change", onAuthChange);
    return () =>
      window.removeEventListener("memoquest_auth_change", onAuthChange);
  }, []);

  async function handleQuickLoadSample() {
    setLoadingSample(true);
    try {
      const res = await fetch("/sample.json");
      if (!res.ok) return;
      const sample = (await res.json()) as LessonData;
      const id = "offline-sample-sinh11";
      saveLessonToLibrary({
        id,
        data: sample,
        subject: "Sinh học",
        isOfflineSample: true,
        savedAt: Date.now(),
      });
      const factChecks = sample.fact_checks ?? [];
      const inspectDeck =
        loadInspectDeck(id) ?? createInitialInspectDeck(factChecks);
      saveInspectDeck(id, inspectDeck);
      await hydrateAll();
    } finally {
      setLoadingSample(false);
    }
  }

  function handleSelectLesson(id: string) {
    const selected = selectActiveLesson(id);
    setActiveLesson(selected);
    setLessonTab("overview");
    if (selected) {
      const factChecks = selected.data.fact_checks ?? [];
      const inspectDeck =
        loadInspectDeck(selected.id) ?? createInitialInspectDeck(factChecks);
      setDueInspectCount(getDueFactChecks(factChecks, inspectDeck).length);
    }
  }

  function handleDeleteLesson(id: string) {
    const nextLib = deleteLessonFromLibrary(id);
    setLibrary(nextLib);
    const nextActive = loadActiveLesson();
    setActiveLesson(nextActive);
    if (nextActive) {
      const factChecks = nextActive.data.fact_checks ?? [];
      const inspectDeck =
        loadInspectDeck(nextActive.id) ?? createInitialInspectDeck(factChecks);
      setDueInspectCount(getDueFactChecks(factChecks, inspectDeck).length);
    } else {
      setDueInspectCount(0);
    }
  }

  function handleImportSharedDeck(e: React.ChangeEvent<HTMLInputElement>) {
    setImportMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const res = importSharedLessonFile(text);
      if (!res.ok) {
        setImportMessage(res.error);
      } else {
        const inspectDeck = createInitialInspectDeck(
          res.lesson.data.fact_checks ?? []
        );
        saveInspectDeck(res.lesson.id, inspectDeck);
        setLibrary(loadLessonLibrary());
        setActiveLesson(res.lesson);
        setDueInspectCount(res.lesson.data.fact_checks?.length ?? 0);
        setLessonTab("overview");
        setImportMessage(
          `Đã nhập bộ đề "${res.lesson.data.title}" vào Tủ bài học (chơi offline, 0 tốn quota AI)!`
        );
      }
    };
    reader.readAsText(file, "utf-8");
    if (importInputRef.current) importInputRef.current.value = "";
  }

  async function handlePublishToCloud() {
    if (!activeLesson) return;
    setImportMessage(null);
    const user = getCurrentUser();
    if (!user || !user.isCloud) {
      setImportMessage(
        "Hãy đăng nhập tài khoản Cloud (Supabase) ở trang /auth để đăng lên Thư viện chung toàn trường, hoặc dùng nút Chia sẻ đề (.memoquest.json) để gửi qua Zalo lớp."
      );
      return;
    }
    setPublishing(true);
    try {
      const res = await publishDeckToPublicLibrary({
        title: activeLesson.data.title,
        subject: activeLesson.subject || "Khác",
        data: activeLesson.data,
        authorName: user.displayName,
        className: user.className,
      });
      if (!res.ok) {
        setImportMessage(res.error);
      } else {
        setImportMessage(
          `Đã đăng "${activeLesson.data.title}" lên Thư viện chung toàn trường!`
        );
      }
    } finally {
      setPublishing(false);
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm font-semibold text-[#7A7267]">
        Đang tải sảnh học tập MemoQuest...
      </div>
    );
  }

  const lesson = activeLesson?.data ?? null;
  const availableSubjects = Array.from(
    new Set(library.map((item) => item.subject || "Khác"))
  );
  const filteredLibrary =
    subjectFilter === "Tất cả"
      ? library
      : library.filter((item) => (item.subject || "Khác") === subjectFilter);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-5 sm:pt-7">
      {/* Thông báo khi người chơi vừa bị nổ / Boss đá văng về Main Menu */}
      {kickNotice && (
        <div
          role="alert"
          className="animate-bubble-pop mb-6 overflow-hidden rounded-3xl border-2 border-[#D93829]/40 bg-[#FFFDF8] shadow-md"
        >
          <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#D93829] to-[#D97757] px-5 py-3 text-[#FFFDF8]">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <AlertOctagon className="h-5 w-5 shrink-0" />
              <span>Bị đá về Sảnh chính từ {kickNotice.gameName}!</span>
            </div>
            <button
              type="button"
              onClick={() => setKickNoticeState(null)}
              aria-label="Đóng thông báo"
              className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl bg-[#2D2B28] px-3 py-1.5 text-base font-black text-[#FDE6C4]">
                  Đúng {kickNotice.correct} / {kickNotice.total}
                </span>
                <span className="rounded-full bg-[#F5F2EB] px-2.5 py-1 text-xs font-bold text-[#B55436]">
                  Meme · {kickNotice.memeName} ({kickNotice.memeEra})
                </span>
              </div>
              <p className="text-sm font-bold text-[#211F1C]">
                “{kickNotice.quote}”
              </p>
              <p className="text-xs leading-relaxed text-[#6E675F]">
                {kickNotice.reason}
              </p>
            </div>

            <div className="mt-4 flex shrink-0 gap-2 sm:mt-0 sm:flex-col">
              <Link
                href={kickNotice.retryPath}
                className="btn-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-4 text-xs font-bold text-white hover:bg-[#C86849]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Phục thù ngay
              </Link>
              <button
                type="button"
                onClick={() => setKickNoticeState(null)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#F5F2EB] px-4 text-xs font-bold text-[#5C554D] hover:bg-[#EAE3D5]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {importMessage && (
        <div className="animate-bubble-pop mb-4 flex items-center justify-between gap-2 rounded-2xl border border-[#C7D9CE] bg-[#6B8E78]/15 px-4 py-3 text-xs font-bold text-[#23382B]">
          <span>{importMessage}</span>
          <button
            type="button"
            onClick={() => setImportMessage(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Nếu chưa có bài học nào -> Màn hình chào mừng + Nhập đề từ bạn bè */}
      {!lesson || !activeLesson ? (
        <div className="space-y-6">
          <section className="relative overflow-hidden rounded-3xl border border-[#E5DEC9] bg-gradient-to-br from-[#2D2B28] via-[#3A3530] to-[#4F3B31] p-6 text-[#FFFDF8] shadow-lg sm:p-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#FDE6C4] ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5" />
              Học chủ động 3D · Mọi môn học THPT GDPT 2018
            </div>
            <h1 className="mt-4 max-w-2xl text-2xl font-extrabold tracking-tight sm:text-4xl">
              Biến tài liệu bài giảng thành 4 trò chơi 3D & Đề thi 15 phút
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#E5DEC9] sm:text-base">
              Phù hợp mọi môn Toán, Lý, Hóa, Sinh, Sử, Địa, Văn, Tiếng Anh, GD
              KT&PL. Hỗ trợ công thức KaTeX, sơ đồ tư duy Mermaid, đọc bài tự
              động và chia sẻ đề cho cả lớp.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/upload"
                className="btn-tactile inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-5 text-sm font-extrabold text-[#FFFDF8] hover:bg-[#C86849]"
              >
                <FilePlus2 className="h-5 w-5" />
                Tải tài liệu mới bằng AI
              </Link>
              <button
                type="button"
                onClick={handleQuickLoadSample}
                disabled={loadingSample}
                className="btn-tactile inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[#C68923] bg-[#E2A84B] px-5 text-sm font-extrabold text-[#211F1C] hover:bg-[#EBBA65] disabled:opacity-60"
              >
                <BookOpen className="h-5 w-5" />
                {loadingSample
                  ? "Đang mở bài mẫu..."
                  : "Dùng bài mẫu Sinh học 11 (Offline)"}
              </button>
              <label className="btn-tactile inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-[#FFFDF8] hover:bg-white/20">
                <Upload className="h-4 w-4" />
                Nhập đề từ bạn bè (.memoquest.json)
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,.memoquest.json,application/json"
                  onChange={handleImportSharedDeck}
                  className="hidden"
                />
              </label>
            </div>
          </section>
        </div>
      ) : (
        /* Sảnh chính khi đã có Tủ bài học */
        <div className="space-y-5">
          {/* Thanh XP / Streak + Nút nhanh */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7DFD1] bg-[#FFFDF8] px-4 py-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDF5E2] px-3 py-1.5 text-sm font-extrabold text-[#8A5F16]">
                <Zap className="h-4 w-4 fill-[#E2A84B] text-[#E2A84B]" />
                {progress.xp} XP
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97757]/12 px-3 py-1.5 text-sm font-extrabold text-[#B55436]">
                <Flame className="h-4 w-4 fill-[#D97757] text-[#D97757]" />
                {progress.streak} ngày liên tiếp
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/history"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#F5F2EB] px-3 text-xs font-bold text-[#2D2B28] transition hover:bg-[#EAE3D5]"
              >
                <BarChart3 className="h-3.5 w-3.5 text-[#6B8E78]" />
                Lỗ hổng & Lịch sử
              </Link>
              <Link
                href="/upload"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2D2B28] px-3 text-xs font-bold text-[#FFFDF8] transition hover:bg-[#3F3B36]"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Thêm bài mới
              </Link>
            </div>
          </div>

          {/* Tủ bài học đa môn & Thư viện cộng đồng toàn trường */}
          <section className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#F5F2EB] p-1">
                <button
                  type="button"
                  onClick={() => setLibraryTab("personal")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    libraryTab === "personal"
                      ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                      : "text-[#6E675F]"
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#D97757]" />
                  Tủ cá nhân ({library.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab("community")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    libraryTab === "community"
                      ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                      : "text-[#6E675F]"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5 text-[#6B8E78]" />
                  Thư viện cộng đồng
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handlePublishToCloud}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E5C9BE] bg-[#FBF3EC] px-3 text-xs font-bold text-[#B55436] transition hover:bg-[#F6E4D6] disabled:opacity-60"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  {publishing ? "Đang đăng..." : "Đăng lên Thư viện chung"}
                </button>
                <button
                  type="button"
                  onClick={() => exportSharedLessonFile(activeLesson)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#D97757]" />
                  Chia sẻ đề (.memoquest.json)
                </button>
                <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D9CE] bg-[#6B8E78]/12 px-3 text-xs font-bold text-[#2C4736] transition hover:bg-[#6B8E78]/20">
                  <Upload className="h-3.5 w-3.5" />
                  Nhập đề từ bạn bè
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,.memoquest.json,application/json"
                    onChange={handleImportSharedDeck}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {libraryTab === "community" ? (
              <div className="mt-3">
                <CommunityLibraryPanel
                  onDeckImported={(title) => {
                    hydrateAll();
                    setLibraryTab("personal");
                    setImportMessage(
                      `Đã lấy bộ đề "${title}" từ Thư viện cộng đồng về Tủ cá nhân (0 tốn quota AI)!`
                    );
                  }}
                />
              </div>
            ) : (
              <>
                {/* Bộ lọc theo Môn học */}
                {availableSubjects.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[
                      "Tất cả",
                      ...SUBJECT_OPTIONS.filter((s) =>
                        availableSubjects.includes(s)
                      ),
                    ].map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setSubjectFilter(subj)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          subjectFilter === subj
                            ? "bg-[#2D2B28] text-[#FDE6C4]"
                            : "bg-[#F5F2EB] text-[#6E675F] hover:bg-[#EAE3D5]"
                        }`}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                )}

                {/* Danh sách bài học trong Tủ */}
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {filteredLibrary.map((item) => {
                    const isSelected = item.id === activeLesson.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2 transition ${
                          isSelected
                            ? "border-[#D97757] bg-[#FDF5E2]/80 shadow-2xs"
                            : "border-[#E7DFD1] bg-[#FAF7F2] hover:bg-[#F5F2EB]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectLesson(item.id)}
                          className="max-w-[200px] text-left"
                        >
                          <span className="inline-block rounded-md bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#B55436] ring-1 ring-[#E5DEC9]">
                            {item.subject || "Khác"}
                          </span>
                          <p className="mt-1 truncate text-xs font-extrabold text-[#211F1C]">
                            {item.data.title}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLesson(item.id)}
                          title="Xóa bài này khỏi tủ"
                          aria-label="Xóa bài học"
                          className="rounded-lg p-1 text-[#9A9185] hover:bg-[#D93829]/10 hover:text-[#B8281C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Thẻ Bài học đang chọn + Tab Tổng quan / Sơ đồ tư duy / Khái niệm & Wiki */}
          <section className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#2D2B28] px-3 py-1 text-xs font-bold text-[#FDE6C4]">
                  {activeLesson.subject || "Khác"}
                </span>
                <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#5C554D]">
                  {activeLesson.isOfflineSample ? "Bài mẫu Offline" : "Tủ bài học"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => speakText(`${lesson.title}. ${lesson.summary}`)}
                  title="Đọc tóm tắt bài học"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-3 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#D97757]" />
                  Đọc tóm tắt
                </button>
                <button
                  type="button"
                  onClick={() => exportLessonToCsv(lesson)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB]"
                >
                  <Download className="h-3.5 w-3.5 text-[#6B8E78]" />
                  Xuất CSV
                </button>
              </div>
            </div>

            <h1 className="mt-3 text-xl font-extrabold tracking-tight text-[#211F1C] sm:text-2xl">
              {lesson.title}
            </h1>

            {/* 3 Tab nội dung bài học */}
            <div className="mt-4 flex flex-wrap gap-1.5 rounded-2xl bg-[#F5F2EB] p-1">
              <button
                type="button"
                onClick={() => setLessonTab("overview")}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  lessonTab === "overview"
                    ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                    : "text-[#6E675F]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Tóm tắt
              </button>
              <button
                type="button"
                onClick={() => setLessonTab("mindmap")}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  lessonTab === "mindmap"
                    ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                    : "text-[#6E675F]"
                }`}
              >
                <Network className="h-3.5 w-3.5 text-[#D97757]" />
                Sơ đồ tư duy
              </button>
              <button
                type="button"
                onClick={() => setLessonTab("concepts")}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  lessonTab === "concepts"
                    ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                    : "text-[#6E675F]"
                }`}
              >
                <BookMarked className="h-3.5 w-3.5 text-[#6B8E78]" />
                Khái niệm & Wiki ({lesson.concepts.length})
              </button>
            </div>

            <div className="mt-4">
              {lessonTab === "overview" && (
                <p className="text-sm leading-relaxed text-[#5C554D] sm:text-base">
                  {lesson.summary}
                </p>
              )}
              {lessonTab === "mindmap" && (
                <MindmapView
                  title={lesson.title}
                  mindmapCode={lesson.mindmap_code}
                  concepts={lesson.concepts}
                />
              )}
              {lessonTab === "concepts" && (
                <ConceptsPanel concepts={lesson.concepts} />
              )}
            </div>
          </section>

          {/* Thẻ nổi bật: Kiểm tra 15 phút (Thang điểm 10) */}
          <Link
            href="/play/exam"
            className="btn-tactile group flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-[#2D2B28] border-b-[#151412] bg-gradient-to-r from-[#2D2B28] via-[#3A3530] to-[#4F3B31] p-5 text-[#FFFDF8] shadow-md transition hover:brightness-105"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E2A84B] text-[#211F1C] shadow-xs">
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FDE6C4]">
                    <Clock className="h-3 w-3" />
                    15:00 · Chấm điểm sau khi nộp
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight">
                  Kiểm tra 15 phút (Thang điểm 10)
                </h2>
                <p className="text-xs text-[#E5DEC9] sm:text-sm">
                  Trộn tối đa 15 câu Trắc nghiệm, Điền khuyết & Đúng/Sai — chấm
                  điểm làm tròn 0.25 và xếp loại.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 rounded-2xl bg-[#D97757] px-4 py-2.5 text-xs font-extrabold text-[#FFFDF8] transition group-hover:translate-x-0.5 sm:text-sm">
              Vào phòng thi
              <ChevronRight className="h-4 w-4" />
            </span>
          </Link>

          {/* Lưới 4 Minigame 3D */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#211F1C] sm:text-lg">
                Chọn phòng chơi 3D
              </h2>
              <span className="text-xs font-semibold text-[#7A7267]">
                4 chế độ khoa học nhận thức
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Link
                href="/play/cloze"
                className="btn-tactile group flex flex-col justify-between rounded-3xl border-2 border-[#E7DFD1] border-b-[#CFC4B0] bg-[#FFFDF8] p-5 shadow-xs hover:border-[#D97757] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F2EB] ring-1 ring-[#E5DEC9]">
                      <ClozeIcon />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#6B8E78]/15 px-2.5 py-1 text-xs font-bold text-[#3D5B48]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {lesson.cloze.length} câu · Cầu 3D
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
                    Điền khuyết (Cầu Chỗ Trống)
                  </h3>
                  <p className="mt-1 text-sm text-[#5C554D]">
                    Chọn 4 đáp án hoặc gõ tay. Dưới 50% điểm cầu sẽ nổ tung & Bé
                    đất sét đập tường thứ 4!
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[#C56444] transition group-hover:translate-x-0.5">
                  Vào phòng chơi
                  <ChevronRight className="h-4 w-4" />
                </div>
              </Link>

              <Link
                href="/play/inspect"
                className="btn-tactile group flex flex-col justify-between rounded-3xl border-2 border-[#E7DFD1] border-b-[#6B8E78] bg-[#FFFDF8] p-5 shadow-xs hover:border-[#6B8E78] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6B8E78]/12 ring-1 ring-[#C7D9CE]">
                      <StampBoothIcon />
                    </div>
                    <span className="rounded-full bg-[#6B8E78]/15 px-2.5 py-1 text-xs font-bold text-[#2C4736]">
                      Cần soi hôm nay: {dueInspectCount} hồ sơ
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
                    Trạm Soi Bẫy (Đúng/Sai 3D)
                  </h3>
                  <p className="mt-1 text-sm text-[#5C554D]">
                    Đóng mộc Xanh/Đỏ bóc trần bẫy đề thi GDPT 2018 với lõi
                    Leitner 1–2–4 ngày & Chế độ Demo.
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[#4E705B] transition group-hover:translate-x-0.5">
                  Vào trạm kiểm duyệt
                  <ChevronRight className="h-4 w-4" />
                </div>
              </Link>

              <Link
                href="/play/boss"
                className="btn-tactile group flex flex-col justify-between rounded-3xl border-2 border-[#E5C9BE] border-b-[#D97757] bg-gradient-to-br from-[#FFFDF8] to-[#FBF3EC] p-5 shadow-xs hover:border-[#D97757] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D97757]/15 ring-1 ring-[#E5C9BE]">
                      <BossIcon />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2D2B28] px-2.5 py-1 text-xs font-bold text-[#FDE6C4]">
                      <Sparkles className="h-3.5 w-3.5 text-[#E2A84B]" />
                      Boss 3D · Xen kẽ
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
                    Đấu trùm 3D (Boss Battle)
                  </h3>
                  <p className="mt-1 text-sm text-[#5C554D]">
                    Trộn {lesson.cloze.length + lesson.mcq.length} câu hỏi, tích
                    combo chí mạng. Hết tim là Trùm cười nổ tung đá về sảnh!
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[#B55436] transition group-hover:translate-x-0.5">
                  Khiêu chiến Trùm
                  <ChevronRight className="h-4 w-4" />
                </div>
              </Link>

              <Link
                href="/play/sequence"
                className="btn-tactile group flex flex-col justify-between rounded-3xl border-2 border-[#E7DFD1] border-b-[#E2A84B] bg-[#FFFDF8] p-5 shadow-xs hover:border-[#E2A84B] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF5E2] ring-1 ring-[#EBD6A7]">
                      <TrainIcon />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-1 text-xs font-bold text-[#8A5F16]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {(lesson.sequences ?? []).length} chuyến tàu 3D
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
                    Đoàn Tàu Thứ Tự (3D)
                  </h3>
                  <p className="mt-1 text-sm text-[#5C554D]">
                    Lắp 4 toa theo đúng tiến trình, bước giải hoặc dòng thời
                    gian cùng Bác Lái Tàu mắt lồi.
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[#9A6B19] transition group-hover:translate-x-0.5">
                  Lên tàu khởi hành
                  <ChevronRight className="h-4 w-4" />
                </div>
              </Link>
            </div>
          </section>

          {/* Bảng xếp hạng thi đua Lớp học (Cloud Hybrid, tự ẩn gọn khi ngoại tuyến) */}
          <LeaderboardPanel />
        </div>
      )}
    </div>
  );
}
