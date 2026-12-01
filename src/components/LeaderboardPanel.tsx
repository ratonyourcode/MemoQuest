"use client";

import { useState, useEffect } from "react";
import { Trophy, Users, Zap, CloudOff, Loader2 } from "lucide-react";
import {
  isSupabaseEnabled,
  fetchCloudLeaderboard,
  type CloudProfile,
  type ClassLeaderboardRow,
} from "@/lib/supabase";
import UserAvatar from "./UserAvatar";

export default function LeaderboardPanel() {
  const [tab, setTab] = useState<"students" | "classes">("students");
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(false);
  const [topStudents, setTopStudents] = useState<CloudProfile[]>([]);
  const [topClasses, setTopClasses] = useState<ClassLeaderboardRow[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isSupabaseEnabled()) {
        setOnline(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await fetchCloudLeaderboard();
      if (!active) return;
      setOnline(res.online);
      setTopStudents(res.topStudents);
      setTopClasses(res.topClasses);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (!isSupabaseEnabled()) {
    return (
      <section className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-4 shadow-2xs sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-[#211F1C] sm:text-base">
            <Trophy className="h-4 w-4 text-[#E2A84B]" />
            Bảng xếp hạng thi đua Lớp học
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[11px] font-bold text-[#7A7267]">
            <CloudOff className="h-3 w-3" />
            Ngoại tuyến (Local-First)
          </span>
        </div>
        <p className="mt-1.5 text-xs text-[#6E675F]">
          Kết nối Supabase để mở khóa Bảng xếp hạng Top học sinh và Top lớp thi
          đua toàn trường theo thời gian thực.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-[#211F1C]">
          <Trophy className="h-4 w-4 text-[#E2A84B]" />
          Bảng xếp hạng thi đua
        </h2>

        <div className="inline-flex rounded-xl bg-[#F5F2EB] p-1">
          <button
            type="button"
            onClick={() => setTab("students")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
              tab === "students"
                ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                : "text-[#6E675F]"
            }`}
          >
            Top Học sinh
          </button>
          <button
            type="button"
            onClick={() => setTab("classes")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
              tab === "classes"
                ? "bg-[#FFFDF8] text-[#211F1C] shadow-2xs"
                : "text-[#6E675F]"
            }`}
          >
            Top Lớp
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-4 flex items-center justify-center gap-2 py-6 text-xs font-semibold text-[#7A7267]">
          <Loader2 className="h-4 w-4 animate-spin text-[#D97757]" />
          Đang tải bảng xếp hạng...
        </div>
      ) : !online ? (
        <p className="mt-3 text-xs text-[#7A7267]">
          Không thể kết nối bảng xếp hạng Cloud lúc này. Tiến độ của bạn vẫn
          được lưu an toàn trên máy.
        </p>
      ) : tab === "students" ? (
        topStudents.length === 0 ? (
          <p className="mt-3 text-xs text-[#7A7267]">
            Chưa có dữ liệu học sinh trên bảng xếp hạng.
          </p>
        ) : (
          <ol className="mt-4 space-y-2">
            {topStudents.map((st, idx) => (
              <li
                key={st.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECE5D8] bg-[#FAF7F2] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${
                      idx === 0
                        ? "bg-[#E2A84B] text-[#211F1C]"
                        : idx === 1
                          ? "bg-[#D5C9B6] text-[#211F1C]"
                          : idx === 2
                            ? "bg-[#D97757]/30 text-[#8E3A1E]"
                            : "bg-white text-[#7A7267]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <UserAvatar avatar={st.avatar} size="sm" />
                  <div>
                    <p className="text-xs font-extrabold text-[#211F1C] sm:text-sm">
                      {st.display_name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#7A7267]">
                      Lớp {st.class_name} · {st.streak} ngày liên tiếp
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#8A5F16]">
                  <Zap className="h-3 w-3 fill-[#E2A84B] text-[#E2A84B]" />
                  {st.xp} XP
                </span>
              </li>
            ))}
          </ol>
        )
      ) : topClasses.length === 0 ? (
        <p className="mt-3 text-xs text-[#7A7267]">
          Chưa có dữ liệu thi đua theo lớp.
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {topClasses.map((cls, idx) => (
            <li
              key={cls.class_name}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECE5D8] bg-[#FAF7F2] px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2D2B28] text-xs font-black text-[#FDE6C4]">
                  {idx + 1}
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[#211F1C]">
                    Lớp {cls.class_name}
                  </p>
                  <p className="inline-flex items-center gap-1 text-[11px] text-[#7A7267]">
                    <Users className="h-3 w-3" />
                    {cls.student_count} thành viên tham gia
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#6B8E78]/15 px-3 py-1 text-xs font-extrabold text-[#23382B]">
                {cls.total_xp} XP
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
