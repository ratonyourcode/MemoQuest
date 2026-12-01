"use client";

import { useEffect, useState, useId } from "react";
import { Network, AlertCircle } from "lucide-react";
import type { ConceptItem } from "@/lib/schema";

interface MindmapViewProps {
  title: string;
  mindmapCode?: string;
  concepts: ConceptItem[];
}

// Tạo mã Mermaid mindmap dự phòng từ danh sách khái niệm nếu bài học chưa có mindmap_code
function buildFallbackMermaidCode(title: string, concepts: ConceptItem[]): string {
  const clean = (s: string) =>
    s
      .replace(/[()[\]{}"'`<>:;]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 46);

  const rootLabel = clean(title) || "Sơ đồ bài học";
  const lines = ["mindmap", `  root((${rootLabel}))`];

  for (const c of concepts.slice(0, 8)) {
    lines.push(`    ${clean(c.term)}`);
    const shortDef = clean(c.definition).slice(0, 42);
    if (shortDef) {
      lines.push(`      ${shortDef}`);
    }
  }
  return lines.join("\n");
}

export default function MindmapView({
  title,
  mindmapCode,
  concepts,
}: MindmapViewProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svgHtml, setSvgHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      const code = (mindmapCode || "").trim() || buildFallbackMermaidCode(title, concepts);
      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables: {
            primaryColor: "#F5F2EB",
            primaryTextColor: "#211F1C",
            primaryBorderColor: "#D97757",
            lineColor: "#8E8579",
            secondaryColor: "#E8F0EB",
            tertiaryColor: "#FDF5E2",
            fontFamily: "Segoe UI, system-ui, sans-serif",
          },
        });

        const { svg } = await mermaid.render(`mq_mm_${uid}_${Date.now()}`, code);
        if (!cancelled) {
          setSvgHtml(svg);
          setFailed(false);
        }
      } catch {
        if (!cancelled) {
          setSvgHtml(null);
          setFailed(true);
        }
      }
    }

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [title, mindmapCode, concepts, uid]);

  // Danh sách cây phân cấp dự phòng khi mã Mermaid lỗi parser
  if (failed) {
    return (
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-4">
        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#8A5F16]">
          <AlertCircle className="h-3.5 w-3.5" />
          Hiển thị dạng cây phân cấp dự phòng
        </div>
        <div className="rounded-xl bg-[#2D2B28] px-3.5 py-2 text-sm font-extrabold text-[#FDE6C4]">
          {title}
        </div>
        <ul className="mt-3 space-y-2 border-l-2 border-[#D97757]/50 pl-4">
          {concepts.map((c) => (
            <li key={c.id} className="rounded-xl bg-white p-2.5 shadow-2xs">
              <p className="text-xs font-extrabold text-[#211F1C] sm:text-sm">
                {c.term}
              </p>
              <p className="mt-0.5 text-xs text-[#5C554D]">{c.definition}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (!svgHtml) {
    return (
      <div className="flex min-h-[180px] items-center justify-center gap-2 rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] text-xs font-semibold text-[#7A7267]">
        <Network className="h-4 w-4 animate-pulse text-[#D97757]" />
        Đang vẽ Sơ đồ tư duy Mermaid...
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E5DEC9] bg-[#FAF7F2] p-4">
      <div
        className="flex min-w-[320px] justify-center [&_svg]:max-h-[420px] [&_svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svgHtml }}
      />
    </div>
  );
}
