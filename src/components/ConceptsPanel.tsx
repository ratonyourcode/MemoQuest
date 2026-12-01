"use client";

import { useState } from "react";
import { Volume2, Globe, ExternalLink, Loader2, Quote } from "lucide-react";
import type { ConceptItem } from "@/lib/schema";
import { speakText } from "@/lib/speech";
import MathText from "./MathText";

interface WikiSummaryState {
  loading: boolean;
  title?: string;
  extract?: string;
  url?: string;
  error?: string;
}

interface ConceptsPanelProps {
  concepts: ConceptItem[];
}

// Làm sạch tên thuật ngữ để tra cứu Wikipedia tiếng Việt chính xác hơn (bỏ phần trong ngoặc)
function normalizeWikiTerm(term: string): string {
  return term
    .replace(/\([^)]*\)/g, "")
    .replace(/\$/g, "")
    .trim();
}

export default function ConceptsPanel({ concepts }: ConceptsPanelProps) {
  const [wikiMap, setWikiMap] = useState<Record<string, WikiSummaryState>>({});

  async function handleFetchWiki(concept: ConceptItem) {
    const existing = wikiMap[concept.id];
    if (existing && !existing.loading && (existing.extract || existing.error)) {
      // Bấm lần nữa để thu gọn hộp Wikipedia
      setWikiMap((prev) => {
        const next = { ...prev };
        delete next[concept.id];
        return next;
      });
      return;
    }

    setWikiMap((prev) => ({
      ...prev,
      [concept.id]: { loading: true },
    }));

    const query = normalizeWikiTerm(concept.term);
    try {
      const res = await fetch(
        `https://vi.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
      );
      if (!res.ok) {
        throw new Error("not_found");
      }
      const data = (await res.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!data.extract) {
        throw new Error("empty");
      }

      setWikiMap((prev) => ({
        ...prev,
        [concept.id]: {
          loading: false,
          title: data.title || query,
          extract: data.extract,
          url:
            data.content_urls?.desktop?.page ||
            `https://vi.wikipedia.org/wiki/${encodeURIComponent(query)}`,
        },
      }));
    } catch {
      setWikiMap((prev) => ({
        ...prev,
        [concept.id]: {
          loading: false,
          error: "Không tìm thấy mục từ hoặc đang ngoại tuyến",
        },
      }));
    }
  }

  return (
    <div className="space-y-3">
      {concepts.map((c, idx) => {
        const wiki = wikiMap[c.id];
        return (
          <div
            key={c.id}
            className="rounded-2xl border border-[#E7DFD1] bg-white p-4 shadow-2xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#211F1C] sm:text-base">
                <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#F5F2EB] text-xs font-extrabold text-[#B55436]">
                  {idx + 1}
                </span>
                <MathText text={c.term} />
              </h3>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => speakText(`${c.term}. ${c.definition}`)}
                  title="Đọc thành tiếng khái niệm này"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 text-xs font-bold text-[#2D2B28] transition hover:bg-[#F5F2EB]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#D97757]" />
                  Đọc
                </button>

                <button
                  type="button"
                  onClick={() => handleFetchWiki(c)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#C7D9CE] bg-[#6B8E78]/12 px-2.5 text-xs font-bold text-[#2C4736] transition hover:bg-[#6B8E78]/20"
                >
                  {wiki?.loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Globe className="h-3.5 w-3.5" />
                  )}
                  Mở rộng (Wiki)
                </button>
              </div>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#46413B]">
              <MathText text={c.definition} />
            </p>

            {c.example && (
              <p className="mt-1.5 text-xs text-[#6E675F]">
                <span className="font-bold text-[#2D2B28]">Ví dụ: </span>
                <MathText text={c.example} />
              </p>
            )}

            {c.source_quote && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] italic text-[#7A7267]">
                <Quote className="mt-0.5 h-3 w-3 shrink-0" />
                <span>“{c.source_quote}”</span>
              </p>
            )}

            {/* Hộp kết quả tra cứu nhanh Wikipedia tiếng Việt */}
            {wiki && !wiki.loading && (
              <div className="animate-bubble-pop mt-3 rounded-xl border border-[#C7D9CE] bg-[#F5F8F6] p-3 text-xs">
                {wiki.error ? (
                  <p className="font-semibold text-[#7A7267]">{wiki.error}</p>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#23382B]">
                        Wikipedia: {wiki.title}
                      </span>
                      {wiki.url && (
                        <a
                          href={wiki.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#4E705B] hover:underline"
                        >
                          Xem bài gốc
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#3E4F44]">
                      {wiki.extract}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
