import Link from "next/link";
import {
  ArrowLeft,
  Brain,
  Swords,
  TrainFront,
  Stamp,
  BookOpenCheck,
} from "lucide-react";

const METHODS = [
  {
    id: "cloze",
    gameName: "Điền khuyết 3D (Cầu Chỗ Trống)",
    scienceName: "Gợi nhớ chủ động (Retrieval Practice)",
    iconBg: "bg-[#D97757]/15 text-[#B55436]",
    Icon: Brain,
    summary:
      "Thay vì đọc lại vở một cách thụ động, việc chủ động truy xuất từ khóa bị che khuất buộc não bộ tái tạo đường dẫn ký ức. Nỗ lực nhớ lại giúp củng cố trí nhớ dài hạn bền vững hơn nhiều so với chỉ gạch chân hay đọc lướt.",
    inApp:
      "MemoQuest hỗ trợ chọn 4 phương án và gõ tay tự luận, kèm gợi ý bóng đèn 3D, phản hồi cảm xúc nhân vật và trích dẫn nguyên văn từ tài liệu.",
  },
  {
    id: "boss",
    gameName: "Đấu trùm 3D (Boss Battle)",
    scienceName: "Luyện tập xen kẽ (Interleaving)",
    iconBg: "bg-[#2D2B28]/10 text-[#2D2B28]",
    Icon: Swords,
    summary:
      "Trộn xen kẽ nhiều dạng câu hỏi và nhiều đơn vị kiến thức khác nhau giúp học sinh rèn khả năng phân biệt bản chất vấn đề, thay vì làm theo quán tính từng dạng bài tách biệt — tương đồng sát với cấu trúc đề thi tổng hợp.",
    inApp:
      "MemoQuest đan xen câu hỏi Điền khuyết và Trắc nghiệm thành trận Đấu trùm 3D có thanh máu, chuỗi combo chí mạng và phản hồi tức thì.",
  },
  {
    id: "sequence",
    gameName: "Đoàn Tàu Thứ Tự 3D",
    scienceName: "Xâu chuỗi sơ đồ tư duy (Schema Sequencing)",
    iconBg: "bg-[#E2A84B]/20 text-[#8A5F16]",
    Icon: TrainFront,
    summary:
      "Kiến thức ở mọi môn THPT (bước giải Toán–Lý, tiến trình Sinh–Hóa, dòng thời gian Lịch sử hay chuỗi nhân quả Địa–KT&PL) đều có cấu trúc trình tự chặt chẽ. Việc tự sắp xếp lại các mắt xích giúp não bộ hình thành sơ đồ tư duy (schema) mạch lạc thay vì học thuộc rời rạc.",
    inApp:
      "Học sinh lắp ghép 4 toa tàu theo đúng trình tự logic 1 → 4 cùng Bác Lái Tàu 3D và đối chiếu ngay giải thích + trích dẫn nguồn.",
  },
  {
    id: "inspect",
    gameName: "Trạm Soi Bẫy 3D (Đúng/Sai)",
    scienceName:
      "Lặp lại ngắt quãng & Phát hiện lỗi sai (Spaced Repetition + Error Detection)",
    iconBg: "bg-[#6B8E78]/15 text-[#3D5B48]",
    Icon: Stamp,
    summary:
      "Kết hợp kỹ năng phản biện phát hiện bẫy câu chữ (chuẩn dạng Đúng/Sai GDPT 2018) với lịch ôn lặp lại ngắt quãng Leitner 3 cấp độ (1–2–4 ngày): hồ sơ soi nhầm được giữ ở Cấp 1 để kiểm duyệt lại ngày mai, hồ sơ nắm chắc được giãn chu kỳ hợp lý.",
    inApp:
      "Cán bộ soi lỗi 3D giúp học sinh rèn phản xạ bóc bẫy tinh vi, tích hợp Chế độ Demo (+1 ngày) mô phỏng chu kỳ ôn tập trực quan.",
  },
];

export default function WhyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 sm:pt-8">
      <div className="rounded-3xl border border-[#E5DEC9] bg-gradient-to-br from-[#2D2B28] via-[#3A3530] to-[#4F3B31] p-6 text-[#FFFDF8] shadow-lg sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#FDE6C4] ring-1 ring-white/15">
          <BookOpenCheck className="h-3.5 w-3.5" />
          Khoa học nhận thức trong giáo dục
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Vì sao MemoQuest giúp nhớ bài lâu hơn?
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#E5DEC9] sm:text-base">
          Mỗi minigame 3D trong MemoQuest được thiết kế dựa trên một nguyên lý
          khoa học nhận thức đã được kiểm chứng, áp dụng đại trà cho mọi môn học
          THPT và luôn kèm trích dẫn nguyên văn từ tài liệu gốc.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {METHODS.map((item, idx) => {
          const Icon = item.Icon;
          return (
            <section
              key={item.id}
              className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7267]">
                      Phương pháp {idx + 1} · {item.gameName}
                    </p>
                    <h2 className="text-lg font-extrabold text-[#211F1C]">
                      {item.scienceName}
                    </h2>
                  </div>
                </div>
                <span className="rounded-full bg-[#6B8E78]/15 px-3 py-1 text-xs font-bold text-[#3D5B48]">
                  Đang hoạt động
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#46413B] sm:text-base">
                {item.summary}
              </p>

              <div className="mt-3 rounded-2xl bg-[#F5F2EB] px-4 py-3 text-sm text-[#5C554D]">
                <span className="font-bold text-[#211F1C]">
                  Ứng dụng trong MemoQuest:{" "}
                </span>
                {item.inApp}
              </div>

              <p className="mt-3 border-t border-[#ECE5D8] pt-3 text-xs font-medium italic text-[#7A7267]">
                Nguồn: (Học sinh bổ sung)
              </p>
            </section>
          );
        })}
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/hub"
          className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#B55436] bg-[#D97757] px-6 py-3 text-sm font-bold text-[#FFFDF8] shadow-sm hover:bg-[#C86849]"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại Sảnh chính
        </Link>
      </div>
    </div>
  );
}
