import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  HeartPulse,
  Home,
  Lock,
  MessageSquare,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  UserCog,
  Users,
  Zap,
} from 'lucide-react';
import {
  buildCareerPlayerProfile,
  CAREER_CLUBS,
  CareerState,
  computeLiveRatings,
  computeTargetClubReadiness,
  GrowthTreeNode,
  SquadRole,
  TRAINING_DRILLS,
  TransferOffer,
} from '../game/careerStore';
import { PLAYERS } from '../game/legends';
import { PracticeDrill } from '../game/types';
import { ClubCrest, NationFlag } from './ClubFlags';
import { PlayerPreview3D } from './PlayerPreview3D';

type PrimaryTab = 'CENTRAL' | 'MY PRO' | 'SQUAD' | 'SEASON' | 'SETTINGS';
type CentralSubTab = 'Hub' | 'Activities' | 'Agent';

interface CareerModeViewProps {
  career: CareerState;
  onBack: () => void;
  onEditPlayer: () => void;
  onPlayMatch: () => void;
  onQuickSimMatch: () => {
    scoreline: string;
    playerGoals: number;
    playerAssists: number;
    won: boolean;
  };
  onUnlockGrowthNode: (nodeId: string) => { summary: string } | null;
  onRunDrill: (
    drillId: string,
  ) => { summary: string; injuredNotice?: string } | null;
  onLaunchPracticeDrill: (drill: PracticeDrill) => void;
  onResolveDilemma: (choice: 'A' | 'B') => { summary: string } | null;
  onSetTargetClub: (clubId: string) => void;
  onNegotiateOffer: (
    offerId: string,
    proposedWage: number,
    proposedRole: SquadRole,
    requestedClauseM: number | null,
  ) => { accepted: boolean; message: string };
  onUpdateSettings: (
    patch: Partial<Pick<CareerState, 'difficultySetting' | 'matchDurationSec'>>,
  ) => void;
  onResetCareer: () => void;
}

const ALL_TARGET_CLUB_IDS = Object.keys(CAREER_CLUBS).filter(
  (id) => id !== 'barca_atletic',
);

const PRIMARY_TABS: PrimaryTab[] = [
  'CENTRAL',
  'MY PRO',
  'SQUAD',
  'SEASON',
  'SETTINGS',
];

const CENTRAL_SUBTABS: CentralSubTab[] = ['Hub', 'Activities', 'Agent'];

