import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ClipboardList,
  Crown,
  Flame,
  Gem,
  Home,
  Info,
  Play,
  RotateCcw,
  Shield,
  Shirt,
  Sparkles,
  Star,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  DIVISION_LADDER,
  DivisionRivalsState,
  estimateLeaderboardRank,
  findRankedOpponent,
  formatCountdownMs,
  getActiveVsAttackCaptain,
  getDivisionDef,
  MatchmakingOpponent,
  SEASON_SOFT_RESET_DROP,
  WEEKLY_BASE_WINS,
  WEEKLY_UPGRADED_WINS,
} from '../game/divisionRivalsStore';
import { calculateSquadOvr, WIN_REWARD_GEMS } from '../game/clubStore';
import { ClubState, SquadSource } from '../game/types';
import { PlayerPreview3D } from './PlayerPreview3D';

interface VsAttackLobbyViewProps {
  club: ClubState;
  divisionState: DivisionRivalsState;
  squadSource: SquadSource;
  onChangeSquadSource: (src: SquadSource) => void;
  onBack: () => void;
  onOpenClub: () => void;
  onOpenPacks: () => void;
  onClaimWeeklyReward: (tier: 'base' | 'upgraded') => {
    gemsEarned: number;
    shardsEarned: number;
  } | null;
  onSimulateSeasonReset: () => string | null;
  onStartVsAttackMatch: (params: {
    isRanked: boolean;
    squadSource: SquadSource;
    opponent: MatchmakingOpponent;
  }) => void;
}

type ModalTab = 'ladder' | 'history' | 'rules' | null;

