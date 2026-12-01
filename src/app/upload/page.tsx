"use client";

import { useRouter } from "next/navigation";
import UploadView from "@/components/UploadView";
import type { LessonData, SubjectName } from "@/lib/schema";
import {
  createInitialLeitnerDeck,
  createInitialInspectDeck,
} from "@/lib/leitner";
import {
  saveLessonToLibrary,
  loadLeitnerDeck,
  saveLeitnerDeck,
  loadInspectDeck,
  saveInspectDeck,
} from "@/lib/storage";

export default function UploadPage() {
  const router = useRouter();

  function handleLessonReady(
    nextLesson: LessonData,
    nextId: string,
    offlineSample = false,
    subject: SubjectName = "Khác"
  ) {
    saveLessonToLibrary({
      id: nextId,
      data: nextLesson,
      subject: offlineSample ? "Sinh học" : subject,
      isOfflineSample: offlineSample,
      savedAt: Date.now(),
    });

    const deck =
      loadLeitnerDeck(nextId) ?? createInitialLeitnerDeck(nextLesson.concepts);
    saveLeitnerDeck(nextId, deck);

    const inspectDeck =
      loadInspectDeck(nextId) ??
      createInitialInspectDeck(nextLesson.fact_checks ?? []);
    saveInspectDeck(nextId, inspectDeck);

    router.push("/hub");
  }

  return <UploadView onLessonReady={handleLessonReady} />;
}
