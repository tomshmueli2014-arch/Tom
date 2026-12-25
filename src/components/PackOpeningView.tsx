import React, { useEffect, useMemo, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  Award,
  Clock,
  Coins,
  Gem,
  Home,
  Info,
  Search,
  ShoppingCart,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BALLONDOR_DRAFT_10_COST_GEMS,
  BALLONDOR_DRAFT_COST_GEMS,
  HERO_DROP_RATE,
  ICON_DROP_RATE,
  LALIGA_A_DROP_RATE,
  LALIGA_B_DROP_RATE,
  PACK_10_COST_GEMS,
  PACK_COST_GEMS,
  WIN_REWARD_GEMS,
} from '../game/clubStore';
import { getActiveLiveEventId } from '../game/laLigaEvent';
import { PACK_POOL_IDS, PLAYERS } from '../game/legends';
import { CardTier, PackedCardResult } from '../game/types';
import { getWalkoutVideoUrlForTier } from '../game/walkoutVideoStore';
import { ClubCrest, NationFlag } from './ClubFlags';
import { DraftVoucherCard, DraftVoucherIcon } from './DraftVoucherBadge';
import { PlayerCard } from './PlayerCard';

export type PackStoreMode = 'ultimate' | 'laliga' | 'legends';

export interface PackOpeningViewProps {
  gems: number;
  shards: number;
  draftVouchers?: number;
  poolBPity: number;
  poolAPity: number;
  packsOpened: number;
  initialMode?: PackStoreMode;
  onOpenDraft: (
    count: 1 | 10,
    mode: PackStoreMode,
    useVouchers?: boolean,
  ) => PackedCardResult[] | null;
  onPlayPackRevealAudio: (tier: CardTier) => void;
  onPlayPackLaserSweep?: () => void;
  onPlayPackPyroBlast?: () => void;
  onPlayPackWalkoutExplosion?: () => void;
  onGoToClub: () => void;
  onOpenSignings: () => void;
  onOpenStore?: () => void;
  onAutoBuildSquad: () => void;
  onBackToPlay: () => void;
  onOpenLaLigaEvent?: () => void;
}

type WalkoutAnimStage =
  | 'tunnel_charge'
  | 'tunnel_burst'
  | 'tease_nation'
  | 'tease_pos'
  | 'tease_club'
  | 'walkout';

type RevealStage = 'store' | WalkoutAnimStage | 'summary';

