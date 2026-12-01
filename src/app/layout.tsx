import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "MemoQuest — Biến tài liệu học tập thành trò chơi 3D ghi nhớ",
  description:
    "Ứng dụng học tập thông minh cho học sinh THPT Việt Nam: 4 minigame 3D khoa học nhận thức, AI chống ảo giác, công thức KaTeX, sơ đồ tư duy Mermaid và thi thử 15 phút.",
  openGraph: {
    title: "MemoQuest — Biến tài liệu học tập thành trò chơi 3D ghi nhớ",
    description:
      "Tải ảnh/PDF/văn bản để tạo ngay 4 minigame 3D, sơ đồ tư duy và đề thi 15 phút có xác thực trích dẫn nguồn.",
    images: ["/brand-avatar.png"],
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "MemoQuest — Học chủ động 3D cho học sinh THPT",
    description:
      "AI chống ảo giác, 4 minigame 3D khoa học nhận thức, công thức KaTeX và thư viện đề chung toàn trường.",
    images: ["/brand-avatar.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased selection:bg-[#D97757]/20 selection:text-[#211F1C]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
