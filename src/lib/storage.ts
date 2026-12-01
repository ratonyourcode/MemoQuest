import { LessonDataSchema, type LessonData } from "./schema";
import type { LeitnerDeckState } from "./leitner";
import { getActiveNamespace, getCurrentUser } from "./auth";
import { syncCloudProfileXp, syncPlayLogSilent } from "./supabase";

const CACHE_PREFIX = "memoquest_cache_v1_";
const COOLDOWN_KEY = "memoquest_cooldown_until_v1";
const KICK_NOTICE_KEY = "memoquest_kick_notice_v1";

// Khóa gốc legacy (trước Phase 3) dùng để tự động di trú sang namespace guest
const LEGACY_ACTIVE_LESSON_KEY = "memoquest_active_lesson_v1";
const LEGACY_PROGRESS_KEY = "memoquest_progress_v1";
const LEGACY_HISTORY_KEY = "memoquest_history_v1";

export interface UserProgress {
  xp: number;
  streak: number;
  lastActiveDate: string | null;
}

export interface StoredLesson {
  id: string;
  data: LessonData;
  subject?: string;
  isOfflineSample?: boolean;
  savedAt: number;
}

export interface GameHistoryEntry {
  id: string;
  mode:
    | "Đấu trùm 3D"
    | "Ghép cặp"
    | "Điền khuyết"
    | "Đoàn Tàu Thứ Tự"
    | "Trạm Soi Bẫy"
    | "Kiểm tra 15 phút";
  lessonTitle: string;
  playedAt: string;
  result: string;
  detail: string;
  xpEarned: number;
  username?: string;
  className?: string;
}

export interface ConceptStat {
  correct: number;
  wrong: number;
}

export interface KickNotice {
  gameName: string;
  retryPath: string;
  correct: number;
  total: number;
  reason: string;
  memeName: string;
  memeEra: string;
  quote: string;
}

// Tạo khóa localStorage tách biệt theo từng tài khoản (hoặc Chế độ Khách)
function nsKey(subKey: string): string {
  return `memoquest_ns_${getActiveNamespace()}_${subKey}`;
}

function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Băm SHA-256 dùng Web Crypto API
export async function computeSha256(input: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(input);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", bytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv_${(hash >>> 0).toString(16)}`;
}

// ---- XP & Streak theo namespace ----
export function loadProgress(): UserProgress {
  try {
    let raw = localStorage.getItem(nsKey("progress"));
    if (!raw && getActiveNamespace() === "guest") {
      raw = localStorage.getItem(LEGACY_PROGRESS_KEY);
    }
    if (!raw) return { xp: 0, streak: 0, lastActiveDate: null };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      xp: typeof parsed.xp === "number" ? parsed.xp : 0,
      streak: typeof parsed.streak === "number" ? parsed.streak : 0,
      lastActiveDate:
        typeof parsed.lastActiveDate === "string"
          ? parsed.lastActiveDate
          : null,
    };
  } catch {
    return { xp: 0, streak: 0, lastActiveDate: null };
  }
}

export function addXpAndUpdateStreak(deltaXp: number): UserProgress {
  const current = loadProgress();
  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 86_400_000));

  let nextStreak = current.streak;
  if (current.lastActiveDate === today) {
    nextStreak = Math.max(1, current.streak);
  } else if (current.lastActiveDate === yesterday) {
    nextStreak = current.streak + 1;
  } else {
    nextStreak = 1;
  }

  const next: UserProgress = {
    xp: Math.max(0, current.xp + deltaXp),
    streak: nextStreak,
    lastActiveDate: today,
  };

  try {
    localStorage.setItem(nsKey("progress"), JSON.stringify(next));
  } catch {
    // Bỏ qua
  }
  // Đồng bộ ngầm XP/Streak lên Supabase nếu đang đăng nhập Cloud
  syncCloudProfileXp(next.xp, next.streak).catch(() => {});
  return next;
}

// ---- Cache kết quả Gemini toàn cục theo SHA-256 ----
export function getCachedLesson(hash: string): LessonData | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${hash}`);
    if (!raw) return null;
    return JSON.parse(raw) as LessonData;
  } catch {
    return null;
  }
}

export function setCachedLesson(hash: string, data: LessonData): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${hash}`, JSON.stringify(data));
  } catch {
    // Bỏ qua
  }
}

