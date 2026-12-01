"use client";

export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
}

export const USER_AVATAR_PRESETS: AvatarPreset[] = [
  { id: "student", label: "Bé Học Sinh băng đô", bg: "#FDF5E2" },
  { id: "boss", label: "Trùm Đề Cương đeo kính", bg: "#FBECE6" },
  { id: "driver", label: "Bác Lái Tàu", bg: "#F5F2EB" },
  { id: "officer", label: "Cán Bộ Soi Lỗi", bg: "#EBF3EE" },
  { id: "valedictorian", label: "Thủ Khoa mũ cử nhân", bg: "#EFECE6" },
  { id: "nightowl", label: "Cú Đêm ôn bài", bg: "#EAE7F1" },
  { id: "coffee", label: "Cà Phê tỉnh táo", bg: "#F4EBE1" },
  { id: "sprout", label: "Mầm Xanh chăm chỉ", bg: "#E8F2EC" },
];

export const DEFAULT_AVATAR_ID = "student";

interface UserAvatarProps {
  avatar?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", string> = {
  xs: "h-6 w-6 text-xs rounded-lg",
  sm: "h-8 w-8 text-base rounded-xl",
  md: "h-11 w-11 text-xl rounded-2xl",
  lg: "h-14 w-14 text-2xl rounded-2xl",
};

