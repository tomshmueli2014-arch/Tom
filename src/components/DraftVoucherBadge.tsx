import React from 'react';

interface DraftVoucherIconProps {
  className?: string;
}

/**
 * Compact 1:1 FC Mobile Draft Voucher vector ticket icon for HUD pills, headers, and CTA buttons.
 */
export const DraftVoucherIcon: React.FC<DraftVoucherIconProps> = ({ className = 'w-6 h-4' }) => {
  return (
    <svg
      viewBox="0 0 64 42"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="dvCompactBg" x1="0" y1="0" x2="64" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#043E32" />
          <stop offset="52%" stopColor="#0B7A5E" />
          <stop offset="100%" stopColor="#05382E" />
        </linearGradient>
        <linearGradient id="dvCompactGold" x1="0" y1="0" x2="64" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF1B8" />
          <stop offset="50%" stopColor="#F5D27A" />
          <stop offset="100%" stopColor="#B8872E" />
        </linearGradient>
      </defs>
      {/* Ticket silhouette with left/right notches */}
      <path
        d="M6 3H58L61 6V15C58 15.5 56.5 18 56.5 21C56.5 24 58 26.5 61 27V36L58 39H6L3 36V27C6 26.5 7.5 24 7.5 21C7.5 18 6 15.5 3 15V6L6 3Z"
        fill="url(#dvCompactBg)"
        stroke="url(#dvCompactGold)"
        strokeWidth="2.4"
      />
      {/* Diagonal foil shimmer */}
      <polygon points="18,4 30,4 16,38 4,38" fill="rgba(255,255,255,0.14)" />
      {/* Inner thin hairline */}
      <rect
        x="10.5"
        y="7.5"
        width="43"
        height="27"
        rx="2"
        stroke="rgba(245,210,122,0.5)"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      {/* Center FC Hexagon Crest */}
      <polygon
        points="32,10 42,16 42,26 32,32 22,26 22,16"
        fill="#03261E"
        stroke="url(#dvCompactGold)"
        strokeWidth="1.8"
      />
      <text
        x="32"
        y="24.5"
        textAnchor="middle"
        fill="#FFF1B8"
        fontSize="10"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.5"
      >
        FC
      </text>
    </svg>
  );
};

interface DraftVoucherCardProps {
  quantity?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * 1:1 FC Mobile Draft Voucher Pass card artwork:
 * Deep emerald-emerald obsidian core, chamfered champagne gold ticket notches,
 * central FC hexagon crest, and stamped quantity ribbon.
 */
export const DraftVoucherCard: React.FC<DraftVoucherCardProps> = ({
  quantity,
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'sm'
      ? 'w-28 h-20'
      : size === 'lg'
      ? 'w-56 h-36'
      : 'w-40 h-28';

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${dims} ${className}`}>
      <svg
        viewBox="0 0 240 156"
        fill="none"
        className="w-full h-full drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
      >
        <defs>
          <linearGradient id="dvMainBg" x1="0" y1="0" x2="240" y2="156" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#032B23" />
            <stop offset="42%" stopColor="#096850" />
            <stop offset="76%" stopColor="#0E8B6A" />
            <stop offset="100%" stopColor="#043127" />
          </linearGradient>
          <linearGradient id="dvGoldRim" x1="12" y1="6" x2="228" y2="150" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF3C4" />
            <stop offset="35%" stopColor="#F5D27A" />
            <stop offset="70%" stopColor="#C99635" />
            <stop offset="100%" stopColor="#FFE69A" />
          </linearGradient>
          <linearGradient id="dvSheen" x1="40" y1="0" x2="180" y2="156" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="48%" stopColor="rgba(255,255,255,0.22)" />
            <stop offset="56%" stopColor="rgba(253,230,138,0.25)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>

        {/* Outer Ticket Shape with Serrated Side Notches */}
        <path
          d="M18 8H222L232 18V56C222 58 216 67 216 78C216 89 222 98 232 100V138L222 148H18L8 138V100C18 98 24 89 24 78C24 67 18 58 8 56V18L18 8Z"
          fill="url(#dvMainBg)"
          stroke="url(#dvGoldRim)"
          strokeWidth="4.5"
        />

        {/* Angled Holographic Foil Bands */}
        <polygon points="58,10 104,10 56,146 10,146" fill="url(#dvSheen)" />
        <polygon points="154,10 176,10 128,146 106,146" fill="rgba(29,245,156,0.12)" />

        {/* Ticket Perforation Dashed Inner Frame */}
        <path
          d="M28 18H212L220 26V52C211 56 206 66 206 78C206 90 211 100 220 104V130L212 138H28L20 130V104C29 100 34 90 34 78C34 66 29 56 20 52V26L28 18Z"
          stroke="rgba(245,210,122,0.52)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Left/Right Perforation Stub Bars */}
        <line x1="56" y1="24" x2="56" y2="132" stroke="rgba(245,210,122,0.32)" strokeWidth="1.5" strokeDasharray="3 4" />
        <line x1="184" y1="24" x2="184" y2="132" stroke="rgba(245,210,122,0.32)" strokeWidth="1.5" strokeDasharray="3 4" />

        {/* Central FC Diamond Crest */}
        <polygon
          points="120,30 156,50 156,92 120,112 84,92 84,50"
          fill="#03221A"
          stroke="url(#dvGoldRim)"
          strokeWidth="3.2"
        />
        <polygon
          points="120,37 149,54 149,88 120,105 91,88 91,54"
          fill="none"
          stroke="rgba(29,245,156,0.45)"
          strokeWidth="1.2"
        />
        <text
          x="120"
          y="78"
          textAnchor="middle"
          fill="#FFF4C2"
          fontSize="24"
          fontWeight="900"
          fontStyle="italic"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1"
        >
          FC
        </text>

        {/* Bottom Ribbon Stamp */}
        <rect x="64" y="114" width="112" height="19" rx="4" fill="#031D17" stroke="url(#dvGoldRim)" strokeWidth="1.4" />
        <text
          x="120"
          y="127"
          textAnchor="middle"
          fill="#FFE89E"
          fontSize="10.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="2"
        >
          DRAFT VOUCHER
        </text>
      </svg>

      {quantity !== undefined && (
        <span className="absolute -top-1.5 -right-1.5 px-2 py-0.5 rounded-md bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] text-[#1D1202] font-mono-tabular text-xs font-black shadow-lg border border-white/70 tabular-nums">
          ×{quantity}
        </span>
      )}
    </div>
  );
};
