import React, { useId } from 'react';
import { CardTier, PlayerProfile } from '../game/types';
import { ClubCrest, NationFlag } from './ClubFlags';

interface PlayerCardProps {
  player: PlayerProfile;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'ballondor' | 'laliga' | 'legends';
  rank?: number;
  slotOvrPenalty?: number;
  selected?: boolean;
  inLineup?: boolean;
  locked?: boolean;
  isNew?: boolean;
  duplicateGems?: number;
  onClick?: () => void;
}

interface CardTheme {
  frameUrl: string;
  inkPrimary: string;
  inkSecondary: string;
  dividerBg: string;
  textShadow: string;
  glow: string;
  darkSurface: boolean;
}

const CARD_THEMES: Record<CardTier | 'ballondor' | 'laliga' | 'legends', CardTheme> = {
  icon: {
    frameUrl: '/futnext/rarities/icon.png',
    inkPrimary: '#2F2311',
    inkSecondary: '#544020',
    dividerBg: 'rgba(84, 64, 32, 0.35)',
    textShadow: '0 1px 0 rgba(255, 255, 255, 0.55)',
    glow: 'drop-shadow-[0_12px_26px_rgba(245,210,122,0.34)]',
    darkSurface: false,
  },
  hero: {
    frameUrl: '/futnext/rarities/hero.png',
    inkPrimary: '#FFFFFF',
    inkSecondary: '#E9D5FF',
    dividerBg: 'rgba(240, 171, 252, 0.45)',
    textShadow: '0 1px 4px rgba(10, 4, 22, 0.92)',
    glow: 'drop-shadow-[0_12px_26px_rgba(255,77,141,0.34)]',
    darkSurface: true,
  },
  gold: {
    frameUrl: '/futnext/rarities/gold.png',
    inkPrimary: '#2A1F06',
    inkSecondary: '#47360D',
    dividerBg: 'rgba(71, 54, 13, 0.35)',
    textShadow: '0 1px 0 rgba(255, 245, 190, 0.45)',
    glow: 'drop-shadow-[0_10px_22px_rgba(231,200,91,0.24)]',
    darkSurface: false,
  },
  ballondor: {
    frameUrl: '/futnext/rarities/ballondor.png',
    inkPrimary: '#FFF7DC',
    inkSecondary: '#FDE68A',
    dividerBg: 'rgba(251, 191, 36, 0.45)',
    textShadow: '0 1px 5px rgba(0, 0, 0, 0.95)',
    glow: 'drop-shadow-[0_14px_30px_rgba(245,158,11,0.42)]',
    darkSurface: true,
  },
  laliga: {
    frameUrl: '/futnext/rarities/hero.png',
    inkPrimary: '#FFFFFF',
    inkSecondary: '#FECACA',
    dividerBg: 'rgba(255, 75, 68, 0.5)',
    textShadow: '0 1px 4px rgba(18, 4, 8, 0.94)',
    glow: 'drop-shadow-[0_14px_28px_rgba(255,75,68,0.42)]',
    darkSurface: true,
  },
  legends: {
    frameUrl: '/futnext/rarities/icon.png',
    inkPrimary: '#FFFBEB',
    inkSecondary: '#FDE68A',
    dividerBg: 'rgba(253, 230, 138, 0.52)',
    textShadow: '0 2px 6px rgba(0, 0, 0, 0.95)',
    glow: 'drop-shadow-[0_16px_34px_rgba(245,210,122,0.52)]',
    darkSurface: true,
  },
};

