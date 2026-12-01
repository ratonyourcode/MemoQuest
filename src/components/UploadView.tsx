"use client";

import { useState, useEffect, useRef } from "react";
import {
  FileText,
  ImagePlus,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  BookOpen,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ShieldAlert,
  Clock,
  FileUp,
} from "lucide-react";
import { SUBJECT_OPTIONS, type LessonData, type SubjectName } from "@/lib/schema";
import { compressImageFile, formatBytes } from "@/lib/imageCompress";
import {
  computeSha256,
  getCachedLesson,
  setCachedLesson,
  getCooldownRemainingSeconds,
  setCooldownSeconds,
} from "@/lib/storage";
import TurnstileWidget from "./TurnstileWidget";

interface UploadViewProps {
  onLessonReady: (
    lesson: LessonData,
    lessonId: string,
    isOfflineSample?: boolean,
    subject?: SubjectName
  ) => void;
}

const MAX_TEXT_LENGTH = 15_000;
const MAX_PDF_BYTES = 4 * 1024 * 1024;
const MAX_IMAGES = 3;

const LOADING_STEPS = [
  "Đọc & tối ưu hóa tài liệu đầu vào",
  "Phân tích khái niệm trọng tâm bài học",
  "Sinh câu hỏi Điền khuyết & Hộp thẻ Leitner",
  "Xác thực trích dẫn nguồn từ văn bản gốc",
];

