import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Home,
  ShoppingCart,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { CAREER_CLUBS, CareerState } from '../game/careerStore';
import { calculateSquadOvr } from '../game/clubStore';
import { DivisionRivalsState, getDivisionDef } from '../game/divisionRivalsStore';
import { FORMATIONS_11V11 } from '../game/formations';
import { ClubState, PracticeDrill, SquadSource } from '../game/types';
import fcPlayBackdrop from '../assets/images/fc_play_backdrop_1797658349217.jpg';

export type PlayHubTab =
  | 'recommended'
  | 'division_rivals'
  | 'live_events'
  | 'chronicles'
  | 'football_centre';

interface PlayModesViewProps {
  club: ClubState;
  squadSource: SquadSource;
  career?: CareerState;
  divisionState?: DivisionRivalsState;
  onBack: () => void;
  onLaunchKickoff: (
    mode: 'kickoff' | 'procam',
    squadOverride?: SquadSource,
    eventType?: 'standard' | 'ballondor' | 'laliga',
    teamSize?: 3 | 11,
  ) => void;
  onLaunchSkillGame: (drill: PracticeDrill) => void;
  onOpenVsAttackLobby: () => void;
  onOpenFriendMatch: () => void;
  onOpenLaLigaEvent: () => void;
  onOpenAcademy?: () => void;
  onOpenCareer?: () => void;
  onOpenCalendar: () => void;
  onOpenSignings: () => void;
  onOpenClub: () => void;
  onOpenPacks: () => void;
  onOpenHandbook: () => void;
}

interface ModePosterCard {
  id: string;
  tabs: PlayHubTab[];
  layout: 'wide' | 'tall';
  variant: 'rivals' | 'graffiti' | 'gold' | 'stencil' | 'career' | 'standard';
  title: string;
  subline?: string;
  metaText: string;
  backdropClass: string;
  borderTint: string;
  shieldBorderClass: string;
  primaryImage: string;
  secondaryImage?: string;
  accentLabel?: string;
  starProgress?: string;
  onSelect: () => void;
}

const TAB_DEFS: { id: PlayHubTab; label: string }[] = [
  { id: 'recommended', label: 'RECOMMENDED' },
  { id: 'division_rivals', label: 'DIVISION RIVALS' },
  { id: 'live_events', label: 'LIVE EVENTS' },
  { id: 'chronicles', label: 'CHRONICLES' },
  { id: 'football_centre', label: 'FOOTBALL CENTRE' },
];

const FC_SHIELD_CLIP =
  '[clip-path:polygon(10%_4%,50%_0%,90%_4%,98%_14%,96%_78%,50%_100%,4%_78%,2%_14%)]';

