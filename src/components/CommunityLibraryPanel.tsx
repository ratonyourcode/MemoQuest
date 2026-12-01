"use client";

import { useState, useEffect } from "react";
import { Globe, Download, Users, Loader2, CloudOff } from "lucide-react";
import { SUBJECT_OPTIONS } from "@/lib/schema";
import {
  isSupabaseEnabled,
  fetchPublicDecks,
  incrementPublicDeckPlays,
  type PublicDeckRecord,
} from "@/lib/supabase";
import { createInitialInspectDeck } from "@/lib/leitner";
import { saveLessonToLibrary, saveInspectDeck } from "@/lib/storage";

interface CommunityLibraryPanelProps {
  onDeckImported: (title: string) => void;
}

export default function CommunityLibraryPanel({
  onDeckImported,
}: CommunityLibraryPanelProps) {
  const [subject, setSubject] = useState<string>("Tất cả");
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(false);
  const [decks, setDecks] = useState<PublicDeckRecord[]>([]);
  const [grabbingId, setGrabbingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isSupabaseEnabled()) {
        setOnline(false);
        setDecks([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await fetchPublicDecks(subject);
      if (!active) return;
      setOnline(res.online);
      setDecks(res.decks);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [subject]);

  async function handleGrabDeck(deck: PublicDeckRecord) {
    setGrabbingId(deck.id);
    try {
      const localId = `public_${deck.id}`;
      saveLessonToLibrary({
        id: localId,
        data: deck.data,
        subject: deck.subject || "Khác",
        isOfflineSample: false,
        savedAt: Date.now(),
      });
      saveInspectDeck(
        localId,
        createInitialInspectDeck(deck.data.fact_checks ?? [])
      );
      incrementPublicDeckPlays(deck.id, deck.plays_count).catch(() => {});
      onDeckImported(deck.title);
    } finally {
      setGrabbingId(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* Lọc theo Môn học */}
      <div className="flex flex-wrap gap-1.5">
        {["Tất cả", ...SUBJECT_OPTIONS].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSubject(s)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              subject === s
                ? "bg-[#2D2B28] text-[#FDE6C4]"
                : "bg-[#F5F2EB] text-[#6E675F] hover:bg-[#EAE3D5]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#FAF7F2] py-8 text-xs font-semibold text-[#7A7267]">
          <Loader2 className="h-4 w-4 animate-spin text-[#D97757]" />
          Đang tải Thư viện đề chung toàn trường...
        </div>
      ) : !online ? (
        <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-[#FAF7F2] p-5 text-center">
          <CloudOff className="mx-auto h-6 w-6 text-[#9A9185]" />
          <p className="mt-2 text-xs font-extrabold text-[#2D2B28]">
            Thư viện Cloud đang ở chế độ Local-First (Ngoại tuyến)
          </p>
          <p className="mt-1 text-xs text-[#6E675F]">
            Khi cấu hình Supabase, các bộ đề của toàn trường sẽ hiện tại đây.
            Hiện tại bạn vẫn có thể gửi/nhận đề cả lớp bằng tệp{" "}
            <strong>.memoquest.json</strong> hoàn toàn miễn phí!
          </p>
        </div>
      ) : decks.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF7F2] p-6 text-center text-xs font-semibold text-[#7A7267]">
          Chưa có bộ đề nào thuộc môn này trên Thư viện cộng đồng. Hãy là người
          đầu tiên đăng bài chia sẻ cho cả trường!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {decks.map((deck) => (
            <div
              key={deck.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E7DFD1] bg-[#FAF7F2] p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#B55436] ring-1 ring-[#E5DEC9]">
                    {deck.subject}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A7267]">
                    <Users className="h-3 w-3" />
                    {deck.plays_count} lượt học
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-extrabold text-[#211F1C] sm:text-sm">
                  {deck.title}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#6E675F]">
                  <Globe className="h-3 w-3 text-[#6B8E78]" />
                  {deck.author_name} ({deck.class_name})
                </p>
              </div>

              <button
                type="button"
                disabled={grabbingId === deck.id}
                onClick={() => handleGrabDeck(deck)}
                className="btn-tactile mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#4E705B] bg-[#6B8E78] px-3 text-xs font-extrabold text-[#FFFDF8] hover:bg-[#5B7D67] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                {grabbingId === deck.id ? "Đang nạp..." : "Lấy về học ngay"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
