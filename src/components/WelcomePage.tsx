"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ShieldCheck,
  Gamepad2,
  Sigma,
  Trophy,
  UploadCloud,
  Sparkles,
  Target,
  Lock,
} from "lucide-react";
import type { LessonData } from "@/lib/schema";
import { createInitialInspectDeck } from "@/lib/leitner";
import {
  saveLessonToLibrary,
  loadInspectDeck,
  saveInspectDeck,
} from "@/lib/storage";
import BrandAvatar from "./BrandAvatar";

export default function WelcomePage() {
  const router = useRouter();
  const [loadingSample, setLoadingSample] = useState(false);

  async function handleTryOfflineSample() {
    setLoadingSample(true);
    try {
      const res = await fetch("/sample.json");
      if (res.ok) {
        const sample = (await res.json()) as LessonData;
        const id = "offline-sample-sinh11";
        saveLessonToLibrary({
          id,
          data: sample,
          subject: "Sinh học",
          isOfflineSample: true,
          savedAt: Date.now(),
        });
        const deck =
          loadInspectDeck(id) ??
          createInitialInspectDeck(sample.fact_checks ?? []);
        saveInspectDeck(id, deck);
      }
      router.push("/hub");
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:pt-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[32px] border border-[#E5DEC9] bg-gradient-to-br from-[#FFFDF8] via-[#FAF5EC] to-[#F3E9DC] p-6 shadow-md sm:p-12">
        <div className="flex flex-col items-center text-center">
          <BrandAvatar
            className="h-24 w-24 rounded-3xl border-4 border-[#FFFDF8] shadow-lg sm:h-28 sm:w-28"
            alt="Linh vật MemoQuest"
          />

          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#E5C9BE] bg-[#FFFDF8] px-3.5 py-1 text-xs font-bold text-[#B55436] shadow-2xs">
            <Sparkles className="h-3.5 w-3.5 text-[#D97757]" />
            Nền tảng học chủ động 3D · Chương trình GDPT 2018
          </div>

          <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight tracking-tight text-[#211F1C] sm:text-5xl">
            Học bài không còn buồn ngủ —{" "}
            <span className="text-[#D97757]">biến đề cương thành game 3D</span>{" "}
            nhớ lâu gấp bội
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5C554D] sm:text-lg">
            Chụp ảnh sách giáo khoa, tải PDF hoặc dán ghi chú để AI kiểm chứng
            nguồn tạo ngay 4 minigame 3D, sơ đồ tư duy và đề kiểm tra 15 phút
            cho mọi môn THPT.
          </p>

          {/* 2 nút CTA lớn nổi khối 3D */}
          <div className="mt-7 flex w-full max-w-xl flex-col gap-3 sm:flex-row">
            <Link
              href="/hub"
              className="btn-tactile flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-6 text-sm font-extrabold text-[#FFFDF8] shadow-sm hover:bg-[#C86849] sm:text-base"
            >
              Bắt đầu ngay (Miễn phí)
              <ArrowRight className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={handleTryOfflineSample}
              disabled={loadingSample}
              className="btn-tactile flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#C68923] bg-[#E2A84B] px-6 text-sm font-extrabold text-[#211F1C] shadow-sm hover:bg-[#EBBA65] disabled:opacity-60 sm:text-base"
            >
              <BookOpen className="h-5 w-5" />
              {loadingSample
                ? "Đang nạp bài mẫu..."
                : "Trải nghiệm bài mẫu Offline"}
            </button>
          </div>
        </div>
      </section>

      {/* 4 Trụ cột đột phá (Bento Grid 4 ô gọn đẹp) */}
      <section className="mt-10">
        <div className="text-center">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#B55436]">
            4 Trụ cột đột phá
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#211F1C] sm:text-3xl">
            Thiết kế thực chiến cho học sinh THPT Việt Nam
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 shadow-2xs">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6B8E78]/15 text-[#3D5B48]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
              1. AI chống ảo giác (Xác thực nguồn)
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C554D]">
              Mọi câu hỏi đều trích nguyên văn{" "}
              <code className="rounded bg-[#F5F2EB] px-1.5 py-0.5 text-xs font-bold text-[#2D2B28]">
                source_quote
              </code>{" "}
              và đối chiếu bằng thuật toán Fuzzy Matching ≥ 75% với tài liệu gốc
              để gắn huy hiệu xác thực xanh.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 shadow-2xs">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D97757]/15 text-[#B55436]">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
              2. 4 Minigame 3D khoa học nhận thức
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C554D]">
              Bắt cầu Điền khuyết, Đấu Trùm 3D xen kẽ, Đoàn Tàu Thứ Tự và Trạm
              Soi Bẫy Đúng/Sai tích hợp lịch lặp lại ngắt quãng Leitner 1–2–4
              ngày.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 shadow-2xs">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF5E2] text-[#8A5F16]">
              <Sigma className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
              3. Học sâu mọi môn THPT
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C554D]">
              Hiển thị công thức Toán–Lý–Hóa sắc nét bằng KaTeX, tự động vẽ Sơ
              đồ tư duy Mermaid, đọc bài bằng giọng nói, tra cứu nhanh Wikipedia
              và Thi thử 15 phút thang điểm 10.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-6 shadow-2xs">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2D2B28]/10 text-[#2D2B28]">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#211F1C]">
              4. Thư viện chung & Thi đua lớp học
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C554D]">
              Chia sẻ bộ đề cả lớp qua Thư viện cộng đồng hoặc tệp{" "}
              <code className="rounded bg-[#F5F2EB] px-1.5 py-0.5 text-xs font-bold text-[#2D2B28]">
                .memoquest.json
              </code>{" "}
              (chơi offline không tốn quota AI) và đua Top XP theo lớp.
            </p>
          </div>
        </div>
      </section>

      {/* Luồng hoạt động 3 bước */}
      <section className="mt-10 rounded-3xl border border-[#E5DEC9] bg-[#2D2B28] p-6 text-[#FFFDF8] shadow-md sm:p-8">
        <p className="text-center text-xs font-extrabold uppercase tracking-widest text-[#E2A84B]">
          Quy trình 3 bước đơn giản
        </p>
        <h2 className="mt-1.5 text-center text-xl font-extrabold sm:text-2xl">
          Từ trang vở đến làm chủ kiến thức trong 30 giây
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              step: "Bước 1",
              title: "Tải Ảnh / PDF / Văn bản",
              desc: "Dán nội dung bài học, chụp tối đa 3 trang sách (tự nén nhẹ) hoặc tải 1 tệp PDF ≤ 4MB.",
              Icon: UploadCloud,
            },
            {
              step: "Bước 2",
              title: "AI trích xuất & kiểm chứng nguồn",
              desc: "Tự động tạo khái niệm, sơ đồ tư duy, câu hỏi 4 game và xác thực trích dẫn nguyên văn.",
              Icon: ShieldCheck,
            },
            {
              step: "Bước 3",
              title: "Chơi game 3D & vá lỗ hổng",
              desc: "Chơi 4 minigame 3D, kiểm tra 15 phút và luyện tập trung đúng các khái niệm còn yếu.",
              Icon: Target,
            },
          ].map(({ step, title, desc, Icon }) => (
            <div
              key={step}
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#D97757] px-2.5 py-0.5 text-[11px] font-extrabold text-[#FFFDF8]">
                  {step}
                </span>
                <Icon className="h-5 w-5 text-[#E2A84B]" />
              </div>
              <h3 className="mt-3 text-base font-extrabold">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#E5DEC9]">
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-10 border-t border-[#E5DEC9] pt-6 text-center text-xs text-[#6E675F]">
        <p className="font-extrabold text-[#211F1C]">
          Dự án Khoa học Kỹ thuật — Học sinh THPT
        </p>
        <p className="mt-1.5 inline-flex items-center justify-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[#6B8E78]" />
          Cam kết bảo mật quyền riêng tư: Không lưu mật khẩu văn bản thuần, hỗ
          trợ Chế độ Khách lưu cục bộ và không yêu cầu tải lên thông tin cá
          nhân.
        </p>
      </footer>
    </div>
  );
}
