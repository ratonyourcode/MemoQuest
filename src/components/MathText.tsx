"use client";

import { Fragment } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

interface MathTextProps {
  text: string;
  className?: string;
}

// Tự động hiển thị công thức Toán - Lý - Hóa giữa $$ ... $$ (block) hoặc $ ... $ (inline) bằng KaTeX
export default function MathText({ text, className }: MathTextProps) {
  if (!text) return null;

  // Nhanh chóng trả về text thuần nếu không chứa ký hiệu $
  if (!text.includes("$")) {
    return <span className={className}>{text}</span>;
  }

  // Tách các đoạn $$...$$ hoặc $...$ (không khớp ký hiệu tiền tệ rỗng)
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$(?:\\\$|[^$\n])+?\$)/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (!part) return null;

        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const formula = part.slice(2, -2).trim();
          try {
            const html = katex.renderToString(formula, {
              displayMode: true,
              throwOnError: false,
              trust: false,
              strict: "ignore",
            });
            return (
              <span
                key={idx}
                className="my-1.5 block overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <Fragment key={idx}>{part}</Fragment>;
          }
        }

        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const formula = part.slice(1, -1).trim();
          try {
            const html = katex.renderToString(formula, {
              displayMode: false,
              throwOnError: false,
              trust: false,
              strict: "ignore",
            });
            return (
              <span
                key={idx}
                className="inline-block align-middle"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <Fragment key={idx}>{part}</Fragment>;
          }
        }

        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </span>
  );
}
