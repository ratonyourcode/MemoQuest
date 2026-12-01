"use client";

import { useState, useRef } from "react";
import {
  LogIn,
  UserPlus,
  ShieldCheck,
  Download,
  Upload,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Cloud,
  HardDrive,
  ArrowRight,
} from "lucide-react";
import {
  getCurrentUser,
  listPublicAccounts,
  registerAccount,
  loginAccount,
  registerCloudAccount,
  loginCloudAccount,
  logoutToGuest,
  exportAccountBackup,
  importAccountBackup,
  type PublicUserProfile,
} from "@/lib/auth";
import { isSupabaseEnabled } from "@/lib/supabase";
import UserAvatar, {
  USER_AVATAR_PRESETS,
  DEFAULT_AVATAR_ID,
} from "./UserAvatar";
import TurnstileWidget from "./TurnstileWidget";

interface AuthFormProps {
  onSuccess?: () => void;
  onContinueGuest?: () => void;
}

export default function AuthForm({
  onSuccess,
  onContinueGuest,
}: AuthFormProps) {
  const cloudEnabled = isSupabaseEnabled();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState(""); // Email (Cloud) hoặc username (Local)
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [className, setClassName] = useState("11A1");
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR_ID);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [currentUser, setCurrentUser] = useState<PublicUserProfile | null>(() =>
    getCurrentUser()
  );
  const [savedAccounts, setSavedAccounts] = useState<PublicUserProfile[]>(() =>
    listPublicAccounts()
  );
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  function refreshState() {
    setCurrentUser(getCurrentUser());
    setSavedAccounts(listPublicAccounts());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      if (tab === "register") {
        // Xác thực Cloudflare Turnstile phía server trước khi đăng ký
        const verifyRes = await fetch("/api/verify-turnstile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turnstileToken }),
        });
        if (!verifyRes.ok) {
          const payload = (await verifyRes.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(
            payload.error ||
              "Vui lòng hoàn tất xác minh bảo mật Cloudflare trước khi đăng ký."
          );
          setTurnstileReset((n) => n + 1);
          return;
        }

        if (cloudEnabled) {
          const res = await registerCloudAccount({
            email: identifier,
            password,
            displayName,
            className,
            avatar,
          });
          if (!res.ok) {
            setError(res.error);
            setTurnstileReset((n) => n + 1);
            return;
          }
          refreshState();
          setMessage(
            `Đăng ký Cloud thành công! Chào mừng ${res.user.displayName}.`
          );
          onSuccess?.();
          return;
        }

        const res = await registerAccount({
          username: identifier,
          password,
          displayName,
          className,
          avatar,
        });
        if (!res.ok) {
          setError(res.error);
          setTurnstileReset((n) => n + 1);
          return;
        }
        refreshState();
        setMessage(`Chào mừng ${res.user.displayName}! Tài khoản đã sẵn sàng.`);
        onSuccess?.();
      } else {
        if (cloudEnabled) {
          const res = await loginCloudAccount(identifier, password);
          if (!res.ok) {
            setError(res.error);
            return;
          }
          refreshState();
          setMessage(`Đã đăng nhập Cloud (${res.user.displayName}).`);
          onSuccess?.();
          return;
        }

        const res = await loginAccount(identifier, password);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        refreshState();
        setMessage(`Đã đăng nhập thành công (${res.user.displayName}).`);
        onSuccess?.();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const res = importAccountBackup(text);
      if (!res.ok) {
        setError(res.error);
      } else {
        refreshState();
        setMessage(res.message);
        onSuccess?.();
      }
    };
    reader.readAsText(file, "utf-8");
    if (backupInputRef.current) backupInputRef.current.value = "";
  }

  return (
    <div className="space-y-5">
      {/* Huy hiệu chế độ vận hành Hybrid (Cloud vs Local-First) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5DEC9] bg-[#F5F2EB] px-4 py-3">
        <div className="flex items-center gap-3">
          {currentUser ? (
            <UserAvatar avatar={currentUser.avatar} size="md" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFFDF8] text-xl shadow-2xs ring-1 ring-[#E5DEC9]">
              👤
            </span>
          )}
          <div>
            <p className="text-sm font-extrabold text-[#211F1C]">
              {currentUser
                ? `${currentUser.displayName} (${currentUser.className})`
                : "Chế độ Khách (Dùng ngay không cần đăng nhập)"}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#6E675F]">
              {cloudEnabled ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[#6B8E78]" />
                  Supabase Cloud Hybrid sẵn sàng
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-[#D97757]" />
                  Chế độ Local-First (SHA-256 trên thiết bị)
                </>
              )}
            </p>
          </div>
        </div>

        {currentUser ? (
          <button
            type="button"
            onClick={() => {
              logoutToGuest();
              refreshState();
              setMessage("Đã chuyển về Chế độ Khách.");
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D8CFC0] bg-white px-3 text-xs font-bold text-[#5C554D] hover:bg-[#FAF7F2]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Về chế độ Khách
          </button>
        ) : (
          onContinueGuest && (
            <button
              type="button"
              onClick={onContinueGuest}
              className="btn-tactile inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#4E705B] bg-[#6B8E78] px-3 text-xs font-extrabold text-[#FFFDF8] hover:bg-[#5B7D67]"
            >
              Tiếp tục với Chế độ Khách
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )
        )}
      </div>

      {/* Tabs Đăng nhập / Đăng ký */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F2EB] p-1.5">
        <button
          type="button"
          onClick={() => {
            setTab("login");
            setError(null);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition sm:text-sm ${
            tab === "login"
              ? "bg-[#FFFDF8] text-[#211F1C] shadow-xs"
              : "text-[#6E675F]"
          }`}
        >
          <LogIn className="h-4 w-4" />
          Đăng nhập
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("register");
            setError(null);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition sm:text-sm ${
            tab === "register"
              ? "bg-[#FFFDF8] text-[#211F1C] shadow-xs"
              : "text-[#6E675F]"
          }`}
        >
          <UserPlus className="h-4 w-4" />
          Đăng ký mới
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-[#5C554D]">
            {cloudEnabled
              ? "Email học sinh"
              : "Tên đăng nhập (không dấu, viết liền)"}
          </label>
          <input
            type={cloudEnabled ? "email" : "text"}
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={
              cloudEnabled ? "vd: minhanh11a1@gmail.com" : "vd: minh_11a1"
            }
            className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D8CFC0] bg-white px-3.5 text-sm font-semibold text-[#211F1C] focus:border-[#D97757] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#5C554D]">
            {cloudEnabled
              ? "Mật khẩu (tối thiểu 6 ký tự)"
              : "Mật khẩu (được băm SHA-256 cục bộ)"}
          </label>
          <input
            type="password"
            required
            minLength={cloudEnabled ? 6 : 4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              cloudEnabled ? "Ít nhất 6 ký tự" : "Ít nhất 4 ký tự"
            }
            className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D8CFC0] bg-white px-3.5 text-sm font-semibold text-[#211F1C] focus:border-[#D97757] focus:outline-none"
          />
        </div>

        {tab === "register" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#5C554D]">
                  Họ tên hiển thị
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="vd: Nguyễn Minh Anh"
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D8CFC0] bg-white px-3.5 text-sm font-semibold text-[#211F1C] focus:border-[#D97757] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5C554D]">
                  Lớp
                </label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="vd: 11A1"
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D8CFC0] bg-white px-3.5 text-sm font-semibold text-[#211F1C] focus:border-[#D97757] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C554D]">
                Chọn Avatar đất sét 3D
              </label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {USER_AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatar(preset.id)}
                    title={preset.label}
                    className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center transition ${
                      avatar === preset.id
                        ? "border-[#D97757] bg-[#FDF5E2] shadow-xs"
                        : "border-[#E7DFD1] bg-white hover:border-[#CFC4B0]"
                    }`}
                  >
                    <UserAvatar avatar={preset.id} size="md" />
                    <span className="line-clamp-1 text-[10px] font-bold text-[#5C554D]">
                      {preset.label.split(" ").slice(0, 2).join(" ")}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Cloudflare Turnstile chống bot trên form Đăng ký */}
            <TurnstileWidget
              onVerify={setTurnstileToken}
              resetSignal={turnstileReset}
            />
          </>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#D93829]/30 bg-[#D93829]/10 px-3.5 py-2.5 text-xs font-semibold text-[#8E1C12]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#6B8E78]/40 bg-[#6B8E78]/15 px-3.5 py-2.5 text-xs font-semibold text-[#23382B]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-5 text-sm font-extrabold text-[#FFFDF8] hover:bg-[#C86849] disabled:opacity-60"
        >
          {submitting
            ? "Đang xử lý..."
            : tab === "register"
              ? cloudEnabled
                ? "Đăng ký tài khoản Cloud"
                : "Tạo tài khoản Local-First"
              : "Đăng nhập ngay"}
        </button>
      </form>

      {/* Chọn nhanh tài khoản Local đã lưu trên máy */}
      {!cloudEnabled && tab === "login" && savedAccounts.length > 0 && (
        <div className="border-t border-[#ECE5D8] pt-4">
          <p className="text-xs font-bold text-[#7A7267]">
            Tài khoản có sẵn trên máy:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {savedAccounts.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => setIdentifier(acc.username)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
              >
                <UserAvatar avatar={acc.avatar} size="xs" />
                <span>{acc.displayName}</span>
                <span className="text-[#8E8579]">({acc.className})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sao lưu & Khôi phục tài khoản (.json) */}
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-4">
        <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#211F1C]">
          <ShieldCheck className="h-4 w-4 text-[#6B8E78]" />
          Sao lưu & Khôi phục dữ liệu (.json)
        </p>
        <p className="mt-1 text-xs text-[#6E675F]">
          Xuất tệp sao lưu toàn bộ tủ bài học, XP và tiến độ để chuyển sang
          thiết bị khác bất cứ lúc nào.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportAccountBackup}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D8CFC0] bg-white px-3 text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
          >
            <Download className="h-3.5 w-3.5 text-[#D97757]" />
            Sao lưu (.json)
          </button>
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D9CE] bg-[#6B8E78]/12 px-3 text-xs font-bold text-[#2C4736] hover:bg-[#6B8E78]/20">
            <Upload className="h-3.5 w-3.5" />
            Khôi phục từ (.json)
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