export const VsAttackLobbyView: React.FC<VsAttackLobbyViewProps> = ({
  club,
  divisionState,
  squadSource,
  onChangeSquadSource,
  onBack,
  onOpenClub,
  onOpenPacks,
  onClaimWeeklyReward,
  onSimulateSeasonReset,
  onStartVsAttackMatch,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeModal, setActiveModal] = useState<ModalTab>(null);
  const [matchmakingOpp, setMatchmakingOpp] = useState<MatchmakingOpponent | null>(
    null,
  );
  const [matchmakingReady, setMatchmakingReady] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  const currentDiv = getDivisionDef(divisionState.divisionIndex);
  const nextDiv =
    divisionState.divisionIndex < DIVISION_LADDER.length - 1
      ? getDivisionDef(divisionState.divisionIndex + 1)
      : null;

  const { profile: captainProfile, ovr: activeOvr } = useMemo(
    () => getActiveVsAttackCaptain(club, squadSource),
    [club, squadSource],
  );
  const clubOvr = useMemo(() => calculateSquadOvr(club), [club]);

  const seasonDaysRemaining = Math.max(
    1,
    Math.ceil((divisionState.seasonEndsAtMs - nowMs) / (24 * 60 * 60 * 1000)),
  );
  const weeklyRemainingMs = Math.max(0, divisionState.weeklyCycleEndsAtMs - nowMs);
  const weeklyCountdown = formatCountdownMs(weeklyRemainingMs);

  const isCheckpointProtected =
    divisionState.stars === 0 ||
    currentDiv.checkpoints.includes(divisionState.stars);
  const estimatedRank = useMemo(
    () => estimateLeaderboardRank(divisionState),
    [divisionState],
  );

  const baseUnlocked = divisionState.weeklyWins >= WEEKLY_BASE_WINS;
  const upgradedUnlocked = divisionState.weeklyWins >= WEEKLY_UPGRADED_WINS;

  const handleBeginRankedMatchmaking = () => {
    const opp = findRankedOpponent(divisionState, activeOvr);
    setMatchmakingOpp(opp);
    setMatchmakingReady(false);
    window.setTimeout(() => {
      setMatchmakingReady(true);
    }, 950);
  };

  const handleConfirmRankedKickoff = () => {
    if (!matchmakingOpp) return;
    const opp = matchmakingOpp;
    setMatchmakingOpp(null);
    setMatchmakingReady(false);
    onStartVsAttackMatch({
      isRanked: true,
      squadSource,
      opponent: opp,
    });
  };

  const handleLaunchUnranked = () => {
    const opp = findRankedOpponent(divisionState, activeOvr);
    onStartVsAttackMatch({
      isRanked: false,
      squadSource,
      opponent: {
        ...opp,
        clubName: 'Unranked Sparring XI',
      },
    });
  };

  const handleClaim = (tier: 'base' | 'upgraded') => {
    const res = onClaimWeeklyReward(tier);
    if (!res) return;
    setToastMsg(
      `Claimed ${tier === 'upgraded' ? 'Upgraded' : 'Base'} Weekly Reward: +${res.gemsEarned.toLocaleString()} Gems & +${res.shardsEarned} Shards!`,
    );
  };

  const handleTestSeasonReset = () => {
    const msg = onSimulateSeasonReset();
    if (msg) setToastMsg(msg);
  };

  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-[#06091a] text-white flex flex-col select-none">
      {/* FC Mobile Stadium Arena Purple/Indigo/Cyan Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(88, 28, 135, 0.45), transparent 65%), radial-gradient(ellipse 55% 48% at 15% 18%, rgba(168, 85, 247, 0.25), transparent 60%), radial-gradient(ellipse 50% 50% at 88% 25%, rgba(6, 182, 212, 0.2), transparent 60%), linear-gradient(155deg, #060918 0%, #0f1538 48%, #1d1138 100%)',
          }}
        />
        {/* Angled Stadium Light Shards */}
        <svg
          className="absolute inset-0 w-full h-full opacity-35"
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
        >
          <polygon points="0,0 440,0 260,900 0,900" fill="#1e1b4b" fillOpacity="0.45" />
          <polygon points="440,0 780,0 640,420 260,900" fill="#4c1d95" fillOpacity="0.24" />
          <polygon points="940,0 1600,0 1600,480 1120,660" fill="#1e1b4b" fillOpacity="0.42" />
          <line x1="440" y1="0" x2="260" y2="900" stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="1.5" />
          <line x1="940" y1="0" x2="1120" y2="660" stroke="#e879f9" strokeOpacity="0.25" strokeWidth="1.5" />
          {/* Subtle Bottom-Left Goal Net Silhouette matching screenshot */}
          <g stroke="#e879f9" strokeOpacity="0.22" strokeWidth="2" fill="none">
            <path d="M-20,690 L380,580 L380,860 L-20,900" />
            <line x1="50" y1="670" x2="50" y2="890" />
            <line x1="130" y1="648" x2="130" y2="880" />
            <line x1="210" y1="626" x2="210" y2="872" />
            <line x1="295" y1="603" x2="295" y2="865" />
            <line x1="-20" y1="745" x2="380" y2="640" />
            <line x1="-20" y1="805" x2="380" y2="710" />
          </g>
        </svg>
      </div>

      {/* TOP HEADER BAR */}
      <header className="relative z-10 shrink-0 px-4 sm:px-7 pt-3 pb-2.5 flex items-center justify-between gap-3">
        {/* Left: Back Circle + Season Timer + VS ATTACK + Info Button */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Menu"
            className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-300">
              SEASON {divisionState.seasonNumber} ENDS IN: {seasonDaysRemaining} DAYS
            </div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none">
                VS ATTACK
              </h1>
              <button
                type="button"
                onClick={() => setActiveModal('rules')}
                aria-label="Division Rivals Rules and Formulas"
                className="w-6 h-6 rounded-full bg-white/90 hover:bg-white text-[#0b1124] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 shrink-0"
              >
                <Info className="w-3.5 h-3.5 stroke-[2.6]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Currency + Ladder + Club + Home */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenPacks}
            className="h-9 px-3 rounded-full bg-black/50 hover:bg-black/70 border border-white/15 flex items-center gap-2 text-xs font-mono-tabular font-bold cursor-pointer"
          >
            <Gem className="w-4 h-4 text-rose-400" />
            <span className="tabular-nums">{club.gems.toLocaleString()}</span>
            <span className="w-4 h-4 rounded-full bg-white/15 flex items-center justify-center text-[11px]">
              +
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('ladder')}
            title="Division Ladder & Checkpoints"
            aria-label="Division Ladder and Checkpoints"
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 flex items-center justify-center text-amber-300 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenClub}
            title="My Club Squad"
            aria-label="My Club Squad"
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 flex items-center justify-center text-cyan-300 cursor-pointer"
          >
            <Shield className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            title="Home"
            aria-label="Home"
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* FLOATING TOAST */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0b1736]/95 border border-[#34f5a3]/60 text-xs font-semibold text-white shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* MAIN 3-COLUMN ARENA STAGE */}
      <main className="relative z-10 flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-7 py-2 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center overflow-y-auto">
        {/* LEFT COLUMN: REWARDS CARD + WEEKLY MILESTONES + 3 ACTION CIRCLES */}
        <section className="lg:col-span-4 flex flex-col gap-2.5 max-w-md w-full mx-auto lg:mx-0">
          <div className="rounded-2xl border border-cyan-400/30 bg-[#0b132b]/78 backdrop-blur-md p-3.5 flex flex-col gap-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            {/* Campaign Title matching ANNIVERSARY / Division Rivals crest */}
            <div className="flex items-center justify-center gap-3 py-1">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-white to-slate-300 text-[#0a1026] font-display text-2xl font-black flex items-center justify-center shadow-md">
                V
              </div>
              <div>
                <div className="font-display text-2xl font-black uppercase tracking-wider text-white leading-none">
                  DIVISION RIVALS
                </div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-[#34f5a3] mt-0.5">
                  PLAY IT BACK · SEASON {divisionState.seasonNumber}
                </div>
              </div>
            </div>

            {/* Magenta/Purple Division Rewards Strip */}
            <button
              type="button"
              onClick={() => setActiveModal('ladder')}
              className="rounded-xl p-3 bg-gradient-to-r from-[#7e22ce] via-[#a855f7] to-[#2563eb] border border-white/20 flex items-center justify-between gap-2 text-left cursor-pointer hover:brightness-110 transition-all shadow-lg"
            >
              <div>
                <div className="text-[11px] font-display font-black uppercase tracking-wider text-white">
                  {currentDiv.name}
                </div>
                <div className="font-display text-base font-black uppercase text-white leading-tight">
                  REWARDS
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative flex flex-col items-center">
                  <div className="w-9 h-9 rounded-full bg-sky-500/35 border border-white/40 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-cyan-200" />
                  </div>
                  {baseUnlocked && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22c55e] border border-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="relative flex flex-col items-center">
                  <div className="w-9 h-9 rounded-full bg-rose-500/35 border border-white/40 flex items-center justify-center">
                    <Gem className="w-4 h-4 text-rose-200" />
                  </div>
                  {upgradedUnlocked && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22c55e] border border-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                    </span>
                  )}
                </div>
              </div>
            </button>

            {/* Weekly Win Cycle Tracker Box (Gold Ball Motif matching screenshot) */}
            <div className="rounded-xl border border-white/15 bg-gradient-to-r from-[#131b36] via-[#1c2345] to-[#111936] p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 flex items-center justify-center text-[#1a1003] font-display font-black text-base shadow shrink-0">
                    {divisionState.weeklyWins}W
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-black uppercase tracking-wide text-white truncate">
                      Weekly Rewards ({divisionState.weeklyWins}/{WEEKLY_UPGRADED_WINS} Wins)
                    </div>
                    <div className="text-[10px] font-mono-tabular text-slate-300">
                      {divisionState.weeklyPoints} Weekly Pts · Base @{WEEKLY_BASE_WINS}W · Max @{WEEKLY_UPGRADED_WINS}W
                    </div>
                  </div>
                </div>
              </div>

              {/* Base & Upgraded Claim Buttons */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-black/30 border border-white/10 flex flex-col justify-between gap-1.5">
                  <div className="font-mono-tabular text-slate-300">
                    Base ({WEEKLY_BASE_WINS}W):{' '}
                    <strong className="text-white">
                      {currentDiv.weeklyBaseGems.toLocaleString()}G
                    </strong>
                  </div>
                  <button
                    type="button"
                    disabled={!baseUnlocked || divisionState.weeklyBaseClaimed}
                    onClick={() => handleClaim('base')}
                    className={`py-1 rounded font-bold uppercase tracking-wider text-[10px] ${
                      divisionState.weeklyBaseClaimed
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : baseUnlocked
                          ? 'bg-[#34f5a3] text-[#051612] hover:brightness-110 cursor-pointer'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {divisionState.weeklyBaseClaimed
                      ? 'Claimed'
                      : baseUnlocked
                        ? 'Claim Base'
                        : `${Math.max(0, WEEKLY_BASE_WINS - divisionState.weeklyWins)} More W`}
                  </button>
                </div>

                <div className="p-2 rounded-lg bg-black/30 border border-white/10 flex flex-col justify-between gap-1.5">
                  <div className="font-mono-tabular text-slate-300">
                    Upgraded ({WEEKLY_UPGRADED_WINS}W):{' '}
                    <strong className="text-amber-300">
                      {currentDiv.weeklyUpgradedGems.toLocaleString()}G
                    </strong>
                  </div>
                  <button
                    type="button"
                    disabled={!upgradedUnlocked || divisionState.weeklyUpgradedClaimed}
                    onClick={() => handleClaim('upgraded')}
                    className={`py-1 rounded font-bold uppercase tracking-wider text-[10px] ${
                      divisionState.weeklyUpgradedClaimed
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : upgradedUnlocked
                          ? 'bg-amber-400 text-[#191003] hover:brightness-110 cursor-pointer'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {divisionState.weeklyUpgradedClaimed
                      ? 'Claimed'
                      : upgradedUnlocked
                        ? 'Claim Max'
                        : `${Math.max(0, WEEKLY_UPGRADED_WINS - divisionState.weeklyWins)} More W`}
                  </button>
                </div>
              </div>
            </div>

            {/* 3 Circular Cyan Action Buttons matching screenshot */}
            <div className="flex items-center justify-around pt-1">
              <button
                type="button"
                onClick={onOpenClub}
                title="Customize Active Club Squad"
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#091533] border-2 border-cyan-400/55 group-hover:border-[#34f5a3] flex items-center justify-center transition-colors">
                  <Shirt className="w-5 h-5 text-white" />
                </span>
                <span className="text-[10px] text-slate-300 font-semibold">Squad</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('ladder')}
                title="Division Ladder & Checkpoints"
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#091533] border-2 border-cyan-400/55 group-hover:border-[#34f5a3] flex items-center justify-center transition-colors">
                  <Crown className="w-5 h-5 text-amber-300" />
                </span>
                <span className="text-[10px] text-slate-300 font-semibold">Divisions</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('history')}
                title="Recent Matches & Rules"
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#091533] border-2 border-cyan-400/55 group-hover:border-[#34f5a3] flex items-center justify-center transition-colors">
                  <ClipboardList className="w-5 h-5 text-white" />
                </span>
                <span className="text-[10px] text-slate-300 font-semibold">History</span>
              </button>
            </div>
          </div>

          {/* Bottom-Left VSA OVR Selector matching screenshot */}
          <button
            type="button"
            onClick={() =>
              onChangeSquadSource(squadSource === 'legends' ? 'club' : 'legends')
            }
            className="w-full sm:w-56 px-4 py-2 rounded-xl border border-white/15 bg-[#091229]/90 hover:border-cyan-400/50 flex items-center justify-between text-xs font-mono-tabular cursor-pointer transition-colors"
          >
            <span className="font-bold text-slate-300">
              VSA · {squadSource === 'legends' ? 'LEGENDS' : 'MY CLUB'}
            </span>
            <span className="font-black text-white flex items-center gap-1.5">
              <span>{activeOvr}</span>
              <span className="text-[#34f5a3]">▲</span>
            </span>
          </button>
        </section>

        {/* CENTER COLUMN: 3D STAR CAPTAIN IN FULL ARENA */}
        <section className="lg:col-span-4 relative flex flex-col items-center justify-center min-h-[14rem] sm:min-h-[18rem] lg:h-full">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.16), transparent 64%)',
            }}
          />
          <PlayerPreview3D
            profile={captainProfile}
            cameraView="hero"
            theme="dark"
            className="w-full h-[clamp(13rem,36dvh,22rem)]"
          />
          <div className="pointer-events-none mt-2 px-4 py-1.5 rounded-xl bg-[#070D20]/88 border border-cyan-400/30 text-center shadow-lg">
            <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-cyan-300">
              {squadSource === 'club' ? `My Club XI (${clubOvr} OVR)` : 'Legends Attack (122 OVR)'}
            </div>
            <div className="font-display text-xl font-black uppercase tracking-wide text-white leading-tight">
              #{captainProfile.number} {captainProfile.name}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: DIVISION CREST CARD + COUNTDOWN + DUAL PLAY BUTTONS */}
        <section className="lg:col-span-4 flex flex-col gap-3 max-w-md w-full mx-auto lg:mx-0">
          <div className="relative rounded-2xl border border-white/15 bg-[#0b132b]/82 backdrop-blur-md px-4 pt-3.5 pb-4 flex flex-col items-center text-center shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-white">
              {currentDiv.name}
            </h2>

            {/* Stars & Streak Readout */}
            <div className="flex items-center justify-center gap-2.5 mt-1 font-mono-tabular">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
              <span className="text-xl font-black text-white">
                {currentDiv.starsRequired !== null
                  ? `x${divisionState.stars} / ${currentDiv.starsRequired}`
                  : `x${divisionState.stars}`}
              </span>
              {divisionState.winStreak >= 2 && (
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  2x Streak ({divisionState.winStreak}W)
                </span>
              )}
            </div>

            {/* Ornate Laurel Division Crest SVG matching screenshot */}
            <div className="my-2 relative flex items-center justify-center">
              <svg viewBox="0 0 240 200" className="w-[9.5rem] h-[7.5rem] sm:w-[11rem] sm:h-[8.75rem] drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                <defs>
                  <linearGradient id="crestGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={currentDiv.crestBgFrom} />
                    <stop offset="100%" stopColor={currentDiv.crestBgTo} />
                  </linearGradient>
                  <linearGradient id="goldRim" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#a16207" />
                  </linearGradient>
                </defs>
                {/* Golden Laurel Wreaths */}
                <g fill="url(#goldRim)" opacity="0.92">
                  <ellipse cx="46" cy="112" rx="14" ry="7" transform="rotate(-35 46 112)" />
                  <ellipse cx="38" cy="92" rx="14" ry="7" transform="rotate(-15 38 92)" />
                  <ellipse cx="42" cy="70" rx="13" ry="6.5" transform="rotate(15 42 70)" />
                  <ellipse cx="56" cy="52" rx="12" ry="6" transform="rotate(35 56 52)" />
                  <ellipse cx="64" cy="130" rx="14" ry="7" transform="rotate(-55 64 130)" />
                  <ellipse cx="86" cy="146" rx="15" ry="7" transform="rotate(-70 86 146)" />

                  <ellipse cx="194" cy="112" rx="14" ry="7" transform="rotate(35 194 112)" />
                  <ellipse cx="202" cy="92" rx="14" ry="7" transform="rotate(15 202 92)" />
                  <ellipse cx="198" cy="70" rx="13" ry="6.5" transform="rotate(-15 198 70)" />
                  <ellipse cx="184" cy="52" rx="12" ry="6" transform="rotate(-35 184 52)" />
                  <ellipse cx="176" cy="130" rx="14" ry="7" transform="rotate(55 176 130)" />
                  <ellipse cx="154" cy="146" rx="15" ry="7" transform="rotate(70 154 146)" />
                </g>

                {/* Triangular/Shield Crest */}
                <polygon
                  points="58,34 182,34 120,152"
                  fill="url(#crestGrad)"
                  stroke="url(#goldRim)"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <polygon
                  points="72,44 168,44 120,136"
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.32"
                  strokeWidth="2"
                />

                {/* Division Number / Emblem */}
                <text
                  x="120"
                  y="89"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={currentDiv.badgeNumber.length > 2 ? '34' : '42'}
                  fontWeight="900"
                  fontFamily="Barlow Condensed, sans-serif"
                >
                  {currentDiv.badgeNumber}
                </text>

                {/* Bottom Crest Pedestal */}
                <polygon
                  points="96,154 144,154 134,182 106,182"
                  fill="#0f172a"
                  stroke="url(#goldRim)"
                  strokeWidth="2.5"
                />
                <text
                  x="120"
                  y="172"
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="9"
                  fontWeight="800"
                  letterSpacing="1"
                >
                  SL 27
                </text>
              </svg>
            </div>

            {/* Rank & Checkpoint Protection Status */}
            <div className="font-display text-xl sm:text-2xl font-black uppercase tracking-wider text-white">
              TOP {estimatedRank.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono-tabular mt-1 text-slate-300 flex items-center gap-2">
              {isCheckpointProtected ? (
                <span className="text-[#34f5a3] font-bold flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  {divisionState.stars === 0
                    ? 'Floor Protected (No Relegation)'
                    : 'Checkpoint Safe (No Star Loss)'}
                </span>
              ) : (
                <span>
                  Next: {nextDiv ? nextDiv.name : 'Max Rank'} · Record{' '}
                  {divisionState.rankedWins}W-{divisionState.rankedDraws}D-
                  {divisionState.rankedLosses}L
                </span>
              )}
            </div>

            {/* Star Progress Pips inside Division */}
            {currentDiv.starsRequired !== null && (
              <div className="flex items-center justify-center gap-1.5 mt-3">
                {Array.from({ length: currentDiv.starsRequired }).map((_, idx) => {
                  const earned = idx < divisionState.stars;
                  const isCheckpoint = currentDiv.checkpoints.includes(idx + 1);
                  return (
                    <div
                      key={idx}
                      title={
                        isCheckpoint
                          ? `Star ${idx + 1} (Checkpoint Flag)`
                          : `Star ${idx + 1}`
                      }
                      className={`h-2 w-6 rounded-full transition-all ${
                        earned
                          ? 'bg-[#34f5a3] shadow-[0_0_8px_rgba(52,245,163,0.65)]'
                          : isCheckpoint
                            ? 'bg-amber-400/35 border border-amber-400/70'
                            : 'bg-white/15'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Weekly Countdown Box cleanly docked inside card bottom */}
            <div className="mt-3 w-full px-4 py-2 rounded-xl bg-[#070E24]/90 border border-cyan-400/30 flex items-center justify-between gap-2 whitespace-nowrap">
              <div className="text-[11px] font-mono-tabular font-bold text-slate-200">
                Weekly Reset:{' '}
                <span className="text-[#34f5a3]">{weeklyCountdown}</span>
              </div>
              <div className="flex items-center gap-1">
                {Array.from({ length: WEEKLY_UPGRADED_WINS }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 w-3 rounded-xs ${
                      idx < divisionState.weeklyWins
                        ? 'bg-[#34f5a3]'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* BOTTOM-RIGHT DUAL BUTTONS: PLAY UNRANKED + PLAY (RANKED) */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleLaunchUnranked}
              className="py-3.5 px-4 rounded-xl border-2 border-sky-400/55 bg-[#091432]/90 hover:bg-[#10204d] text-white font-display text-base sm:text-lg font-black uppercase tracking-wider cursor-pointer transition-all"
            >
              PLAY UNRANKED
            </button>

            <button
              type="button"
              onClick={handleBeginRankedMatchmaking}
              className="py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#34f5a3] via-[#2ce6b6] to-[#10b981] hover:brightness-105 text-[#041411] font-display text-lg sm:text-xl font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(52,245,163,0.35)] cursor-pointer transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>PLAY</span>
            </button>
          </div>
        </section>
      </main>

      {/* ================================================================== */}
      {/* RANKED MATCHMAKING MODAL                                           */}
      {/* ================================================================== */}
      {matchmakingOpp && (
        <div className="fixed inset-0 z-50 bg-[#040714]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#0b132b] p-6 flex flex-col gap-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                  Division Rivals Matchmaking
                </div>
                <h3 className="font-display text-2xl font-black uppercase text-white">
                  {matchmakingReady ? 'Opponent Found!' : 'Searching Same Division...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMatchmakingOpp(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 items-center gap-2 py-4 px-3 rounded-xl bg-black/35 border border-white/10 text-center">
              <div>
                <div className="text-[10px] font-mono-tabular text-[#34f5a3] uppercase">
                  You
                </div>
                <div className="font-display text-lg font-black text-white truncate">
                  {squadSource === 'club' ? 'MY CLUB' : 'LEGENDS'}
                </div>
                <div className="text-xs font-mono-tabular text-slate-300">
                  {currentDiv.short} · {activeOvr} OVR
                </div>
              </div>

              <div className="flex flex-col items-center">
                <Swords className="w-6 h-6 text-amber-400" />
                <span className="text-[10px] font-mono-tabular text-slate-400 mt-1">
                  90s VSA
                </span>
              </div>

              <div>
                <div className="text-[10px] font-mono-tabular text-rose-400 uppercase">
                  {matchmakingOpp.divisionName}
                </div>
                <div className="font-display text-lg font-black text-white truncate">
                  {matchmakingReady ? matchmakingOpp.clubName : 'Matching...'}
                </div>
                <div className="text-xs font-mono-tabular text-slate-300">
                  {matchmakingReady
                    ? `★${matchmakingOpp.stars} · ${matchmakingOpp.ovr} OVR`
                    : `${currentDiv.short} Tier`}
                </div>
              </div>
            </div>

            {matchmakingReady && (
              <div className="text-xs font-mono-tabular text-slate-300 text-center">
                {matchmakingOpp.skillDeltaLabel} · Win Bonus:{' '}
                <span className="text-[#34f5a3] font-bold">
                  {divisionState.winStreak >= 1 ? '+2 ★ Streak Potential' : '+1 ★'}
                </span>{' '}
                · +{WIN_REWARD_GEMS.toLocaleString()} Gems/Win
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMatchmakingOpp(null)}
                className="flex-1 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRankedKickoff}
                className="flex-[2] py-2.5 rounded-xl bg-gradient-to-r from-[#34f5a3] to-[#10b981] text-[#041411] font-display text-lg font-black uppercase tracking-wider cursor-pointer"
              >
                {matchmakingReady ? 'Kick Off Ranked VSA' : 'Launch Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* LADDER / HISTORY / RULES MODAL                                     */}
      {/* ================================================================== */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-[#040714]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-cyan-400/30 bg-[#0b132b] overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                {(
                  [
                    ['ladder', 'Division Ladder'],
                    ['history', 'Recent Matches'],
                    ['rules', 'Rules & Formulas'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveModal(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                      activeModal === id
                        ? 'bg-[#34f5a3] text-[#041411]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {activeModal === 'ladder' && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10">
                    <div className="text-xs text-slate-300">
                      Win consecutive games for <strong className="text-amber-300">2x Stars</strong>.
                      Checkpoints prevent star drops when losing on checkpoint flags or at 0 stars.
                    </div>
                    <button
                      type="button"
                      onClick={handleTestSeasonReset}
                      className="px-3 py-1.5 rounded-lg border border-amber-400/45 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Test Season Soft Reset (-{SEASON_SOFT_RESET_DROP} Divs)</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[...DIVISION_LADDER].reverse().map((div) => {
                      const isCurrent = div.index === divisionState.divisionIndex;
                      const unlocked =
                        div.index <= divisionState.highestDivisionIndexThisSeason;
                      return (
                        <div
                          key={div.id}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                            isCurrent
                              ? 'border-[#34f5a3] bg-[#0f2f3c]/85'
                              : unlocked
                                ? 'border-white/15 bg-white/[0.04]'
                                : 'border-white/8 bg-black/25 opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center font-display font-black text-lg text-white shrink-0 border border-white/20"
                              style={{
                                background: `linear-gradient(135deg, ${div.crestBgFrom}, ${div.crestBgTo})`,
                              }}
                            >
                              {div.badgeNumber}
                            </div>
                            <div className="min-w-0">
                              <div className="font-display text-base font-black uppercase text-white flex items-center gap-2">
                                <span>{div.name}</span>
                                {isCurrent && (
                                  <span className="text-[10px] font-mono-tabular text-[#34f5a3]">
                                    CURRENT
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono-tabular text-slate-300">
                                {div.starsRequired
                                  ? `${div.starsRequired} ★ to Promote · Checkpoints: [${div.checkpoints.join(', ')}]`
                                  : 'Unlimited Stars · Global Rank Leaderboard'}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono-tabular text-[11px] shrink-0">
                            <div className="text-[#34f5a3] font-bold">
                              Base {div.weeklyBaseGems.toLocaleString()}G
                            </div>
                            <div className="text-amber-300">
                              Max {div.weeklyUpgradedGems.toLocaleString()}G
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeModal === 'history' && (
                <div className="flex flex-col gap-2.5">
                  {divisionState.recentMatches.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-400">
                      No VS Attack matches played yet. Launch Ranked or Unranked from the lobby!
                    </div>
                  ) : (
                    divisionState.recentMatches.map((m) => (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-xl border border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-between gap-3 font-mono-tabular text-xs"
                      >
                        <div>
                          <div className="font-sans font-bold text-white">
                            vs {m.opponentName}{' '}
                            <span className="text-slate-400 font-normal">
                              ({m.opponentDivision} · {m.opponentOvr} OVR)
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {m.isRanked ? 'Ranked Division Rivals' : 'Unranked Exhibition'}
                            {m.promotedToName ? ` · Promoted to ${m.promotedToName}!` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-base font-black text-white">
                            {m.homeScore} - {m.awayScore}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              m.outcome === 'WIN'
                                ? 'bg-emerald-500/20 text-[#34f5a3]'
                                : m.outcome === 'DRAW'
                                  ? 'bg-slate-500/25 text-slate-200'
                                  : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {m.isRanked
                              ? m.starsDelta > 0
                                ? `+${m.starsDelta} ★${m.streakApplied ? ' STREAK' : ''}`
                                : m.protectionReason
                                  ? 'PROTECTED'
                                  : `${m.starsDelta} ★`
                              : m.outcome}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeModal === 'rules' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono-tabular text-slate-300">
                  <div className="p-4 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[#34f5a3] font-bold mb-1">
                      1. Match Outcome State Machine
                    </div>
                    Win: streak += 1; stars += (streak &gt;= 2 ? 2 : 1). When stars &gt;= starsRequired, promote &amp; carry overflow stars. Draw: streak = 0, +0 stars, +1 Weekly Pt.
                  </div>
                  <div className="p-4 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[#34f5a3] font-bold mb-1">
                      2. Checkpoint &amp; Floor Protection
                    </div>
                    Loss: streak = 0. If stars == 0 (DIVISION_FLOOR) OR div.checkpoints.includes(stars) (CHECKPOINT), starsDelta = 0 (no relegation!). Else stars -= 1.
                  </div>
                  <div className="p-4 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[#34f5a3] font-bold mb-1">
                      3. Weekly 7-Day Reward Cycle
                    </div>
                    Base Reward unlocks at {WEEKLY_BASE_WINS} Ranked Wins; Upgraded Reward unlocks at {WEEKLY_UPGRADED_WINS} Ranked Wins, scaled to current Division tier on claim or 7-day reset.
                  </div>
                  <div className="p-4 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[#34f5a3] font-bold mb-1">
                      4. Matchmaking &amp; 28-Day Soft Reset
                    </div>
                    Pairs inside same division &amp; ±3 OVR range. At season expiry, player drops {SEASON_SOFT_RESET_DROP} divisions (clamped at Amateur III), stars reset to 0, &amp; Season Chest drops.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
