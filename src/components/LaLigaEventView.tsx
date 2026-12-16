import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Crosshair,
  Flame,
  Gem,
  Gift,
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
  const [resetSec, setResetSec] = useState(() => getSecondsUntilPtMidnight());
  const [toast, setToast] = useState<string | null>(null);
  const cal = getCaliforniaDateInfo();
  const liveEvent = getLiveEventConfig(cal.dateKey);
  const isLegends = liveEvent.isLegends;
  const eventState = syncLaLigaEventState(club);
  const completedCount = eventState.completedChallengeIds.length;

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
          `${res.challengeTitle}: +${res.rankUpPointsEarned} Rank Up Pts · +${res.gemsEarned.toLocaleString()} Gems!`,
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

  const renderNodeIcon = (node: LaLigaChallengeDef) => {
    if (node.kind === 'claim') return <Gift className="w-5 h-5" />;
    if (node.drill === 'freekick') return <Target className="w-5 h-5" />;
    if (node.drill === 'penalty') return <Crosshair className="w-5 h-5" />;
    if (node.drill === 'dribbling') return <Zap className="w-5 h-5" />;
    return <Trophy className="w-5 h-5" />;
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex flex-col bg-[#080B12] text-white overflow-hidden select-none">
      {/* Dynamic Backdrop: Crimson Coral (La Liga Today) or Obsidian Champagne Gold (Legends Tomorrow) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 ${
          isLegends
            ? 'bg-[radial-gradient(ellipse_at_18%_22%,rgba(245,210,122,0.28),transparent_52%),radial-gradient(ellipse_at_84%_25%,rgba(16,185,129,0.14),transparent_48%),linear-gradient(152deg,#0B0906_0%,#1D1508_48%,#070A12_100%)]'
            : 'bg-[radial-gradient(ellipse_at_18%_22%,rgba(255,75,68,0.28),transparent_52%),radial-gradient(ellipse_at_84%_25%,rgba(245,158,11,0.16),transparent_48%),linear-gradient(152deg,#0B070B_0%,#1A0C12_48%,#070A12_100%)]'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(114deg,transparent_28%,rgba(255,255,255,0.035)_28%,rgba(255,255,255,0.035)_36%,transparent_36%,transparent_66%,rgba(255,255,255,0.03)_66%,rgba(255,255,255,0.03)_70%,transparent_70%)]"
      />

      {/* TOP EVENT HEADER */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-2.5 border-b border-white/12 bg-[#0D0A10]/92 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            Home
          </button>

          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center font-display font-black text-base shadow-lg ${
                isLegends
                  ? 'bg-gradient-to-br from-[#FDE68A] to-[#B45309] text-[#1C1202]'
                  : 'bg-gradient-to-br from-[#FF4B44] to-[#B91C1C] text-white'
              }`}
            >
              {isLegends ? 'LG' : 'LL'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none">
                  {liveEvent.name}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase tracking-widest border ${
                    isLegends
                      ? 'bg-[#F5D27A]/20 border-[#F5D27A]/60 text-[#FFE28A]'
                      : 'bg-[#FF4B44]/20 border-[#FF4B44]/60 text-[#FF7A75]'
                  }`}
                >
                  LIVE EVENT
                </span>
              </div>
              <p className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-300 mt-0.5 flex items-center gap-1.5">
                <Clock className={`w-3 h-3 ${isLegends ? 'text-[#F5D27A]' : 'text-[#FF4B44]'}`} />
                <span>
                  {liveEvent.seasonLabel} · Resets in {formatResetClock(resetSec)} ({cal.zoneAbbr})
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Currencies + Club Rank Up Shortcut */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0D211B] border border-[#10B981]/55 flex items-center gap-1.5">
            <ArrowUpCircle className="w-4 h-4 text-[#10B981]" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {(club.rankUpPoints ?? 0).toLocaleString()}
            </span>
            <span className="font-mono-tabular text-[10px] font-bold text-[#6EE7B7] uppercase">
              RANK UP PTS
            </span>
          </div>

          <div className="min-h-[36px] px-3 py-1 rounded-lg bg-[#151320] border border-rose-400/40 flex items-center gap-1.5">
            <Gem className="w-3.5 h-3.5 text-rose-400" />
            <span className="font-mono-tabular text-xs font-black text-white tabular-nums">
              {club.gems.toLocaleString()}
            </span>
          </div>

          <div className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0E1E2B] border border-cyan-400/40 hidden sm:flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-mono-tabular text-xs font-black text-cyan-200 tabular-nums">
              {club.shards.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenClub}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#22C55E] text-[#03140D] font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            Rank Up XI
          </button>

          <button
            type="button"
            onClick={onOpenLaLigaDraft}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FF4B44] hover:brightness-110 text-white font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Drafts
          </button>
        </div>
      </header>

      {/* Reward Claim Toast */}
      {toast && (
        <div className="mx-4 sm:mx-6 mt-2.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#14B8A6] text-[#03140D] font-mono-tabular text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shrink-0">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* MAIN EVENT BODY */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 8 COLS: Daily Challenge Path & Milestones */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Hero Banner + Event Transition Notice */}
            <section
              className={`relative rounded-2xl overflow-hidden border p-4 sm:p-5 shadow-2xl ${
                isLegends
                  ? 'border-[#F5D27A]/55 bg-gradient-to-r from-[#241806] via-[#171209] to-[#101521]'
                  : 'border-[#FF4B44]/55 bg-gradient-to-r from-[#2D0B14] via-[#1C0D16] to-[#101521]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div
                    className={`flex items-center gap-2 text-[11px] font-mono-tabular font-bold uppercase tracking-widest ${
                      isLegends ? 'text-[#FFE28A]' : 'text-[#FF7A75]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>
                      {isLegends
                        ? 'La Liga Ended · LEGENDS PES 3D Icons Tour Active'
                        : 'LA LIGA Live Tour Active · Switches to LEGENDS Tomorrow!'}
                    </span>
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1 leading-none">
                    DAILY CHALLENGES &amp; <span className="text-[#10B981]">RANK UP POINTS</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl">
                    {isLegends
                      ? 'Earn daily Rank Up Points, Gems & Shards while chasing upgraded 122–124 PES 3D Legends Icons like Henry, Maldini, Messi, Ronaldo, Modrić, Kane & Courtois.'
                      : "Claim today's free locker drop, beat Free Kick Targets, Penalties & Slalom Drills, and win the El Clásico 3v3 showcase. Tomorrow the live tour switches to LEGENDS!"}
                  </p>
                </div>

                {/* Daily Progress Counter */}
                <div className="shrink-0 px-4 py-3 rounded-xl bg-black/45 border border-white/15 text-center min-w-[130px]">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
                    TODAY CLEARED
                  </div>
                  <div className="font-display text-4xl font-black text-[#FF4B44] leading-none mt-0.5 tabular-nums">
                    {completedCount}/5
                  </div>
                  <div className="text-[10px] font-mono-tabular font-bold text-[#10B981] mt-1">
                    {eventState.totalChallengesCleared} ALL-TIME
                  </div>
                </div>
              </div>

              {/* Daily Milestone Chest Track (2/4 and 4/4) */}
              <div className="mt-4 pt-3.5 border-t border-white/12 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {LALIGA_MILESTONES.map((ms) => {
                  const unlocked = completedCount >= ms.requiredCount;
                  const claimed = eventState.claimedMilestoneIds.includes(ms.id);
                  return (
                    <div
                      key={ms.id}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
                        claimed
                          ? 'bg-[#0C1D19] border-[#10B981]/45'
                          : unlocked
                          ? 'bg-gradient-to-r from-[#2A1D08] to-[#1A1409] border-[#FDE047]'
                          : 'bg-[#0C111B]/85 border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-[#FDE047]" />
                          <span className="font-display text-base font-black uppercase text-white">
                            {ms.label} Bonus
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] font-bold text-slate-300 mt-0.5">
                          +{ms.rewardRankUpPoints} RUP · +{ms.rewardGems.toLocaleString()} Gems · +{ms.rewardShards} Shards
                        </div>
                      </div>

                      {claimed ? (
                        <span className="px-3 py-1.5 rounded-lg bg-[#10B981]/20 border border-[#10B981]/50 text-[#6EE7B7] font-mono-tabular text-[11px] font-black uppercase whitespace-nowrap">
                          Claimed
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleClaimMilestone(ms.id)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#FDE047] hover:brightness-110 text-[#1C1202] font-display text-sm font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shadow"
                        >
                          Claim Chest
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-lg bg-white/6 border border-white/10 font-mono-tabular text-[11px] font-bold text-slate-400 whitespace-nowrap">
                          {completedCount}/{ms.requiredCount}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* FC Mobile Path of Daily Challenges */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {liveEvent.challenges.map((node) => {
                const done = eventState.completedChallengeIds.includes(node.id);
                const claimLocked = node.kind === 'claim' && done;

                return (
                  <div
                    key={node.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all shadow-lg ${
                      done
                        ? 'bg-[#0C1816] border-[#10B981]/55'
                        : 'bg-[#101622] border-white/12 hover:border-[#FF4B44]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-black uppercase tracking-wider ${
                            done
                              ? 'bg-[#10B981]/20 text-[#6EE7B7] border border-[#10B981]/50'
                              : node.kind === 'match'
                              ? 'bg-[#FF4B44] text-white'
                              : 'bg-white/10 text-amber-200 border border-white/15'
                          }`}
                        >
                          NODE {node.order} · {done ? 'COMPLETED' : node.badge}
                        </span>
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            done
                              ? 'bg-[#10B981] text-[#03140D]'
                              : 'bg-[#1A2233] text-[#FF4B44] border border-white/10'
                          }`}
                        >
                          {done ? <CheckCircle2 className="w-5 h-5" /> : renderNodeIcon(node)}
                        </div>
                      </div>

                      <h3 className="font-display text-xl font-black uppercase tracking-wide text-white mt-2.5 leading-tight">
                        {node.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 leading-snug">
                        {node.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
                      {/* Rewards Strip */}
                      <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] font-extrabold">
                        <span className="px-2 py-0.5 rounded bg-[#0E241E] border border-[#10B981]/45 text-[#6EE7B7]">
                          +{done && !claimLocked ? Math.round(node.rewardRankUpPoints * 0.35) : node.rewardRankUpPoints} RUP
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#24131D] border border-rose-400/40 text-rose-200">
                          +{(done && !claimLocked ? Math.round(node.rewardGems * 0.35) : node.rewardGems).toLocaleString()} GEMS
                        </span>
                        {node.rewardShards > 0 && !done && (
                          <span className="px-2 py-0.5 rounded bg-[#0F2130] border border-cyan-400/40 text-cyan-200">
                            +{node.rewardShards} SHARDS
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={claimLocked}
                        onClick={() => handleRunNode(node)}
                        className={`min-h-[42px] w-full px-4 py-2 rounded-xl font-display text-base font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                          claimLocked
                            ? 'bg-white/6 text-slate-400 border border-white/10 cursor-not-allowed'
                            : done
                            ? 'bg-[#16283B] hover:bg-[#1E3650] border border-[#38BDF8]/45 text-white cursor-pointer'
                            : 'bg-gradient-to-r from-[#FF4B44] to-[#E11D48] hover:brightness-110 text-white cursor-pointer shadow-[0_6px_20px_rgba(255,75,68,0.35)]'
                        }`}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {claimLocked
                            ? 'Claimed Today'
                            : done
                            ? 'Replay for Bonus RUP'
                            : node.kind === 'claim'
                            ? 'Claim Free Gift'
                            : node.kind === 'match'
                            ? 'Play Match'
                            : 'Start Drill'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>

          {/* RIGHT 4 COLS: Featured Event Icons & Rank Up Reminder */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <section className="rounded-2xl border border-white/12 bg-[#0D131F]/92 p-4 flex flex-col gap-3 shadow-xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <div
                    className={`text-[10px] font-mono-tabular uppercase tracking-widest font-bold ${
                      isLegends ? 'text-[#FFE28A]' : 'text-[#FF7A75]'
                    }`}
                  >
                    {isLegends ? 'PES 3D ICON EDITIONS' : 'LA LIGA HEADLINERS'}
                  </div>
                  <h3 className="font-display text-2xl font-black uppercase text-white leading-none mt-0.5">
                    {isLegends ? 'LEGENDS ICONS' : 'FEATURED ICONS'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onOpenLaLigaDraft}
                  className={`px-3 py-1.5 rounded-lg font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                    isLegends
                      ? 'bg-[#F5D27A] hover:brightness-105 text-[#1C1202]'
                      : 'bg-[#FF4B44] hover:brightness-110 text-white'
                  }`}
                >
                  Open Draft →
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
                {liveEvent.featuredStars.map((id) => {
                  const player = PLAYERS[id];
                  if (!player) return null;
                  const rank = getPlayerRank(club, id);
                  const owned = club.ownedIds.includes(id);
                  return (
                    <div
                      key={id}
                      className="rounded-xl bg-[#090E17] border border-white/10 p-2 flex flex-col items-center gap-1.5"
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

              <button
                type="button"
                onClick={onOpenClub}
                className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#14B8A6] hover:brightness-110 text-[#03140D] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <ArrowUpCircle className="w-5 h-5" />
                <span>Spend Rank Up Points in My Club</span>
              </button>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
};
