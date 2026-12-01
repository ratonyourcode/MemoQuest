import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { LessonData } from "./schema";

let cachedClient: SupabaseClient | null | undefined = undefined;

export function isSupabaseEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

// Khởi tạo Supabase client an toàn (trả về null nếu thiếu biến môi trường -> tự fallback Local-First)
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    cachedClient = null;
    return null;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    return cachedClient;
  } catch {
    cachedClient = null;
    return null;
  }
}

export interface CloudProfile {
  id: string;
  email: string;
  display_name: string;
  class_name: string;
  avatar: string;
  xp: number;
  streak: number;
}

export interface PublicDeckRecord {
  id: string;
  title: string;
  subject: string;
  author_name: string;
  class_name: string;
  plays_count: number;
  data: LessonData;
  created_at: string;
}

export interface ClassLeaderboardRow {
  class_name: string;
  total_xp: number;
  student_count: number;
}

export async function getCloudSessionProfile(): Promise<CloudProfile | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data: userData } = await client.auth.getUser();
    const user = userData.user;
    if (!user) return null;

    const { data: profile } = await client
      .from("profiles")
      .select("id, display_name, class_name, avatar, xp, streak")
      .eq("id", user.id)
      .maybeSingle();

    return {
      id: user.id,
      email: user.email || "",
      display_name:
        profile?.display_name ||
        (user.user_metadata?.display_name as string) ||
        user.email?.split("@")[0] ||
        "Học sinh",
      class_name:
        profile?.class_name ||
        (user.user_metadata?.class_name as string) ||
        "THPT",
      avatar:
        profile?.avatar ||
        (user.user_metadata?.avatar as string) ||
        "student",
      xp: typeof profile?.xp === "number" ? profile.xp : 0,
      streak: typeof profile?.streak === "number" ? profile.streak : 0,
    };
  } catch {
    return null;
  }
}

export async function cloudRegister(input: {
  email: string;
  password: string;
  displayName: string;
  className: string;
  avatar: string;
}): Promise<{ ok: true; profile: CloudProfile } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "Chưa cấu hình Supabase trên hệ thống." };
  }
  try {
    const { data, error } = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          display_name: input.displayName.trim(),
          class_name: input.className.trim() || "THPT",
          avatar: input.avatar || "student",
        },
      },
    });
    if (error || !data.user) {
      return {
        ok: false,
        error: error?.message || "Không thể đăng ký tài khoản Supabase.",
      };
    }

    const profileRow: CloudProfile = {
      id: data.user.id,
      email: data.user.email || input.email.trim(),
      display_name: input.displayName.trim(),
      class_name: input.className.trim() || "THPT",
      avatar: input.avatar || "student",
      xp: 0,
      streak: 0,
    };

    await client.from("profiles").upsert({
      id: profileRow.id,
      display_name: profileRow.display_name,
      class_name: profileRow.class_name,
      avatar: profileRow.avatar,
      xp: 0,
      streak: 0,
    });

    return { ok: true, profile: profileRow };
  } catch {
    return {
      ok: false,
      error: "Lỗi kết nối máy chủ Cloud. Bạn vẫn có thể dùng Chế độ Khách.",
    };
  }
}

export async function cloudLogin(
  email: string,
  password: string
): Promise<{ ok: true; profile: CloudProfile } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "Chưa cấu hình Supabase trên hệ thống." };
  }
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      return {
        ok: false,
        error: "Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.",
      };
    }
    const profile = await getCloudSessionProfile();
    if (!profile) {
      return { ok: false, error: "Không thể tải hồ sơ học sinh." };
    }
    return { ok: true, profile };
  } catch {
    return {
      ok: false,
      error: "Không thể kết nối Cloud vào lúc này. Vui lòng thử lại.",
    };
  }
}

export async function cloudLogout(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Bỏ qua
  }
}

export async function syncCloudProfileXp(
  xp: number,
  streak: number
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data } = await client.auth.getUser();
    if (!data.user) return;
    await client
      .from("profiles")
      .update({ xp, streak })
      .eq("id", data.user.id);
  } catch {
    // Lỗi mạng âm thầm bỏ qua
  }
}