export default function UploadView({ onLessonReady }: UploadViewProps) {
  const [activeTab, setActiveTab] = useState<"text" | "file">("text");
  const [subject, setSubject] = useState<SubjectName>("Sinh học");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [infoNote, setInfoNote] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCooldown(getCooldownRemainingSeconds());
    const timer = setInterval(() => {
      setCooldown(getCooldownRemainingSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isLoading) {
      setLoadingStep(0);
      return;
    }
    setLoadingStep(0);
    const t1 = setTimeout(() => setLoadingStep(1), 1600);
    const t2 = setTimeout(() => setLoadingStep(2), 4200);
    const t3 = setTimeout(() => setLoadingStep(3), 7500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isLoading]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setInfoNote(null);
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;

    const pdfs = selected.filter((f) => f.type === "application/pdf");
    const images = selected.filter((f) => f.type.startsWith("image/"));

    if (pdfs.length + images.length !== selected.length) {
      setError("Chỉ hỗ trợ tệp PDF hoặc ảnh (JPG, PNG, WebP).");
      return;
    }

    if (pdfs.length > 0 && images.length > 0) {
      setError("Vui lòng chỉ chọn 1 tệp PDF HOẶC tối đa 3 ảnh.");
      return;
    }

    if (pdfs.length > 1) {
      setError("Chỉ hỗ trợ tải lên tối đa 1 tệp PDF mỗi lần.");
      return;
    }

    if (pdfs.length === 1) {
      const pdf = pdfs[0];
      if (pdf.size > MAX_PDF_BYTES) {
        setError(
          `Tệp PDF (${formatBytes(pdf.size)}) vượt quá giới hạn 4MB. Vui lòng nén hoặc tách nhỏ tệp.`
        );
        return;
      }
      setFiles([pdf]);
      return;
    }

    // Xử lý tối đa 3 ảnh và tự động nén bằng HTML5 Canvas
    if (images.length > MAX_IMAGES) {
      setError(`Bạn chỉ có thể chọn tối đa ${MAX_IMAGES} ảnh mỗi lần.`);
      return;
    }

    setIsCompressing(true);
    try {
      const compressedList: File[] = [];
      for (const img of images) {
        const compressed = await compressImageFile(img, 1400, 0.75);
        compressedList.push(compressed);
      }
      setFiles(compressedList);
      setInfoNote(
        `Đã tự động nén ${compressedList.length} ảnh (tối đa 1400px, JPEG 75%) để gửi nhanh hơn.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể nén ảnh đã chọn."
      );
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  }

  async function handleLoadSample() {
    setError(null);
    setInfoNote(null);
    setIsLoading(true);
    try {
      const res = await fetch("/sample.json");
      if (!res.ok) {
        throw new Error("Không thể tải dữ liệu bài mẫu offline.");
      }
      const sample = (await res.json()) as LessonData;
      onLessonReady(sample, "offline-sample-sinh11", true, "Sinh học");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Lỗi khi mở bài mẫu offline."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit() {
    setError(null);
    setInfoNote(null);

    if (cooldown > 0) {
      setError(
        `Vui lòng đợi ${cooldown} giây nữa trước khi gửi yêu cầu AI mới.`
      );
      return;
    }

    if (activeTab === "text") {
      const trimmed = text.trim();
      if (trimmed.length < 30) {
        setError("Vui lòng dán ít nhất 30 ký tự nội dung bài học.");
        return;
      }
      if (trimmed.length > MAX_TEXT_LENGTH) {
        setError(
          `Văn bản vượt quá ${MAX_TEXT_LENGTH.toLocaleString("vi-VN")} ký tự.`
        );
        return;
      }

      // Kiểm tra cache SHA-256 ở localStorage trước khi gọi AI
      const hash = await computeSha256(`text:${trimmed}`);
      const cached = getCachedLesson(hash);
      if (cached) {
        onLessonReady(cached, hash, false, subject);
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed, turnstileToken }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          data?: LessonData;
          error?: string;
        };

        if (!res.ok || !payload.data) {
          setTurnstileReset((n) => n + 1);
          throw new Error(
            payload.error || "Không thể tạo bài học từ văn bản này."
          );
        }

        setCooldownSeconds(15);
        setCooldown(15);
        setCachedLesson(hash, payload.data);
        onLessonReady(payload.data, hash, false, subject);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi kết nối tới máy chủ."
        );
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Tab Tải Ảnh / PDF
    if (files.length === 0) {
      setError("Vui lòng chọn 1 tệp PDF hoặc tối đa 3 ảnh bài học.");
      return;
    }

    const fileSignature = files
      .map((f) => `${f.name}:${f.size}:${f.type}`)
      .join("|");
    const hash = await computeSha256(`files:${fileSignature}`);
    const cached = getCachedLesson(hash);
    if (cached) {
      onLessonReady(cached, hash, false, subject);
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      if (turnstileToken) {
        formData.append("turnstileToken", turnstileToken);
      }
      for (const f of files) {
        formData.append("files", f);
      }

      const res = await fetch("/api/generate", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => ({}))) as {
        data?: LessonData;
        error?: string;
      };

      if (!res.ok || !payload.data) {
        setTurnstileReset((n) => n + 1);
        throw new Error(
          payload.error || "Không thể xử lý tệp tải lên. Vui lòng thử lại."
        );
      }

      setCooldownSeconds(15);
      setCooldown(15);
      setCachedLesson(hash, payload.data);
      onLessonReady(payload.data, hash, false, subject);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi gửi tệp lên máy chủ."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:pt-8">
      {/* Hero Banner */}
      <div className="rounded-3xl border border-[#E5DEC9] bg-gradient-to-br from-[#2D2B28] via-[#3A3530] to-[#4F3B31] p-6 text-[#FFFDF8] shadow-lg sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#FDE6C4] ring-1 ring-white/15">
          <Sparkles className="h-3.5 w-3.5" />
          Tạo học liệu bằng AI · Chuẩn GDPT 2018
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Tải tài liệu học tập của bạn
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#E5DEC9] sm:text-base">
          Dán bài ghi, tải ảnh trang sách hoặc tệp PDF để AI tạo ngay 4 phòng
          chơi 3D kèm trích dẫn nguyên văn từ tài liệu.
        </p>

        {/* Nút nổi bật Dùng bài mẫu (Chạy offline) */}
        <button
          type="button"
          onClick={handleLoadSample}
          disabled={isLoading}
          className="btn-tactile mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#C68923] bg-[#E2A84B] px-5 py-3 text-sm font-extrabold text-[#211F1C] shadow-md hover:bg-[#EBBA65] disabled:opacity-60 sm:text-base"
        >
          <BookOpen className="h-5 w-5" />
          Dùng bài mẫu (Chạy offline) — Sinh học 11
        </button>
      </div>

      {/* Main Input Card */}
      <div className="mt-6 rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
        {/* Ô chọn Môn học */}
        <div className="mb-4">
          <label
            htmlFor="lesson-subject"
            className="block text-xs font-bold uppercase tracking-wide text-[#7A7267]"
          >
            Chọn Môn học (để phân loại trong Tủ bài học)
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUBJECT_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSubject(opt)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  subject === opt
                    ? "bg-[#2D2B28] text-[#FDE6C4] shadow-2xs"
                    : "border border-[#E5DEC9] bg-white text-[#5C554D] hover:bg-[#F5F2EB]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* 2 Tabs */}
        <div
          role="tablist"
          className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "text"}
            onClick={() => {
              setActiveTab("text");
              setError(null);
            }}
            className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              activeTab === "text"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="h-4 w-4" />
            Dán văn bản
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "file"}
            onClick={() => {
              setActiveTab("file");
              setError(null);
            }}
            className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              activeTab === "file"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            Tải Ảnh / PDF
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "text" ? (
          <div className="mt-4">
            <label
              htmlFor="study-text"
              className="block text-sm font-semibold text-slate-700"
            >
              Nội dung bài học (tối đa 15.000 ký tự)
            </label>
            <textarea
              id="study-text"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_TEXT_LENGTH}
              placeholder="Dán nội dung bài học Sinh học, Lịch sử, Địa lí, GDCD... vào đây. AI sẽ chỉ dùng kiến thức trong văn bản bạn dán và tự động xác thực trích dẫn nguồn."
              className="mt-2 w-full rounded-2xl border border-slate-300 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Hỗ trợ xác thực nguồn tự động (Fuzzy Match ≥ 75%)</span>
              <span
                className={
                  text.length > MAX_TEXT_LENGTH * 0.9
                    ? "font-bold text-amber-600"
                    : ""
                }
              >
                {text.length.toLocaleString("vi-VN")} /{" "}
                {MAX_TEXT_LENGTH.toLocaleString("vi-VN")} ký tự
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <label className="flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-5 text-center transition hover:border-indigo-400 hover:bg-indigo-50">
              <FileUp className="h-9 w-9 text-indigo-600" />
              <span className="mt-2 text-sm font-bold text-slate-800">
                Chạm để chọn 1 tệp PDF (≤ 4MB) hoặc tối đa 3 ảnh
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Ảnh sẽ tự động nén tối đa 1400px (JPEG 75%) ngay trên máy bạn
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {isCompressing && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang nén ảnh bằng HTML5 Canvas...
              </div>
            )}

            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {file.type === "application/pdf" ? "Tệp PDF" : "Ảnh JPEG"}{" "}
                        · {formatBytes(file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label="Xóa tệp"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Hộp gợi ý đóng/mở được */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/70">
          <button
            type="button"
            onClick={() => setShowTip((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-bold text-amber-900 sm:text-sm"
          >
            <span className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 shrink-0 text-amber-600" />
              Mẹo tải bài dài nhiều trang bằng điện thoại
            </span>
            {showTip ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>
          {showTip && (
            <div className="border-t border-amber-200/70 px-4 py-3 text-xs leading-relaxed text-amber-900/90 sm:text-sm">
              Mẹo: Bài dài nhiều trang hãy dùng tính năng Scan PDF có sẵn trên
              điện thoại (Ghi chú trên iPhone, Google Drive trên Android,
              CamScanner) để ghép thành 1 file PDF rõ nét dưới 4MB.
            </div>
          )}
        </div>

        {/* Thông báo phụ / Lỗi */}
        {infoNote && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 sm:text-sm">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{infoNote}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 sm:text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Stepper 4 bước */}
        {isLoading && (
          <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">
              AI đang tạo bộ học liệu MemoQuest...
            </p>
            <ol className="mt-3 space-y-2.5">
              {LOADING_STEPS.map((label, idx) => {
                const done = idx < loadingStep;
                const active = idx === loadingStep;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-2.5 text-sm ${
                      done
                        ? "font-semibold text-emerald-700"
                        : active
                          ? "font-bold text-indigo-800"
                          : "text-slate-400"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600" />
                    ) : (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[10px]">
                        {idx + 1}
                      </span>
                    )}
                    <span>{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Cloudflare Turnstile bảo vệ quota Gemini (chỉ hiện nếu đã cấu hình Site Key) */}
        <TurnstileWidget
          onVerify={setTurnstileToken}
          resetSignal={turnstileReset}
        />

        {/* Nút tạo bài học */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isLoading || isCompressing || cooldown > 0}
          className="btn-tactile mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-5 py-3 text-sm font-extrabold text-[#FFFDF8] shadow-sm hover:bg-[#C86849] disabled:cursor-not-allowed disabled:border-[#CFC4B0] disabled:bg-[#E5DEC9] disabled:text-[#8E8579] sm:text-base"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Đang tạo bài học...
            </>
          ) : cooldown > 0 ? (
            <>
              <Clock className="h-5 w-5" />
              Vui lòng đợi {cooldown}s để tạo bài tiếp theo
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              Tạo bộ trò chơi ôn tập bằng AI
            </>
          )}
        </button>

        {/* Dòng cảnh báo quyền riêng tư */}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          Không tải lên tài liệu chứa thông tin cá nhân. Nội dung được gửi tới
          Google Gemini để xử lý.
        </p>
      </div>
    </div>
  );
}
