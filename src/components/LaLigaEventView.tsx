import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Coins,
  Crosshair,
  Flame,
  Gem,
  Gift,
  Home,
  Lock,
  Play,
  Shield,
  ShoppingCart,
  Sparkles,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { getCaliforniaDateInfo, getPlayerRank } from '../game/clubStore';
import fcEventBackdrop from '../assets/images/fc_event_backdrop_1797658349882.jpg';
import {
  getLiveEventConfig,
  LALIGA_MILESTONES,
  LaLigaChallengeDef,
  syncLaLigaEventState,
} from '../game/laLigaEvent';
import { PLAYERS } from '../game/legends';
import { ClubState, PracticeDrill } from '../game/types';
import { PlayerCard } from './PlayerCard';

interface LaLigaEventViewProps {
  club: ClubState;
  onClaimFreeChallenge: (challengeId: string) => {
    rankUpPointsEarned: number;
    gemsEarned: number;
    shardsEarned: number;
    challengeTitle: string;
  } | null;
  onClaimMilestone: (milestoneId: string) => {
    rankUpPointsEarned: number;
    gemsEarned: number;
    shardsEarned: number;
    label: string;
  } | null;
  onLaunchChallengeSkill: (challengeId: string, drill: PracticeDrill) => void;
  onLaunchChallengeMatch: (challengeId: string) => void;
  onOpenClub: () => void;
  onOpenLaLigaDraft: () => void;
  onBack: () => void;
}

type EventTab = 'intro' | 'main' | 'rewards' | 'gallery';

function getSecondsUntilPtMidnight(): number {
  const now = new Date();
  const ptParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const pick = (t: Intl.DateTimeFormatPartTypes) =>
    Number(ptParts.find((p) => p.type === t)?.value || 0);
  const h = pick('hour') % 24;
  const m = pick('minute');
  const s = pick('second');
  return Math.max(0, 86400 - (h * 3600 + m * 60 + s));
}

function formatResetClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const LaLigaEventView: React.FC<LaLigaEventViewProps> = ({
  club,
  onClaimFreeChallenge,
  onClaimMilestone,
  onLaunchChallengeSkill,
  onLaunchChallengeMatch,
  onOpenClub,
  onOpenLaLigaDraft,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<EventTab>('main');
  const [resetSec, setResetSec] = useState(() => getSecondsUntilPtMidnight());
  const [toast, setToast] = useState<string | null>(null);

  const cal = getCaliforniaDateInfo();
  const liveEvent = getLiveEventConfig(cal.dateKey);
  const isLegends = liveEvent.isLegends;
  const eventState = syncLaLigaEventState(club);
  const completedCount = eventState.completedChallengeIds.length;

  const firstPendingId =
    liveEvent.challenges.find((n) => !eventState.completedChallengeIds.includes(n.id))?.id ??
    liveEvent.challenges[0]?.id ??
    '';
  const [selectedNodeId, setSelectedNodeId] = useState<string>(firstPendingId);

  useEffect(() => {
    const id = window.setInterval(() => setResetSec(getSecondsUntilPtMidnight()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleRunNode = (node: LaLigaChallengeDef) => {
    if (node.kind === 'claim') {
      const res = onClaimFreeChallenge(node.id);
      if (res) {
        showToast(
          `${res.challengeTitle}: +${res.rankUpPointsEarned} RUP · +${res.gemsEarned.toLocaleString()} Gems!`,
        );
      }
      return;
    }
    if (node.kind === 'skill' && node.drill) {
      onLaunchChallengeSkill(node.id, node.drill);
      return;
    }
    onLaunchChallengeMatch(node.id);
  };

  const handleClaimMilestone = (milestoneId: string) => {
    const res = onClaimMilestone(milestoneId);
    if (!res) return;
    showToast(
      `${res.label} Milestone Claimed: +${res.rankUpPointsEarned} RUP · +${res.gemsEarned.toLocaleString()} Gems!`,
    );
  };

  const selectedNode =
    liveEvent.challenges.find((n) => n.id === selectedNodeId) ?? liveEvent.challenges[0];
  const selectedDone = selectedNode
    ? eventState.completedChallengeIds.includes(selectedNode.id)
    : false;
  const selectedClaimLocked = selectedNode?.kind === 'claim' && selectedDone;

  // Theme colors adapting IMG_0052 concept to La Liga (crimson/gold) vs Legends (gold/obsidian)
  const accentText = isLegends ? 'text-[#F6D782]' : 'text-[#FF8585]';
  const accentBorder = isLegends ? 'border-[#E8C56E]' : 'border-[#FF6B6B]';
  const accentLine = isLegends ? '#D9BA66' : '#E59A6C';
  const accentLineDim = isLegends ? 'rgba(217,186,102,0.45)' : 'rgba(229,154,108,0.42)';
  const featuredStarId = liveEvent.featuredStars[0];
  const featuredStar = featuredStarId ? PLAYERS[featuredStarId] : null;
  const featuredRank = featuredStar ? getPlayerRank(club, featuredStar.id) : 0;
  const featuredOwned = featuredStar ? club.ownedIds.includes(featuredStar.id) : false;

  const nodes = liveEvent.challenges;
  const ms1 = LALIGA_MILESTONES[0];
  const ms2 = LALIGA_MILESTONES[1];

  const ms1Unlocked = ms1 ? completedCount >= ms1.requiredCount : false;
  const ms1Claimed = ms1 ? eventState.claimedMilestoneIds.includes(ms1.id) : false;
  const ms2Unlocked = ms2 ? completedCount >= ms2.requiredCount : false;
  const ms2Claimed = ms2 ? eventState.claimedMilestoneIds.includes(ms2.id) : false;

  const renderSoccerBallEmblem = (isActive: boolean) => (
    <img
      src="/icons/fc/gold_ball.png"
      alt="Match"
      referrerPolicy="no-referrer"
      className={`w-11 h-11 object-contain transition-all ${
        isActive
          ? 'drop-shadow-[0_0_16px_rgba(246,215,130,0.85)] brightness-110 scale-105'
          : 'opacity-70 saturate-75 drop-shadow-[0_3px_8px_rgba(0,0,0,0.7)]'
      }`}
    />
  );

  const renderConeEmblem = (isActive: boolean) => (
    <svg
      viewBox="0 0 40 40"
      className={`w-9 h-9 drop-shadow-md ${isActive ? 'brightness-115' : 'opacity-75'}`}
    >
      <defs>
        <linearGradient id="evConeBody" x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stopColor={isActive ? '#FFF3C4' : '#C8B281'} />
          <stop offset="55%" stopColor={isActive ? '#D9A74A' : '#7D6841'} />
          <stop offset="100%" stopColor="#3B2E1A" />
        </linearGradient>
      </defs>
      <polygon points="20,5 32,30 8,30" fill="url(#evConeBody)" />
      <polygon points="20,5 25,30 15,30" fill="rgba(255,255,255,0.22)" />
      <rect x="6" y="29" width="28" height="4.5" rx="1.8" fill={isActive ? '#E8C56E' : '#5E4D30'} />
    </svg>
  );

  const renderNodeEmblem = (node: LaLigaChallengeDef | undefined, isDone: boolean, isActive: boolean) => {
    if (!node) return null;
    if (isDone) {
      return (
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#34D399] to-[#059669] border border-[#A7F3D0] flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.55)]">
          <Check className="w-5 h-5 text-[#031F14] stroke-[3]" />
        </div>
      );
    }
    if (node.kind === 'claim') {
      return (
        <img
          src="/icons/fc/pack.png"
          alt="Free Reward Pack"
          referrerPolicy="no-referrer"
          className={`w-9 h-11 object-contain ${isActive ? 'drop-shadow-[0_0_12px_rgba(253,224,71,0.75)]' : 'opacity-80'}`}
        />
      );
    }
    if (node.drill === 'freekick') return renderConeEmblem(isActive);
    if (node.drill === 'penalty') return renderConeEmblem(isActive);
    if (node.drill === 'dribbling') return renderConeEmblem(isActive);
    return renderSoccerBallEmblem(isActive);
  };

  const renderChallengeCircle = (
    node: LaLigaChallengeDef | undefined,
    isHero = false,
  ) => {
    if (!node) return null;
    const isDone = eventState.completedChallengeIds.includes(node.id);
    const isSelected = selectedNodeId === node.id;
    const isFocus = !isDone && (isSelected || node.id === firstPendingId);

    return (
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            setSelectedNodeId(node.id);
          }}
          onDoubleClick={() => handleRunNode(node)}
          title={`${node.title} — Click to inspect, double-click to play`}
          className={`relative rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 ${
            isHero ? 'w-[74px] h-[74px]' : 'w-[58px] h-[58px]'
          } ${
            isSelected
              ? 'scale-105 bg-[#0D0A06]/90 ring-4 ring-[#F6D782]/35 border-[2.5px] border-[#F6D782] shadow-[0_0_26px_rgba(246,215,130,0.45)]'
              : isDone
              ? 'bg-[#091813]/92 border-2 border-[#10B981]/80 hover:scale-105'
              : isFocus
              ? 'bg-[#120D07]/92 border-2 border-[#E8C56E] hover:scale-105 shadow-[0_0_18px_rgba(232,197,110,0.3)]'
              : 'bg-[#0E0B08]/90 border-2 border-white/25 hover:border-[#E8C56E]/80 hover:scale-105'
          }`}
        >
          {/* Outer subtle golden halo on active/hero node matching screenshot */}
          {(isHero || isSelected) && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full border border-[#F6D782]/30"
            />
          )}

          {renderNodeEmblem(node, isDone, isFocus || isHero)}

          {/* Corner Status Pill (Done / Ready / Time) matching screenshot badge */}
          <span
            className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center border shadow ${
              isDone
                ? 'bg-[#10B981] border-[#A7F3D0] text-[#031F14]'
                : 'bg-[#141414] border-white/35 text-slate-200'
            }`}
          >
            {isDone ? (
              <Check className="w-3 h-3 stroke-[3]" />
            ) : (
              <span className="font-mono-tabular text-[9px] font-black">{node.order}</span>
            )}
          </span>

          <span className="absolute -bottom-0.5 -right-1 w-4 h-4 rounded-full bg-[#111] border border-white/30 flex items-center justify-center text-white/80">
            <Clock className="w-2.5 h-2.5" />
          </span>
        </button>

        {/* Subtle label below node */}
        <span
          className={`mt-1.5 px-1.5 py-0.5 rounded bg-black/55 font-mono-tabular text-[9px] font-bold uppercase tracking-wider whitespace-nowrap max-w-[104px] truncate ${
            isDone
              ? 'text-[#6EE7B7]'
              : isSelected
              ? accentText
              : 'text-slate-200/90'
          }`}
        >
          {node.badge || node.title}
        </span>
      </div>
    );
  };

  const renderMilestoneCircle = (
    ms: typeof LALIGA_MILESTONES[number] | undefined,
    unlocked: boolean,
    claimed: boolean,
  ) => {
    if (!ms) return null;
    return (
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            if (unlocked && !claimed) {
              handleClaimMilestone(ms.id);
            } else {
              setActiveTab('rewards');
            }
          }}
          title={`${ms.label} Bonus Chest — +${ms.rewardRankUpPoints} RUP, +${ms.rewardGems} Gems`}
          className={`relative w-[58px] h-[58px] rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-105 ${
            claimed
              ? 'bg-[#091813]/92 border-2 border-[#10B981]/75'
              : unlocked
              ? 'bg-gradient-to-br from-[#3B2A0C] to-[#1A1305] border-2 border-[#FDE047] shadow-[0_0_22px_rgba(253,224,71,0.55)] animate-pulse'
              : 'bg-[#100D09]/92 border-2 border-white/25'
          }`}
        >
          {claimed ? (
            <CheckCircle2 className="w-7 h-7 text-[#10B981]" />
          ) : (
            <img
              src="/icons/fc/pack.png"
              alt="Milestone Chest"
              referrerPolicy="no-referrer"
              className={`w-9 h-11 object-contain ${
                unlocked
                  ? 'drop-shadow-[0_0_14px_rgba(253,224,71,0.85)] brightness-110'
                  : 'opacity-75 grayscale-[0.25]'
              }`}
            />
          )}

          {/* Top-right lock/check badge matching IMG_0052 */}
          <span
            className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center border shadow ${
              claimed
                ? 'bg-[#10B981] border-[#A7F3D0] text-[#031F14]'
                : unlocked
                ? 'bg-[#FDE047] border-white text-[#1D1403]'
                : 'bg-[#161616] border-white/35 text-slate-300'
            }`}
          >
            {claimed ? (
              <Check className="w-3 h-3 stroke-[3]" />
            ) : unlocked ? (
              <Sparkles className="w-2.5 h-2.5" />
            ) : (
              <Lock className="w-2.5 h-2.5" />
            )}
          </span>
        </button>

        <span
          className={`mt-1.5 px-1.5 py-0.5 rounded bg-black/55 font-mono-tabular text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap ${
            claimed
              ? 'text-[#6EE7B7]'
              : unlocked
              ? 'text-[#FDE047]'
              : 'text-slate-300/90'
          }`}
        >
          {claimed ? 'Claimed' : unlocked ? 'Claim!' : `${completedCount}/${ms.requiredCount} Chest`}
        </span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex flex-col bg-[#080705] text-white overflow-hidden select-none">
      {/* Dark Obsidian Stadium Header Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <img
          src={fcEventBackdrop}
          alt=""
          className="w-full h-full object-cover opacity-22 mix-blend-luminosity"
        />
      </div>

      {/* Atmospheric Gold (Legends) or Crimson-Gold (La Liga) Gradient Stage */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 ${
          isLegends
            ? 'bg-[radial-gradient(ellipse_at_75%_88%,rgba(232,193,96,0.52),transparent_56%),radial-gradient(ellipse_at_12%_75%,rgba(196,154,60,0.34),transparent_50%),linear-gradient(180deg,#050505_0%,#0B0A07_18%,#261E0F_56%,#80652E_100%)]'
            : 'bg-[radial-gradient(ellipse_at_75%_88%,rgba(218,162,78,0.42),transparent_56%),radial-gradient(ellipse_at_16%_76%,rgba(185,28,28,0.42),transparent_52%),linear-gradient(180deg,#070507_0%,#150A0E_18%,#2E1117_56%,#6B2C22_100%)]'
        }`}
      />

      {/* Subtle Ambient Gold Dust Specks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 opacity-35 bg-[radial-gradient(circle_at_22%_38%,rgba(255,235,170,0.55)_1px,transparent_1.5px),radial-gradient(circle_at_68%_46%,rgba(255,235,170,0.45)_1px,transparent_1.5px),radial-gradient(circle_at_44%_72%,rgba(255,235,170,0.5)_1.2px,transparent_1.7px),radial-gradient(circle_at_84%_28%,rgba(255,235,170,0.4)_1px,transparent_1.5px)] bg-[length:260px_220px]"
      />

      {/* TOP HEADER matching IMG_0052 */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 pt-2.5 pb-1.5 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none drop-shadow">
            {liveEvent.name}
          </h1>
        </div>

        {/* Right Currency Pills + Cart + Home matching IMG_0052 */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="h-8 px-2.5 rounded-full bg-black/55 border border-white/20 flex items-center gap-1.5 whitespace-nowrap">
            <img src="/icons/fc/shards.png" alt="" referrerPolicy="no-referrer" className="w-4 h-4 object-contain shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {(club.rankUpPoints ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="h-8 px-2.5 rounded-full bg-black/55 border border-white/20 flex items-center gap-1.5 whitespace-nowrap">
            <img src="/icons/fc/gems.png" alt="" referrerPolicy="no-referrer" className="w-4 h-4 object-contain shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {club.gems.toLocaleString()}
            </span>
          </div>

          <div className="h-8 px-2.5 rounded-full bg-black/55 border border-white/20 hidden sm:flex items-center gap-1.5 whitespace-nowrap">
            <img src="/icons/fc/coins.png" alt="" referrerPolicy="no-referrer" className="w-4 h-4 object-contain shrink-0" />
            <span className="font-mono-tabular text-xs font-black text-amber-200 tabular-nums">
              {club.shards.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenLaLigaDraft}
            title="Open Event Drafts"
            aria-label="Open Event Drafts"
            className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            title="Home"
            aria-label="Home"
            className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* HORIZONTAL TAB BAR: INTRO | MAIN | REWARDS | GALLERY matching IMG_0052 */}
      <nav
        aria-label="Event tabs"
        className={`relative z-20 flex items-center gap-1.5 px-4 sm:px-8 pb-2 border-b shrink-0 ${
          isLegends ? 'border-[#D9BA66]/55' : 'border-[#E59A6C]/50'
        }`}
      >
        {(
          [
            { id: 'intro', label: 'INTRO' },
            { id: 'main', label: 'MAIN' },
            { id: 'rewards', label: 'REWARDS' },
            { id: 'gallery', label: 'GALLERY' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-w-[82px] sm:min-w-[118px] h-9 px-3 sm:px-5 text-xs sm:text-sm font-display font-black uppercase tracking-wider cursor-pointer transition-all ${
                isActive
                  ? `bg-[#1B1710]/95 ${accentBorder} border-2 text-white shadow-[0_0_16px_rgba(246,215,130,0.2)]`
                  : 'bg-[#1D1D1E]/85 border border-white/15 text-slate-300 hover:text-white hover:bg-[#2A2A2D]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}

        <div className="ml-auto hidden md:flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-slate-200/90">
          <Clock className={`w-3.5 h-3.5 ${accentText}`} />
          <span>Resets in {formatResetClock(resetSec)}</span>
        </div>
      </nav>

      {/* Reward Toast */}
      {toast && (
        <div className="relative z-30 mx-4 sm:mx-6 mt-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#10B981] to-[#14B8A6] text-[#03140D] font-mono-tabular text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shrink-0">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* MAIN STAGE */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* TAB: MAIN — Horizontal Connected Node Roadmap matching IMG_0052 */}
        {activeTab === 'main' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            {/* Scrollable Node Map */}
            <div className="flex-1 min-h-0 overflow-x-auto overflow-y-auto px-4 sm:px-8 py-3 flex items-center">
              <div className="relative min-w-[960px] w-full max-w-[1180px] mx-auto h-[375px] shrink-0">
                {/* Top-Left Week 1 Heading matching IMG_0052 */}
                <div className="absolute left-0 top-1 max-w-[270px] z-10">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-3xl sm:text-4xl font-black text-white leading-none drop-shadow">
                      Week 1
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase tracking-wider ${
                        isLegends
                          ? 'bg-[#F5D27A]/20 border border-[#F5D27A]/50 text-[#FDE68A]'
                          : 'bg-[#FF4B44]/20 border border-[#FF4B44]/50 text-[#FFA19D]'
                      }`}
                    >
                      {completedCount}/5 Done
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-white/90 leading-snug mt-1.5 drop-shadow">
                    {isLegends
                      ? 'Earn Rank Up Points & Gems by completing skill games and icon matches on the path.'
                      : 'Earn Rank Up Points & Gems by completing daily La Liga skill games and showcase matches.'}
                  </p>
                </div>

                {/* SVG Straight Connecting Path Lines (matching IMG_0052 exact crisp geometry) */}
                <svg
                  viewBox="0 0 1000 375"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  {/* Main horizontal spine */}
                  <line
                    x1="82"
                    y1="198"
                    x2="928"
                    y2="198"
                    stroke={accentLine}
                    strokeWidth="2.5"
                    strokeOpacity="0.92"
                  />
                  {/* Upper branch from Node 3 (x=365) straight up to upper skill node */}
                  <line
                    x1="365"
                    y1="198"
                    x2="365"
                    y2="78"
                    stroke={accentLine}
                    strokeWidth="2.2"
                    strokeOpacity="0.85"
                  />
                  {/* Horizontal top connector across upper branch */}
                  <line
                    x1="365"
                    y1="78"
                    x2="660"
                    y2="78"
                    stroke={accentLineDim}
                    strokeWidth="2"
                  />
                  {/* Upper branch from Milestone 1 (x=515) up to Milestone/Star node */}
                  <line
                    x1="515"
                    y1="198"
                    x2="515"
                    y2="78"
                    stroke={accentLine}
                    strokeWidth="2.2"
                    strokeOpacity="0.85"
                  />
                  {/* Lower branch from Node 4 (x=660) down */}
                  <line
                    x1="660"
                    y1="198"
                    x2="660"
                    y2="308"
                    stroke={accentLine}
                    strokeWidth="2.2"
                    strokeOpacity="0.85"
                  />
                  {/* Horizontal bottom branch to Node 5 bonus */}
                  <line
                    x1="660"
                    y1="308"
                    x2="808"
                    y2="308"
                    stroke={accentLine}
                    strokeWidth="2.2"
                    strokeOpacity="0.85"
                  />
                  {/* Vertical drop connecting right lower branch */}
                  <line
                    x1="808"
                    y1="198"
                    x2="808"
                    y2="308"
                    stroke={accentLineDim}
                    strokeWidth="2"
                  />
                </svg>

                {/* --- UPPER BRANCH --- */}
                {/* Top Node (x=365, y=78) -> Node 2 (or 1st skill) */}
                <div className="absolute left-[36.5%] top-[78px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[1])}
                </div>

                {/* Top Center Milestone 1 Chest (x=515, y=78) */}
                <div className="absolute left-[51.5%] top-[78px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderMilestoneCircle(ms1, ms1Unlocked, ms1Claimed)}
                </div>

                {/* Top Featured Star Player Card (x=660, y=78) matching Hummels slot concept */}
                {featuredStar && (
                  <div className="absolute left-[66%] top-[78px] -translate-x-1/2 -translate-y-1/2 z-10 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('gallery')}
                      title={`View ${featuredStar.name} & all Featured Stars`}
                      className="cursor-pointer transition-transform hover:scale-105 shrink-0 drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
                    >
                      <PlayerCard
                        player={featuredStar}
                        size="sm"
                        variant={isLegends ? 'legends' : 'laliga'}
                        rank={featuredRank}
                        inLineup={featuredOwned}
                      />
                    </button>
                    <div className="hidden sm:flex flex-col text-left max-w-[170px]">
                      <span
                        className={`text-[10px] font-mono-tabular font-black uppercase tracking-widest ${accentText}`}
                      >
                        {isLegends ? 'PES 3D Legend' : 'Featured Icon'}
                      </span>
                      <span className="text-xs font-bold text-white leading-tight drop-shadow mt-0.5">
                        {featuredStar.name} · {featuredStar.ovr} OVR
                      </span>
                      <button
                        type="button"
                        onClick={onOpenLaLigaDraft}
                        className={`mt-1.5 text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider text-left hover:underline cursor-pointer ${accentText}`}
                      >
                        Open Draft →
                      </button>
                    </div>
                  </div>
                )}

                {/* --- MAIN HORIZONTAL SPINE --- */}
                {/* Node 1 Hero Start (x=82, y=198) */}
                <div className="absolute left-[8.2%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[0], true)}
                </div>

                {/* Node 2 / Skill (x=224, y=198) */}
                <div className="absolute left-[22.4%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[1])}
                </div>

                {/* Node 3 / Match (x=365, y=198) */}
                <div className="absolute left-[36.5%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[2])}
                </div>

                {/* Spine Milestone 1 Chest (x=515, y=198) */}
                <div className="absolute left-[51.5%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderMilestoneCircle(ms1, ms1Unlocked, ms1Claimed)}
                  <div className="absolute top-[86px] left-1/2 -translate-x-1/2 flex items-center gap-1 text-[10px] font-mono-tabular font-bold text-white/90 whitespace-nowrap drop-shadow">
                    <Clock className="w-3 h-3 text-[#4ADE80]" />
                    <span>Resets: </span>
                    <span className="text-[#4ADE80]">{formatResetClock(resetSec)}</span>
                  </div>
                </div>

                {/* Node 4 / Claim or Drill (x=660, y=198) */}
                <div className="absolute left-[66%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[3])}
                </div>

                {/* Node 5 / Showcase Match (x=808, y=198) */}
                <div className="absolute left-[80.8%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderChallengeCircle(nodes[4])}
                </div>

                {/* Right End Milestone 2 Grand Chest (x=928, y=198) */}
                <div className="absolute left-[92.8%] top-[198px] -translate-x-1/2 -translate-y-1/2 z-10">
                  {renderMilestoneCircle(ms2, ms2Unlocked, ms2Claimed)}
                </div>

                {/* --- LOWER BRANCH --- */}
                {/* Lower Node 4 -> Draft / Club Rank Up Shortcut (x=660, y=308) */}
                <div className="absolute left-[66%] top-[308px] -translate-x-1/2 -translate-y-1/2 z-10">
                  <button
                    type="button"
                    onClick={onOpenLaLigaDraft}
                    className="relative w-[56px] h-[56px] rounded-full bg-[#110D08]/92 border-2 border-white/25 hover:border-[#F6D782] flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    title="Open Event Draft Store"
                  >
                    <ShoppingCart className="w-5 h-5 text-[#F6D782]" />
                    <span className="absolute -bottom-5 px-1.5 py-0.5 rounded bg-black/55 font-mono-tabular text-[9px] font-bold uppercase text-[#F6D782] whitespace-nowrap">
                      Drafts
                    </span>
                  </button>
                </div>

                {/* Lower Node 5 -> Rank Up XI Shortcut (x=808, y=308) */}
                <div className="absolute left-[80.8%] top-[308px] -translate-x-1/2 -translate-y-1/2 z-10">
                  <button
                    type="button"
                    onClick={onOpenClub}
                    className="relative w-[56px] h-[56px] rounded-full bg-[#091813]/92 border-2 border-[#10B981]/60 hover:border-[#1DF59C] flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    title="Spend Rank Up Points in My Team"
                  >
                    <ArrowUpCircle className="w-6 h-6 text-[#1DF59C]" />
                    <span className="absolute -bottom-5 px-1.5 py-0.5 rounded bg-black/55 font-mono-tabular text-[9px] font-bold uppercase text-[#1DF59C] whitespace-nowrap">
                      Rank Up XI
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Dock: Selected Node Inspector & Instant Play/Claim Button */}
            {selectedNode && (
              <div className="shrink-0 px-4 sm:px-8 py-2.5 bg-black/72 backdrop-blur-md border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">
                    {renderNodeEmblem(selectedNode, selectedDone, !selectedDone)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-mono-tabular text-[10px] font-black uppercase tracking-widest ${accentText}`}>
                        NODE {selectedNode.order} · {selectedDone ? 'COMPLETED' : selectedNode.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-black uppercase text-white leading-tight truncate">
                      {selectedNode.title}
                    </h3>
                    <p className="text-[11px] text-slate-300 truncate max-w-md">
                      {selectedNode.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-extrabold">
                    <span className="px-2 py-1 rounded bg-[#0E241E] border border-[#10B981]/45 text-[#6EE7B7]">
                      +{selectedDone && !selectedClaimLocked
                        ? Math.round(selectedNode.rewardRankUpPoints * 0.35)
                        : selectedNode.rewardRankUpPoints}{' '}
                      RUP
                    </span>
                    <span className="px-2 py-1 rounded bg-[#24131D] border border-rose-400/40 text-rose-200">
                      +{(selectedDone && !selectedClaimLocked
                        ? Math.round(selectedNode.rewardGems * 0.35)
                        : selectedNode.rewardGems
                      ).toLocaleString()}{' '}
                      GEMS
                    </span>
                    {selectedNode.rewardShards > 0 && !selectedDone && (
                      <span className="hidden sm:inline px-2 py-1 rounded bg-[#0F2130] border border-cyan-400/40 text-cyan-200">
                        +{selectedNode.rewardShards} SHARDS
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={selectedClaimLocked}
                    onClick={() => handleRunNode(selectedNode)}
                    className={`min-h-[40px] px-5 py-2 rounded-full font-display text-base font-black uppercase tracking-wider flex items-center gap-2 transition-all whitespace-nowrap ${
                      selectedClaimLocked
                        ? 'bg-white/10 text-slate-400 border border-white/15 cursor-not-allowed'
                        : isLegends
                        ? 'bg-gradient-to-r from-[#FDE047] to-[#D97706] hover:brightness-110 text-[#1C1202] cursor-pointer shadow-lg'
                        : 'bg-gradient-to-r from-[#FF4B44] to-[#E11D48] hover:brightness-110 text-white cursor-pointer shadow-lg'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {selectedClaimLocked
                        ? 'Claimed Today'
                        : selectedDone
                        ? 'Replay Node'
                        : selectedNode.kind === 'claim'
                        ? 'Claim Free Gift'
                        : selectedNode.kind === 'match'
                        ? 'Play Match'
                        : 'Start Drill'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: INTRO */}
        {activeTab === 'intro' && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
            <div className="max-w-4xl mx-auto rounded-2xl border border-white/15 bg-black/58 backdrop-blur-md p-6 sm:p-8 flex flex-col gap-5 shadow-2xl">
              <div className={`flex items-center gap-2 text-xs font-mono-tabular font-bold uppercase tracking-widest ${accentText}`}>
                <Flame className="w-4 h-4" />
                <span>
                  {isLegends
                    ? 'LEGENDS PES 3D Icons Tour Active'
                    : 'LA LIGA Live Tour Active · Switches to LEGENDS Tomorrow!'}
                </span>
              </div>

              <h2 className="font-display text-4xl sm:text-5xl font-black uppercase text-white leading-none">
                {liveEvent.name} <span className={accentText}>WEEK 1</span>
              </h2>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                {isLegends
                  ? 'Progress along the connected Week 1 roadmap every day to earn Rank Up Points, Gems, and Shards while chasing upgraded 122–124 PES 3D Legends Icons like Henry, Maldini, Messi, Ronaldo, Modrić, Kane & Courtois.'
                  : "Progress along the daily La Liga challenge roadmap: claim today's free locker drop, beat Free Kick Targets, Penalties & Slalom Drills, and win the El Clásico 3v3 showcase to unlock Rank Up Points and bonus milestone chests."}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white/6 border border-white/12 p-4">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
                    TODAY CLEARED
                  </div>
                  <div className="font-display text-4xl font-black text-white mt-1 tabular-nums">
                    {completedCount}/5
                  </div>
                </div>
                <div className="rounded-xl bg-white/6 border border-white/12 p-4">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
                    ALL-TIME CLEARED
                  </div>
                  <div className="font-display text-4xl font-black text-[#1DF59C] mt-1 tabular-nums">
                    {eventState.totalChallengesCleared}
                  </div>
                </div>
                <div className="rounded-xl bg-white/6 border border-white/12 p-4">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
                    DAILY RESET ({cal.zoneAbbr})
                  </div>
                  <div className={`font-display text-3xl font-black mt-1.5 tabular-nums ${accentText}`}>
                    {formatResetClock(resetSec)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('main')}
                  className={`min-h-[44px] px-6 py-2 rounded-full font-display text-lg font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
                    isLegends
                      ? 'bg-[#FDE047] hover:brightness-110 text-[#1C1202]'
                      : 'bg-[#FF4B44] hover:brightness-110 text-white'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  Open Main Path
                </button>
                <button
                  type="button"
                  onClick={onOpenLaLigaDraft}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 font-display text-base font-black uppercase tracking-wider text-white flex items-center gap-2 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Event Drafts
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: REWARDS */}
        {activeTab === 'rewards' && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
            <div className="max-w-4xl mx-auto flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-3xl font-black uppercase text-white">
                    DAILY MILESTONE CHESTS
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Clear nodes on the Main path to unlock extra Rank Up Points, Gems, and Shards.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-black/50 border border-white/20 font-mono-tabular text-xs font-extrabold text-white">
                  {completedCount}/5 Cleared Today
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {LALIGA_MILESTONES.map((ms) => {
                  const unlocked = completedCount >= ms.requiredCount;
                  const claimed = eventState.claimedMilestoneIds.includes(ms.id);
                  return (
                    <div
                      key={ms.id}
                      className={`rounded-2xl p-5 border flex items-center justify-between gap-4 backdrop-blur-md ${
                        claimed
                          ? 'bg-[#0C1D19]/90 border-[#10B981]/55'
                          : unlocked
                          ? 'bg-gradient-to-br from-[#2F2107]/95 to-[#161005]/95 border-[#FDE047]'
                          : 'bg-black/62 border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                            claimed
                              ? 'bg-[#10B981]/20 text-[#10B981]'
                              : unlocked
                              ? 'bg-[#FDE047]/20 text-[#FDE047]'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          <Shield className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-display text-xl font-black uppercase text-white">
                            {ms.label} Bonus
                          </h3>
                          <div className="font-mono-tabular text-xs font-bold text-slate-200 mt-1">
                            +{ms.rewardRankUpPoints} RUP · +{ms.rewardGems.toLocaleString()} Gems · +{ms.rewardShards} Shards
                          </div>
                        </div>
                      </div>

                      {claimed ? (
                        <span className="px-3.5 py-2 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#6EE7B7] font-mono-tabular text-xs font-black uppercase whitespace-nowrap">
                          Claimed
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleClaimMilestone(ms.id)}
                          className="min-h-[40px] px-4 py-2 rounded-full bg-[#FDE047] hover:brightness-110 text-[#1C1202] font-display text-sm font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shadow"
                        >
                          Claim Chest
                        </button>
                      ) : (
                        <span className="px-3.5 py-2 rounded-full bg-white/8 border border-white/15 font-mono-tabular text-xs font-bold text-slate-300 whitespace-nowrap">
                          {completedCount}/{ms.requiredCount}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onOpenClub}
                className="mt-2 min-h-[48px] w-full sm:w-auto self-start px-6 py-2.5 rounded-full bg-gradient-to-r from-[#10B981] to-[#14B8A6] hover:brightness-110 text-[#03140D] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Users className="w-5 h-5" />
                <span>Spend Rank Up Points in My Team</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB: GALLERY */}
        {activeTab === 'gallery' && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
            <div className="max-w-6xl mx-auto flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className={`text-[11px] font-mono-tabular font-bold uppercase tracking-widest ${accentText}`}>
                    {isLegends ? 'PES 3D ICON EDITIONS' : 'LA LIGA HEADLINERS'}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-black uppercase text-white leading-none mt-0.5">
                    {isLegends ? 'LEGENDS GALLERY' : 'FEATURED STARS'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenLaLigaDraft}
                  className={`min-h-[40px] px-5 py-2 rounded-full font-display text-sm font-black uppercase tracking-wider cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    isLegends
                      ? 'bg-[#F5D27A] hover:brightness-110 text-[#1C1202]'
                      : 'bg-[#FF4B44] hover:brightness-110 text-white'
                  }`}
                >
                  <span>Open Draft</span>
                  <ChevronDown className="w-4 h-4 -rotate-90" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {liveEvent.featuredStars.map((id) => {
                  const player = PLAYERS[id];
                  if (!player) return null;
                  const rank = getPlayerRank(club, id);
                  const owned = club.ownedIds.includes(id);
                  return (
                    <div
                      key={id}
                      className="rounded-xl bg-black/58 border border-white/15 p-2.5 flex flex-col items-center gap-2 backdrop-blur-sm"
                    >
                      <PlayerCard
                        player={player}
                        size="sm"
                        variant={isLegends ? 'legends' : 'laliga'}
                        rank={rank}
                        inLineup={owned}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
