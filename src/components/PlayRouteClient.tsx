"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, FilePlus2 } from "lucide-react";
import type { LessonData } from "@/lib/schema";
import {
  type LeitnerDeckState,
  createInitialInspectDeck,
} from "@/lib/leitner";
import {
  loadActiveLesson,
  saveLessonToLibrary,
  loadInspectDeck,
  saveInspectDeck,
  addXpAndUpdateStreak,
} from "@/lib/storage";
import ClozeGame from "./ClozeGame";
import BossBattleGame from "./BossBattleGame";
import SequenceGame from "./SequenceGame";
import InspectGame from "./InspectGame";
import Exam15MinGame from "./Exam15MinGame";

export type PlayMode = "cloze" | "boss" | "sequence" | "inspect" | "exam";

export default function PlayRouteClient({
  mode,
  focusWeak = false,
}: {
  mode: PlayMode;
  focusWeak?: boolean;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [lessonId, setLessonId] = useState("");
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [inspectDeck, setInspectDeck] = useState<LeitnerDeckState | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      let stored = loadActiveLesson();

      if (
        stored &&
        stored.isOfflineSample &&
        (!stored.data.sequences?.length || !stored.data.fact_checks?.length)
      ) {
        try {
          const res = await fetch("/sample.json");
          if (res.ok) {
            const fresh = (await res.json()) as LessonData;
            stored = {
              ...stored,
              data: fresh,
              subject: stored.subject || "Sinh học",
              savedAt: Date.now(),
            };
            saveLessonToLibrary(stored);
          }
        } catch {
          // Bỏ qua
        }
      }

      if (!active) return;

      if (stored) {
        setLessonId(stored.id);
        setLesson(stored.data);

        const savedInspect =
          loadInspectDeck(stored.id) ??
          createInitialInspectDeck(stored.data.fact_checks ?? []);
        setInspectDeck(savedInspect);
      } else {
        setLessonId("");
        setLesson(null);
        setInspectDeck(null);
      }
      setReady(true);
    }

    hydrate();
    window.addEventListener("memoquest_auth_change", hydrate);
    return () => {
      active = false;
      window.removeEventListener("memoquest_auth_change", hydrate);
    };
  }, []);

  async function handleQuickSample() {
    setLoadingSample(true);
    try {
      const res = await fetch("/sample.json");
      if (!res.ok) return;
      const sample = (await res.json()) as LessonData;
      const id = "offline-sample-sinh11";
      saveLessonToLibrary({
        id,
        data: sample,
        subject: "Sinh học",
        isOfflineSample: true,
        savedAt: Date.now(),
      });

      const nextInspect =
        loadInspectDeck(id) ??
        createInitialInspectDeck(sample.fact_checks ?? []);
      saveInspectDeck(id, nextInspect);

      setLessonId(id);
      setLesson(sample);
      setInspectDeck(nextInspect);
    } finally {
      setLoadingSample(false);
    }
  }

  function handleUpdateInspectDeck(nextDeck: LeitnerDeckState) {
    setInspectDeck(nextDeck);
    if (lessonId) saveInspectDeck(lessonId, nextDeck);
  }

  function handleEarnXp(deltaXp: number) {
    addXpAndUpdateStreak(deltaXp);
  }

  function handleBackToMenu() {
    router.push("/hub");
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm font-semibold text-[#7A7267]">
        Đang chuẩn bị phòng chơi...
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-[#E7DFD1] bg-[#FFFDF8] p-7 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[#211F1C]">
            Chưa có bài học nào đang mở
          </h1>
          <p className="mt-2 text-sm text-[#6E675F]">
            Hãy tải tài liệu bài học của bạn hoặc dùng nhanh bài mẫu Sinh học 11
            (Offline) để bắt đầu ngay.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleQuickSample}
              disabled={loadingSample}
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#C68923] bg-[#E2A84B] px-4 text-sm font-extrabold text-[#211F1C] hover:bg-[#EBBA65]"
            >
              <BookOpen className="h-4 w-4" />
              {loadingSample ? "Đang mở..." : "Dùng bài mẫu Offline"}
            </button>
            <Link
              href="/upload"
              className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#1E1C1A] bg-[#2D2B28] px-4 text-sm font-bold text-[#FFFDF8] hover:bg-[#3D3A36]"
            >
              <FilePlus2 className="h-4 w-4" />
              Tải tài liệu mới
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "exam") {
    return (
      <Exam15MinGame
        lessonId={lessonId}
        lesson={lesson}
        focusWeak={focusWeak}
        onBack={handleBackToMenu}
        onEarnXp={handleEarnXp}
      />
    );
  }

  if (mode === "cloze") {
    return (
      <ClozeGame
        lessonId={lessonId}
        lesson={lesson}
        lessonTitle={lesson.title}
        items={lesson.cloze}
        onBack={handleBackToMenu}
        onEarnXp={handleEarnXp}
      />
    );
  }

  if (mode === "boss") {
    return (
      <BossBattleGame
        lessonId={lessonId}
        lesson={lesson}
        onBack={handleBackToMenu}
        onEarnXp={handleEarnXp}
      />
    );
  }

  if (mode === "sequence") {
    return (
      <SequenceGame
        lessonId={lessonId}
        lessonTitle={lesson.title}
        sequences={lesson.sequences ?? []}
        onBack={handleBackToMenu}
        onEarnXp={handleEarnXp}
      />
    );
  }

  if (!inspectDeck) return null;

  return (
    <InspectGame
      lessonId={lessonId}
      lessonTitle={lesson.title}
      factChecks={lesson.fact_checks ?? []}
      deck={inspectDeck}
      onUpdateDeck={handleUpdateInspectDeck}
      onBack={handleBackToMenu}
      onEarnXp={handleEarnXp}
    />
  );
}