export const PlayModesView: React.FC<PlayModesViewProps> = ({
  club,
  squadSource,
  career,
  divisionState,
  onBack,
  onLaunchKickoff,
  onLaunchSkillGame,
  onOpenVsAttackLobby,
  onOpenFriendMatch,
  onOpenLaLigaEvent,
  onOpenAcademy,
  onOpenCareer,
  onOpenCalendar,
  onOpenSignings,
  onOpenClub,
  onOpenPacks,
  onOpenHandbook,
}) => {
  const [activeTab, setActiveTab] = useState<PlayHubTab>('recommended');
  const railRef = useRef<HTMLDivElement | null>(null);

  const divDef = divisionState ? getDivisionDef(divisionState.divisionIndex) : null;
  const clubOvr11 = calculateSquadOvr(club, 11);
  const clubOvr3 = calculateSquadOvr(club, 3);
  const formationShort =
    club.formation11 && FORMATIONS_11V11[club.formation11]
      ? FORMATIONS_11V11[club.formation11].shortLabel
      : '4-3-3 ATK';
  const seasonDaysLeft = divisionState
    ? Math.max(1, Math.ceil((divisionState.seasonEndsAtMs - Date.now()) / 86400000))
    : 28;
  const weeklyWins = divisionState?.weeklyWins ?? 0;

  const cards: ModePosterCard[] = [
    {
      id: 'kickoff_11v11',
      tabs: ['recommended', 'division_rivals'],
      layout: 'wide',
      variant: 'gold',
      title: '11V11 KICK OFF',
      subline:
        squadSource === 'club'
          ? `FULL STADIUM · ${formationShort} · ${clubOvr11} OVR`
          : 'FULL STADIUM XI · LEGENDS VS WORLD XI',
      metaText: 'Full 11v11',
      backdropClass:
        'bg-[linear-gradient(115deg,#064E3B_0%,#059669_36%,#10B981_48%,#C8FF29_51%,#0F172A_55%,#020617_100%)]',
      borderTint: 'border-[#C8FF29]/75 hover:border-white',
      shieldBorderClass: 'from-[#C8FF29] via-white to-emerald-500',
      primaryImage: '/players/mbappe.jpg',
      secondaryImage: '/players/yamal.jpg',
      accentLabel: '11V11',
      onSelect: () => onLaunchKickoff('kickoff', squadSource, 'standard', 11),
    },
    {
      id: 'vs_attack',
      tabs: ['recommended', 'division_rivals'],
      layout: 'wide',
      variant: 'rivals',
      title: 'RIVALS',
      subline: divDef ? `${divDef.name} · ${divisionState?.stars ?? 0} Stars` : 'Division Rivals',
      metaText: `${seasonDaysLeft} Days`,
      backdropClass:
        'bg-[linear-gradient(112deg,#3B82F6_0%,#6366F1_34%,#A855F7_46%,#FEF08A_49.5%,#FFFFFF_50.5%,#FBBF24_53%,#F59E0B_72%,#DC2626_100%)]',
      borderTint: 'border-amber-200/70 hover:border-white',
      shieldBorderClass: 'from-sky-300 via-white to-amber-400',
      primaryImage: '/players/messi.jpg',
      secondaryImage: '/players/mbappe.jpg',
      onSelect: onOpenVsAttackLobby,
    },
    {
      id: 'kickoff_3v3',
      tabs: ['recommended', 'division_rivals'],
      layout: 'tall',
      variant: 'graffiti',
      title: '3V3 KICK OFF',
      subline: squadSource === 'club' ? `MY CLUB · ${clubOvr3} OVR` : 'LEGENDS XI · FAST 3V3',
      metaText: 'Street 3v3',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(163,230,53,0.22),transparent_58%),linear-gradient(170deg,#1F2937_0%,#111827_58%,#06090F_100%)]',
      borderTint: 'border-white/25 hover:border-[#C8FF29]/80',
      shieldBorderClass: 'from-[#C8FF29] via-slate-200 to-emerald-400',
      primaryImage: '/players/vinicius.jpg',
      accentLabel: 'KICK OFF',
      onSelect: () => onLaunchKickoff('kickoff', squadSource, 'standard', 3),
    },
    {
      id: 'skill_freekick',
      tabs: ['recommended', 'live_events', 'football_centre'],
      layout: 'tall',
      variant: 'stencil',
      title: 'FREE KICK CHALLENGE',
      subline: 'SKILL GAUNTLET',
      starProgress: `${Math.min(weeklyWins, 30)} / 30`,
      metaText: '7 Days',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_35%,rgba(190,242,100,0.2),transparent_60%),linear-gradient(170deg,#1E242B_0%,#14181E_60%,#080B0F_100%)]',
      borderTint: 'border-lime-300/35 hover:border-[#C8FF29]',
      shieldBorderClass: 'from-[#C8FF29] via-white to-lime-500',
      primaryImage: '/players/ronaldo.jpg',
      accentLabel: 'FREE KICK',
      onSelect: () => onLaunchSkillGame('freekick'),
    },
    ...(onOpenAcademy
      ? [
          {
            id: 'academy_mode',
            tabs: ['recommended', 'football_centre'] as PlayHubTab[],
            layout: 'tall' as const,
            variant: 'gold' as const,
            title: 'ACADEMY',
            subline: '8 PRO MISSIONS · SKILLS & SET PIECES',
            metaText: 'Pro Training',
            backdropClass:
              'bg-[radial-gradient(circle_at_50%_28%,rgba(16,185,129,0.42),transparent_58%),linear-gradient(170deg,#065F46_0%,#064E3B_52%,#042F2E_100%)]',
            borderTint: 'border-emerald-300/65 hover:border-[#C8FF29]',
            shieldBorderClass: 'from-[#C8FF29] via-emerald-200 to-teal-500',
            primaryImage: '/players/pedri.jpg',
            accentLabel: 'ACADEMY',
            onSelect: onOpenAcademy,
          },
        ]
      : []),
    {
      id: 'laliga_event',
      tabs: ['recommended', 'live_events'],
      layout: 'tall',
      variant: 'gold',
      title: 'LA LIGA',
      subline: 'DAILY CHALLENGES · RANK UP PTS',
      metaText: 'Live Daily',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(255,75,68,0.38),transparent_60%),linear-gradient(170deg,#5C1018_0%,#2A0B14_55%,#0E070D_100%)]',
      borderTint: 'border-[#FF4B44]/75 hover:border-[#FCA5A5]',
      shieldBorderClass: 'from-[#FF7A75] via-[#FF4B44] to-[#7F1D1D]',
      primaryImage: '/players/mbappe.jpg',
      accentLabel: 'LA LIGA',
      onSelect: onOpenLaLigaEvent,
    },
    {
      id: 'pro_cam',
      tabs: ['recommended', 'division_rivals'],
      layout: 'tall',
      variant: 'standard',
      title: 'PRO CAMERA',
      subline: 'OVER-THE-SHOULDER 11/3V3',
      metaText: 'Player Lock',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_30%,rgba(56,189,248,0.28),transparent_58%),linear-gradient(170deg,#0C2D48_0%,#082032_58%,#040D14_100%)]',
      borderTint: 'border-sky-400/45 hover:border-sky-300',
      shieldBorderClass: 'from-sky-300 via-cyan-200 to-blue-600',
      primaryImage: '/players/yamal.jpg',
      accentLabel: 'PRO CAM',
      onSelect: () => onLaunchKickoff('procam', squadSource, 'standard'),
    },
    {
      id: 'vs_friend',
      tabs: ['recommended', 'division_rivals'],
      layout: 'tall',
      variant: 'standard',
      title: 'VS FRIEND',
      subline: 'HEAD-TO-HEAD ROOM',
      metaText: 'Multiplayer',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(99,102,241,0.32),transparent_58%),linear-gradient(170deg,#172554_0%,#0F172A_58%,#050914_100%)]',
      borderTint: 'border-indigo-400/50 hover:border-indigo-300',
      shieldBorderClass: 'from-indigo-300 via-white to-blue-500',
      primaryImage: '/players/bellingham.jpg',
      accentLabel: '1V1 LIVE',
      onSelect: onOpenFriendMatch,
    },
    ...(onOpenCareer
      ? [
          {
            id: 'player_career',
            tabs: ['recommended', 'chronicles'] as PlayHubTab[],
            layout: 'wide' as const,
            variant: 'career' as const,
            title: 'PLAYER CAREER',
            subline: career?.created
              ? `#${career.player.number} ${career.player.shirtName} · ${career.player.ovr} OVR · ${(CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic).short}`
              : 'CREATE PRO · SEASON JOURNEY',
            metaText: career?.created ? `Season ${career.season} · MD ${career.matchday}` : 'New Career',
            backdropClass:
              'bg-[linear-gradient(118deg,#064E3B_0%,#0F766E_44%,#0E7490_68%,#1E293B_100%)]',
            borderTint: 'border-teal-300/60 hover:border-teal-200',
            shieldBorderClass: 'from-teal-200 via-[#C8FF29] to-emerald-500',
            primaryImage: '/players/pedri.jpg',
            secondaryImage: '/players/vandijk.jpg',
            onSelect: onOpenCareer,
          },
        ]
      : []),
    {
      id: 'skill_penalty',
      tabs: ['live_events', 'football_centre'],
      layout: 'tall',
      variant: 'graffiti',
      title: 'PENALTY DUEL',
      subline: 'SWIPE SHOOTOUT & DIVES',
      metaText: '5 Rounds',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(249,115,22,0.28),transparent_58%),linear-gradient(170deg,#3B1D0A_0%,#1F1209_58%,#0B0704_100%)]',
      borderTint: 'border-orange-400/50 hover:border-orange-300',
      shieldBorderClass: 'from-amber-300 via-white to-orange-500',
      primaryImage: '/players/haaland.jpg',
      accentLabel: 'PENALTIES',
      onSelect: () => onLaunchSkillGame('penalty'),
    },
    {
      id: 'skill_dribbling',
      tabs: ['live_events', 'football_centre'],
      layout: 'tall',
      variant: 'stencil',
      title: 'SLALOM DRIBBLE',
      subline: 'CONES & DEFENDERS',
      metaText: 'Timed Run',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(16,185,129,0.28),transparent_58%),linear-gradient(170deg,#063829_0%,#05221A_58%,#03100C_100%)]',
      borderTint: 'border-emerald-400/50 hover:border-emerald-300',
      shieldBorderClass: 'from-emerald-300 via-white to-teal-500',
      primaryImage: '/players/ronaldinho.jpg',
      accentLabel: 'SLALOM',
      onSelect: () => onLaunchSkillGame('dribbling'),
    },
    {
      id: 'skill_passing',
      tabs: ['live_events', 'football_centre'],
      layout: 'tall',
      variant: 'standard',
      title: 'PASSING ZONES',
      subline: 'TIMED TARGET COMBOS',
      metaText: 'Skill Drill',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(56,189,248,0.28),transparent_58%),linear-gradient(170deg,#0A2942_0%,#071A2B_58%,#040D17_100%)]',
      borderTint: 'border-sky-400/50 hover:border-sky-300',
      shieldBorderClass: 'from-sky-300 via-white to-cyan-500',
      primaryImage: '/players/debruyne.jpg',
      accentLabel: 'PASSING',
      onSelect: () => onLaunchSkillGame('passing'),
    },
    {
      id: 'club_showcase_match',
      tabs: ['chronicles'],
      layout: 'tall',
      variant: 'standard',
      title: 'MY CLUB XI',
      subline: `SQUAD OVR ${club.preferredTeamSize === 3 ? clubOvr3 : clubOvr11}`,
      metaText: `${club.matchesWon} Wins`,
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(129,140,248,0.3),transparent_58%),linear-gradient(170deg,#1E1B4B_0%,#111333_58%,#070818_100%)]',
      borderTint: 'border-indigo-400/50 hover:border-indigo-300',
      shieldBorderClass: 'from-indigo-300 via-white to-violet-500',
      primaryImage: '/players/neymar.jpg',
      accentLabel: club.preferredTeamSize === 3 ? 'CLUB 3v3' : 'CLUB XI',
      onSelect: () => onLaunchKickoff('kickoff', 'club', 'standard', club.preferredTeamSize ?? 11),
    },
    {
      id: 'daily_calendar',
      tabs: ['chronicles'],
      layout: 'tall',
      variant: 'gold',
      title: 'DAILY REWARDS',
      subline: 'LOGIN DROPS & PACKS',
      metaText: 'Daily Drop',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(245,158,11,0.32),transparent_58%),linear-gradient(170deg,#45280B_0%,#261708_58%,#100A04_100%)]',
      borderTint: 'border-amber-400/55 hover:border-amber-300',
      shieldBorderClass: 'from-amber-200 via-[#F5B82E] to-amber-700',
      primaryImage: '/players/zidane.jpg',
      accentLabel: 'REWARDS',
      onSelect: onOpenCalendar,
    },
    {
      id: 'finesse_arena',
      tabs: ['football_centre'],
      layout: 'tall',
      variant: 'graffiti',
      title: 'FINESSE CURL',
      subline: 'TOP-BINS FINISHING',
      metaText: 'Training',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(148,163,184,0.22),transparent_58%),linear-gradient(170deg,#1E293B_0%,#0F172A_58%,#060A12_100%)]',
      borderTint: 'border-slate-400/45 hover:border-slate-200',
      shieldBorderClass: 'from-slate-200 via-white to-slate-500',
      primaryImage: '/players/salah.jpg',
      accentLabel: 'FINESSE',
      onSelect: () => onLaunchSkillGame('finesse'),
    },
    {
      id: 'freeplay_arena',
      tabs: ['football_centre'],
      layout: 'tall',
      variant: 'standard',
      title: 'FREE PLAY',
      subline: 'OPEN PITCH PRACTICE',
      metaText: 'Unlimited',
      backdropClass:
        'bg-[radial-gradient(circle_at_50%_28%,rgba(45,212,191,0.24),transparent_58%),linear-gradient(170deg,#0B3028_0%,#071F1A_58%,#030E0C_100%)]',
      borderTint: 'border-teal-400/45 hover:border-teal-300',
      shieldBorderClass: 'from-teal-200 via-white to-emerald-500',
      primaryImage: '/players/kane.jpg',
      accentLabel: 'PRACTICE',
      onSelect: () => onLaunchSkillGame('freeplay'),
    },
  ];

  const visibleCards = cards.filter((c) => c.tabs.includes(activeTab));

  const scrollRail = (dir: -1 | 1) => {
    if (!railRef.current) return;
    railRef.current.scrollBy({ left: dir * 480, behavior: 'smooth' });
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between fc-shell-bg overflow-hidden select-none">
      {/* Theme-Aware Stadium Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: 'var(--app-bg)' }}
      >
        <img
          src={fcPlayBackdrop}
          alt=""
          className="w-full h-full object-cover opacity-22 mix-blend-luminosity"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at 24% 32%, var(--app-glow), transparent 56%), radial-gradient(ellipse at 78% 18%, rgba(56,189,248,0.14), transparent 50%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 fc-diagonal-slash"
      />

      {/* TOP HEADER BAR */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-7 py-2.5 fc-header-bar shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 sm:w-10 sm:h-10 bg-[#0C1923] hover:bg-[#132939] border border-white/15 hover:border-[#1DF59C]/55 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <span className="hidden sm:flex w-8 h-6 bg-gradient-to-br from-[#1DF59C] to-[#C8FF29] fc-crest-clip items-center justify-center font-display text-xs font-black italic text-[#03120B] shrink-0">
              FC
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-wider text-white leading-none whitespace-nowrap shrink-0">
              PLAY <span className="text-[#1DF59C]">MODES</span>
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenHandbook}
            title="Controls & Physics Handbook"
            className="px-2.5 py-1 bg-[#0C1923] hover:bg-[#132939] border border-white/15 hover:border-[#1DF59C]/55 flex items-center gap-1.5 text-slate-100 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#1DF59C]" />
            <span className="font-mono-tabular text-[9px] font-extrabold uppercase tracking-wider">
              HANDBOOK
            </span>
          </button>
        </div>

        {/* Top-Right Utility Shortcuts */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSignings}
            title="Star Signings"
            aria-label="Star Signings"
            className="w-9 h-9 sm:w-10 sm:h-10 bg-[#0C1923] hover:bg-[#132939] border border-white/12 hover:border-[#38BDF8]/55 flex items-center justify-center text-slate-200 hover:text-[#38BDF8] cursor-pointer transition-colors"
          >
            <Star className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenClub}
            title="My Club Squad"
            aria-label="My Club Squad"
            className="w-9 h-9 sm:w-10 sm:h-10 bg-[#0C1923] hover:bg-[#132939] border border-white/12 hover:border-[#1DF59C]/55 flex items-center justify-center text-slate-200 hover:text-[#1DF59C] cursor-pointer transition-colors"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenPacks}
            title="Pack Store"
            aria-label="Pack Store"
            className="w-9 h-9 sm:w-10 sm:h-10 bg-[#0C1923] hover:bg-[#132939] border border-white/12 hover:border-[#F5D27A]/55 flex items-center justify-center text-slate-200 hover:text-[#F5D27A] cursor-pointer transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onBack}
            title="Home"
            aria-label="Home"
            className="w-9 h-9 sm:w-10 sm:h-10 bg-[#0C1923] hover:bg-[#132939] border border-white/12 hover:border-white/40 flex items-center justify-center text-slate-200 hover:text-white cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN HORIZONTAL POSTER STAGE (FC Mobile large square & poster tiles) */}
      <main className="relative flex-1 min-h-0 flex items-center w-full overflow-hidden">
        <button
          type="button"
          onClick={() => scrollRail(-1)}
          aria-label="Scroll modes left"
          className="hidden md:flex absolute left-3 z-30 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/25 items-center justify-center text-white cursor-pointer transition-colors shadow-lg"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div
          ref={railRef}
          className="w-full h-full flex items-center gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar px-4 sm:px-8 lg:px-14 py-2 scroll-smooth"
        >
          {visibleCards.map((card) => {
            const isWide = card.layout === 'wide';
            const isRivals = card.variant === 'rivals';
            const isGold = card.variant === 'gold';
            const isStencil = card.variant === 'stencil';

            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onSelect}
                className={`group relative shrink-0 rounded-lg overflow-hidden border ${card.borderTint} ${card.backdropClass} ${
                  isWide
                    ? 'w-[min(82vw,clamp(310px,76dvh,640px))] h-[clamp(240px,68dvh,560px)]'
                    : 'w-[min(56vw,clamp(200px,45dvh,380px))] h-[clamp(240px,68dvh,560px)]'
                } flex flex-col justify-between text-center cursor-pointer shadow-[0_24px_55px_rgba(0,0,0,0.68)] hover:-translate-y-1 transition-transform duration-200`}
              >
                {/* Background Texture / Diagonal Speed Rays */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(112deg,rgba(255,255,255,0.06)_0px,rgba(255,255,255,0.06)_10px,transparent_10px,transparent_28px)] opacity-45"
                />
                {!isRivals && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:14px_14px] opacity-25"
                  />
                )}

                {/* CARD ARTWORK STAGE */}
                {isWide && card.secondaryImage ? (
                  <div className="relative flex-1 min-h-0 w-full flex items-center justify-center gap-3 sm:gap-5 px-5 sm:px-8 pt-6 pb-2 overflow-hidden">
                    {/* Diagonal white split slash for Rivals */}
                    {isRivals && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-[-20%] left-1/2 w-10 -translate-x-1/2 rotate-[20deg] bg-white/75 blur-xl opacity-75"
                      />
                    )}

                    {/* Left Metallic Shield Card */}
                    <div
                      className={`relative w-[38%] max-w-[13rem] aspect-[3/4] p-[3px] bg-gradient-to-b ${card.shieldBorderClass} ${FC_SHIELD_CLIP} shadow-[0_18px_36px_rgba(0,0,0,0.65)] -rotate-2 group-hover:rotate-0 group-hover:scale-105 transition-transform duration-200`}
                    >
                      <div className={`relative w-full h-full bg-[#0A1628] overflow-hidden ${FC_SHIELD_CLIP}`}>
                        <img
                          src={card.primaryImage}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.34)_0%,transparent_42%,rgba(0,0,0,0.55)_100%)]" />
                      </div>
                    </div>

                    {/* Right Metallic Shield Card */}
                    <div
                      className={`relative w-[38%] max-w-[13rem] aspect-[3/4] p-[3px] bg-gradient-to-b ${
                        isRivals ? 'from-amber-200 via-yellow-400 to-red-600' : card.shieldBorderClass
                      } ${FC_SHIELD_CLIP} shadow-[0_18px_36px_rgba(0,0,0,0.65)] rotate-2 group-hover:rotate-0 group-hover:scale-105 transition-transform duration-200`}
                    >
                      <div className={`relative w-full h-full bg-[#1C1107] overflow-hidden ${FC_SHIELD_CLIP}`}>
                        <img
                          src={card.secondaryImage}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.34)_0%,transparent_42%,rgba(0,0,0,0.55)_100%)]" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center px-4 pt-5 pb-2 overflow-hidden">
                    {/* Decorative Crown / Gold Crest Accent */}
                    {card.variant === 'graffiti' && (
                      <Crown className="absolute top-3.5 right-4 w-7 h-7 text-[#FACC15] rotate-12 drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]" />
                    )}
                    {isGold && (
                      <Trophy className="absolute top-3.5 right-4 w-6 h-6 text-[#FDE68A] drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]" />
                    )}

                    {isStencil ? (
                      /* Bold Stencil Typography Poster (like STREET STARS GAUNTLET) */
                      <div className="relative z-10 flex flex-col items-center justify-center w-full h-full">
                        <div className="font-mono-tabular text-[10px] font-black uppercase tracking-[0.26em] text-slate-300">
                          SL 27 SKILL ARENA
                        </div>
                        <div className="font-display text-[clamp(2rem,4.6dvh,3.6rem)] font-black italic uppercase leading-[0.88] tracking-tight text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)] mt-1">
                          {card.accentLabel}
                        </div>
                        <div className="mt-2.5 w-[58%] max-w-[11rem] aspect-square p-[3px] bg-gradient-to-b from-[#C8FF29] via-white to-lime-500 [clip-path:polygon(50%_0%,95%_22%,84%_88%,50%_100%,16%_88%,5%_22%)] shadow-2xl group-hover:scale-105 transition-transform duration-200">
                          <div className="w-full h-full bg-[#091119] overflow-hidden [clip-path:polygon(50%_0%,95%_22%,84%_88%,50%_100%,16%_88%,5%_22%)]">
                            <img
                              src={card.primaryImage}
                              alt={card.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Metallic Shield Card Centerpiece */
                      <div
                        className={`relative z-10 w-[64%] max-w-[13.5rem] aspect-[3/4] p-[3px] bg-gradient-to-b ${card.shieldBorderClass} ${FC_SHIELD_CLIP} shadow-[0_18px_38px_rgba(0,0,0,0.7)] group-hover:scale-105 transition-transform duration-200`}
                      >
                        <div className={`relative w-full h-full bg-[#09121C] overflow-hidden ${FC_SHIELD_CLIP}`}>
                          <img
                            src={card.primaryImage}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top [mask-image:linear-gradient(to_bottom,black_76%,transparent_100%)]"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.28)_0%,transparent_45%,rgba(0,0,0,0.55)_100%)]" />
                          {card.accentLabel && (
                            <div className="pointer-events-none absolute inset-x-2 bottom-3 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-[#C8FF29] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                              {card.accentLabel}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* BOTTOM TITLE BAND & FC MOBILE CLOCK FOOTER */}
                <div className="relative z-20 w-full shrink-0 bg-gradient-to-t from-[#0A111A] via-[#0B131E]/95 to-transparent pt-6">
                  <div className="px-3.5 pb-2.5 flex flex-col items-center">
                    <h2 className="font-display text-[clamp(1.25rem,3dvh,2.2rem)] font-black uppercase tracking-wide text-white leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                      {card.title}
                    </h2>
                    {card.starProgress ? (
                      <div className="mt-1 flex items-center justify-center gap-1.5 font-mono-tabular text-xs font-bold text-slate-200">
                        <Star className="w-3.5 h-3.5 fill-white text-white" />
                        <span>{card.starProgress}</span>
                      </div>
                    ) : card.subline ? (
                      <div className="mt-1 font-mono-tabular text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-300 truncate max-w-full">
                        {card.subline}
                      </div>
                    ) : null}
                  </div>

                  {/* Centered Bottom Timer Bar matching FC Mobile screenshot */}
                  <div className="w-full bg-[#060B11]/95 border-t border-white/12 py-2 px-3 flex items-center justify-center gap-1.5 font-mono-tabular text-[11px] sm:text-xs font-bold text-slate-200">
                    <Clock className="w-3.5 h-3.5 text-slate-200 shrink-0" />
                    <span className="whitespace-nowrap">{card.metaText}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scrollRail(1)}
          aria-label="Scroll modes right"
          className="hidden md:flex absolute right-3 z-30 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/25 items-center justify-center text-white cursor-pointer transition-colors shadow-lg"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </main>

      {/* BOTTOM 5-TAB BAR: RECOMMENDED | DIVISION RIVALS | LIVE EVENTS | CHRONICLES | FOOTBALL CENTRE */}
      <footer className="relative z-20 grid grid-cols-5 border-t border-white/15 bg-[#040A0F]/95 shrink-0">
        {TAB_DEFS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (railRef.current) railRef.current.scrollLeft = 0;
              }}
              className={`relative min-h-[2.85rem] sm:min-h-[3.35rem] px-1.5 sm:px-2 py-1.5 flex items-center justify-center text-center border-r last:border-r-0 border-white/10 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[linear-gradient(to_top,#0E5573_0%,#062A3B_68%,#04141D_100%)] text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {isActive && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 inset-x-0 h-[3px] bg-[#1DF59C]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[2px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-[#1DF59C]"
                  />
                </>
              )}
              <span className="font-display text-[11px] sm:text-sm md:text-base font-extrabold uppercase tracking-wider whitespace-nowrap truncate">
                {tab.label}
              </span>
            </button>
          );
        })}
      </footer>
    </div>
  );
};