const RANK_BADGE_STYLES: Record<number, { bg: string; border: string; glow: string }> = {
  1: { bg: 'from-[#34D399] to-[#059669]', border: '#A7F3D0', glow: 'rgba(16,185,129,0.75)' },
  2: { bg: 'from-[#60A5FA] to-[#1D4ED8]', border: '#BFDBFE', glow: 'rgba(59,130,246,0.75)' },
  3: { bg: 'from-[#C084FC] to-[#7E22CE]', border: '#E9D5FF', glow: 'rgba(168,85,247,0.75)' },
  4: { bg: 'from-[#F87171] to-[#B91C1C]', border: '#FECACA', glow: 'rgba(239,68,68,0.75)' },
  5: { bg: 'from-[#FDE047] via-[#F59E0B] to-[#D97706]', border: '#FEF08A', glow: 'rgba(245,158,11,0.85)' },
};

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  size = 'md',
  variant = 'default',
  rank = 0,
  slotOvrPenalty = 0,
  selected = false,
  inLineup = false,
  locked = false,
  isNew = false,
  duplicateGems = 0,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgError, setImgError] = React.useState(false);
  const themeKey: CardTier | 'ballondor' | 'laliga' | 'legends' =
    variant !== 'default'
      ? variant
      : player.cardVariant && player.cardVariant !== 'default'
      ? player.cardVariant
      : player.tier;
  const theme = CARD_THEMES[themeKey];
  const clampedRank = Math.max(0, Math.min(5, Math.floor(rank)));
  const statBoost = clampedRank * 2;
  const rankedOvr = player.ovr + clampedRank;
  const effectiveOvr = Math.max(40, rankedOvr + slotOvrPenalty);
  const effectivePace = Math.min(99, player.stats.pace + statBoost);
  const effectiveShoot = Math.min(99, player.stats.shooting + statBoost);
  const effectivePass = Math.min(99, player.stats.passing + statBoost);
  const effectiveDrib = Math.min(99, player.stats.dribbling + statBoost);
  const effectivePhys = Math.min(99, player.stats.physical + statBoost);

  const widthClass =
    size === 'lg'
      ? 'w-[228px] sm:w-[260px] aspect-[18/25]'
      : size === 'sm'
      ? 'w-full max-w-[182px] mx-auto aspect-[18/25]'
      : 'w-full max-w-[218px] mx-auto aspect-[18/25]';

  const isSmall = size === 'sm';
  const showPhoto = Boolean(player.photoUrl) && !imgError;
  const baseGkStat = Math.round((effectiveOvr + 68) / 2);

  const statCols: [string, number][] =
    player.position === 'GK'
      ? [
          ['DIV', Math.min(99, baseGkStat + 1)],
          ['HAN', effectivePass],
          ['KIC', Math.min(99, effectiveShoot + 6)],
          ['REF', Math.min(99, baseGkStat + 2)],
          ['SPD', effectivePace],
          ['POS', effectivePhys],
        ]
      : [
          ['PAC', effectivePace],
          ['SHO', effectiveShoot],
          ['PAS', effectivePass],
          ['DRI', effectiveDrib],
          ['DEF', Math.min(99, Math.max(42, Math.round(effectivePhys * 0.85)))],
          ['PHY', effectivePhys],
        ];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick || locked}
      style={{ containerType: 'inline-size' }}
      className={`group relative block text-left select-none transition-transform duration-200 ${widthClass} ${
        onClick && !locked ? 'hover:-translate-y-1 cursor-pointer' : ''
      } ${locked ? 'opacity-45 grayscale cursor-not-allowed' : isSmall ? '' : theme.glow} ${
        selected ? 'scale-[1.03]' : ''
      }`}
    >
      {/* Floating top status indicators outside card shell */}
      {(inLineup || isNew || duplicateGems > 0 || player.promoLabel || slotOvrPenalty < 0) && (
        <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 whitespace-nowrap">
          {slotOvrPenalty < 0 && (
            <span
              className={`px-1.5 py-0.5 rounded text-[8.5px] font-mono-tabular font-black uppercase tracking-wider shadow-md ${
                slotOvrPenalty <= -5
                  ? 'bg-rose-500 text-white'
                  : 'bg-amber-400 text-[#07090E]'
              }`}
            >
              {slotOvrPenalty} OVR
            </span>
          )}
          {player.promoLabel && (
            <span
              className={`px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase tracking-wider shadow-md ${
                player.cardVariant === 'ballondor'
                  ? 'bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] text-[#1A1102]'
                  : player.cardVariant === 'legends'
                  ? 'bg-gradient-to-r from-[#FEF08A] via-[#F59E0B] to-[#10B981] text-[#09120E]'
                  : 'bg-gradient-to-r from-[#FF4B44] to-[#E11D48] text-white'
              }`}
            >
              {player.promoLabel}
            </span>
          )}
          {inLineup && (
            <span className="px-2 py-0.5 rounded bg-[#38BDF8] text-[#07090E] text-[9px] font-extrabold uppercase tracking-wider shadow-md">
              IN XI
            </span>
          )}
          {isNew && (
            <span className="px-2 py-0.5 rounded bg-emerald-400 text-[#07090E] text-[9px] font-extrabold uppercase tracking-wider shadow-md">
              NEW
            </span>
          )}
          {duplicateGems > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#07090E] text-[9px] font-extrabold uppercase tracking-wider shadow-md">
              +{duplicateGems} GEMS
            </span>
          )}
        </div>
      )}

      {/* Selected Outer Highlight Ring */}
      {selected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[3px] rounded-xl ring-2 ring-[#C8FF29] shadow-[0_0_20px_rgba(200,255,41,0.55)] z-30"
        />
      )}

      {/* OFFICIAL FUTNEXT / EA FC 27 LAYERED CARD SHELL (576 x 800 = 18:25) */}
      <div className="relative w-full h-full">
        {/* Layer 1: Authentic FUTNext Card Background OR Upgraded Legends Icon Crest */}
        {themeKey === 'legends' ? (
          <svg
            viewBox="0 0 576 800"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full select-none"
          >
            <defs>
              <linearGradient id={`leg-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1B192E" />
                <stop offset="45%" stopColor="#0E1324" />
                <stop offset="100%" stopColor="#1E170A" />
              </linearGradient>
              <radialGradient id={`leg-aura-${uid}`} cx="56%" cy="38%" r="50%">
                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.42" />
                <stop offset="45%" stopColor="#10B981" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#090D16" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`leg-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF7D6" />
                <stop offset="30%" stopColor="#F5D27A" />
                <stop offset="65%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#FEF08A" />
              </linearGradient>
              <linearGradient id={`leg-bar-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(245,210,122,0)" />
                <stop offset="50%" stopColor="rgba(245,210,122,0.85)" />
                <stop offset="100%" stopColor="rgba(245,210,122,0)" />
              </linearGradient>
            </defs>
            {/* Outer gilded shield silhouette matching 18:25 EA FC frame */}
            <path
              d="M46,108 L138,54 L288,26 L438,54 L530,108 L516,584 C512,670 398,742 288,778 C178,742 64,670 60,584 Z"
              fill={`url(#leg-bg-${uid})`}
              stroke={`url(#leg-gold-${uid})`}
              strokeWidth="14"
            />
            <path
              d="M66,120 L148,72 L288,46 L428,72 L510,120 L498,578 C494,654 390,720 288,754 C186,720 82,654 78,578 Z"
              fill={`url(#leg-aura-${uid})`}
              stroke="rgba(254,240,138,0.45)"
              strokeWidth="3"
            />
            {/* Architectural starburst & diagonal facets */}
            <polygon points="288,48 332,340 288,415 244,340" fill="rgba(253,230,138,0.08)" />
            <polygon points="94,140 288,330 96,490" fill="rgba(16,185,129,0.08)" />
            <polygon points="482,140 288,330 480,490" fill="rgba(245,158,11,0.08)" />
            {/* Crown apex diamond & nameplate sheen */}
            <polygon
              points="288,52 308,76 288,100 268,76"
              fill={`url(#leg-gold-${uid})`}
              opacity="0.92"
            />
            <rect x="64" y="505" width="448" height="72" rx="8" fill="rgba(8,12,24,0.72)" />
            <rect x="64" y="505" width="448" height="3" fill={`url(#leg-bar-${uid})`} />
            <rect x="64" y="575" width="448" height="3" fill={`url(#leg-bar-${uid})`} />
          </svg>
        ) : (
          <img
            src={theme.frameUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`pointer-events-none absolute inset-0 w-full h-full object-contain select-none ${
              themeKey === 'laliga' ? 'hue-rotate-[-16deg] saturate-125' : ''
            }`}
          />
        )}

        {/* Layer 2: Upper-Left OVR + POS + Nation Flag + Club Crest */}
        <div
          className="pointer-events-none absolute z-20 flex flex-col items-center"
          style={{
            left: '12%',
            top: '15.2%',
            width: '23.5%',
            textShadow: theme.textShadow,
          }}
        >
          <span
            style={{
              color:
                slotOvrPenalty <= -5
                  ? '#FB7185'
                  : slotOvrPenalty < 0
                  ? '#F59E0B'
                  : clampedRank > 0
                  ? '#10B981'
                  : theme.inkPrimary,
            }}
            className="font-display font-black uppercase leading-[0.82] tabular-nums tracking-tight text-[15.2cqw]"
          >
            {effectiveOvr}
          </span>
          <span
            style={{ color: theme.inkSecondary }}
            className="font-display font-extrabold uppercase leading-none tracking-[0.04em] text-[7.2cqw] mt-[0.8cqw]"
          >
            {player.position}
          </span>

          <div
            style={{ backgroundColor: theme.dividerBg }}
            className="w-[12.5cqw] h-[0.45cqw] my-[1.8cqw]"
          />

          <div className="w-[12.5cqw] h-[8.3cqw] shadow-sm">
            <NationFlag nationality={player.nationality} size="fill" />
          </div>

          <div className="w-[12.5cqw] h-[13.5cqw] mt-[1.5cqw]">
            <ClubCrest
              clubName={player.clubName}
              tier={player.tier}
              size="fill"
            />
          </div>
        </div>

        {/* Layer 3: Centered/Right Waist-Up Transparent EA/FUTNext Player Cutout */}
        <div
          className="pointer-events-none absolute z-10 overflow-hidden flex items-end justify-center"
          style={{
            left: '28%',
            right: '11%',
            top: '16%',
            height: '48.2%',
          }}
        >
          {showPhoto ? (
            <img
              src={player.photoUrl}
              alt={player.name}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              style={{
                maskImage: 'linear-gradient(to bottom, black 82%, transparent 99%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 99%)',
              }}
              className="w-full h-full object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
            />
          ) : (
            <svg
              viewBox="0 0 140 165"
              aria-label={player.name}
              className="w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
            >
              <defs>
                <linearGradient id={`kit-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={player.appearance.jerseyPrimary} />
                  <stop offset="100%" stopColor={player.appearance.jerseySecondary} />
                </linearGradient>
              </defs>
              <path
                d="M18,165 L24,116 Q32,96 54,92 L86,92 Q108,96 116,116 L122,165 Z"
                fill={`url(#kit-${uid})`}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.8"
              />
              <rect x="60" y="75" width="20" height="20" rx="7" fill={player.appearance.skinHex} />
              <ellipse cx="70" cy="54" rx="21" ry="25" fill={player.appearance.skinHex} />
              <path
                d="M49,49 Q49,24 70,23 Q91,24 91,49 Q84,34 70,34 Q56,34 49,49 Z"
                fill={player.appearance.hairHex}
              />
            </svg>
          )}
        </div>

        {/* Layer 4: Player Surname Nameplate Across Horizontal Bar */}
        <div
          className="pointer-events-none absolute z-20 flex flex-col items-center justify-center"
          style={{
            left: '12%',
            right: '12%',
            top: '65.2%',
            textShadow: theme.textShadow,
          }}
        >
          <div
            style={{ color: theme.inkPrimary }}
            className="w-full font-display font-black uppercase tracking-[0.025em] text-center truncate leading-none text-[9.2cqw]"
          >
            {player.shirtName}
          </div>
          <div
            style={{ backgroundColor: theme.dividerBg }}
            className="w-[82%] h-[0.4cqw] mt-[1.8cqw]"
          />
        </div>

        {/* Layer 5: Authentic 6-Column EA FC / FUTNext Stats Footer */}
        <div
          className="pointer-events-none absolute z-20 grid grid-cols-6 items-center text-center"
          style={{
            left: '11.5%',
            right: '11.5%',
            top: '76.2%',
            textShadow: theme.textShadow,
          }}
        >
          {statCols.map(([label, val]) => (
            <div key={label} className="flex flex-col items-center leading-none">
              <span
                style={{ color: theme.inkSecondary }}
                className="font-mono-tabular font-extrabold uppercase tracking-tight text-[4.5cqw] leading-none"
              >
                {label}
              </span>
              <span
                style={{ color: theme.inkPrimary }}
                className="font-display font-black tabular-nums text-[7.3cqw] leading-[0.95] mt-[0.5cqw]"
              >
                {val}
              </span>
            </div>
          ))}
        </div>
        {/* FC Mobile Hexagonal Rank Diamond Badge (Ranks 1-5) */}
        {clampedRank > 0 && RANK_BADGE_STYLES[clampedRank] && (
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[2.2%] z-30 flex items-center justify-center"
            style={{
              width: '14cqw',
              height: '15.5cqw',
              filter: `drop-shadow(0 0 6px ${RANK_BADGE_STYLES[clampedRank].glow})`,
            }}
          >
            <div
              style={{
                clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                backgroundColor: RANK_BADGE_STYLES[clampedRank].border,
              }}
              className="w-full h-full p-[0.9cqw] flex items-center justify-center"
            >
              <div
                style={{
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                }}
                className={`w-full h-full bg-gradient-to-b ${RANK_BADGE_STYLES[clampedRank].bg} flex items-center justify-center`}
              >
                <span className="font-display font-black text-white leading-none text-[7.5cqw] drop-shadow">
                  {clampedRank}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </button>
  );
};