// 1. Thư viện đề chung toàn trường (public_decks)
export async function publishDeckToPublicLibrary(input: {
  title: string;
  subject: string;
  data: LessonData;
  authorName: string;
  className: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: "Chưa kết nối Supabase Cloud. Hãy dùng nút Chia sẻ đề (.memoquest.json) để gửi qua Zalo lớp.",
    };
  }
  try {
    const { data: userData } = await client.auth.getUser();
    const { error } = await client.from("public_decks").insert({
      title: input.title,
      subject: input.subject || "Khác",
      author_id: userData.user?.id ?? null,
      author_name: input.authorName,
      class_name: input.className || "THPT",
      plays_count: 1,
      data: input.data,
    });
    if (error) {
      return {
        ok: false,
        error: "Không thể đăng lên Thư viện chung. Vui lòng đăng nhập Cloud trước.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Mất kết nối mạng khi đăng bài lên Thư viện chung." };
  }
}

export async function fetchPublicDecks(
  subject?: string
): Promise<{ online: boolean; decks: PublicDeckRecord[] }> {
  const client = getSupabaseClient();
  if (!client) return { online: false, decks: [] };
  try {
    let query = client
      .from("public_decks")
      .select("id, title, subject, author_name, class_name, plays_count, data, created_at")
      .order("plays_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30);

    if (subject && subject !== "Tất cả") {
      query = query.eq("subject", subject);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return { online: false, decks: [] };
    }
    return { online: true, decks: data as PublicDeckRecord[] };
  } catch {
    return { online: false, decks: [] };
  }
}

export async function incrementPublicDeckPlays(
  deckId: string,
  currentPlays: number
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client
      .from("public_decks")
      .update({ plays_count: currentPlays + 1 })
      .eq("id", deckId);
  } catch {
    // Bỏ qua
  }
}

// 2. Bảng xếp hạng thi đua theo Lớp & Học sinh (profiles)
export async function fetchCloudLeaderboard(): Promise<{
  online: boolean;
  topStudents: CloudProfile[];
  topClasses: ClassLeaderboardRow[];
}> {
  const client = getSupabaseClient();
  if (!client) return { online: false, topStudents: [], topClasses: [] };
  try {
    const { data, error } = await client
      .from("profiles")
      .select("id, display_name, class_name, avatar, xp, streak")
      .order("xp", { ascending: false })
      .limit(50);

    if (error || !Array.isArray(data)) {
      return { online: false, topStudents: [], topClasses: [] };
    }

    const students: CloudProfile[] = data.map((row) => ({
      id: String(row.id),
      email: "",
      display_name: String(row.display_name || "Học sinh"),
      class_name: String(row.class_name || "THPT"),
      avatar: String(row.avatar || "student"),
      xp: typeof row.xp === "number" ? row.xp : 0,
      streak: typeof row.streak === "number" ? row.streak : 0,
    }));

    const classMap = new Map<string, ClassLeaderboardRow>();
    for (const s of students) {
      const key = s.class_name.trim() || "THPT";
      const cur = classMap.get(key) ?? {
        class_name: key,
        total_xp: 0,
        student_count: 0,
      };
      cur.total_xp += s.xp;
      cur.student_count += 1;
      classMap.set(key, cur);
    }

    const topClasses = Array.from(classMap.values())
      .sort((a, b) => b.total_xp - a.total_xp)
      .slice(0, 8);

    return {
      online: true,
      topStudents: students.slice(0, 10),
      topClasses,
    };
  } catch {
    return { online: false, topStudents: [], topClasses: [] };
  }
}

// 3. Đồng bộ play_logs ngầm sau mỗi ván chơi / thi 15 phút (lỗi mạng bỏ qua hoàn toàn)
export async function syncPlayLogSilent(input: {
  mode: string;
  lessonTitle: string;
  result: string;
  detail: string;
  xpEarned: number;
  username: string;
  className: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data: userData } = await client.auth.getUser();
    await client.from("play_logs").insert({
      user_id: userData.user?.id ?? null,
      username: input.username,
      class_name: input.className,
      mode: input.mode,
      lesson_title: input.lessonTitle,
      result: input.result,
      detail: input.detail,
      xp_earned: input.xpEarned,
    });
  } catch {
    // Không làm gián đoạn trải nghiệm người học
  }
}