const CONFETTI_PIECES = Array.from({ length: 30 }).map((_, i) => ({
  id: i,
  x: 2 + ((i * 3.1) % 96),
  delay: (i * 0.06) % 1.8,
  duration: 2.0 + (i % 4) * 0.4,
  rot: (i * 68) % 360,
  color: ['#F5D27A', '#00E072', '#FFFFFF', '#38BDF8', '#FF4D8D', '#FFE28A', '#FFAA00'][i % 7],
  width: 6 + (i % 3) * 3,
  height: 10 + (i % 4) * 4,
}));

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PackOpeningView: React.FC<PackOpeningViewProps> = ({
  gems,
  shards,
  draftVouchers = 0,
  poolBPity,
  poolAPity,
  packsOpened,
  initialMode = 'ultimate',
  onOpenDraft,
  onPlayPackRevealAudio,
  onPlayPackLaserSweep,
  onPlayPackPyroBlast,
  onPlayPackWalkoutExplosion,
  onGoToClub,
  onOpenSignings,
  onOpenStore,
  onAutoBuildSquad,
  onBackToPlay,
  onOpenLaLigaEvent,
}) => {
  const [storeMode, setStoreMode] = useState<PackStoreMode>(initialMode);
  const [stage, setStage] = useState<RevealStage>('store');
  const [packedCards, setPackedCards] = useState<PackedCardResult[]>([]);
  const [lastDraftCount, setLastDraftCount] = useState<1 | 10>(1);
  const [strobeKey, setStrobeKey] = useState(0);
  const [showMoreModal, setShowMoreModal] = useState(false);
  const [confirmGemDraft, setConfirmGemDraft] = useState<{
    count: 1 | 10;
    gemCost: number;
  } | null>(null);
  const [countdownSec, setCountdownSec] = useState(35 * 3600 + 28 * 60 + 13);
  const [videoMuted, setVideoMuted] = useState(false);
  const timelineRafRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const liveEventId = getActiveLiveEventId();

  useEffect(() => {
    setStoreMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 36 * 3600));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const stopTimeline = () => {
    if (timelineRafRef.current) {
      cancelAnimationFrame(timelineRafRef.current);
      timelineRafRef.current = 0;
    }
  };

  useEffect(() => {
    return () => stopTimeline();
  }, []);

  const isLaLiga = storeMode === 'laliga';
  const isLegends = storeMode === 'legends';
  const isEventDraft = isLaLiga || isLegends;
  const cost1 = isEventDraft ? BALLONDOR_DRAFT_COST_GEMS : PACK_COST_GEMS;
  const cost10 = isEventDraft ? BALLONDOR_DRAFT_10_COST_GEMS : PACK_10_COST_GEMS;
  const hasVoucher1 = draftVouchers >= 1;
  const hasVoucher10 = draftVouchers >= 10;
  const canAfford1 = hasVoucher1 || gems >= cost1;
  const canAfford10 = hasVoucher10 || gems >= cost10;
  const heroCard = packedCards[0] ?? null;

  const showcasePlayers = useMemo(() => {
    const ids = isLegends
      ? ['henry_legends', 'maldini_legends', 'messi_legends', 'ronaldo_legends']
      : isLaLiga
      ? ['mbappe_laliga', 'vinicius_laliga', 'bellingham_laliga', 'yamal_laliga']
      : ['ronaldo_bdor', 'messi_bdor', 'pele', 'maradona'];
    return ids.map((id) => PLAYERS[id]).filter(Boolean);
  }, [isLaLiga, isLegends]);

  // Sync reveal beats directly to the official FC Mobile Ballon d'Or clip (11.35s video + final hold)
  useEffect(() => {
    if (stage === 'store' || stage === 'summary' || !heroCard) return;

    let elapsedHold = 0;
    let lastNow = performance.now();
    let firedBurst = false;
    let firedNation = false;
    let firedPos = false;
    let firedClub = false;
    let firedWalkout = false;
    let walkoutStartedAt = 0;
    const topTier = heroCard.tier;

    const vid = videoRef.current;
    if (vid) {
      vid.currentTime = 0;
      vid.muted = videoMuted;
      vid.play().catch(() => {
        if (videoRef.current) {
          videoRef.current.muted = true;
          setVideoMuted(true);
          videoRef.current.play().catch(() => {});
        }
      });
    }

    const step = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        timelineRafRef.current = 0;
        return;
      }
      const dt = Math.min(0.15, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      elapsedHold += dt;

      const v = videoRef.current;
      const t = v && !v.paused && v.currentTime > 0 ? v.currentTime : elapsedHold;

      if (!firedBurst && t >= 1.85) {
        firedBurst = true;
        setStage('tunnel_burst');
        setStrobeKey((k) => k + 1);
      } else if (!firedNation && t >= 4.25) {
        firedNation = true;
        setStage('tease_nation');
        setStrobeKey((k) => k + 1);
        onPlayPackPyroBlast?.();
      } else if (!firedPos && t >= 6.10) {
        firedPos = true;
        setStage('tease_pos');
        setStrobeKey((k) => k + 1);
        onPlayPackLaserSweep?.();
      } else if (!firedClub && t >= 7.35) {
        firedClub = true;
        setStage('tease_club');
        setStrobeKey((k) => k + 1);
        onPlayPackPyroBlast?.();
      } else if (!firedWalkout && (t >= 10.30 || (v && v.ended))) {
        firedWalkout = true;
        walkoutStartedAt = elapsedHold;
        setStage('walkout');
        setStrobeKey((k) => k + 1);
        onPlayPackWalkoutExplosion?.();
        onPlayPackRevealAudio(topTier);
      } else if (firedWalkout && elapsedHold - walkoutStartedAt >= 5.2) {
        setStage('summary');
        return;
      }

      timelineRafRef.current = requestAnimationFrame(step);
    };

    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        videoRef.current?.pause();
        stopTimeline();
      } else {
        lastNow = performance.now();
        if (!timelineRafRef.current) {
          timelineRafRef.current = requestAnimationFrame(step);
        }
      }
    };
    const onPageHide = () => {
      videoRef.current?.pause();
      stopTimeline();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    timelineRafRef.current = requestAnimationFrame(step);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      stopTimeline();
    };
  }, [heroCard]);

  const startOpening = (count: 1 | 10, useVouchers = false) => {
    const cards = onOpenDraft(count, storeMode, useVouchers);
    if (!cards || cards.length === 0) return;
    stopTimeline();
    setConfirmGemDraft(null);
    setLastDraftCount(count);
    setPackedCards(cards);
    setStage('tunnel_charge');
    setStrobeKey((k) => k + 1);
    onPlayPackLaserSweep?.();
  };

  const handleRequestDraft = (count: 1 | 10) => {
    const hasEnoughVouchers = draftVouchers >= count;
    if (hasEnoughVouchers) {
      // Has Draft Voucher -> start immediately without confirmation!
      startOpening(count, true);
      return;
    }
    const gemCost = count === 10 ? cost10 : cost1;
    setConfirmGemDraft({ count, gemCost });
  };

  const skipToSummary = () => {
    stopTimeline();
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setStage('summary');
  };

  const isATier = heroCard?.tier === 'icon';
  const isBTier = heroCard?.tier === 'hero';
  const walkoutVideoSrc = heroCard
    ? getWalkoutVideoUrlForTier(heroCard.tier)
    : getWalkoutVideoUrlForTier('gold');
  const tierTheme = isATier
    ? {
        flare: 'from-[#FFE28A]/70 via-[#F5D27A]/35 to-transparent',
        ring: 'border-[#F5D27A]',
        text: 'text-[#FFE28A]',
        accent: '#F5D27A',
        glow: 'rgba(245,210,122,0.75)',
        bookTitle: isLegends
          ? 'LEGENDS · PES 3D ICON GOLD'
          : isLaLiga
          ? 'LA LIGA · POOL A GOLD'
          : 'GOLDEN SHINE · POOL A ICON',
      }
    : isBTier
    ? {
        flare: 'from-[#FF3B5C]/70 via-[#DC2626]/35 to-transparent',
        ring: 'border-[#FF3B5C]',
        text: 'text-[#FF6B81]',
        accent: '#FF3B5C',
        glow: 'rgba(255,59,92,0.68)',
        bookTitle: isLegends
          ? 'LEGENDS · POOL B ICON'
          : isLaLiga
          ? 'LA LIGA · POOL B RED'
          : 'CRIMSON SHINE · POOL B HERO',
      }
    : {
        flare: 'from-[#FFFFFF]/55 via-[#CBD5E1]/25 to-transparent',
        ring: 'border-[#E2E8F0]',
        text: 'text-[#F8FAFC]',
        accent: '#E2E8F0',
        glow: 'rgba(226,232,240,0.55)',
        bookTitle: 'SILVER SHINE · DRAFT SIGNING',
      };

  return (
    <div
      data-walkout-stage={stage}
      className="pointer-events-auto flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {/* =================================================================== */}
      {/* DRAFT STORE SCREEN (Matched to Left Reference Image)                 */}
      {/* =================================================================== */}
      {stage === 'store' && (
        <div
          className="relative flex-1 min-h-0 rounded-2xl overflow-hidden flex flex-col justify-between p-4 sm:p-5 lg:p-6 shadow-2xl border border-white/20"
          style={{
            background: isLegends
              ? 'linear-gradient(112deg, #1E1306 0%, #52340B 48%, #B45309 100%)'
              : isLaLiga
              ? 'linear-gradient(112deg, #991B1B 0%, #DC2626 42%, #F59E0B 100%)'
              : 'linear-gradient(112deg, #D8006C 0%, #E11D48 48%, #F97316 100%)',
          }}
        >
          {/* Subtle Geometric Facet Sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20 bg-[linear-gradient(125deg,rgba(255,255,255,0.22)_0%,transparent_36%,rgba(0,0,0,0.28)_36%,transparent_64%,rgba(255,255,255,0.14)_64%)]"
          />

          {/* TOP HEADER: Draft Title + Countdown + Currency Pills + Shortcuts */}
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.35)]">
                  {isLegends
                    ? 'LEGENDS ICONS DRAFT'
                    : isLaLiga
                    ? 'LA LIGA DRAFT'
                    : "BALLON D'OR DRAFT"}
                </h1>
                <button
                  type="button"
                  onClick={() => setShowMoreModal(true)}
                  aria-label="Draft Pool Info"
                  className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 border border-white/50 flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs sm:text-sm font-mono-tabular font-bold text-white/95">
                <Clock className="w-3.5 h-3.5 text-white/85" />
                <span>Ends in:</span>
                <span className="text-[#BAE6FD] font-black tabular-nums">
                  {formatCountdown(countdownSec)}
                </span>
              </div>
            </div>

            {/* Right: Mode Toggle + Draft Vouchers + Shards/Gems/Nav Icons */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Event Toggle */}
              <div className="inline-flex items-center p-0.5 rounded-full bg-black/40 border border-white/20">
                <button
                  type="button"
                  onClick={() => setStoreMode('legends')}
                  className={`px-3 py-1 rounded-full font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    isLegends
                      ? 'bg-[#F5D27A] text-[#1C1202]'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  Legends
                </button>
                <button
                  type="button"
                  onClick={() => setStoreMode('laliga')}
                  className={`px-3 py-1 rounded-full font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                    isLaLiga
                      ? 'bg-[#FF4B44] text-white'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  LA LIGA
                </button>
                <button
                  type="button"
                  onClick={() => setStoreMode('ultimate')}
                  className={`px-3 py-1 rounded-full font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    storeMode === 'ultimate'
                      ? 'bg-white text-[#9D004C]'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  B. d&apos;Or
                </button>
              </div>

              {/* Draft Vouchers */}
              <button
                type="button"
                onClick={onOpenStore}
                title="Draft Vouchers · Buy in Store"
                className="px-2.5 py-1 bg-[#081A18] border border-[#1DF59C]/55 hover:border-[#1DF59C] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <DraftVoucherIcon className="w-5 h-3.5 shrink-0" />
                <span className="font-mono-tabular text-xs font-black text-[#1DF59C] tabular-nums">
                  {draftVouchers}
                </span>
              </button>

              {/* Gems */}
              <div className="px-2.5 py-1 bg-[#050B10]/85 border border-rose-400/45 flex items-center gap-1.5 whitespace-nowrap">
                <Gem className="w-3.5 h-3.5 text-[#F43F5E]" />
                <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
                  {gems.toLocaleString()}
                </span>
              </div>

              {/* Shards */}
              <button
                type="button"
                onClick={onOpenSignings}
                title="Open Star Signings"
                className="px-2.5 py-1 bg-[#050B10]/85 border border-[#38BDF8]/50 hover:border-[#38BDF8] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span className="font-mono-tabular text-xs font-black text-[#7DD3FC] tabular-nums">
                  {shards.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToClub}
                title="My Club"
                className="w-8 h-8 bg-[#0C1923] hover:bg-[#132939] border border-white/15 hover:border-[#1DF59C]/55 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <Users className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onBackToPlay}
                title="Home"
                className="w-8 h-8 bg-[#0C1923] hover:bg-[#132939] border border-white/15 hover:border-white/40 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CENTER 4-COLUMN DIAGONAL SHOWCASE BANNER */}
          <div className="relative z-10 my-2 flex-1 min-h-[13.5rem] max-h-[45dvh] border border-white/18 bg-[#050B10] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.68)] grid grid-cols-2 lg:grid-cols-4">
            {showcasePlayers.map((player, idx) => (
              <div
                key={player.id}
                className="relative overflow-hidden border-r border-white/15 last:border-r-0 flex flex-col justify-end p-2.5 sm:p-3 group"
                style={{
                  background:
                    idx === 0
                      ? 'linear-gradient(150deg, #161C30 0%, #261428 60%, #431826 100%)'
                      : idx === 1
                      ? 'linear-gradient(150deg, #101A2C 0%, #162238 60%, #301624 100%)'
                      : idx === 2
                      ? 'linear-gradient(150deg, #181326 0%, #2A162B 60%, #3D1A1C 100%)'
                      : 'linear-gradient(150deg, #121824 0%, #241928 60%, #3B1C14 100%)',
                }}
              >
                {/* Crisp Slanted Diagonal Light Slash Behind Player */}
                <div
                  aria-hidden="true"
                  style={{ clipPath: 'polygon(64% 0%, 100% 0%, 46% 100%, 10% 100%)' }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 via-white/4 to-transparent"
                />
                <div
                  aria-hidden="true"
                  style={{ clipPath: 'polygon(94% 0%, 96.5% 0%, 42.5% 100%, 40% 100%)' }}
                  className="pointer-events-none absolute inset-0 bg-[#FDE68A]/35"
                />

                {/* Clean Softly Vignetted Hero Portrait Cutout in Isolated Base Layer */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden flex items-end justify-end">
                  <img
                    src={player.photoUrl}
                    alt={player.name}
                    className="h-[88%] w-[82%] object-contain object-bottom drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090C14]/85 via-transparent to-transparent" />
                </div>

                {/* Diagonal Rotated Surname Unclipped Along Lower Slant */}
                <div
                  aria-hidden="true"
                  style={{ transform: 'rotate(-70deg)' }}
                  className="pointer-events-none absolute z-10 right-3.5 bottom-[5.5rem] origin-bottom-right font-display text-sm sm:text-base font-black uppercase tracking-wider text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] whitespace-nowrap"
                >
                  {player.shirtName}
                </div>

                {/* Compact Lower-Left Shield Card */}
                <div className="relative z-20 isolate w-[98px] sm:w-[118px]">
                  <PlayerCard
                    player={player}
                    size="sm"
                    variant={player.cardVariant ?? 'default'}
                  />
                </div>
              </div>
            ))}

            {/* Bottom-Right MORE Action Button */}
            <button
              type="button"
              onClick={() => setShowMoreModal(true)}
              className="absolute bottom-2.5 right-2.5 z-20 px-3 py-1 rounded bg-black/85 hover:bg-black border border-white/45 text-white font-display text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <Search className="w-3.5 h-3.5" />
              MORE
            </button>
          </div>

          {/* BOTTOM ACTION BAR: Left Round Buttons (SIGNINGS | STORE) + Right Pool Guarantees + 1/10 DRAFTS */}
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 pt-1">
            {/* Bottom-Left Circular Action Buttons */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onOpenSignings}
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#131822]/90 group-hover:bg-white group-hover:text-[#0B0F17] border-2 border-white/55 flex items-center justify-center text-white shadow-lg transition-colors">
                  <ArrowLeftRight className="w-5 h-5" />
                </span>
                <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white drop-shadow">
                  SIGNINGS
                </span>
              </button>

              {onOpenStore && (
                <button
                  type="button"
                  onClick={onOpenStore}
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full bg-[#06382B] group-hover:bg-[#10B981] border-2 border-[#10B981] flex items-center justify-center text-white shadow-lg transition-colors">
                    <ShoppingCart className="w-5 h-5" />
                  </span>
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#A7F3D0] drop-shadow">
                    BUY VOUCHERS
                  </span>
                </button>
              )}

              {onOpenLaLigaEvent && (
                <button
                  type="button"
                  onClick={onOpenLaLigaEvent}
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full bg-[#FF4B44] group-hover:brightness-110 border-2 border-white flex items-center justify-center text-white shadow-lg transition-all">
                    <Trophy className="w-5 h-5" />
                  </span>
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FECACA] drop-shadow">
                    {liveEventId === 'legends' ? 'LEGENDS TOUR' : 'LIVE EVENT'}
                  </span>
                </button>
              )}
            </div>

            {/* Bottom-Right Guarantee Trackers + 1 DRAFT / 10 DRAFTS Voucher/Gem Buttons */}
            <div className="flex flex-col items-end gap-2 ml-auto">
              {/* Guarantee Trackers */}
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-2 text-xs font-bold text-white drop-shadow">
                  <span className="px-2.5 py-0.5 rounded bg-gradient-to-r from-[#9333EA] to-[#C026D3] font-display font-black uppercase tracking-wider text-white shadow">
                    POOL B
                  </span>
                  <span className="text-white/95">or Higher Guaranteed in:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-black/75 border border-white/25 font-mono-tabular font-black text-[#FDE047] tabular-nums">
                    {poolBPity} {poolBPity === 1 ? 'Draft' : 'Drafts'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold text-white drop-shadow">
                  <span className="px-2.5 py-0.5 rounded bg-gradient-to-r from-[#EA580C] to-[#F59E0B] font-display font-black uppercase tracking-wider text-white shadow">
                    POOL A
                  </span>
                  <span className="text-white/95">Guaranteed in:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-black/75 border border-white/25 font-mono-tabular font-black text-[#FDE047] tabular-nums">
                    {poolAPity} {poolAPity === 1 ? 'Draft' : 'Drafts'}
                  </span>
                </div>
              </div>

              {/* 1 DRAFT & 10 DRAFTS Buttons: Voucher First -> Instant Start, Else Gem Confirmation Prompt */}
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRequestDraft(1)}
                  className={`min-h-[46px] px-5 py-2 rounded-full border-2 font-display text-lg font-black uppercase tracking-wider flex items-center gap-3 shadow-xl transition-all cursor-pointer ${
                    hasVoucher1
                      ? 'bg-gradient-to-r from-[#065F46] via-[#059669] to-[#10B981] border-[#F5D27A] text-white hover:brightness-110'
                      : canAfford1
                      ? 'bg-gradient-to-r from-[#FEF9C3] via-[#FDE68A] to-[#D4B465] border-white text-[#1C1404] hover:brightness-105'
                      : 'bg-black/65 border-white/25 text-white/75 hover:border-white/45'
                  }`}
                >
                  <span>1 DRAFT</span>
                  <span className="h-5 w-[1px] bg-current opacity-30" />
                  {hasVoucher1 ? (
                    <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-black text-[#FFF1B8]">
                      <DraftVoucherIcon className="w-6 h-4" />
                      1 VOUCHER
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 font-mono-tabular text-sm font-black">
                      <Gem className="w-4 h-4 text-[#E11D48]" />
                      {cost1.toLocaleString()}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleRequestDraft(10)}
                  className={`min-h-[46px] px-5 py-2 rounded-full border-2 font-display text-lg font-black uppercase tracking-wider flex items-center gap-3 shadow-xl transition-all cursor-pointer ${
                    hasVoucher10
                      ? 'bg-gradient-to-r from-[#065F46] via-[#059669] to-[#10B981] border-[#F5D27A] text-white hover:brightness-110'
                      : canAfford10
                      ? 'bg-gradient-to-r from-[#FEF9C3] via-[#FDE68A] to-[#D4B465] border-white text-[#1C1404] hover:brightness-105'
                      : 'bg-black/65 border-white/25 text-white/75 hover:border-white/45'
                  }`}
                >
                  <span>10 DRAFTS</span>
                  <span className="h-5 w-[1px] bg-current opacity-30" />
                  {hasVoucher10 ? (
                    <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-black text-[#FFF1B8]">
                      <DraftVoucherIcon className="w-6 h-4" />
                      10 VOUCHERS
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 font-mono-tabular text-sm font-black">
                      <Gem className="w-4 h-4 text-[#E11D48]" />
                      {cost10.toLocaleString()}
                    </span>
                  )}
                </button>

                {!canAfford1 && (
                  <button
                    type="button"
                    onClick={
                      isLaLiga && onOpenLaLigaEvent ? onOpenLaLigaEvent : onBackToPlay
                    }
                    className="min-h-[46px] px-4 py-2 rounded-full bg-[#00E072] hover:brightness-110 text-[#05120B] font-display text-base font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
                  >
                    <Trophy className="w-4 h-4" />
                    {isLaLiga ? 'Play Event' : `Win +${WIN_REWARD_GEMS.toLocaleString()}`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* OFFICIAL FC MOBILE BALLON D'OR VIDEO WALKOUT + DYNAMIC OVERLAYS     */}
      {/* =================================================================== */}
      {stage !== 'store' && stage !== 'summary' && heroCard && (
        <div className="relative flex-1 min-h-[460px] rounded-2xl bg-[#05070C] border-2 border-white/20 overflow-hidden flex items-center justify-center shadow-[inset_0_0_90px_rgba(0,0,0,0.95)]">
          {/* Official FC Mobile Ballon d'Or Walkout Video (Gold A-tier / Red B-tier / White C-tier book shine, Messi/CAM removed) */}
          <video
            ref={videoRef}
            key={`${heroCard.player.id}-${heroCard.tier}`}
            src={walkoutVideoSrc}
            autoPlay
            playsInline
            muted={videoMuted}
            className="absolute inset-0 z-0 w-full h-full object-cover"
          />

          {/* Subtle Stage Vignette for Dynamic Flag / Position / Club / Card Readability */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ${
              stage === 'tease_nation' || stage === 'tease_pos' || stage === 'tease_club'
                ? 'bg-[radial-gradient(circle_at_48%_50%,rgba(10,8,4,0.72)_0%,rgba(10,8,4,0.36)_34%,rgba(4,4,6,0.35)_100%)]'
                : stage === 'walkout'
                ? 'bg-[radial-gradient(circle_at_50%_54%,rgba(8,6,3,0.72)_0%,rgba(10,8,4,0.45)_38%,rgba(4,4,6,0.32)_100%)]'
                : 'bg-[radial-gradient(circle_at_50%_50%,transparent_55%,rgba(4,4,6,0.28)_100%)]'
            }`}
          />

          {/* Crisp Strobe Flash Overlay */}
          <motion.div
            key={`strobe-${strobeKey}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity:
                stage === 'walkout'
                  ? [0.75, 0, 0.4, 0]
                  : stage === 'tunnel_burst'
                  ? [0.65, 0.08, 0]
                  : [0.25, 0],
            }}
            transition={{ duration: stage === 'walkout' ? 0.45 : 0.25, ease: 'linear' }}
            className={`pointer-events-none absolute inset-0 z-30 ${
              isATier ? 'bg-[#FFE28A]' : isBTier ? 'bg-[#FF3B5C]' : 'bg-white'
            }`}
          />

          {/* Confetti on Final Walkout Reveal */}
          {stage === 'walkout' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              {CONFETTI_PIECES.map((c) => (
                <motion.div
                  key={`confetti-${c.id}`}
                  initial={{ y: -20, opacity: 0, rotate: 0 }}
                  animate={{
                    y: 540,
                    opacity: [0, 1, 1, 0.85, 0],
                    rotate: [0, c.rot, c.rot * 2],
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: c.duration,
                    delay: c.delay,
                    ease: 'linear',
                  }}
                  className="absolute top-0 rounded-sm shadow-sm"
                  style={{
                    left: `${c.x}%`,
                    backgroundColor: c.color,
                    width: `${c.width}px`,
                    height: `${c.height}px`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Top Branding & Audio / Skip Controls (also cleanly covers top-right clip pill) */}
          <div className="absolute top-3 left-4 right-3 z-30 flex items-center justify-between gap-2">
            <span
              className={`px-3 py-1 rounded border font-mono-tabular text-xs font-black tracking-widest uppercase shadow-md ${
                isATier
                  ? 'bg-[#1D1406]/92 border-[#F5D27A]/70 text-[#FFE28A]'
                  : isBTier
                  ? 'bg-[#26090F]/92 border-[#FF3B5C]/75 text-[#FF8599]'
                  : 'bg-[#0C121D]/92 border-[#E2E8F0]/60 text-[#F8FAFC]'
              }`}
            >
              {isLegends
                ? 'LEGENDS ICONS DRAFT'
                : isLaLiga
                ? 'LA LIGA DRAFT'
                : 'BALLON D’OR WALKOUT'}{' '}
              · {tierTheme.bookTitle} ({lastDraftCount}x)
            </span>

            <div className="flex items-center gap-2 bg-[#07080D]/90 p-1 rounded-xl border border-white/15 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !videoMuted;
                  setVideoMuted(nextMuted);
                  if (videoRef.current) videoRef.current.muted = nextMuted;
                }}
                aria-label={videoMuted ? 'Unmute Video' : 'Mute Video'}
                className="w-9 h-9 rounded-lg bg-[#0D131F] border border-white/25 text-white hover:border-white/55 flex items-center justify-center cursor-pointer"
              >
                {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={skipToSummary}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0D131F] border border-white/25 text-xs font-bold uppercase tracking-wider text-white hover:border-[#00E072] cursor-pointer"
              >
                Skip Walkout →
              </button>
              <button
                type="button"
                onClick={onBackToPlay}
                title="Back to Home"
                aria-label="Back to Home"
                className="w-9 h-9 rounded-lg bg-[#0D131F] border border-white/25 text-white hover:border-white/55 flex items-center justify-center cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* DYNAMIC PLAYER-MATCHED OVERLAYS REPLACING THE FLAG, POSITION, CLUB & CARD IN THE VIDEO */}
          <AnimatePresence>
            {/* BEAT 2: PULLED PLAYER'S NATION FLAG OVER THE TROPHY */}
            {stage === 'tease_nation' && (
              <motion.div
                key="nation"
                initial={{ scale: 0.78, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="pointer-events-none relative z-20 px-9 py-6 rounded-full bg-[radial-gradient(circle,rgba(18,13,5,0.96)_58%,rgba(18,13,5,0.8)_82%,transparent_100%)] flex flex-col items-center text-center"
              >
                <div
                  className={`px-3 py-0.5 rounded bg-black/75 border border-[#F5D27A]/40 text-xs font-mono-tabular uppercase tracking-[0.28em] ${tierTheme.text} font-black`}
                >
                  {isATier ? 'BALLON D’OR · NATION' : heroCard.tier === 'hero' ? 'POOL B · NATION' : 'SIGNING · NATION'}
                </div>
                <div className="mt-3">
                  <NationFlag
                    nationality={heroCard.player.nationality}
                    size="lg"
                    className="shadow-[0_0_45px_rgba(255,215,120,0.6)] ring-4 ring-[#F5D27A]/70"
                  />
                </div>
                <div className="font-display text-5xl sm:text-6xl font-black uppercase tracking-tight text-white mt-3 leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)]">
                  {heroCard.player.nationality}
                </div>
              </motion.div>
            )}

            {/* BEAT 3: PULLED PLAYER'S POSITION & OVR OVER THE TROPHY */}
            {stage === 'tease_pos' && (
              <motion.div
                key="pos"
                initial={{ scale: 1.25, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.88, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none relative z-20 px-14 py-8 rounded-full bg-[radial-gradient(circle,rgba(18,13,5,0.96)_58%,rgba(18,13,5,0.8)_82%,transparent_100%)] text-center"
              >
                <div className="px-4 py-0.5 rounded bg-black/75 inline-block text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.28em] text-slate-200 font-bold">
                  {heroCard.player.nationality.toUpperCase()}
                </div>
                <div
                  className={`font-display text-8xl sm:text-[138px] font-black leading-none mt-1 ${
                    isATier
                      ? 'text-[#FFE28A] drop-shadow-[0_0_45px_rgba(245,210,122,0.9)]'
                      : isBTier
                      ? 'text-[#FF4D6A] drop-shadow-[0_0_40px_rgba(255,59,92,0.88)]'
                      : 'text-[#F8FAFC] drop-shadow-[0_0_40px_rgba(255,255,255,0.75)]'
                  }`}
                >
                  {heroCard.player.position}
                </div>
                <div className="font-display text-4xl sm:text-5xl font-black uppercase tracking-widest text-white mt-1 drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
                  {heroCard.player.ovr} OVR
                </div>
              </motion.div>
            )}

            {/* BEAT 4: PULLED PLAYER'S CLUB CREST OVER THE TROPHY */}
            {stage === 'tease_club' && (
              <motion.div
                key="club"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="pointer-events-none relative z-20 px-12 py-8 rounded-full bg-[radial-gradient(circle,rgba(18,13,5,0.96)_58%,rgba(18,13,5,0.8)_82%,transparent_100%)] flex flex-col items-center text-center"
              >
                <div className="px-4 py-0.5 rounded bg-black/75 text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.28em] text-slate-200 font-bold">
                  {heroCard.player.position} · {heroCard.player.ovr} OVR · CLUB
                </div>
                <div className="mt-3">
                  <ClubCrest
                    clubName={heroCard.player.clubName}
                    tier={heroCard.tier}
                    size="lg"
                  />
                </div>
                <div className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight text-white mt-3 leading-none drop-shadow-[0_6px_25px_rgba(0,0,0,0.95)]">
                  {heroCard.player.clubName}
                </div>
              </motion.div>
            )}

            {/* BEAT 5: PULLED PLAYER PORTRAIT + NAME + CARD REPLACING THE STAGE CARD */}
            {stage === 'walkout' && (
              <motion.div
                key="walkout"
                initial={{ scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="relative z-20 w-full h-full flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10 px-5 sm:px-10 pt-14 pb-4"
              >
                {/* Pulled Player Cutout & Nameplate */}
                <div className="flex flex-col items-center sm:items-end text-center sm:text-right max-w-sm">
                  {heroCard.player.photoUrl && (
                    <motion.img
                      initial={{ y: 28, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.32, ease: 'easeOut' }}
                      src={heroCard.player.photoUrl}
                      alt={heroCard.player.name}
                      className="h-44 sm:h-64 w-auto object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.95)]"
                    />
                  )}
                  <div className="mt-2 px-5 py-2.5 rounded-xl bg-[#090704]/95 border-2 border-[#F5D27A]/75 shadow-[0_16px_45px_rgba(0,0,0,0.95)]">
                    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 text-xs font-mono-tabular font-black uppercase tracking-widest text-[#FFE28A]">
                      <span>{heroCard.player.ovr} OVR</span>
                      <span>·</span>
                      <span>{heroCard.player.position}</span>
                      <span>·</span>
                      <span>{heroCard.player.nationality}</span>
                    </div>
                    <div className="font-display text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-none mt-1">
                      #{heroCard.player.number} {heroCard.player.name}
                    </div>
                    <div className="text-xs font-mono-tabular uppercase tracking-widest text-slate-300 mt-1">
                      {heroCard.player.clubName}
                    </div>
                  </div>
                </div>

                {/* Centered Pedestal Replacement Card + Continue */}
                <div className="flex flex-col items-center gap-2 shrink-0 px-5 py-3 rounded-2xl bg-[#080603]/92 border border-[#F5D27A]/50 shadow-[0_24px_70px_rgba(0,0,0,0.98)]">
                  <div
                    className={`px-3.5 py-1 rounded bg-black/88 border border-white/25 text-xs font-mono-tabular uppercase tracking-[0.24em] ${tierTheme.text} font-black`}
                  >
                    {heroCard.draftBadge
                      ? `★ ${heroCard.draftBadge} ★`
                      : heroCard.isNew
                      ? '★ NEW CLUB WALKOUT! ★'
                      : '★ WALKOUT SIGNING ★'}
                  </div>
                  <div className="relative">
                    <PlayerCard
                      player={heroCard.player}
                      size="lg"
                      variant={heroCard.player.cardVariant ?? 'default'}
                      isNew={heroCard.isNew}
                      duplicateGems={heroCard.duplicateGems}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={skipToSummary}
                    className="mt-1 px-6 py-2 rounded-lg bg-[#00E072] hover:bg-[#19f487] text-[#05120B] font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-lg"
                  >
                    Continue →
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* =================================================================== */}
      {/* DRAFT SUMMARY (3 or 30 Players Signed)                              */}
      {/* =================================================================== */}
      {stage === 'summary' && (
        <div className="rounded-2xl bg-[#0B111E]/95 border border-white/12 p-5 sm:p-6 flex flex-col gap-4 my-auto max-h-full overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
            <div>
              <div className="text-xs font-mono-tabular uppercase tracking-widest text-[#00E072]">
                {isLegends ? 'LEGENDS ICONS DRAFT' : isLaLiga ? 'LA LIGA DRAFT' : "BALLON D'OR DRAFT"} · {lastDraftCount}x COMPLETED
              </div>
              <h2 className="font-display text-3xl font-extrabold uppercase text-white">
                {packedCards.length} Players Signed
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAutoBuildSquad}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#60ccf9] text-[#07090E] font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Auto-Build XI
              </button>
              <button
                type="button"
                onClick={onOpenSignings}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141E30] border border-[#22D3EE]/45 hover:border-[#22D3EE] text-[#67E8F9] font-display text-base font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Star Signings
              </button>
              <button
                type="button"
                onClick={onGoToClub}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141E30] border border-white/15 hover:border-white/30 text-white font-display text-base font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                My Club
              </button>
              <button
                type="button"
                onClick={onBackToPlay}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141E30] border border-white/15 hover:border-white/30 text-white font-display text-base font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Menu
              </button>
            </div>
          </div>

          <div
            className={`grid gap-3.5 ${
              packedCards.length > 3
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6'
                : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {packedCards.map((item, idx) => (
              <motion.div
                key={`${item.player.id}-${idx}`}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: Math.min(idx * 0.04, 0.5) }}
                className="flex flex-col gap-1.5"
              >
                {item.draftBadge && (
                  <div className="px-2 py-0.5 rounded bg-[#F5D27A]/20 border border-[#F5D27A]/55 text-[#FFE28A] font-mono-tabular text-[9px] font-extrabold uppercase tracking-wider text-center truncate">
                    ★ {item.draftBadge}
                  </div>
                )}
                <PlayerCard
                  player={item.player}
                  size={packedCards.length > 3 ? 'sm' : 'md'}
                  variant={item.player.cardVariant ?? (isLaLiga ? 'laliga' : isLegends ? 'legends' : 'default')}
                  isNew={item.isNew}
                  duplicateGems={item.duplicateGems}
                />
              </motion.div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 shrink-0">
            <button
              type="button"
              onClick={() => setStage('store')}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#141E30] border border-white/15 text-white font-display text-base font-bold uppercase tracking-wide cursor-pointer w-full sm:w-auto"
            >
              Back to Draft
            </button>
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => handleRequestDraft(1)}
                className={`min-h-[46px] px-5 py-2.5 rounded-xl font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                  hasVoucher1
                    ? 'bg-[#059669] hover:bg-[#10B981] text-white border border-[#F5D27A]'
                    : canAfford1
                    ? 'bg-[#00E072] hover:bg-[#12f080] text-[#07090E]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {hasVoucher1 ? (
                  <>
                    <DraftVoucherIcon className="w-6 h-4" />
                    1 Draft · 1 Voucher
                  </>
                ) : (
                  <>
                    <Gem className="w-4 h-4" />
                    1 Draft · {cost1.toLocaleString()}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleRequestDraft(10)}
                className={`min-h-[46px] px-5 py-2.5 rounded-xl font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                  hasVoucher10
                    ? 'bg-[#059669] hover:bg-[#10B981] text-white border border-[#F5D27A]'
                    : canAfford10
                    ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] hover:brightness-105 text-[#1C1202]'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {hasVoucher10 ? (
                  <>
                    <DraftVoucherIcon className="w-6 h-4" />
                    10 Drafts · 10 Vouchers
                  </>
                ) : (
                  <>
                    <Gem className="w-4 h-4" />
                    10 Drafts · {cost10.toLocaleString()}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* NO DRAFT VOUCHERS -> GEM CONFIRMATION MODAL                         */}
      {/* =================================================================== */}
      {confirmGemDraft && (
        <div className="fixed inset-0 z-50 bg-[#07090E]/88 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0D1726] border-2 border-[#F5D27A]/60 p-5 sm:p-6 text-white shadow-2xl flex flex-col items-center text-center gap-4">
            <DraftVoucherCard quantity={draftVouchers} size="sm" />
            <div>
              <h3 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white">
                Use Gems Instead?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                You need <strong className="text-[#6EE7B7]">{confirmGemDraft.count}</strong> Draft{' '}
                {confirmGemDraft.count === 1 ? 'Voucher' : 'Vouchers'} (you have{' '}
                <strong className="text-white">{draftVouchers}</strong>). Do you want to use{' '}
                <strong className="text-[#FDE047]">
                  {confirmGemDraft.gemCost.toLocaleString()} Gems
                </strong>{' '}
                to open {confirmGemDraft.count} {confirmGemDraft.count === 1 ? 'Draft' : 'Drafts'}?
              </p>
            </div>

            {gems < confirmGemDraft.gemCost && (
              <div className="w-full px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-200">
                Not enough Gems ({gems.toLocaleString()} / {confirmGemDraft.gemCost.toLocaleString()}). Play matches or check Daily Login!
              </div>
            )}

            <div className="w-full flex flex-col gap-2">
              {gems >= confirmGemDraft.gemCost && (
                <button
                  type="button"
                  onClick={() => startOpening(confirmGemDraft.count, false)}
                  className="min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FFF1B8] via-[#F5D27A] to-[#D99B26] hover:brightness-105 text-[#1C1202] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Gem className="w-4 h-4 text-rose-600" />
                  Yes, Use {confirmGemDraft.gemCost.toLocaleString()} Gems
                </button>
              )}

              {onOpenStore && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmGemDraft(null);
                    onOpenStore();
                  }}
                  className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#10B981] text-white font-display text-base font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Buy Draft Vouchers in Store
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmGemDraft(null)}
                className="min-h-[40px] w-full px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 font-display text-sm font-bold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MORE / DRAFT POOL & ODDS MODAL                                      */}
      {/* =================================================================== */}
      {showMoreModal && (
        <div className="fixed inset-0 z-50 bg-[#07090E]/88 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0F1624] border border-white/15 p-5 sm:p-6 max-h-[88vh] overflow-y-auto text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-2xl font-black uppercase tracking-wide">
                  {isLegends
                    ? 'Legends Icons Draft Pool & Odds'
                    : isLaLiga
                    ? 'LA LIGA Draft Pool & Odds'
                    : "Ballon d'Or Draft Pool & Odds"}
                </h3>
                <p className="text-xs font-mono-tabular text-slate-400">
                  Total Drafts Opened: {packsOpened} · Pool Size: {PACK_POOL_IDS.length} Players (114–124 OVR)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoreModal(false)}
                className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#271E0B] border border-[#F5D27A]/55 flex items-center justify-between">
                <div>
                  <div className="font-display text-lg font-black uppercase text-[#FFE28A]">
                    POOL A · GOLDEN TUNNEL WALKOUT (122–124 OVR)
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    {isLegends
                      ? 'PES 3D Icons: Henry (124), Maldini (124), Messi (124), Ronaldo (124), Modrić (123), Kane (123), Neymar (123), Courtois (123)'
                      : isLaLiga
                      ? 'La Liga Promos: Mbappé (124), Vinícius Jr. (124), Bellingham (123), Lamine Yamal (123), Courtois (122)'
                      : "Pelé (124), Maradona (124), Buffon (124), Messi B.d'Or (124), Ronaldo B.d'Or (124), Yashin (123), Kane B.d'Or (123), Cruyff (122), Zidane (122), Ronaldinho (122)"}
                  </div>
                </div>
                <span className="font-mono-tabular text-xl font-black text-[#FFE28A] ml-3">
                  {((isEventDraft ? LALIGA_A_DROP_RATE : ICON_DROP_RATE) * 100).toFixed(2).replace(/\.00$/, '.0')}%
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#241126] border border-[#C026D3]/50 flex items-center justify-between">
                <div>
                  <div className="font-display text-lg font-black uppercase text-[#F472B6]">
                    POOL B · {isLegends ? 'PES 3D LEGENDS & STARS' : isLaLiga ? 'LA LIGA PROMO NOMINEES' : 'HERO NOMINEES'} (119–122 OVR)
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    {isLegends
                      ? 'Lewandowski Legends (122), Rodri Legends (122), Mbappé (121), Haaland (121), Vinícius Jr (120), Bellingham (120)'
                      : isLaLiga
                      ? 'Valverde (121), Pedri (121), Raphinha (120), Lewandowski (120), Álvarez (120), Modrić (119), Griezmann (119), Rodrygo (119)'
                      : 'Mbappé (121), Haaland (121), Henry (121), Maldini (121), Bellingham (120), Vinícius Jr (120), Rodri (120), Neymar (119)'}
                  </div>
                </div>
                <span className="font-mono-tabular text-xl font-black text-[#F472B6] ml-3">
                  {((isEventDraft ? LALIGA_B_DROP_RATE : HERO_DROP_RATE) * 100).toFixed(2).replace(/\.00$/, '.0')}%
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#111926] border border-[#00E072]/35 flex items-center justify-between">
                <div>
                  <div className="font-display text-lg font-black uppercase text-[#00E072]">
                    POOL C · DRAFT C-TIER &amp; GOLD RARE (114–118 OVR)
                  </div>
                  <div className="text-slate-300 mt-0.5">
                    Draft C-Tier stars (114–117 OVR) &amp; Gold Rare starters (118 OVR). Sell duplicates or unused cards in Star Signings for Shards!
                  </div>
                </div>
                <span className="font-mono-tabular text-xl font-black text-[#00E072] ml-3">
                  {(
                    (1 -
                      (isEventDraft
                        ? LALIGA_A_DROP_RATE + LALIGA_B_DROP_RATE
                        : ICON_DROP_RATE + HERO_DROP_RATE)) *
                    100
                  ).toFixed(1)}
                  %
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
              <span>
                Pool B Guarantee: <strong className="text-[#F472B6]">{poolBPity} Drafts</strong> · Pool A Guarantee: <strong className="text-[#FFE28A]">{poolAPity} Drafts</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowMoreModal(false)}
                className="px-4 py-2 rounded-lg bg-[#00E072] text-[#05120B] font-display text-base font-extrabold uppercase cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