function renderClaySvg(id: string) {
  switch (id) {
    case "student":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#FDF5E2" />
          <rect x="16" y="13" width="32" height="42" rx="16" fill="#FFFDF8" stroke="#DDD2BE" strokeWidth="2" />
          <rect x="15" y="21" width="34" height="8" rx="4" fill="#D97757" />
          <circle cx="25" cy="35" r="5.5" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.8" />
          <circle cx="26" cy="35.5" r="2.4" fill="#2D2B28" />
          <circle cx="39" cy="35" r="4.2" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.8" />
          <circle cx="39.5" cy="35.5" r="2" fill="#2D2B28" />
          <path d="M28 45 Q32 49 36 45" fill="none" stroke="#2D2B28" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "boss":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#FBECE6" />
          <path d="M32 10 L50 19 L53 40 L42 54 L22 54 L11 40 L14 19 Z" fill="#D97757" />
          <circle cx="24" cy="33" r="6.5" fill="#FFFDF8" stroke="#2D2B28" strokeWidth="2.2" />
          <circle cx="40" cy="33" r="6.5" fill="#FFFDF8" stroke="#2D2B28" strokeWidth="2.2" />
          <line x1="30.5" y1="33" x2="33.5" y2="33" stroke="#2D2B28" strokeWidth="2.2" />
          <circle cx="24.5" cy="33.5" r="2.4" fill="#2D2B28" />
          <circle cx="39.5" cy="33.5" r="2.4" fill="#2D2B28" />
          <path d="M18 23 L29 26 M46 23 L35 26" stroke="#2D2B28" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "driver":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#F5F2EB" />
          <circle cx="32" cy="36" r="18" fill="#FFFDF8" stroke="#DDD2BE" strokeWidth="2" />
          <rect x="14" y="13" width="36" height="12" rx="5" fill="#2D2B28" />
          <rect x="27" y="16" width="10" height="5" rx="2" fill="#E2A84B" />
          <circle cx="25" cy="36" r="5" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.6" />
          <circle cx="26" cy="36" r="2.2" fill="#2D2B28" />
          <circle cx="39" cy="36" r="3.8" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.6" />
          <circle cx="39.5" cy="36" r="1.8" fill="#2D2B28" />
          <rect x="34" y="45" width="13" height="5" rx="2.5" fill="#E2A84B" />
        </svg>
      );

    case "officer":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#EBF3EE" />
          <circle cx="32" cy="34" r="18" fill="#FFFDF8" stroke="#C7D9CE" strokeWidth="2" />
          <circle cx="24" cy="34" r="7.5" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="2.4" />
          <circle cx="40" cy="34" r="7.5" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="2.4" />
          <line x1="31.5" y1="34" x2="32.5" y2="34" stroke="#2D2B28" strokeWidth="2.4" />
          <circle cx="24.5" cy="34.5" r="2.5" fill="#2D2B28" />
          <circle cx="39.5" cy="34.5" r="2.2" fill="#2D2B28" />
          <line x1="17" y1="24" x2="28" y2="25" stroke="#2D2B28" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="36" y1="22" x2="46" y2="25" stroke="#2D2B28" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "valedictorian":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#EFECE6" />
          <circle cx="32" cy="38" r="16" fill="#FFFDF8" stroke="#DDD2BE" strokeWidth="2" />
          <polygon points="32,9 54,19 32,28 10,19" fill="#2D2B28" />
          <line x1="48" y1="21" x2="48" y2="33" stroke="#E2A84B" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="48" cy="34" r="2.8" fill="#E2A84B" />
          <circle cx="26" cy="38" r="2.6" fill="#2D2B28" />
          <circle cx="38" cy="38" r="2.6" fill="#2D2B28" />
          <path d="M27 45 Q32 49 37 45" fill="none" stroke="#6B8E78" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "nightowl":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#EAE7F1" />
          <ellipse cx="32" cy="36" rx="19" ry="18" fill="#6B8E78" />
          <polygon points="16,22 22,12 27,22" fill="#4E705B" />
          <polygon points="48,22 42,12 37,22" fill="#4E705B" />
          <circle cx="24" cy="34" r="7" fill="#FFFDF8" />
          <circle cx="40" cy="34" r="7" fill="#FFFDF8" />
          <circle cx="24" cy="34" r="3" fill="#2D2B28" />
          <circle cx="40" cy="34" r="3" fill="#2D2B28" />
          <polygon points="32,38 28,44 36,44" fill="#E2A84B" />
        </svg>
      );

    case "coffee":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#F4EBE1" />
          <path d="M24 14 Q26 10 24 8 M32 14 Q34 10 32 8 M40 14 Q42 10 40 8" fill="none" stroke="#D97757" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="16" y="21" width="28" height="29" rx="7" fill="#D97757" />
          <path d="M44 26 H49 A5 5 0 0 1 49 38 H44" fill="none" stroke="#B55436" strokeWidth="4" />
          <circle cx="25" cy="34" r="2.6" fill="#2D2B28" />
          <circle cx="35" cy="34" r="2.6" fill="#2D2B28" />
          <path d="M26 41 Q30 44 34 41" fill="none" stroke="#FFFDF8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "sprout":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#E8F2EC" />
          <path d="M32 32 C22 28 16 18 22 13 C28 10 34 18 32 28" fill="#6B8E78" />
          <path d="M32 32 C42 28 48 18 42 13 C36 10 30 18 32 28" fill="#4E705B" />
          <rect x="18" y="34" width="28" height="20" rx="6" fill="#D97757" />
          <rect x="15" y="30" width="34" height="7" rx="3.5" fill="#C25B3D" />
          <circle cx="27" cy="44" r="2.2" fill="#2D2B28" />
          <circle cx="37" cy="44" r="2.2" fill="#2D2B28" />
        </svg>
      );

    default:
      return null;
  }
}

export default function UserAvatar({
  avatar,
  size = "sm",
  className = "",
}: UserAvatarProps) {
  const value = (avatar || DEFAULT_AVATAR_ID).trim();
  const svg = renderClaySvg(value);

  if (svg) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-black/8 ${SIZE_CLASSES[size]} ${className}`}
      >
        {svg}
      </span>
    );
  }

  // Tương thích ngược nếu localStorage cũ đang lưu emoji (🦊, 🦉...)
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-[#F5F2EB] ring-1 ring-[#E5DEC9] ${SIZE_CLASSES[size]} ${className}`}
    >
      {value}
    </span>
  );
}
