// Hệ thống tài khoản Hybrid (Supabase Cloud nếu có key + Local-First SHA-256 fallback hoàn toàn an toàn)

import {
  isSupabaseEnabled,
  cloudLogin,
  cloudRegister,
  cloudLogout,
  getCloudSessionProfile,
} from "./supabase";

const ACCOUNTS_KEY = "memoquest_accounts_v1";
const SESSION_KEY = "memoquest_session_v1";
const CLOUD_PROFILE_KEY = "memoquest_cloud_profile_v1";

export const AVATAR_OPTIONS = [
  "student",
  "boss",
  "driver",
  "officer",
  "valedictorian",
  "nightowl",
  "coffee",
  "sprout",
];

export interface UserAccount {
  username: string;
  passwordHash: string;
  displayName: string;
  className: string;
  avatar: string;
  createdAt: number;
}

export interface PublicUserProfile {
  username: string;
  displayName: string;
  className: string;
  avatar: string;
  createdAt: number;
  isCloud?: boolean;
  email?: string;
}

// Băm mật khẩu bằng Web Crypto API SHA-256 (tuyệt đối không lưu mật khẩu thuần)
export async function hashPasswordSha256(
  username: string,
  password: string
): Promise<string> {
  const salted = `memoquest_salt_v1::${username.trim().toLowerCase()}::${password}`;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `fb_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function loadRawAccounts(): UserAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserAccount[]) : [];
  } catch {
    return [];
  }
}

function saveRawAccounts(accounts: UserAccount[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Bỏ qua
  }
}

function notifyAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("memoquest_auth_change"));
  }
}

function saveCachedCloudProfile(profile: PublicUserProfile | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!profile) {
      localStorage.removeItem(CLOUD_PROFILE_KEY);
    } else {
      localStorage.setItem(CLOUD_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Bỏ qua
  }
}

function loadCachedCloudProfile(): PublicUserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CLOUD_PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PublicUserProfile;
  } catch {
    return null;
  }
}

// Đồng bộ phiên đăng nhập Supabase khi mở trang (không làm lỗi nếu offline)
export async function syncCloudAuthOnBoot(): Promise<void> {
  if (!isSupabaseEnabled()) return;
  try {
    const cloud = await getCloudSessionProfile();
    if (cloud) {
      saveCachedCloudProfile({
        username: cloud.id.slice(0, 12),
        displayName: cloud.display_name,
        className: cloud.class_name,
        avatar: cloud.avatar || "student",
        createdAt: Date.now(),
        isCloud: true,
        email: cloud.email,
      });
      notifyAuthChange();
    }
  } catch {
    // Bỏ qua
  }
}

export function listPublicAccounts(): PublicUserProfile[] {
  return loadRawAccounts().map(
    ({ username, displayName, className, avatar, createdAt }) => ({
      username,
      displayName,
      className,
      avatar,
      createdAt,
      isCloud: false,
    })
  );
}

export function getCurrentUser(): PublicUserProfile | null {
  if (typeof window === "undefined") return null;
  // Ưu tiên phiên Cloud Supabase nếu đã đăng nhập
  const cloudCached = loadCachedCloudProfile();
  if (cloudCached) return cloudCached;

  try {
    const sessionUsername = localStorage.getItem(SESSION_KEY);
    if (!sessionUsername) return null;
    const found = loadRawAccounts().find((a) => a.username === sessionUsername);
    if (!found) return null;
    return {
      username: found.username,
      displayName: found.displayName,
      className: found.className,
      avatar: found.avatar,
      createdAt: found.createdAt,
      isCloud: false,
    };
  } catch {
    return null;
  }
}

export function getActiveNamespace(): string {
  const user = getCurrentUser();
  if (!user) return "guest";
  return user.isCloud ? `cloud_${user.username}` : `u_${user.username}`;
}

export async function registerCloudAccount(input: {
  email: string;
  password: string;
  displayName: string;
  className: string;
  avatar: string;
}): Promise<{ ok: true; user: PublicUserProfile } | { ok: false; error: string }> {
  const res = await cloudRegister(input);
  if (!res.ok) return res;

  const publicUser: PublicUserProfile = {
    username: res.profile.id.slice(0, 12),
    displayName: res.profile.display_name,
    className: res.profile.class_name,
    avatar: res.profile.avatar || "student",
    createdAt: Date.now(),
    isCloud: true,
    email: res.profile.email,
  };
  saveCachedCloudProfile(publicUser);
  notifyAuthChange();
  return { ok: true, user: publicUser };
}

export async function loginCloudAccount(
  email: string,
  password: string
): Promise<{ ok: true; user: PublicUserProfile } | { ok: false; error: string }> {
  const res = await cloudLogin(email, password);
  if (!res.ok) return res;

  const publicUser: PublicUserProfile = {
    username: res.profile.id.slice(0, 12),
    displayName: res.profile.display_name,
    className: res.profile.class_name,
    avatar: res.profile.avatar || "student",
    createdAt: Date.now(),
    isCloud: true,
    email: res.profile.email,
  };
  saveCachedCloudProfile(publicUser);
  notifyAuthChange();
  return { ok: true, user: publicUser };
}

export async function registerAccount(input: {
  username: string;
  password: string;
  displayName: string;
  className: string;
  avatar: string;
}): Promise<{ ok: true; user: PublicUserProfile } | { ok: false; error: string }> {
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const className = input.className.trim();

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return {
      ok: false,
      error: "Tên đăng nhập gồm 3–24 ký tự (chữ thường không dấu, số hoặc _).",
    };
  }
  if (input.password.length < 4) {
    return { ok: false, error: "Mật khẩu cần ít nhất 4 ký tự." };
  }
  if (!displayName) {
    return { ok: false, error: "Vui lòng nhập họ tên hiển thị." };
  }

  const accounts = loadRawAccounts();
  if (accounts.some((a) => a.username === username)) {
    return { ok: false, error: "Tên đăng nhập này đã tồn tại trên máy." };
  }

  const passwordHash = await hashPasswordSha256(username, input.password);
  const newAccount: UserAccount = {
    username,
    passwordHash,
    displayName,
    className: className || "THPT",
    avatar: input.avatar || "student",
    createdAt: Date.now(),
  };

  saveCachedCloudProfile(null);
  saveRawAccounts([...accounts, newAccount]);
  try {
    localStorage.setItem(SESSION_KEY, username);
  } catch {
    // Bỏ qua
  }
  notifyAuthChange();

  return {
    ok: true,
    user: {
      username: newAccount.username,
      displayName: newAccount.displayName,
      className: newAccount.className,
      avatar: newAccount.avatar,
      createdAt: newAccount.createdAt,
      isCloud: false,
    },
  };
}

export async function loginAccount(
  usernameInput: string,
  password: string
): Promise<{ ok: true; user: PublicUserProfile } | { ok: false; error: string }> {
  const username = usernameInput.trim().toLowerCase();
  const accounts = loadRawAccounts();
  const found = accounts.find((a) => a.username === username);

  if (!found) {
    return { ok: false, error: "Không tìm thấy tài khoản này trên thiết bị." };
  }

  const hashed = await hashPasswordSha256(username, password);
  if (hashed !== found.passwordHash) {
    return { ok: false, error: "Mật khẩu chưa chính xác. Vui lòng thử lại." };
  }

  saveCachedCloudProfile(null);
  try {
    localStorage.setItem(SESSION_KEY, found.username);
  } catch {
    // Bỏ qua
  }
  notifyAuthChange();

  return {
    ok: true,
    user: {
      username: found.username,
      displayName: found.displayName,
      className: found.className,
      avatar: found.avatar,
      createdAt: found.createdAt,
      isCloud: false,
    },
  };
}

export function logoutToGuest(): void {
  if (typeof window === "undefined") return;
  saveCachedCloudProfile(null);
  cloudLogout().catch(() => {});
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Bỏ qua
  }
  notifyAuthChange();
}

export function exportAccountBackup(): void {
  if (typeof window === "undefined") return;
  const ns = getActiveNamespace();
  const user = getCurrentUser();
  const fullAccount =
    user && !user.isCloud
      ? loadRawAccounts().find((a) => a.username === user.username) ?? null
      : null;

  const prefix = `memoquest_ns_${ns}_`;
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const val = localStorage.getItem(key);
        if (val !== null) {
          data[key.slice(prefix.length)] = val;
        }
      }
    }
  } catch {
    // Bỏ qua
  }

  const payload = {
    format: "memoquest-account-backup-v1",
    exportedAt: new Date().toISOString(),
    namespace: ns,
    account: fullAccount,
    data,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `memoquest-backup-${user ? user.username : "khach"}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function importAccountBackup(
  jsonText: string
): { ok: true; message: string } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as {
      format?: string;
      account?: UserAccount | null;
      data?: Record<string, string>;
    };

    if (
      parsed.format !== "memoquest-account-backup-v1" ||
      !parsed.data ||
      typeof parsed.data !== "object"
    ) {
      return {
        ok: false,
        error: "Tệp không phải bản sao lưu tài khoản MemoQuest hợp lệ.",
      };
    }

    let targetNs = getActiveNamespace();
    if (parsed.account && parsed.account.username && parsed.account.passwordHash) {
      saveCachedCloudProfile(null);
      const accounts = loadRawAccounts();
      const filtered = accounts.filter(
        (a) => a.username !== parsed.account!.username
      );
      saveRawAccounts([...filtered, parsed.account]);
      localStorage.setItem(SESSION_KEY, parsed.account.username);
      targetNs = `u_${parsed.account.username}`;
    }

    const prefix = `memoquest_ns_${targetNs}_`;
    for (const [subKey, val] of Object.entries(parsed.data)) {
      if (typeof val === "string") {
        localStorage.setItem(`${prefix}${subKey}`, val);
      }
    }

    notifyAuthChange();
    return {
      ok: true,
      message: parsed.account
        ? `Đã khôi phục tài khoản ${parsed.account.displayName} (${parsed.account.className}) cùng toàn bộ tủ bài học!`
        : "Đã khôi phục dữ liệu thành công!",
    };
  } catch {
    return { ok: false, error: "Không thể đọc tệp JSON sao lưu." };
  }
}
