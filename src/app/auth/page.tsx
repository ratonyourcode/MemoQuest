"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import AuthForm from "@/components/AuthForm";

export default function AuthPage() {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-xl px-4 pt-6 sm:pt-8">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/hub"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E7DFD1] bg-[#FFFDF8] px-3 text-xs font-bold text-[#2D2B28] hover:bg-[#F5F2EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Về Sảnh chính
        </Link>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#7A7267]">
          <Sparkles className="h-3.5 w-3.5 text-[#D97757]" />
          Cloud Hybrid & Local-First
        </span>
      </div>

      <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-7">
        <h1 className="text-xl font-extrabold text-[#211F1C] sm:text-2xl">
          Tài khoản học tập MemoQuest
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#6E675F] sm:text-sm">
          Tách biệt tủ bài học, XP, Streak và Bảng xếp hạng lớp — hoặc bỏ qua
          đăng nhập và dùng ngay ở Chế độ Khách.
        </p>

        <div className="mt-5">
          <AuthForm
            onSuccess={() => router.push("/hub")}
            onContinueGuest={() => router.push("/hub")}
          />
        </div>
      </div>
    </div>
  );
}