// ---- Tủ bài học đa môn (Multi-Lesson Library) theo namespace ----
export function loadLessonLibrary(): StoredLesson[] {
  try {
    const raw = localStorage.getItem(nsKey("library"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StoredLesson[];
    }
    // Di trú bài học cũ từ Phase 1/2 cho Chế độ Khách nếu chưa có tủ bài học
    if (getActiveNamespace() === "guest") {
      const legacy = localStorage.getItem(LEGACY_ACTIVE_LESSON_KEY);
      if (legacy) {
        const parsedLegacy = JSON.parse(legacy) as StoredLesson;
        const migrated: StoredLesson = {
          ...parsedLegacy,
          subject:
            parsedLegacy.subject ||
            (parsedLegacy.isOfflineSample ? "Sinh học" : "Khác"),
        };
        localStorage.setItem(nsKey("library"), JSON.stringify([migrated]));
        localStorage.setItem(nsKey("active_lesson_id"), migrated.id);
        return [migrated];
      }
    }
    return [];
  } catch {
    return [];
  }
}

function saveLessonLibraryArray(lessons: StoredLesson[]): void {
  try {
    localStorage.setItem(nsKey("library"), JSON.stringify(lessons));
  } catch {
    // Bỏ qua
  }
}

export function saveLessonToLibrary(lesson: StoredLesson): StoredLesson[] {
  const current = loadLessonLibrary();
  const normalized: StoredLesson = {
    ...lesson,
    subject:
      lesson.subject || (lesson.isOfflineSample ? "Sinh học" : "Khác"),
  };
  const filtered = current.filter((item) => item.id !== normalized.id);
  const next = [normalized, ...filtered].slice(0, 30);
  saveLessonLibraryArray(next);
  try {
    localStorage.setItem(nsKey("active_lesson_id"), normalized.id);
  } catch {
    // Bỏ qua
  }
  return next;
}

export function deleteLessonFromLibrary(lessonId: string): StoredLesson[] {
  const current = loadLessonLibrary();
  const next = current.filter((item) => item.id !== lessonId);
  saveLessonLibraryArray(next);
  try {
    const activeId = localStorage.getItem(nsKey("active_lesson_id"));
    if (activeId === lessonId) {
      if (next[0]) {
        localStorage.setItem(nsKey("active_lesson_id"), next[0].id);
      } else {
        localStorage.removeItem(nsKey("active_lesson_id"));
      }
    }
  } catch {
    // Bỏ qua
  }
  return next;
}

export function selectActiveLesson(lessonId: string): StoredLesson | null {
  const library = loadLessonLibrary();
  const found = library.find((item) => item.id === lessonId) ?? null;
  if (found) {
    try {
      localStorage.setItem(nsKey("active_lesson_id"), found.id);
    } catch {
      // Bỏ qua
    }
  }
  return found;
}

export function loadActiveLesson(): StoredLesson | null {
  const library = loadLessonLibrary();
  if (library.length === 0) return null;
  try {
    const activeId = localStorage.getItem(nsKey("active_lesson_id"));
    if (activeId) {
      const match = library.find((item) => item.id === activeId);
      if (match) return match;
    }
  } catch {
    // Bỏ qua
  }
  return library[0] ?? null;
}

export function saveActiveLesson(lesson: StoredLesson | null): void {
  if (!lesson) {
    try {
      localStorage.removeItem(nsKey("active_lesson_id"));
    } catch {
      // Bỏ qua
    }
    return;
  }
  saveLessonToLibrary(lesson);
}

// Xuất bộ đề .memoquest.json để gửi qua Zalo lớp (không tốn quota Gemini)
export function exportSharedLessonFile(lesson: StoredLesson): void {
  if (typeof window === "undefined") return;
  const payload = {
    format: "memoquest-deck-v1",
    exportedAt: new Date().toISOString(),
    subject: lesson.subject || "Khác",
    data: lesson.data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = lesson.data.title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 42);
  link.href = url;
  link.download = `${slug || "de-on-tap"}.memoquest.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Nhập bộ đề .memoquest.json từ bạn bè vào Tủ bài học (chạy offline 100%)
export function importSharedLessonFile(
  jsonText: string
): { ok: true; lesson: StoredLesson } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as {
      format?: string;
      subject?: string;
      data?: unknown;
    };
    const rawData =
      parsed.format === "memoquest-deck-v1" && parsed.data ? parsed.data : parsed;
    const validated = LessonDataSchema.safeParse(rawData);
    if (!validated.success || !validated.data.is_valid_study_material) {
      return {
        ok: false,
        error: "Tệp .memoquest.json không đúng định dạng bài học MemoQuest.",
      };
    }

    const stored: StoredLesson = {
      id: `shared_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      data: validated.data,
      subject:
        typeof parsed.subject === "string" && parsed.subject.trim()
          ? parsed.subject.trim()
          : "Khác",
      isOfflineSample: false,
      savedAt: Date.now(),
    };
    saveLessonToLibrary(stored);
    return { ok: true, lesson: stored };
  } catch {
    return { ok: false, error: "Không thể đọc tệp .memoquest.json này." };
  }
}

// ---- Leitner & Inspect Decks theo namespace ----
export function loadLeitnerDeck(lessonId: string): LeitnerDeckState | null {
  try {
    const raw = localStorage.getItem(nsKey(`leitner_${lessonId}`));
    if (!raw) return null;
    return JSON.parse(raw) as LeitnerDeckState;
  } catch {
    return null;
  }
}

