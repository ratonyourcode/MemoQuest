"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  FilePlus2,
  BarChart3,
  BookOpenCheck,
  Volume2,
  VolumeX,
  UserCircle2,
  ChevronDown,
  LogOut,
  Download,
  Upload,
  Users,
  X,
  ArrowRight,
} from "lucide-react";
import { isSoundEnabled, setSoundEnabled } from "@/lib/sound";
import {
  getCurrentUser,
  logoutToGuest,
  exportAccountBackup,
  importAccountBackup,
  syncCloudAuthOnBoot,
  type PublicUserProfile,
} from "@/lib/auth";
import BrandAvatar from "./BrandAvatar";
import UserAvatar from "./UserAvatar";
import AuthForm from "./AuthForm";

interface AppShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/hub", label: "Sảnh chính", Icon: LayoutGrid },
  { href: "/upload", label: "Tạo bài học", Icon: FilePlus2 },
  { href: "/history", label: "Lịch sử", Icon: BarChart3 },
  { href: "/why", label: "Khoa học", Icon: BookOpenCheck },
];

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isWelcomePage = pathname === "/";

  const [soundOn, setSoundOn] = useState(true);
  const [user, setUser] = useState<PublicUserProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    setUser(getCurrentUser());
    syncCloudAuthOnBoot().catch(() => {});

    const handleAuthChange = () => {
      setUser(getCurrentUser());
      setMenuOpen(false);
    };
    const handleSoundChange = () => {
      setSoundOn(isSoundEnabled());
    };

    window.addEventListener("memoquest_auth_change", handleAuthChange);
    window.addEventListener("memoquest_sound_change", handleSoundChange);
    return () => {
      window.removeEventListener("memoquest_auth_change", handleAuthChange);
      window.removeEventListener("memoquest_sound_change", handleSoundChange);
    };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  function handleToggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  }

  function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const res = importAccountBackup(text);
      showToast(res.ok ? res.message : res.error);
      setMenuOpen(false);
    };
    reader.readAsText(file, "utf-8");
    if (restoreInputRef.current) restoreInputRef.current.value = "";
  }

  const isActive = (href: string) => {
    if (href === "/hub") {
      return pathname === "/hub" || pathname.startsWith("/play");
    }
    return pathname === href;
  };

  return (
    <div className={isWelcomePage ? "min-h-screen" : "min-h-screen pb-20 md:pb-8"}>
      {/* Header tối giản trên Welcome Page (/) hoặc đầy đủ trên các trang ứng dụng */}
      <header className="sticky top-0 z-30 border-b border-[#E7DFD1] bg-[#FAF7F2]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <Link
            href={isWelcomePage ? "/" : "/hub"}
            className="group flex shrink-0 items-center gap-2.5"
          >
            <BrandAvatar className="h-9 w-9 transition group-hover:scale-105 sm:h-10 sm:w-10" />
            <div>
              <p className="text-sm font-extrabold leading-none tracking-tight text-[#211F1C] sm:text-base">
                MemoQuest
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#7A7267] sm:text-[11px]">
                Học liệu 3D · GDPT 2018
              </p>
            </div>
          </Link>

          {isWelcomePage ? (
            <div className="flex items-center gap-2">
              <Link
                href="/auth"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FFFDF8] px-3 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB] sm:px-4"
              >
                {user ? (
                  <>
                    <UserAvatar avatar={user.avatar} size="xs" />
                    <span className="max-w-[90px] truncate">
                      {user.displayName}
                    </span>
                  </>
                ) : (
                  "Đăng nhập"
                )}
              </Link>
              <Link
                href="/hub"
                className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#B55436] bg-[#D97757] px-3.5 text-xs font-extrabold text-[#FFFDF8] hover:bg-[#C86849] sm:px-4"
              >
                Vào học ngay
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop Navigation */}
              <nav
                aria-label="Điều hướng chính"
                className="hidden items-center gap-1 rounded-2xl border border-[#E7DFD1] bg-[#FFFDF8] p-1 shadow-2xs md:flex"
              >
                {NAV_ITEMS.map(({ href, label, Icon }) => {
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                        active
                          ? "bg-[#2D2B28] text-[#FFFDF8] shadow-xs"
                          : "text-[#5C554D] hover:bg-[#F5F2EB] hover:text-[#211F1C]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </Link>
                  );
                })}
              </nav>

              {/* Loa + Tài khoản */}
              <div className="relative flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  title={
                    soundOn ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"
                  }
                  aria-label={soundOn ? "Tắt loa" : "Bật loa"}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-bold transition ${
                    soundOn
                      ? "border-[#E5DEC9] bg-[#FFFDF8] text-[#2D2B28] hover:bg-[#F5F2EB]"
                      : "border-[#E5DEC9] bg-[#F5F2EB] text-[#9A9185]"
                  }`}
                >
                  {soundOn ? (
                    <Volume2 className="h-4 w-4 text-[#D97757]" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>

                {user ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((o) => !o)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FFFDF8] px-2 py-1 text-xs font-bold text-[#211F1C] shadow-2xs transition hover:bg-[#F5F2EB]"
                    >
                      <UserAvatar avatar={user.avatar} size="xs" />
                      <span className="max-w-[85px] truncate sm:max-w-[125px]">
                        {user.displayName}
                      </span>
                      <span className="hidden rounded-md bg-[#F5F2EB] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B55436] sm:inline">
                        {user.className}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-[#7A7267]" />
                    </button>

                    {menuOpen && (
                      <div className="animate-bubble-pop absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#FFFDF8] p-1.5 shadow-xl">
                        <div className="flex items-center gap-2.5 border-b border-[#ECE5D8] px-3 py-2">
                          <UserAvatar avatar={user.avatar} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#211F1C]">
                              {user.displayName}
                            </p>
                            <p className="truncate text-[11px] text-[#7A7267]">
                              Lớp {user.className} ·{" "}
                              {user.isCloud ? "Cloud" : "Local"}
                            </p>
                          </div>
                        </div>

                        <Link
                          href="/auth"
                          onClick={() => setMenuOpen(false)}
                          className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
                        >
                          <Users className="h-3.5 w-3.5 text-[#D97757]" />
                          Chuyển tài khoản
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            exportAccountBackup();
                            setMenuOpen(false);
                            showToast("Đã tải tệp sao lưu tài khoản (.json)!");
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#6B8E78]" />
                          Sao lưu tài khoản (.json)
                        </button>

                        <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]">
                          <Upload className="h-3.5 w-3.5 text-[#E2A84B]" />
                          Khôi phục tài khoản (.json)
                          <input
                            ref={restoreInputRef}
                            type="file"
                            accept=".json,application/json"
                            onChange={handleRestoreFile}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            logoutToGuest();
                            setMenuOpen(false);
                            showToast("Đã chuyển sang Chế độ Khách.");
                          }}
                          className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-[#ECE5D8] px-3 py-2 text-left text-xs font-bold text-[#B8281C] hover:bg-[#D93829]/10"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Đăng xuất (Chế độ Khách)
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FFFDF8] px-2.5 text-xs font-bold text-[#2D2B28] shadow-2xs transition hover:border-[#D97757] hover:bg-[#F5F2EB] sm:px-3"
                  >
                    <UserCircle2 className="h-4 w-4 text-[#D97757]" />
                    <span>Đăng nhập / Đăng ký</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </header>

      {toast && (
        <div className="fixed right-4 top-16 z-50 animate-bubble-pop rounded-2xl border border-[#2D2B28] bg-[#2D2B28] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] shadow-lg">
          {toast}
        </div>
      )}

      <main>{children}</main>

      {/* Modal Đăng nhập / Đăng ký nhanh */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211F1C]/50 p-4 backdrop-blur-xs"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#211F1C]">
                Tài khoản MemoQuest
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Đóng"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#7A7267] hover:bg-[#F5F2EB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AuthForm
              onSuccess={() => setAuthModalOpen(false)}
              onContinueGuest={() => {
                setAuthModalOpen(false);
                router.push("/hub");
              }}
            />
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (ẩn ở Welcome Page) */}
      {!isWelcomePage && (
        <nav
          aria-label="Điều hướng di động"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E7DFD1] bg-[#FFFDF8]/95 px-2 py-1.5 backdrop-blur-md md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
            {NAV_ITEMS.map(({ href, label, Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-bold transition ${
                    active
                      ? "bg-[#F5F2EB] text-[#C56444]"
                      : "text-[#7A7267] hover:text-[#211F1C]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="mt-0.5">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
