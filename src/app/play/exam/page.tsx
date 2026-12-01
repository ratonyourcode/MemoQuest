"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PlayRouteClient from "@/components/PlayRouteClient";

function ExamRouteInner() {
  const params = useSearchParams();
  const focusWeak = params.get("focus") === "weak";
  return <PlayRouteClient mode="exam" focusWeak={focusWeak} />;
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm font-semibold text-[#7A7267]">
          Đang chuẩn bị đề Kiểm tra 15 phút...
        </div>
      }
    >
      <ExamRouteInner />
    </Suspense>
  );
}