export function saveLeitnerDeck(
  lessonId: string,
  deck: LeitnerDeckState
): void {
  try {
    localStorage.setItem(nsKey(`leitner_${lessonId}`), JSON.stringify(deck));
  } catch {
    // Bỏ qua
  }
}

export function loadInspectDeck(lessonId: string): LeitnerDeckState | null {
  try {
    const raw = localStorage.getItem(nsKey(`inspect_${lessonId}`));
    if (!raw) return null;
    return JSON.parse(raw) as LeitnerDeckState;
  } catch {
    return null;
  }
}

export function saveInspectDeck(
  lessonId: string,
  deck: LeitnerDeckState
): void {
  try {
    localStorage.setItem(nsKey(`inspect_${lessonId}`), JSON.stringify(deck));
  } catch {
    // Bỏ qua
  }
}

// ---- Bản đồ Lỗ hổng Kiến thức (Concept Stats theo từng bài học & user) ----
export function loadConceptStats(
  lessonId: string
): Record<string, ConceptStat> {
  try {
    const raw = localStorage.getItem(nsKey(`gaps_${lessonId}`));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, ConceptStat>)
      : {};
  } catch {
    return {};
  }
}

export function recordConceptAttempt(
  lessonId: string,
  conceptId: string | undefined | null,
  isCorrect: boolean
): void {
  if (!lessonId || !conceptId) return;
  try {
    const stats = loadConceptStats(lessonId);
    const cur = stats[conceptId] ?? { correct: 0, wrong: 0 };
    stats[conceptId] = {
      correct: cur.correct + (isCorrect ? 1 : 0),
      wrong: cur.wrong + (isCorrect ? 0 : 1),
    };
    localStorage.setItem(nsKey(`gaps_${lessonId}`), JSON.stringify(stats));
  } catch {
    // Bỏ qua
  }
}

// Suy luận concept_id gần nhất nếu câu hỏi cloze/mcq cũ chưa gắn concept_id
export function resolveConceptId(
  lesson: LessonData,
  explicitId?: string,
  sourceQuote?: string
): string | null {
  if (explicitId && lesson.concepts.some((c) => c.id === explicitId)) {
    return explicitId;
  }
  if (sourceQuote) {
    const norm = sourceQuote.toLowerCase().trim();
    const matched = lesson.concepts.find(
      (c) =>
        c.source_quote &&
        (c.source_quote.toLowerCase().includes(norm.slice(0, 28)) ||
          norm.includes(c.source_quote.toLowerCase().slice(0, 28)))
    );
    if (matched) return matched.id;
  }
  return lesson.concepts[0]?.id ?? null;
}

// ---- Cooldown 15s gọi AI ----
export function getCooldownRemainingSeconds(): number {
  try {
    const raw = localStorage.getItem(COOLDOWN_KEY);
    if (!raw) return 0;
    const until = Number(raw);
    const diff = Math.ceil((until - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

export function setCooldownSeconds(seconds = 15): void {
  try {
    localStorage.setItem(COOLDOWN_KEY, String(Date.now() + seconds * 1000));
  } catch {
    // Bỏ qua
  }
}

// ---- Lịch sử trận đấu theo namespace (kèm username & className) ----
export function loadGameHistory(): GameHistoryEntry[] {
  try {
    let raw = localStorage.getItem(nsKey("history"));
    if (!raw && getActiveNamespace() === "guest") {
      raw = localStorage.getItem(LEGACY_HISTORY_KEY);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendGameHistory(
  entry: Omit<GameHistoryEntry, "id" | "playedAt" | "username" | "className">
): void {
  try {
    const current = loadGameHistory();
    const user = getCurrentUser();
    const playedAt = new Date().toLocaleString("vi-VN");
    const next: GameHistoryEntry[] = [
      {
        ...entry,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        playedAt,
        username: user ? user.username : "khach",
        className: user ? user.className : "Chế độ Khách",
      },
      ...current,
    ].slice(0, 60);
    localStorage.setItem(nsKey("history"), JSON.stringify(next));

    // Đồng bộ ngầm play_logs lên Supabase (lỗi mạng bỏ qua, không làm gián đoạn)
    syncPlayLogSilent({
      mode: entry.mode,
      lessonTitle: entry.lessonTitle,
      result: entry.result,
      detail: entry.detail,
      xpEarned: entry.xpEarned,
      username: user ? user.displayName : "Khách",
      className: user ? user.className : "Chế độ Khách",
    }).catch(() => {});
  } catch {
    // Bỏ qua
  }
}

// ---- Thông báo bị đá về Sảnh chính ----
export function setKickNotice(notice: KickNotice): void {
  try {
    sessionStorage.setItem(KICK_NOTICE_KEY, JSON.stringify(notice));
  } catch {
    // Bỏ qua
  }
}

export function consumeKickNotice(): KickNotice | null {
  try {
    const raw = sessionStorage.getItem(KICK_NOTICE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KICK_NOTICE_KEY);
    return JSON.parse(raw) as KickNotice;
  } catch {
    return null;
  }
}