function formatCurrency(val: number): string {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val}`;
}

export const CareerModeView: React.FC<CareerModeViewProps> = ({
  career,
  onBack,
  onEditPlayer,
  onPlayMatch,
  onQuickSimMatch,
  onUnlockGrowthNode,
  onRunDrill,
  onLaunchPracticeDrill,
  onResolveDilemma,
  onSetTargetClub,
  onNegotiateOffer,
  onUpdateSettings,
  onResetCareer,
}) => {
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('CENTRAL');
  const [centralSubTab, setCentralSubTab] = useState<CentralSubTab>('Hub');
  const [toast, setToast] = useState<{
    text: string;
    tone: 'mint' | 'amber' | 'rose';
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Selected transfer offer negotiation state
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(
    career.transferOffers[0]?.id ?? null,
  );
  const [negWage, setNegWage] = useState<number>(
    career.transferOffers[0]?.weeklyWage ?? career.weeklyWage,
  );
  const [negRole, setNegRole] = useState<SquadRole>(
    career.transferOffers[0]?.role ?? 'Important',
  );
  const [negClauseM, setNegClauseM] = useState<number | null>(
    career.transferOffers[0]?.releaseClauseM ?? null,
  );

  const currentClub =
    CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic;
  const nextOpponent =
    CAREER_CLUBS[career.nextOpponentClubId] || CAREER_CLUBS.real_madrid;

  const ratings = useMemo(() => computeLiveRatings(career), [career]);
  const readiness = useMemo(
    () => computeTargetClubReadiness(career),
    [career],
  );
  const playerProfile = useMemo(
    () => buildCareerPlayerProfile(career, currentClub),
    [career, currentClub],
  );

  const activeOffer: TransferOffer | null = useMemo(() => {
    if (career.transferOffers.length === 0) return null;
    return (
      career.transferOffers.find((o) => o.id === selectedOfferId) ||
      career.transferOffers[0]
    );
  }, [career.transferOffers, selectedOfferId]);

  useEffect(() => {
    if (activeOffer) {
      setSelectedOfferId(activeOffer.id);
      setNegWage(activeOffer.weeklyWage);
      setNegRole(activeOffer.role);
      setNegClauseM(activeOffer.releaseClauseM);
    }
  }, [activeOffer?.id]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const showToast = (
    text: string,
    tone: 'mint' | 'amber' | 'rose' = 'mint',
  ) => {
    setToast({ text, tone });
  };

  const estimatedNegotiationProb = useMemo(() => {
    if (!activeOffer) return 0;
    const wageRatio = negWage / Math.max(1000, activeOffer.weeklyWage);
    const rolePenalty =
      negRole === 'Crucial' && activeOffer.role !== 'Crucial'
        ? 14
        : negRole === 'Important' && activeOffer.role === 'Rotation'
          ? 8
          : 0;
    const score =
      activeOffer.acceptanceScore -
      Math.max(0, (wageRatio - 1) * 95) -
      rolePenalty;
    return Math.min(99, Math.max(8, Math.round(score)));
  }, [activeOffer, negWage, negRole]);

  const isRivalFixture =
    career.nextOpponentClubId === career.rivalry.rivalClubId;
  const isInjured = career.injury.status === 'INJURED';

  const handleQuickSim = () => {
    const res = onQuickSimMatch();
    showToast(
      `FT ${res.scoreline} · ${res.playerGoals}G ${res.playerAssists}A`,
      res.won ? 'mint' : 'amber',
    );
  };

  const handleDrillRun = (drillId: string) => {
    const res = onRunDrill(drillId);
    if (!res) {
      showToast(
        isInjured
          ? 'Player is injured — use Physio Cryo & Injury Rehab first.'
          : 'Match fitness too low for high-load drills. Run Physio Rehab.',
        'rose',
      );
      return;
    }
    showToast(
      res.injuredNotice ? `${res.summary} · ${res.injuredNotice}` : res.summary,
      res.injuredNotice ? 'amber' : 'mint',
    );
  };

  const handleDilemmaChoice = (choice: 'A' | 'B') => {
    const res = onResolveDilemma(choice);
    if (res) {
      showToast(res.summary, 'mint');
    }
  };

  const handleUnlockNode = (node: GrowthTreeNode) => {
    const res = onUnlockGrowthNode(node.id);
    if (!res) {
      showToast(
        career.skillPoints < node.costSp
          ? `Need ${node.costSp} SP to unlock ${node.title}.`
          : 'Unlock the previous tier in this branch first.',
        'amber',
      );
      return;
    }
    showToast(res.summary, 'mint');
  };

  const handleSubmitNegotiation = () => {
    if (!activeOffer) return;
    const res = onNegotiateOffer(
      activeOffer.id,
      negWage,
      negRole,
      negClauseM,
    );
    showToast(res.message, res.accepted ? 'mint' : 'rose');
  };

  const selectionLabel =
    ratings.selectionStatus === 'STARTING_XI'
      ? 'Starting XI'
      : ratings.selectionStatus === 'IMPACT_SUB'
        ? 'Impact Sub'
        : 'Reserves';

  const formArrowIcon =
    ratings.formArrow === '↑' || ratings.formArrow === '↗' ? (
      <ArrowUpRight className="w-4 h-4 text-[#34f5a3]" />
    ) : ratings.formArrow === '→' ? (
      <ArrowRight className="w-4 h-4 text-slate-300" />
    ) : (
      <ArrowDownRight className="w-4 h-4 text-rose-400" />
    );

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#071014] text-slate-100 flex flex-col select-none">
      {/* Geometric Dark Charcoal & Deep Teal Stadium Floodlight Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 55% at 18% 8%, rgba(52,245,163,0.16), transparent 62%), radial-gradient(ellipse 65% 50% at 84% 12%, rgba(16,185,129,0.12), transparent 58%), linear-gradient(135deg, #071014 0%, #091d22 48%, #071317 100%)',
          }}
        />
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.14]"
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
        >
          <polygon points="0,0 520,0 260,480 0,340" fill="#0f3e42" />
          <polygon points="520,0 1090,0 780,380 260,480" fill="#0b2d31" />
          <polygon points="1090,0 1600,0 1600,420 1120,540 780,380" fill="#114649" />
          <polygon points="0,580 420,460 760,900 0,900" fill="#0c3236" />
          <polygon points="940,480 1600,420 1600,900 760,900" fill="#082428" />
          <line x1="520" y1="0" x2="260" y2="480" stroke="#34f5a3" strokeOpacity="0.25" strokeWidth="1" />
          <line x1="1090" y1="0" x2="780" y2="380" stroke="#34f5a3" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="780" y1="380" x2="1120" y2="540" stroke="#34f5a3" strokeOpacity="0.16" strokeWidth="1" />
        </svg>
      </div>

      {/* TOP HORIZONTAL NAVIGATION BAR */}
      <header className="relative z-10 shrink-0 border-b border-white/10 bg-[#071317]/85 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-7 pt-3 flex items-center justify-between gap-4">
          {/* Left: Home Exit & Club Identity */}
          <div className="flex items-center gap-3 pb-3">
            <button
              type="button"
              onClick={onBack}
              className="h-9 px-3 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 text-slate-200 flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
              title="Back to Main Menu"
            >
              <ChevronLeft className="w-4 h-4 text-[#34f5a3]" />
              <Home className="w-3.5 h-3.5 hidden sm:block" />
              <span className="hidden sm:inline">Menu</span>
            </button>
            <div className="flex items-center gap-2.5">
              <div className="font-display text-lg font-black tracking-wider uppercase text-white flex items-center gap-1.5">
                <span className="text-[#34f5a3]">FC 27</span>
                <span className="text-white/35">|</span>
                <span className="text-xs sm:text-sm font-bold tracking-widest text-slate-200">
                  PLAYER CAREER
                </span>
              </div>
            </div>
          </div>

          {/* Center: Clean Sans-Serif Navigation Tabs */}
          <nav
            aria-label="Career Mode Primary Navigation"
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
          >
            {PRIMARY_TABS.map((tab) => {
              const active = primaryTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPrimaryTab(tab)}
                  className={`relative pb-3 text-xs sm:text-sm font-display font-extrabold tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-[#34f5a3]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[#34f5a3] shadow-[0_0_12px_rgba(52,245,163,0.75)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Skill Points, Cash & Edit Pro */}
          <div className="hidden md:flex items-center gap-4 pb-3 text-xs font-mono-tabular">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-[#34f5a3]" />
              <span className="text-white font-bold tabular-nums">
                {career.skillPoints}
              </span>
              <span className="text-slate-400">SP</span>
            </div>
            <div className="h-3.5 w-px bg-white/15" />
            <div className="text-slate-200 font-bold tabular-nums">
              {formatCurrency(career.bankBalance)}
            </div>
            <button
              type="button"
              onClick={onEditPlayer}
              className="h-8 px-2.5 rounded-lg border border-white/12 bg-white/5 hover:bg-white/10 text-slate-200 flex items-center gap-1.5 text-[11px] font-sans font-semibold cursor-pointer transition-colors"
            >
              <UserCog className="w-3.5 h-3.5 text-[#34f5a3]" />
              <span>Edit Pro</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs Bar under CENTRAL */}
        {primaryTab === 'CENTRAL' && (
          <div className="border-t border-white/8 bg-[#061115]/80">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-7 flex items-center justify-between">
              <div className="flex items-center gap-6">
                {CENTRAL_SUBTABS.map((sub) => {
                  const active = centralSubTab === sub;
                  const showBadge =
                    (sub === 'Activities' && Boolean(career.pendingDilemma)) ||
                    (sub === 'Agent' && career.transferOffers.length > 0);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setCentralSubTab(sub)}
                      className={`relative py-2 text-xs font-semibold tracking-wide cursor-pointer transition-colors flex items-center gap-1.5 ${
                        active
                          ? 'text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{sub}</span>
                      {showBadge && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#34f5a3]" />
                      )}
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#34f5a3]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center gap-4 text-[11px] font-mono-tabular text-slate-400">
                <span>
                  Season {career.season} · Matchday {career.seasonMatchday}/6
                </span>
                <span className="text-white/20">|</span>
                <span className="text-slate-200 font-semibold">
                  {currentClub.leagueName}
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* FLOATING STATUS TOAST */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl border border-white/15 bg-[#091c21]/95 backdrop-blur-md shadow-2xl flex items-center gap-2.5 text-xs font-medium text-white">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.tone === 'mint'
                ? 'bg-[#34f5a3]'
                : toast.tone === 'amber'
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
            }`}
          />
          <span>{toast.text}</span>
        </div>
      )}

      {/* MAIN SCROLLABLE CONTENT */}
      <main className="relative z-10 flex-1 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-7 py-5">
          {/* ============================================================== */}
          {/* CENTRAL -> HUB (FC 27 3-COLUMN HOME HUB)                        */}
          {/* ============================================================== */}
          {primaryTab === 'CENTRAL' && centralSubTab === 'Hub' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* LEFT COLUMN: VERTICAL 3D HERO CARD + PLAY NEXT MATCH */}
              <section className="lg:col-span-4 rounded-2xl border border-white/12 bg-gradient-to-b from-[#0d2a30]/90 via-[#081a1f]/95 to-[#061216]/98 backdrop-blur-md overflow-hidden flex flex-col justify-between min-h-[25rem] lg:min-h-0 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                {/* Hero Header Strip */}
                <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubCrest
                      clubName={currentClub.name}
                      size="md"
                      className="w-8 h-8 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                        {currentClub.name}
                      </div>
                      <div className="font-display text-lg font-black uppercase tracking-wide text-white truncate leading-tight">
                        {career.player.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-2xl font-black leading-none text-[#34f5a3]">
                      {career.player.number}
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {career.player.position}
                    </div>
                  </div>
                </div>

                {/* 3D Player Model in Club Kit */}
                <div className="relative flex-1 min-h-[14rem]">
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 44%, rgba(52,245,163,0.16), transparent 68%)',
                    }}
                  />
                  <PlayerPreview3D
                    profile={playerProfile}
                    cameraView="hero"
                    theme="dark"
                    className="w-full h-full min-h-[14rem]"
                  />
                  <div className="pointer-events-none absolute top-3 left-5 text-[11px] font-mono-tabular text-slate-300/80 flex items-center gap-1.5">
                    <NationFlag nationality={career.player.nationality} size="xs" />
                    <span>{career.player.nationality}</span>
                    <span>·</span>
                    <span>Age {career.age}</span>
                  </div>
                  {career.activeDrillBoost && (
                    <div className="pointer-events-none absolute bottom-2 left-4 right-4 text-center text-[11px] font-mono-tabular text-[#34f5a3]">
                      Active Drill Boost: {career.activeDrillBoost.label}
                    </div>
                  )}
                </div>

                {/* Next Fixture Card & PLAY NEXT MATCH CTA */}
                <div className="p-4 sm:p-5 border-t border-white/10 bg-[#051014]/85 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400 uppercase tracking-wider">
                    <span>
                      {currentClub.leagueName} · MD {career.seasonMatchday}/6
                    </span>
                    <span
                      className={
                        isRivalFixture
                          ? 'text-amber-400 font-bold'
                          : 'text-slate-300'
                      }
                    >
                      {isRivalFixture ? 'RIVALRY DERBY' : selectionLabel}
                    </span>
                  </div>

                  {/* Matchup Strip */}
                  <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-white/[0.04] border border-white/8">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubCrest
                        clubName={currentClub.name}
                        size="sm"
                        className="w-7 h-7 shrink-0"
                      />
                      <span className="font-display text-sm font-black uppercase tracking-wide text-white truncate">
                        {currentClub.short}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-tabular font-bold text-slate-400">
                      VS
                    </span>
                    <div className="flex items-center gap-2 min-w-0 justify-end">
                      <span className="font-display text-sm font-black uppercase tracking-wide text-slate-200 truncate">
                        {nextOpponent.short}
                      </span>
                      <ClubCrest
                        clubName={nextOpponent.name}
                        size="sm"
                        className="w-7 h-7 shrink-0"
                      />
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 flex items-center justify-between">
                    <span className="truncate">vs {nextOpponent.name}</span>
                    <span className="font-mono-tabular text-slate-400 shrink-0">
                      OPP {nextOpponent.baseOvr} OVR
                    </span>
                  </div>

                  {isInjured ? (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs text-rose-200 font-semibold">
                        <span className="flex items-center gap-1.5">
                          <HeartPulse className="w-4 h-4 text-rose-400" />
                          {career.injury.type || 'Injured'} ({career.injury.matchesRemaining} match left)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleDrillRun('physio_cryo_rehab')}
                          className="py-2.5 px-3 rounded-lg bg-[#34f5a3] hover:bg-[#52f8b2] text-[#051412] font-display text-sm font-black uppercase tracking-wider cursor-pointer"
                        >
                          Cryo Rehab
                        </button>
                        <button
                          type="button"
                          onClick={handleQuickSim}
                          className="py-2.5 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-white font-display text-sm font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Sim Match
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={onPlayMatch}
                        className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#34f5a3] to-[#10b981] hover:brightness-105 text-[#041411] font-display text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(52,245,163,0.28)] cursor-pointer transition-all"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>PLAY NEXT MATCH</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickSim}
                        className="py-3 px-3.5 rounded-xl border border-white/14 bg-white/5 hover:bg-white/10 text-slate-200 font-display text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors"
                        title="Quick Simulate Next Fixture"
                      >
                        Sim
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* CENTER COLUMN: PLAYER AGENT + TRAINING & FITNESS */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                {/* PLAYER AGENT CARD */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#34f5a3]">
                        TransferRoom Representation
                      </div>
                      <h2 className="font-display text-xl font-black uppercase tracking-wide text-white mt-0.5">
                        Player Agent
                      </h2>
                      <p className="text-xs text-slate-400">
                        {career.agent.name} · {career.agent.agency}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCentralSubTab('Agent')}
                      className="text-xs font-semibold text-[#34f5a3] hover:text-white flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Offers ({career.transferOffers.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Target Club Selector + Transfer Progress Bars */}
                  <div className="rounded-xl border border-white/10 bg-[#071418]/80 p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubCrest
                          clubName={readiness.targetClub.name}
                          size="sm"
                          className="w-7 h-7 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                            Target Club Path
                          </div>
                          <select
                            aria-label="Target Transfer Club"
                            value={career.agent.targetClubId}
                            onChange={(e) => onSetTargetClub(e.target.value)}
                            className="bg-transparent text-sm font-bold text-white focus:outline-none cursor-pointer pr-2"
                          >
                            {ALL_TARGET_CLUB_IDS.map((cid) => (
                              <option
                                key={cid}
                                value={cid}
                                className="bg-[#08191e] text-white"
                              >
                                {CAREER_CLUBS[cid].name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular">
                        <div className="text-lg font-black text-[#34f5a3] leading-none">
                          {readiness.overallPct}%
                        </div>
                        <div className="text-[10px] text-slate-400">Ready</div>
                      </div>
                    </div>

                    {/* Progress Bars */}
                    <div className="flex flex-col gap-2.5 text-xs">
                      <div>
                        <div className="flex justify-between text-[11px] font-mono-tabular mb-1">
                          <span className="text-slate-300">
                            OVR Threshold ({ratings.liveOvr}/{readiness.requiredOvr})
                          </span>
                          <span className="text-[#34f5a3] font-bold">
                            {readiness.ovrPct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#34f5a3] transition-all duration-300"
                            style={{ width: `${readiness.ovrPct}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-mono-tabular mb-1">
                          <span className="text-slate-300">
                            Global Reputation ({career.reputation}/{readiness.requiredRep})
                          </span>
                          <span className="text-emerald-300 font-bold">
                            {readiness.repPct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-300"
                            style={{ width: `${readiness.repPct}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-mono-tabular mb-1">
                          <span className="text-slate-300">
                            Seasonal Objectives Progress
                          </span>
                          <span className="text-sky-300 font-bold">
                            {readiness.objPct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-sky-400 transition-all duration-300"
                            style={{ width: `${readiness.objPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Current Match Objective */}
                  <div className="pt-3 border-t border-white/10 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5 text-white font-semibold">
                        <Target className="w-3.5 h-3.5 text-[#34f5a3]" />
                        Next Match Objective
                      </span>
                      <span className="text-[#34f5a3]">
                        +{career.currentObjective.rewardTrust} Trust · +
                        {career.currentObjective.rewardSkillPoints} SP
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {career.currentObjective.title}
                    </div>
                  </div>
                </section>

                {/* TRAINING & FITNESS TILE */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400">
                        Sports Science & Conditioning
                      </div>
                      <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                        Training & Fitness
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCentralSubTab('Activities')}
                      className="text-xs font-semibold text-[#34f5a3] hover:text-white flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Training Lab</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 py-2 border-y border-white/10 font-mono-tabular">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">
                        Match Fitness
                      </div>
                      <div className="text-lg font-black text-white mt-0.5">
                        {career.matchFitness}%
                      </div>
                      <div className="text-[10px] text-[#34f5a3]">
                        {ratings.fitnessLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">
                        Sharpness
                      </div>
                      <div className="text-lg font-black text-white mt-0.5">
                        {career.sharpness}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Match Ready
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">
                        Injury Risk
                      </div>
                      <div
                        className={`text-lg font-black mt-0.5 ${
                          ratings.injuryRiskPct >= 18
                            ? 'text-rose-400'
                            : ratings.injuryRiskPct >= 10
                              ? 'text-amber-300'
                              : 'text-[#34f5a3]'
                        }`}
                      >
                        {ratings.injuryRiskPct}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {career.injury.status === 'FIT'
                          ? 'Cleared'
                          : career.injury.status === 'KNOCK_DOUBTFUL'
                            ? 'Knock Risk'
                            : 'Injured'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDrillRun('top_corner_finishing')}
                      className="py-2.5 px-3 rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] text-left cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Dumbbell className="w-3.5 h-3.5 text-[#34f5a3]" />
                        <span>Finishing Drill</span>
                      </div>
                      <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                        +1 SHO · +16% Sharpness
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDrillRun('physio_cryo_rehab')}
                      className="py-2.5 px-3 rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] text-left cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Cryo Recovery</span>
                      </div>
                      <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                        +28% Fitness · Clear Knock
                      </div>
                    </button>
                  </div>
                </section>
              </div>

              {/* RIGHT COLUMN: MY PRO CARD + COMPACT LIVE SOCIAL FEED */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                {/* MY PRO PROFILE CARD */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4">
                  {/* Top Row: Rotated Diamond OVR + Name + Form Arrow */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 flex items-center justify-center shrink-0">
                        <div className="w-11 h-11 rotate-45 rounded-lg border-2 border-[#34f5a3] bg-gradient-to-br from-[#144748] to-[#082024] flex items-center justify-center shadow-[0_0_20px_rgba(52,245,163,0.22)]">
                          <span className="-rotate-45 font-display text-2xl font-black text-white tabular-nums leading-none">
                            {ratings.liveOvr}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                          {career.player.position} · LIVE OVR (BASE {ratings.baseOvr})
                        </div>
                        <h2 className="font-display text-xl font-black uppercase tracking-wide text-white leading-tight">
                          {career.player.name}
                        </h2>
                        <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5 font-mono-tabular">
                          <span className="flex items-center gap-1">
                            {formArrowIcon}
                            <span>
                              {ratings.ovrDelta >= 0
                                ? `+${ratings.ovrDelta}`
                                : ratings.ovrDelta}{' '}
                              Live Δ
                            </span>
                          </span>
                          <span className="text-white/25">|</span>
                          <span>Trust {career.managerTrust}/100</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPrimaryTab('MY PRO')}
                      className="text-xs font-semibold text-[#34f5a3] hover:text-white cursor-pointer shrink-0"
                    >
                      Tree →
                    </button>
                  </div>

                  {/* Unboxed 4-Item Status Strip matching FC 27 screenshot */}
                  <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-white/10 text-left">
                    <div>
                      <div className="text-[10px] text-slate-400">Form</div>
                      <div className="text-xs font-bold text-white uppercase mt-0.5 flex items-center gap-1">
                        <span>{ratings.formLabel}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Morale</div>
                      <div className="text-xs font-bold text-white uppercase mt-0.5">
                        {ratings.moraleLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Fitness</div>
                      <div className="text-xs font-bold text-[#34f5a3] uppercase mt-0.5">
                        {ratings.fitnessLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Status</div>
                      <div className="text-xs font-bold text-white uppercase mt-0.5 truncate">
                        {selectionLabel}
                      </div>
                    </div>
                  </div>

                  {/* Market Value (xTV) & Weekly Wage */}
                  <div className="grid grid-cols-2 gap-3 font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Expected Market Value (xTV)
                      </div>
                      <div className="text-lg font-black text-white mt-0.5">
                        ${ratings.marketValueM.toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        Weekly Wage · {career.agent.squadRole}
                      </div>
                      <div className="text-lg font-black text-[#34f5a3] mt-0.5">
                        {formatCurrency(career.weeklyWage)}
                      </div>
                    </div>
                  </div>

                  {/* Compact 6-Attribute Effective Stats */}
                  <div className="grid grid-cols-3 gap-x-4 gap-y-2 pt-2 border-t border-white/10 font-mono-tabular text-xs">
                    {(
                      [
                        ['PAC', 'pace'],
                        ['SHO', 'shooting'],
                        ['PAS', 'passing'],
                        ['DRI', 'dribbling'],
                        ['CUR', 'curve'],
                        ['PHY', 'physical'],
                      ] as const
                    ).map(([label, key]) => {
                      const eff = ratings.effectiveStats[key];
                      const base = career.player.stats[key];
                      const diff = eff - base;
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between"
                        >
                          <span className="text-slate-400">{label}</span>
                          <span className="font-bold text-white">
                            {eff}
                            {diff !== 0 && (
                              <span
                                className={`ml-1 text-[10px] ${
                                  diff > 0 ? 'text-[#34f5a3]' : 'text-rose-400'
                                }`}
                              >
                                {diff > 0 ? `+${diff}` : diff}
                              </span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* COMPACT LIVE SOCIAL MEDIA FEED TILE */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3 flex-1 min-h-[210px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#34f5a3]" />
                      <h2 className="font-display text-lg font-black uppercase tracking-wide text-white">
                        Live Social Feed
                      </h2>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-slate-400 uppercase">
                      Rivalry Heat {career.rivalry.heat}/100
                    </span>
                  </div>

                  <div className="flex flex-col divide-y divide-white/8 overflow-y-auto max-h-[210px] pr-1">
                    {career.socialFeed.slice(0, 4).map((post) => (
                      <article key={post.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-white truncate">
                              {post.author}
                            </span>
                            {post.verified && (
                              <CheckCircle2 className="w-3 h-3 text-[#34f5a3] shrink-0" />
                            )}
                            <span className="text-slate-400 truncate">
                              {post.handle}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[10px] text-slate-500 shrink-0">
                            {post.timeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed mt-1">
                          {post.body}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* CENTRAL -> ACTIVITIES (DILEMMAS, RIVALRIES & TRAINING LAB)     */}
          {/* ============================================================== */}
          {primaryTab === 'CENTRAL' && centralSubTab === 'Activities' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 5 Cols: Rivalry Tracker & Off-Pitch Dilemma */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                {/* RIVALRY DUEL PANEL */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Swords className="w-4 h-4 text-amber-400" />
                      <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                        League Rivalry Duel
                      </h2>
                    </div>
                    <span className="text-xs font-mono-tabular font-bold text-amber-300">
                      Heat {career.rivalry.heat}/100
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#34f5a3] via-amber-400 to-rose-500 transition-all"
                      style={{ width: `${career.rivalry.heat}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 items-center gap-2 py-3 px-3 rounded-xl bg-white/[0.04] border border-white/8 text-center">
                    <div>
                      <div className="text-[10px] font-mono-tabular text-[#34f5a3] uppercase">
                        You
                      </div>
                      <div className="font-display text-sm font-black text-white truncate">
                        {career.player.shirtName}
                      </div>
                      <div className="text-xl font-mono-tabular font-black text-white">
                        {career.rivalry.userDuelWins}
                      </div>
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-400">
                      <div>H2H DUELS</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {ratings.liveOvr} vs {career.rivalry.rivalOvr} OVR
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono-tabular text-amber-300 uppercase">
                        {career.rivalry.rivalClubName}
                      </div>
                      <div className="font-display text-sm font-black text-white truncate">
                        {career.rivalry.rivalName}
                      </div>
                      <div className="text-xl font-mono-tabular font-black text-white">
                        {career.rivalry.rivalDuelWins}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {career.rivalry.activeHeadline}
                  </p>
                  {career.rivalry.lastDuelSummary && (
                    <div className="text-[11px] font-mono-tabular text-[#34f5a3]">
                      Last Duel: {career.rivalry.lastDuelSummary}
                    </div>
                  )}
                </section>

                {/* OFF-PITCH CAREER DILEMMA */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                      Off-Pitch Career Dilemma
                    </h2>
                    {career.pendingDilemma && (
                      <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#34f5a3]">
                        {career.pendingDilemma.category}
                      </span>
                    )}
                  </div>

                  {career.pendingDilemma ? (
                    <>
                      <div className="text-sm font-bold text-white">
                        {career.pendingDilemma.title}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {career.pendingDilemma.prompt}
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 mt-1">
                        <button
                          type="button"
                          onClick={() => handleDilemmaChoice('A')}
                          className="p-3.5 rounded-xl border border-white/12 bg-white/[0.04] hover:border-[#34f5a3]/60 hover:bg-white/[0.08] text-left cursor-pointer transition-all"
                        >
                          <div className="text-sm font-bold text-white">
                            {career.pendingDilemma.optionA.label}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#34f5a3] mt-0.5">
                            {career.pendingDilemma.optionA.consequenceHint}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDilemmaChoice('B')}
                          className="p-3.5 rounded-xl border border-white/12 bg-white/[0.04] hover:border-[#34f5a3]/60 hover:bg-white/[0.08] text-left cursor-pointer transition-all"
                        >
                          <div className="text-sm font-bold text-white">
                            {career.pendingDilemma.optionB.label}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-sky-300 mt-0.5">
                            {career.pendingDilemma.optionB.consequenceHint}
                          </div>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No pending dressing-room dilemmas right now. Play or simulate your next fixture to trigger new storylines.
                    </div>
                  )}
                </section>
              </div>

              {/* Right 7 Cols: Pre-Match Training & Physio Lab */}
              <section className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                      Pre-Match Training & Sports Science
                    </div>
                    <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                      Pre-Match Drills & Physio Lab
                    </h2>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono-tabular">
                    <span>
                      Fitness:{' '}
                      <strong className="text-white">
                        {career.matchFitness}%
                      </strong>
                    </span>
                    <span>
                      Sharpness:{' '}
                      <strong className="text-[#34f5a3]">
                        {career.sharpness}%
                      </strong>
                    </span>
                    <span>
                      Injury Risk:{' '}
                      <strong className="text-amber-300">
                        {ratings.injuryRiskPct}%
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {TRAINING_DRILLS.map((drill) => {
                    const isPhysio = drill.category === 'Physio';
                    return (
                      <div
                        key={drill.id}
                        className="rounded-xl border border-white/10 bg-[#071519]/85 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular uppercase tracking-wider">
                            <span className="text-[#34f5a3]">
                              {drill.category}
                            </span>
                            <span
                              className={
                                drill.fitnessDelta >= 0
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                              }
                            >
                              {drill.fitnessDelta >= 0
                                ? `+${drill.fitnessDelta}% Fitness`
                                : `${drill.fitnessDelta}% Fitness`}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-black uppercase text-white mt-1">
                            {drill.title}
                          </h3>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            {drill.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                          <span className="text-[11px] font-mono-tabular text-slate-300">
                            {isPhysio
                              ? 'Clears Knock · +3 Morale'
                              : `+1 ${drill.focus.toUpperCase()} · +${drill.sharpnessGain}% Sharp`}
                          </span>
                          <div className="flex items-center gap-2">
                            {drill.practiceDrill && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLaunchPracticeDrill(drill.practiceDrill!)
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                              >
                                3D Pitch
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDrillRun(drill.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#34f5a3] hover:bg-[#52f8b2] text-[#051411] text-xs font-extrabold uppercase tracking-wide cursor-pointer"
                            >
                              Run Drill
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* CENTRAL -> AGENT (TRANSFERROOM & CONTRACT NEGOTIATIONS)        */}
          {/* ============================================================== */}
          {primaryTab === 'CENTRAL' && centralSubTab === 'Agent' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 5 Cols: Active Club Offers List + Current Contract */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                        TransferRoom Market
                      </div>
                      <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                        Incoming Club Interest
                      </h2>
                    </div>
                    <Briefcase className="w-4 h-4 text-[#34f5a3]" />
                  </div>

                  {career.transferOffers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Build OVR, Reputation, and Form through match ratings to attract European Transfer & Loan bids.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {career.transferOffers.map((offer) => {
                        const selected = activeOffer?.id === offer.id;
                        return (
                          <button
                            key={offer.id}
                            type="button"
                            onClick={() => setSelectedOfferId(offer.id)}
                            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                              selected
                                ? 'border-[#34f5a3] bg-[#0f3035]/90'
                                : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ClubCrest
                                  clubName={offer.clubName}
                                  size="sm"
                                  className="w-8 h-8 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display text-base font-black uppercase text-white truncate">
                                    {offer.clubName}
                                  </div>
                                  <div className="text-[11px] font-mono-tabular text-slate-400">
                                    {offer.offerType} · {offer.role} ·{' '}
                                    {offer.contractYears}y
                                  </div>
                                </div>
                              </div>
                              <div className="text-right font-mono-tabular shrink-0">
                                <div
                                  className={`text-[11px] font-bold uppercase ${
                                    offer.interest === 'Urgent'
                                      ? 'text-[#34f5a3]'
                                      : offer.interest === 'High'
                                        ? 'text-amber-300'
                                        : 'text-slate-300'
                                  }`}
                                >
                                  {offer.interest} Interest
                                </div>
                                <div className="text-xs font-bold text-white">
                                  {formatCurrency(offer.weeklyWage)}/wk
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Seasonal Agent Objectives */}
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-black uppercase text-white">
                      Agent Seasonal Objectives
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-slate-400">
                      {career.agent.commissionPct}% Fee
                    </span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {career.agent.seasonalObjectives.map((obj) => {
                      const pct = Math.min(
                        100,
                        Math.round((obj.current / Math.max(1, obj.target)) * 100),
                      );
                      return (
                        <div key={obj.id}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-200 font-medium">
                              {obj.title}
                            </span>
                            <span className="font-mono-tabular text-[#34f5a3] font-bold">
                              {obj.current}/{obj.target}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-[#34f5a3]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Right 7 Cols: Contract Negotiation Table */}
              <section className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-6 flex flex-col justify-between gap-5">
                {activeOffer ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                      <div className="flex items-center gap-3.5">
                        <ClubCrest
                          clubName={activeOffer.clubName}
                          size="md"
                          className="w-12 h-12 shrink-0"
                        />
                        <div>
                          <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                            {activeOffer.offerType} NEGOTIATION · {activeOffer.leagueName}
                          </div>
                          <h2 className="font-display text-2xl font-black uppercase text-white">
                            {activeOffer.clubName}
                          </h2>
                          <p className="text-xs text-slate-300 mt-0.5">
                            {activeOffer.note}
                          </p>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular">
                        <div className="text-[10px] uppercase text-slate-400">
                          Deal Acceptance Odds
                        </div>
                        <div
                          className={`text-2xl font-black ${
                            estimatedNegotiationProb >= 65
                              ? 'text-[#34f5a3]'
                              : estimatedNegotiationProb >= 45
                                ? 'text-amber-300'
                                : 'text-rose-400'
                          }`}
                        >
                          {estimatedNegotiationProb}%
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Weekly Wage Demand Slider */}
                      <div className="rounded-xl border border-white/10 bg-[#071418]/80 p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold">
                            Proposed Weekly Wage
                          </span>
                          <span className="font-mono-tabular text-base font-black text-[#34f5a3]">
                            {formatCurrency(negWage)}/wk
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.round(activeOffer.weeklyWage * 0.8)}
                          max={Math.round(activeOffer.weeklyWage * 1.65)}
                          step={500}
                          value={negWage}
                          onChange={(e) => setNegWage(Number(e.target.value))}
                          className="w-full accent-[#34f5a3] cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                          <span>
                            Offer Base: {formatCurrency(activeOffer.weeklyWage)}
                          </span>
                          <span>
                            Signing Bonus: {formatCurrency(activeOffer.signingBonus)}
                          </span>
                        </div>
                      </div>

                      {/* Squad Role & Release Clause */}
                      <div className="rounded-xl border border-white/10 bg-[#071418]/80 p-4 flex flex-col gap-3">
                        <div>
                          <label className="block text-[11px] font-mono-tabular uppercase text-slate-400 mb-1.5">
                            Squad Role Demand
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {(['Crucial', 'Important', 'Rotation'] as SquadRole[]).map(
                              (role) => (
                                <button
                                  key={role}
                                  type="button"
                                  onClick={() => setNegRole(role)}
                                  className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                                    negRole === role
                                      ? 'border-[#34f5a3] bg-[#34f5a3]/15 text-[#34f5a3]'
                                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                                  }`}
                                >
                                  {role}
                                </button>
                              ),
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-mono-tabular uppercase text-slate-400 mb-1.5">
                            Release Clause
                          </label>
                          <div className="flex items-center gap-2">
                            {[null, Math.round(ratings.marketValueM * 1.6), Math.round(ratings.marketValueM * 2.2)].map(
                              (val, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setNegClauseM(val)}
                                  className={`flex-1 py-1.5 px-2 rounded-lg border text-xs font-mono-tabular font-bold cursor-pointer ${
                                    negClauseM === val
                                      ? 'border-[#34f5a3] bg-[#34f5a3]/15 text-[#34f5a3]'
                                      : 'border-white/10 bg-white/[0.03] text-slate-300'
                                  }`}
                                >
                                  {val === null ? 'None' : `$${val}M`}
                                </button>
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                      <div className="text-xs text-slate-400">
                        Current Club: <strong className="text-white">{currentClub.name}</strong> · Market Value{' '}
                        <strong className="text-white">${ratings.marketValueM.toFixed(1)}M</strong>
                      </div>
                      <button
                        type="button"
                        onClick={handleSubmitNegotiation}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#34f5a3] to-[#10b981] hover:brightness-105 text-[#041411] font-display text-base font-black uppercase tracking-wider cursor-pointer"
                      >
                        Submit Contract Offer
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Select or earn a transfer/loan offer by playing fixtures and raising your Reputation.
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* MY PRO TAB: ATTRIBUTE GROWTH TREES + LIVE MODIFIERS            */}
          {/* ============================================================== */}
          {primaryTab === 'MY PRO' && (
            <div className="flex flex-col gap-5">
              {/* Top Breakdown Bar: Base -> Modifiers -> Live OVR + Injury State */}
              <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-5 flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <div className="w-12 h-12 rotate-45 rounded-lg border-2 border-[#34f5a3] bg-[#0c3135] flex items-center justify-center">
                      <span className="-rotate-45 font-display text-2xl font-black text-white">
                        {ratings.liveOvr}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                      Attribute Growth & Live Modifiers
                    </div>
                    <h2 className="font-display text-2xl font-black uppercase text-white">
                      {career.player.name} · {career.player.position}
                    </h2>
                    <div className="text-xs font-mono-tabular text-slate-300 mt-0.5">
                      {career.player.skillMoves}★ Skill Moves · {career.player.weakFoot}★ Weak Foot · {career.skillPoints} SP Available
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-4 gap-3 font-mono-tabular text-xs border-y lg:border-y-0 lg:border-x border-white/10 py-3 lg:py-0 lg:px-5">
                  <div>
                    <div className="text-[10px] text-slate-400">Form Mod</div>
                    <div className="text-base font-black text-white">
                      {ratings.formDelta >= 0 ? `+${ratings.formDelta}` : ratings.formDelta}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Morale Mod</div>
                    <div className="text-base font-black text-white">
                      {ratings.moraleDelta >= 0 ? `+${ratings.moraleDelta}` : ratings.moraleDelta}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Fitness Mod</div>
                    <div className="text-base font-black text-white">
                      {ratings.fitnessStatDelta >= 0
                        ? `+${ratings.fitnessStatDelta}`
                        : ratings.fitnessStatDelta}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Injury State</div>
                    <div
                      className={`text-sm font-black ${
                        career.injury.status === 'FIT'
                          ? 'text-[#34f5a3]'
                          : career.injury.status === 'KNOCK_DOUBTFUL'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {career.injury.status === 'FIT'
                        ? 'FIT'
                        : career.injury.status === 'KNOCK_DOUBTFUL'
                          ? 'KNOCK'
                          : 'INJURED'}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={onEditPlayer}
                    className="w-full lg:w-auto px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    Customize Look
                  </button>
                </div>
              </section>

              {/* 3-Branch Attribute Growth Trees */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {(['Finisher', 'Playmaker', 'Engine'] as const).map((branch) => {
                  const nodes = career.growthTree
                    .filter((n) => n.branch === branch)
                    .sort((a, b) => a.tier - b.tier);
                  return (
                    <section
                      key={branch}
                      className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3.5"
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-3">
                        <div>
                          <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                            Skill Specialization
                          </div>
                          <h3 className="font-display text-xl font-black uppercase text-white">
                            {branch} Tree
                          </h3>
                        </div>
                        {branch === 'Finisher' ? (
                          <Flame className="w-5 h-5 text-amber-400" />
                        ) : branch === 'Playmaker' ? (
                          <Zap className="w-5 h-5 text-[#34f5a3]" />
                        ) : (
                          <Activity className="w-5 h-5 text-sky-400" />
                        )}
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {nodes.map((node) => {
                          const prev = nodes.find((n) => n.tier === node.tier - 1);
                          const prereqMet = !prev || prev.unlocked;
                          const canBuy =
                            !node.unlocked &&
                            prereqMet &&
                            career.skillPoints >= node.costSp;

                          return (
                            <div
                              key={node.id}
                              className={`p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                                node.unlocked
                                  ? 'border-[#34f5a3]/50 bg-[#0e3436]/70'
                                  : prereqMet
                                    ? 'border-white/12 bg-white/[0.03]'
                                    : 'border-white/6 bg-black/20 opacity-60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                                  Tier {node.tier}
                                </span>
                                {node.unlocked ? (
                                  <span className="text-[11px] font-mono-tabular font-bold text-[#34f5a3] flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Unlocked
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canBuy}
                                    onClick={() => handleUnlockNode(node)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-tabular font-bold flex items-center gap-1 ${
                                      canBuy
                                        ? 'bg-[#34f5a3] text-[#051411] hover:brightness-110 cursor-pointer'
                                        : 'bg-white/8 text-slate-400 cursor-not-allowed'
                                    }`}
                                  >
                                    {!prereqMet && <Lock className="w-3 h-3" />}
                                    <span>{node.costSp} SP</span>
                                  </button>
                                )}
                              </div>
                              <div className="text-sm font-bold text-white">
                                {node.title}
                              </div>
                              <p className="text-xs text-slate-400 leading-snug">
                                {node.description}
                              </p>
                              <div className="flex flex-wrap gap-2 text-[10px] font-mono-tabular text-[#34f5a3]">
                                {Object.entries(node.statBoosts).map(([k, v]) => (
                                  <span key={k}>
                                    +{v} {k.toUpperCase()}
                                  </span>
                                ))}
                                {node.weakFootBonus && (
                                  <span>+{node.weakFootBonus}★ Weak Foot</span>
                                )}
                                {node.skillMoveBonus && (
                                  <span>+{node.skillMoveBonus}★ Skill Moves</span>
                                )}
                                {node.injuryResilienceBonus && (
                                  <span>
                                    -{Math.round(node.injuryResilienceBonus * 100)}% Injury Risk
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SQUAD TAB: CLUB TRIO + MANAGER TRUST SELECTION STATE MACHINE   */}
          {/* ============================================================== */}
          {primaryTab === 'SQUAD' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Starting Trio & GK */}
              <section className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ClubCrest
                      clubName={currentClub.name}
                      size="md"
                      className="w-10 h-10"
                    />
                    <div>
                      <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                        {currentClub.leagueName}
                      </div>
                      <h2 className="font-display text-2xl font-black uppercase text-white">
                        {currentClub.name} Starting Squad
                      </h2>
                    </div>
                  </div>
                  <Users className="w-5 h-5 text-[#34f5a3]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Your Pro */}
                  <div className="p-4 rounded-xl border border-[#34f5a3]/45 bg-[#0e3135]/75 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono-tabular uppercase text-[#34f5a3]">
                        YOU · #{career.player.number} {career.player.position}
                      </div>
                      <div className="font-display text-lg font-black uppercase text-white mt-0.5">
                        {career.player.name}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {selectionLabel} · {career.agent.squadRole}
                      </div>
                    </div>
                    <div className="text-2xl font-mono-tabular font-black text-[#34f5a3]">
                      {ratings.liveOvr}
                    </div>
                  </div>

                  {/* Club Teammates */}
                  {currentClub.teammates.map((pid) => {
                    const mate = PLAYERS[pid];
                    return (
                      <div
                        key={pid}
                        className="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-between"
                      >
                        <div>
                          <div className="text-[10px] font-mono-tabular uppercase text-slate-400">
                            #{mate.number} {mate.position}
                          </div>
                          <div className="font-display text-lg font-black uppercase text-white mt-0.5">
                            {mate.name}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {mate.nationality}
                          </div>
                        </div>
                        <div className="text-2xl font-mono-tabular font-black text-white">
                          {currentClub.baseOvr + 1}
                        </div>
                      </div>
                    );
                  })}

                  {/* Goalkeeper */}
                  {(() => {
                    const gk = PLAYERS[currentClub.gkId];
                    return (
                      <div className="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-between">
                        <div>
                          <div className="text-[10px] font-mono-tabular uppercase text-slate-400">
                            #{gk.number} GK
                          </div>
                          <div className="font-display text-lg font-black uppercase text-white mt-0.5">
                            {gk.name}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            First-Choice Keeper
                          </div>
                        </div>
                        <div className="text-2xl font-mono-tabular font-black text-white">
                          {currentClub.baseOvr}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </section>

              {/* Manager Trust State Machine & Next Opponent Scouting */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-black uppercase text-white">
                      Manager Selection State
                    </h3>
                    <span className="font-mono-tabular text-sm font-black text-[#34f5a3]">
                      Trust {career.managerTrust}/100
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#34f5a3] transition-all"
                      style={{ width: `${career.managerTrust}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular text-center pt-1">
                    <div
                      className={`py-2 rounded-lg border ${
                        ratings.selectionStatus === 'RESERVES'
                          ? 'border-rose-400 bg-rose-950/40 text-rose-200'
                          : 'border-white/8 text-slate-400'
                      }`}
                    >
                      0–35: RESERVES
                    </div>
                    <div
                      className={`py-2 rounded-lg border ${
                        ratings.selectionStatus === 'IMPACT_SUB'
                          ? 'border-amber-400 bg-amber-950/40 text-amber-200'
                          : 'border-white/8 text-slate-400'
                      }`}
                    >
                      36–57: IMPACT SUB
                    </div>
                    <div
                      className={`py-2 rounded-lg border ${
                        ratings.selectionStatus === 'STARTING_XI'
                          ? 'border-[#34f5a3] bg-[#0f383a] text-[#34f5a3]'
                          : 'border-white/8 text-slate-400'
                      }`}
                    >
                      58+: STARTING XI
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
                    Next Opponent Scouting
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <ClubCrest
                        clubName={nextOpponent.name}
                        size="md"
                        className="w-10 h-10"
                      />
                      <div>
                        <div className="font-display text-xl font-black uppercase text-white">
                          {nextOpponent.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {nextOpponent.leagueName} · Base OVR {nextOpponent.baseOvr}
                        </div>
                      </div>
                    </div>
                    <Shield className="w-5 h-5 text-slate-400" />
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SEASON TAB: LEAGUE STANDINGS + CAREER HONORS + FORMULAS       */}
          {/* ============================================================== */}
          {primaryTab === 'SEASON' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* League Standings */}
              <section className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                      Season {career.season} · Matchday {career.seasonMatchday}/6
                    </div>
                    <h2 className="font-display text-2xl font-black uppercase text-white">
                      {currentClub.leagueName} Standings
                    </h2>
                  </div>
                  <Trophy className="w-5 h-5 text-amber-400" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono-tabular text-xs">
                    <thead>
                      <tr className="border-b border-white/12 text-slate-400 uppercase text-[10px]">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 pr-3">Club</th>
                        <th className="py-2 px-2 text-right">P</th>
                        <th className="py-2 px-2 text-right">W</th>
                        <th className="py-2 px-2 text-right">D</th>
                        <th className="py-2 px-2 text-right">L</th>
                        <th className="py-2 px-2 text-right">GD</th>
                        <th className="py-2 pl-2 text-right text-[#34f5a3]">PTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {career.standings.map((row, idx) => {
                        const isMine = row.clubId === career.currentClubId;
                        return (
                          <tr
                            key={row.clubId}
                            className={
                              isMine ? 'bg-[#34f5a3]/10 text-white font-bold' : 'text-slate-300'
                            }
                          >
                            <td className="py-2.5 pr-2">{idx + 1}</td>
                            <td className="py-2.5 pr-3 font-sans font-semibold flex items-center gap-2">
                              <ClubCrest
                                clubName={row.clubName}
                                size="xs"
                                className="w-5 h-5 shrink-0"
                              />
                              <span>{row.clubName}</span>
                            </td>
                            <td className="py-2.5 px-2 text-right">{row.played}</td>
                            <td className="py-2.5 px-2 text-right">{row.won}</td>
                            <td className="py-2.5 px-2 text-right">{row.drawn}</td>
                            <td className="py-2.5 px-2 text-right">{row.lost}</td>
                            <td className="py-2.5 px-2 text-right">
                              {row.gf - row.ga >= 0
                                ? `+${row.gf - row.ga}`
                                : row.gf - row.ga}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-black text-[#34f5a3]">
                              {row.points}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Career Honors Strip */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 pt-3 border-t border-white/10 font-mono-tabular">
                  <div>
                    <div className="text-[10px] text-slate-400">Matches</div>
                    <div className="text-base font-black text-white">
                      {career.stats.matchesPlayed}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Goals</div>
                    <div className="text-base font-black text-[#34f5a3]">
                      {career.stats.goals}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Assists</div>
                    <div className="text-base font-black text-white">
                      {career.stats.assists}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Avg Rating</div>
                    <div className="text-base font-black text-white">
                      {career.stats.avgMatchRating.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Trophies</div>
                    <div className="text-base font-black text-amber-300">
                      {career.trophies}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Golden Boots</div>
                    <div className="text-base font-black text-amber-300">
                      {career.goldenBoots}
                    </div>
                  </div>
                </div>
              </section>

              {/* Transparent Mathematical Formulas & State Machine Reference */}
              <section className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-5 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#34f5a3]" />
                  <h3 className="font-display text-xl font-black uppercase text-white">
                    Career Simulation Formulas
                  </h3>
                </div>
                <div className="flex flex-col gap-2.5 text-xs text-slate-300 font-mono-tabular leading-relaxed">
                  <div className="p-3 rounded-xl bg-[#071418]/85 border border-white/8">
                    <div className="text-[#34f5a3] font-bold mb-0.5">
                      1. Match Rating (5.0 – 10.0)
                    </div>
                    R = 6.3 + 0.95·G + 0.65·A + W(0.65/0.15/-0.35) + Sharp(0.25) - Fatigue(0.35)
                  </div>
                  <div className="p-3 rounded-xl bg-[#071418]/85 border border-white/8">
                    <div className="text-[#34f5a3] font-bold mb-0.5">
                      2. Form EWMA & Live OVR Δ
                    </div>
                    Form_t = 0.62·Form_prev + 0.38·Rating100 | LiveStats += round((Form-55)/14) + round((Morale-55)/18) + FitΔ
                  </div>
                  <div className="p-3 rounded-xl bg-[#071418]/85 border border-white/8">
                    <div className="text-[#34f5a3] font-bold mb-0.5">
                      3. Manager Trust & Selection State
                    </div>
                    ΔTrust = round((R - 6.8)·4.2) + Result + Objective | &lt;36 RESERVES → 36–57 SUB → 58+ XI
                  </div>
                  <div className="p-3 rounded-xl bg-[#071418]/85 border border-white/8">
                    <div className="text-[#34f5a3] font-bold mb-0.5">
                      4. Reputation & Expected Value (xTV)
                    </div>
                    ΔRep = (R-7.3)·3.0 + RivalDuel + Obj | xTV($M) = ((LiveOVR-58)/10)^2.38 · 3.8 · AgeMult · RepMult · FormMult
                  </div>
                  <div className="p-3 rounded-xl bg-[#071418]/85 border border-white/8">
                    <div className="text-[#34f5a3] font-bold mb-0.5">
                      5. Injury & Reinjury Risk
                    </div>
                    Risk = max(1.5%, (72 - Fit)·0.48%) · Reinjury(2.35x) · Knock(3.2x) · (1 - EngineResilience)
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SETTINGS TAB                                                   */}
          {/* ============================================================== */}
          {primaryTab === 'SETTINGS' && (
            <div className="max-w-3xl mx-auto rounded-2xl border border-white/12 bg-[#0a1d22]/85 backdrop-blur-md p-6 flex flex-col gap-6">
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#34f5a3]">
                  Career Gameplay Configuration
                </div>
                <h2 className="font-display text-2xl font-black uppercase text-white">
                  Career Settings
                </h2>
              </div>

              {/* Match Difficulty */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-mono-tabular uppercase tracking-wider text-slate-400">
                  AI Match Difficulty
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      ['beginner', 'Beginner'],
                      ['amateur', 'Amateur'],
                      ['pro', 'Professional'],
                      ['worldclass', 'World Class'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ difficultySetting: id })}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        career.difficultySetting === id
                          ? 'border-[#34f5a3] bg-[#34f5a3]/15 text-[#34f5a3]'
                          : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Match Half Length */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-mono-tabular uppercase tracking-wider text-slate-400">
                  Match Duration
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {([120, 180, 240] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ matchDurationSec: sec })}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-mono-tabular font-bold uppercase cursor-pointer ${
                        career.matchDurationSec === sec
                          ? 'border-[#34f5a3] bg-[#34f5a3]/15 text-[#34f5a3]'
                          : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      {sec / 60} Minutes
                    </button>
                  ))}
                </div>
              </div>

              {/* Reset Career */}
              <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      <span>Start Fresh Player Career</span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Resets seasons, growth tree, transfers, and creates a brand-new pro.
                    </div>
                  </div>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-950/35 hover:bg-rose-900/50 text-xs font-bold text-rose-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Career</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-2 rounded-lg border border-white/15 text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReset(false);
                          onResetCareer();
                        }}
                        className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
