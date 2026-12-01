"use client";

import { useState } from "react";

interface BrandAvatarProps {
  className?: string;
  alt?: string;
}

// Ảnh thương hiệu /brand-avatar.png kèm fallback SVG đất sét ấm an toàn khi ảnh chưa tồn tại
export default function BrandAvatar({
  className = "h-10 w-10",
  alt = "MemoQuest",
}: BrandAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#F5F2EB] bg-gradient-to-br from-[#D97757] to-[#B95738] shadow-sm ${className}`}
        aria-label={alt}
      >
        <svg viewBox="0 0 64 64" className="h-[84%] w-[84%]" aria-hidden="true">
          <path
            d="M32 10 L50 19 L54 39 L42 54 L22 54 L10 39 L14 19 Z"
            fill="#FFFDF8"
            opacity="0.96"
          />
          <rect x="13" y="21" width="38" height="8" rx="4" fill="#D97757" />
          <circle cx="24" cy="36" r="5" fill="#2D2B28" />
          <circle cx="40" cy="36" r="3.8" fill="#2D2B28" />
          <path
            d="M26 45 Q32 50 38 45"
            fill="none"
            stroke="#2D2B28"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <img
      src="/brand-avatar.png"
      alt={alt}
      onError={() => setImgError(true)}
      className={`shrink-0 rounded-2xl border-2 border-[#F5F2EB] bg-[#F5F2EB] object-cover shadow-sm ring-1 ring-black/5 ${className}`}
    />
  );
}
