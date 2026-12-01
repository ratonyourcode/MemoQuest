import type { LessonData } from "./schema";
import { loadGameHistory } from "./storage";
import { getCurrentUser } from "./auth";

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

// Xuất dữ liệu bài học + lịch sử luyện tập ra CSV chuẩn UTF-8 BOM (có cột username & class_name)
export function exportLessonToCsv(lesson: LessonData): void {
  const user = getCurrentUser();
  const username = user ? user.username : "khach";
  const className = user ? user.className : "Chế độ Khách";

  const rows: string[][] = [
    [
      "username",
      "class_name",
      "Loại",
      "Câu hỏi / Thuật ngữ",
      "Đáp án / Định nghĩa",
      "Giải thích / Ví dụ",
      "Trích dẫn nguồn",
    ],
  ];

  for (const c of lesson.concepts) {
    rows.push([
      username,
      className,
      "Thẻ khái niệm",
      c.term,
      c.definition,
      c.example,
      c.source_quote,
    ]);
  }

  for (const cl of lesson.cloze) {
    rows.push([
      username,
      className,
      "Điền khuyết",
      cl.sentence_with_blank,
      cl.answer,
      cl.explanation,
      cl.source_quote,
    ]);
  }

  for (const s of lesson.sequences ?? []) {
    rows.push([
      username,
      className,
      "Đoàn Tàu Thứ Tự",
      s.title,
      s.steps.map((st, idx) => `${idx + 1}. ${st}`).join(" -> "),
      s.explanation,
      s.source_quote,
    ]);
  }

  for (const fc of lesson.fact_checks ?? []) {
    rows.push([
      username,
      className,
      "Trạm Soi Bẫy (Đúng/Sai)",
      fc.statement,
      fc.is_true ? "ĐÚNG (Chuẩn xác)" : "SAI (Bị gài bẫy)",
      fc.trap_explanation,
      fc.source_quote,
    ]);
  }

  for (const m of lesson.mcq) {
    rows.push([
      username,
      className,
      "Trắc nghiệm",
      m.question,
      m.options[m.correct_index] ?? "",
      m.explanation,
      m.source_quote,
    ]);
  }

  const history = loadGameHistory();
  if (history.length > 0) {
    rows.push([]);
    rows.push([
      "username",
      "class_name",
      "Lịch sử luyện tập",
      "Bài học",
      "Thời gian",
      "Kết quả & Chi tiết",
      "XP thưởng",
    ]);
    for (const h of history) {
      rows.push([
        h.username || username,
        h.className || className,
        h.mode,
        h.lessonTitle,
        h.playedAt,
        `${h.result} — ${h.detail}`,
        `+${h.xpEarned} XP`,
      ]);
    }
  }

  const csvContent =
    "\uFEFF" +
    rows
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = lesson.title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  link.href = url;
  link.download = `memoquest-${slug || "bai-hoc"}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
