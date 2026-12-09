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
import { PACK_POOL_IDS, PLAYERS } from '../game/legends';
import { CardTier, PackedCardResult } from '../game/types';
import { ClubCrest, NationFlag } from './ClubFlags';
import { PlayerCard } from './PlayerCard';
import { WalkoutAnimStage, WalkoutStage3D } from './WalkoutStage3D';

export type PackStoreMode = 'ultimate' | 'laliga';

export interface PackOpeningViewProps {
  gems: number;
  shards: number;
  poolBPity: number;
  poolAPity: number;
  packsOpened: number;
  initialMode?: PackStoreMode;
  onOpenDraft: (count: 1 | 10, mode: PackStoreMode) => PackedCardResult[] | null;
  onPlayPackRevealAudio: (tier: CardTier) => void;
  onPlayPackLaserSweep?: () => void;
  onPlayPackPyroBlast?: () => void;
  onPlayPackWalkoutExplosion?: () => void;
  onGoToClub: () => void;
  onOpenSignings: () => void;
  onAutoBuildSquad: () => void;
  onBackToPlay: () => void;
  onOpenLaLigaEvent?: () => void;
}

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
  const [countdownSec, setCountdownSec] = useState(35 * 3600 + 28 * 60 + 13);
  const [stage3dReady, setStage3dReady] = useState(false);
  const timelineRafRef = useRef<number>(0);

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
  const cost1 = isLaLiga ? BALLONDOR_DRAFT_COST_GEMS : PACK_COST_GEMS;
  const cost10 = isLaLiga ? BALLONDOR_DRAFT_10_COST_GEMS : PACK_10_COST_GEMS;
  const canAfford1 = gems >= cost1;
  const canAfford10 = gems >= cost10;
  const heroCard = packedCards[0] ?? null;

  const showcasePlayers = useMemo(() => {
    const ids = isLaLiga
      ? ['mbappe_laliga', 'vinicius_laliga', 'bellingham_laliga', 'yamal_laliga']
      : ['ronaldo_bdor', 'messi_bdor', 'pele', 'maradona'];
    return ids.map((id) => PLAYERS[id]).filter(Boolean);
  }, [isLaLiga]);

  // Frame-delta-capped sequence clock so WebGL shader compilation never skips tunnel beats
  useEffect(() => {
    if (stage === 'store' || stage === 'summary' || !stage3dReady || !heroCard) return;

    let simTime = 0;
    let lastNow = performance.now();
    let firedBurst = false;
    let firedNation = false;
    let firedPos = false;
    let firedClub = false;
    let firedWalkout = false;
    const topTier = heroCard.tier;

    const step = (now: number) => {
      const dt = Math.min(0.15, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      simTime += dt;

      if (!firedBurst && simTime >= 1.15) {
        firedBurst = true;
        setStage('tunnel_burst');
        setStrobeKey((k) => k + 1);
        onPlayPackPyroBlast?.();
      } else if (!firedNation && simTime >= 2.25) {
        firedNation = true;
        setStage('tease_nation');
        setStrobeKey((k) => k + 1);
        onPlayPackPyroBlast?.();
      } else if (!firedPos && simTime >= 3.25) {
        firedPos = true;
        setStage('tease_pos');
        setStrobeKey((k) => k + 1);
        onPlayPackLaserSweep?.();
      } else if (!firedClub && simTime >= 4.25) {
        firedClub = true;
        setStage('tease_club');
        setStrobeKey((k) => k + 1);
        onPlayPackPyroBlast?.();
      } else if (!firedWalkout && simTime >= 5.25) {
        firedWalkout = true;
        setStage('walkout');
        setStrobeKey((k) => k + 1);
        onPlayPackWalkoutExplosion?.();
        onPlayPackRevealAudio(topTier);
      } else if (simTime >= 12.25) {
        setStage('summary');
        return;
      }

      timelineRafRef.current = requestAnimationFrame(step);
    };

    timelineRafRef.current = requestAnimationFrame(step);
    return () => stopTimeline();
  }, [stage3dReady, heroCard]);

  const startOpening = (count: 1 | 10) => {
    const cards = onOpenDraft(count, storeMode);
    if (!cards || cards.length === 0) return;
    stopTimeline();
    setLastDraftCount(count);
    setPackedCards(cards);
    setStage3dReady(false);
    setStage('tunnel_charge');
    setStrobeKey((k) => k + 1);
    onPlayPackLaserSweep?.();
  };

  const skipToSummary = () => {
    stopTimeline();
    setStage3dReady(false);
    setStage('summary');
  };

  const isATier = heroCard?.tier === 'icon';
  const tierTheme = isATier
    ? {
        flare: 'from-[#FFE28A]/70 via-[#F5D27A]/35 to-transparent',
        ring: 'border-[#F5D27A]',
        text: 'text-[#FFE28A]',
        accent: '#F5D27A',
        glow: 'rgba(245,210,122,0.75)',
        bookTitle: isLaLiga ? 'LA LIGA · POOL A WALKOUT' : 'GOLDEN LIGHT · POOL A ICON',
      }
    : heroCard?.tier === 'hero'
    ? {
        flare: 'from-[#FF4D8D]/60 via-[#38BDF8]/30 to-transparent',
        ring: 'border-[#FF4D8D]',
        text: 'text-[#FF6BA3]',
        accent: '#FF4D8D',
        glow: 'rgba(255,77,141,0.55)',
        bookTitle: 'NEON TUNNEL · POOL B HERO',
      }
    : {
        flare: 'from-[#00E072]/50 via-[#38BDF8]/25 to-transparent',
        ring: 'border-[#00E072]',
        text: 'text-[#00E072]',
        accent: '#00E072',
        glow: 'rgba(0,224,114,0.5)',
        bookTitle: 'EMERALD FLARE · DRAFT SIGNING',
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
            background: isLaLiga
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
                  {isLaLiga ? 'LA LIGA DRAFT' : 'LEGENDS DRAFT'}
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

            {/* Right: Mode Toggle + Shards/Gems/Nav Icons */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Event Toggle */}
              <div className="inline-flex items-center p-0.5 rounded-full bg-black/40 border border-white/20">
                <button
                  type="button"
                  onClick={() => setStoreMode('ultimate')}
                  className={`px-3 py-1 rounded-full font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    !isLaLiga
                      ? 'bg-white text-[#9D004C]'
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
              </div>

              {/* Gems Pill */}
              <div className="px-2.5 py-1 rounded-full bg-black/45 border border-white/20 flex items-center gap-1.5">
                <Gem className="w-3.5 h-3.5 text-[#F43F5E]" />
                <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
                  {gems.toLocaleString()}
                </span>
              </div>

              {/* Shards Pill */}
              <button
                type="button"
                onClick={onOpenSignings}
                title="Open Star Signings"
                className="px-2.5 py-1 rounded-full bg-black/45 border border-[#22D3EE]/50 hover:border-[#22D3EE] flex items-center gap-1.5 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span className="font-mono-tabular text-xs font-black text-[#67E8F9] tabular-nums">
                  {shards.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToClub}
                title="My Club"
                className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <Users className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onBackToPlay}
                title="Home"
                className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CENTER 4-COLUMN DIAGONAL SHOWCASE BANNER (1:1 FC Mobile Draft Parity) */}
          <div className="relative z-10 my-2 flex-1 min-h-[13.5rem] max-h-[45dvh] rounded-xl border border-white/25 bg-[#090C14] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.6)] grid grid-cols-2 lg:grid-cols-4">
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

              <button
                type="button"
                onClick={() =>
                  setStoreMode((m) => (m === 'ultimate' ? 'laliga' : 'ultimate'))
                }
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#131822]/90 group-hover:bg-[#FF4B44] group-hover:text-white border-2 border-white/55 flex items-center justify-center text-white shadow-lg transition-colors">
                  {isLaLiga ? <Sparkles className="w-5 h-5" /> : <ShoppingCart className="w-5 h-5" />}
                </span>
                <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white drop-shadow">
                  {isLaLiga ? 'LEGENDS' : 'LA LIGA'}
                </span>
              </button>

              {isLaLiga && onOpenLaLigaEvent && (
                <button
                  type="button"
                  onClick={onOpenLaLigaEvent}
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full bg-[#FF4B44] group-hover:brightness-110 border-2 border-white flex items-center justify-center text-white shadow-lg transition-all">
                    <Trophy className="w-5 h-5" />
                  </span>
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FECACA] drop-shadow">
                    LIVE EVENT
                  </span>
                </button>
              )}
            </div>

            {/* Bottom-Right Guarantee Trackers + 1 DRAFT / 10 DRAFTS Pill Buttons */}
            <div className="flex flex-col items-end gap-2 ml-auto">
              {/* Guarantee Trackers matching screenshot */}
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

              {/* 1 DRAFT & 10 DRAFTS Pill Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={!canAfford1}
                  onClick={() => startOpening(1)}
                  className={`min-h-[46px] px-5 py-2 rounded-full border-2 font-display text-lg font-black uppercase tracking-wider flex items-center gap-3 shadow-xl transition-all ${
                    canAfford1
                      ? 'bg-gradient-to-r from-[#FEF9C3] via-[#FDE68A] to-[#D4B465] border-white text-[#1C1404] hover:brightness-105 cursor-pointer'
                      : 'bg-black/55 border-white/25 text-white/50 cursor-not-allowed'
                  }`}
                >
                  <span>1 DRAFT</span>
                  <span className="h-5 w-[1px] bg-current opacity-30" />
                  <span className="flex items-center gap-1 font-mono-tabular text-sm font-black">
                    <Gem className="w-4 h-4 text-[#E11D48]" />
                    {cost1.toLocaleString()}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canAfford10}
                  onClick={() => startOpening(10)}
                  className={`min-h-[46px] px-5 py-2 rounded-full border-2 font-display text-lg font-black uppercase tracking-wider flex items-center gap-3 shadow-xl transition-all ${
                    canAfford10
                      ? 'bg-gradient-to-r from-[#FEF9C3] via-[#FDE68A] to-[#D4B465] border-white text-[#1C1404] hover:brightness-105 cursor-pointer'
                      : 'bg-black/55 border-white/25 text-white/50 cursor-not-allowed'
                  }`}
                >
                  <span>10 DRAFTS</span>
                  <span className="h-5 w-[1px] bg-current opacity-30" />
                  <span className="flex items-center gap-1 font-mono-tabular text-sm font-black">
                    <Gem className="w-4 h-4 text-[#E11D48]" />
                    {cost10.toLocaleString()}
                  </span>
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
                    {isLaLiga ? 'Play LA LIGA Daily' : `Win +${WIN_REWARD_GEMS.toLocaleString()}`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3D STADIUM TUNNEL & BALLON D'OR WALKOUT ARENA (Pool A / Pool B)      */}
      {/* =================================================================== */}
      {stage !== 'store' && stage !== 'summary' && heroCard && (
        <div className="relative flex-1 min-h-[460px] rounded-2xl bg-[#05070C] border-2 border-white/20 overflow-hidden flex items-center justify-center shadow-[inset_0_0_90px_rgba(0,0,0,0.95)]">
          {/* Continuous Three.js 3D Tunnel + Ballon d'Or Trophy + Star Walkout Celebration */}
          <div className="absolute inset-0 z-0">
            <WalkoutStage3D
              tier={heroCard.tier}
              profile={heroCard.player}
              stage={stage}
              isBallonDor={heroCard.tier === 'icon' || isLaLiga}
              onFirstFrame={() => setStage3dReady(true)}
            />
          </div>

          {/* Crisp Strobe Flash Overlay (zero backdrop-blur) */}
          <motion.div
            key={`strobe-${strobeKey}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity:
                stage === 'walkout'
                  ? [0.9, 0, 0.7, 0, 0.45, 0]
                  : stage === 'tunnel_burst'
                  ? [0.85, 0.15, 0.5, 0]
                  : [0.45, 0],
            }}
            transition={{ duration: stage === 'walkout' ? 0.5 : 0.3, ease: 'linear' }}
            className={`pointer-events-none absolute inset-0 z-30 ${
              isATier ? 'bg-[#FFE28A]' : 'bg-white'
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

          {/* Top Branding & Skip Controls (no backdrop-blur over WebGL) */}
          <div className="absolute top-4 left-5 z-30 flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded border font-mono-tabular text-xs font-black tracking-widest uppercase shadow-md ${
                isATier
                  ? 'bg-[#1D1406]/90 border-[#F5D27A]/70 text-[#FFE28A]'
                  : heroCard.tier === 'hero'
                  ? 'bg-[#200A1B]/90 border-[#FF4D8D]/70 text-[#FF85B8]'
                  : 'bg-[#071812]/90 border-[#00E072]/70 text-[#00E072]'
              }`}
            >
              {isLaLiga ? 'LA LIGA DRAFT' : 'LEGENDS DRAFT'} · {tierTheme.bookTitle} ({lastDraftCount}x)
            </span>
          </div>

          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={skipToSummary}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0D131F]/95 border border-white/25 text-xs font-bold uppercase tracking-wider text-white hover:border-[#00E072] cursor-pointer shadow-lg"
            >
              Skip Walkout →
            </button>
            <button
              type="button"
              onClick={onBackToPlay}
              title="Back to Home"
              aria-label="Back to Home"
              className="w-9 h-9 rounded-lg bg-[#0D131F]/95 border border-white/25 text-white hover:border-white/55 flex items-center justify-center cursor-pointer shadow-lg"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          {/* 3D STAGE HUD OVERLAY BEATS */}
          <AnimatePresence>
            {/* BEAT 1: TUNNEL CHARGE & BALLON D'OR / NEON DOOR SEAL */}
            {(stage === 'tunnel_charge' || stage === 'tunnel_burst') && (
              <motion.div
                key={stage}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.06 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none relative z-20 mt-44 sm:mt-52 flex flex-col items-center text-center px-4"
              >
                <div
                  className={`px-5 py-2 rounded-lg border-2 bg-[#070A12]/88 shadow-2xl ${
                    isATier
                      ? 'border-[#F5D27A] text-[#FFE28A]'
                      : heroCard.tier === 'hero'
                      ? 'border-[#FF4D8D] text-[#FF85B8]'
                      : 'border-[#00E072] text-[#00E072]'
                  }`}
                >
                  <div className="font-display text-2xl sm:text-4xl font-black uppercase tracking-widest leading-none">
                    {stage === 'tunnel_charge'
                      ? isATier
                        ? "BALLON D'OR GOLDEN TUNNEL"
                        : heroCard.tier === 'hero'
                        ? 'NEON HERO TUNNEL CHARGING'
                        : 'STADIUM TUNNEL OPENING'
                      : isATier
                      ? '★ POOL A ICON UNLOCKED ★'
                      : heroCard.tier === 'hero'
                      ? '★ POOL B HERO FLARE ★'
                      : '★ GOLD WALKOUT FLARE ★'}
                  </div>
                </div>
              </motion.div>
            )}

            {/* BEAT 2: NATION FLAG REVEAL */}
            {stage === 'tease_nation' && (
              <motion.div
                key="nation"
                initial={{ y: 36, scale: 0.85, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                exit={{ y: -25, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none relative z-20 flex flex-col items-center text-center"
              >
                <div
                  className={`px-3 py-1 rounded bg-black/75 border border-white/15 text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.3em] ${tierTheme.text} font-black`}
                >
                  {isATier ? 'POOL A · GOLDEN ICON' : heroCard.tier === 'hero' ? 'POOL B · HERO' : 'DRAFT SIGNING'}
                </div>
                <div className="mt-4">
                  <NationFlag
                    nationality={heroCard.player.nationality}
                    size="lg"
                    className="shadow-[0_0_45px_rgba(255,255,255,0.55)] ring-4 ring-white/50"
                  />
                </div>
                <div className="font-display text-5xl sm:text-7xl font-black uppercase tracking-tight text-white mt-4 leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)]">
                  {heroCard.player.nationality}
                </div>
              </motion.div>
            )}

            {/* BEAT 3: POSITION + HUGE OVR */}
            {stage === 'tease_pos' && (
              <motion.div
                key="pos"
                initial={{ scale: 1.32, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none relative z-20 text-center"
              >
                <div className="px-4 py-1 rounded bg-black/70 inline-block text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.28em] text-slate-200 font-bold">
                  {heroCard.player.nationality.toUpperCase()}
                </div>
                <div
                  className={`font-display text-8xl sm:text-[138px] font-black leading-none mt-2 ${
                    isATier
                      ? 'text-[#FFE28A] drop-shadow-[0_0_45px_rgba(245,210,122,0.9)]'
                      : heroCard.tier === 'hero'
                      ? 'text-[#FF6BA3] drop-shadow-[0_0_40px_rgba(255,77,141,0.85)]'
                      : 'text-[#00E072] drop-shadow-[0_0_40px_rgba(0,224,114,0.8)]'
                  }`}
                >
                  {heroCard.player.position}
                </div>
                <div className="font-display text-4xl sm:text-5xl font-black uppercase tracking-widest text-white mt-1 drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
                  {heroCard.player.ovr} OVR
                </div>
              </motion.div>
            )}

            {/* BEAT 4: CLUB CREST */}
            {stage === 'tease_club' && (
              <motion.div
                key="club"
                initial={{ scale: 0.78, y: 28, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none relative z-20 flex flex-col items-center text-center"
              >
                <div className="px-4 py-1 rounded bg-black/75 text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.28em] text-slate-200 font-bold">
                  {heroCard.player.position} · {heroCard.player.ovr} OVR · CLUB CREST
                </div>
                <div className="mt-4">
                  <ClubCrest
                    clubName={heroCard.player.clubName}
                    tier={heroCard.tier}
                    size="lg"
                  />
                </div>
                <div className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight text-white mt-4 leading-none drop-shadow-[0_6px_25px_rgba(0,0,0,0.95)]">
                  {heroCard.player.clubName}
                </div>
              </motion.div>
            )}

            {/* BEAT 5: 3D PLAYER WALKOUT & CELEBRATION ON LEFT + CARD ON RIGHT */}
            {stage === 'walkout' && (
              <motion.div
                key="walkout"
                initial={{ x: 42, scale: 0.9, opacity: 0 }}
                animate={{ x: 0, scale: 1, opacity: 1 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="relative z-20 w-full h-full flex items-center justify-end pr-6 sm:pr-14 pt-8"
              >
                <div className="flex flex-col items-center gap-2">
                  <div
                    className={`px-3.5 py-1 rounded bg-black/85 border border-white/20 text-xs sm:text-sm font-mono-tabular uppercase tracking-[0.24em] ${tierTheme.text} font-black`}
                  >
                    {heroCard.draftBadge
                      ? `★ ${heroCard.draftBadge} ★`
                      : heroCard.isNew
                      ? '★ NEW CLUB WALKOUT! ★'
                      : '★ WALKOUT SIGNING ★'}
                  </div>
                  <div className="relative shadow-[0_24px_65px_rgba(0,0,0,0.95)]">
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
                    className="mt-1 px-4 py-1.5 rounded-lg bg-[#00E072] hover:bg-[#19f487] text-[#05120B] font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-lg"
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
                {isLaLiga ? 'LA LIGA DRAFT' : 'LEGENDS DRAFT'} · {lastDraftCount}x COMPLETED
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
                  variant={item.draftBadge?.includes('LA LIGA') ? 'laliga' : 'default'}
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
                disabled={!canAfford1}
                onClick={() => startOpening(1)}
                className={`min-h-[46px] px-5 py-2.5 rounded-xl font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 ${
                  canAfford1
                    ? 'bg-[#00E072] hover:bg-[#12f080] text-[#07090E] cursor-pointer'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Gem className="w-4 h-4" />
                1 Draft · {cost1.toLocaleString()}
              </button>
              <button
                type="button"
                disabled={!canAfford10}
                onClick={() => startOpening(10)}
                className={`min-h-[46px] px-5 py-2.5 rounded-xl font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 ${
                  canAfford10
                    ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] hover:brightness-105 text-[#1C1202] cursor-pointer'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Gem className="w-4 h-4" />
                10 Drafts · {cost10.toLocaleString()}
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
                  {isLaLiga ? 'LA LIGA Draft Pool & Odds' : 'Legends Draft Pool & Odds'}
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
                    {isLaLiga
                      ? 'La Liga Promos: Mbappé (124), Vinícius Jr. (124), Bellingham (123), Lamine Yamal (123), Courtois (122)'
                      : "Pelé (124), Maradona (124), Buffon (124), Messi B.d'Or (124), Ronaldo B.d'Or (124), Yashin (123), Kane B.d'Or (123), Cruyff (122), Zidane (122), Ronaldinho (122)"}
                  </div>
                </div>
                <span className="font-mono-tabular text-xl font-black text-[#FFE28A] ml-3">
                  {((isLaLiga ? LALIGA_A_DROP_RATE : ICON_DROP_RATE) * 100).toFixed(2).replace(/\.00$/, '.0')}%
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#241126] border border-[#C026D3]/50 flex items-center justify-between">
                <div>
                  <div className="font-display text-lg font-black uppercase text-[#F472B6]">
                    POOL B · {isLaLiga ? 'LA LIGA PROMO NOMINEES' : 'HERO NOMINEES'} (119–121 OVR)
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    {isLaLiga
                      ? 'Valverde (121), Pedri (121), Raphinha (120), Lewandowski (120), Álvarez (120), Modrić (119), Griezmann (119), Rodrygo (119)'
                      : 'Mbappé (121), Haaland (121), Henry (121), Maldini (121), Bellingham (120), Vinícius Jr (120), Rodri (120), Neymar (119)'}
                  </div>
                </div>
                <span className="font-mono-tabular text-xl font-black text-[#F472B6] ml-3">
                  {((isLaLiga ? LALIGA_B_DROP_RATE : HERO_DROP_RATE) * 100).toFixed(2).replace(/\.00$/, '.0')}%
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
                      (isLaLiga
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
