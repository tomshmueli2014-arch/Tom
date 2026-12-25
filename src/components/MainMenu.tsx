import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  Camera,
  ChevronRight,
  Cloud,
  Coins,
  Crosshair,
  Download,
  Gamepad2,
  Gem,
  Gift,
  LogOut,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Play,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  CAREER_CLUBS,
  CareerState,
} from '../game/careerStore';
import {
  DivisionRivalsState,
  getDivisionDef,
} from '../game/divisionRivalsStore';
import {
  calculateSquadOvr,
  DragSourceTarget11,
  ensureLineup11,
  ensureSubs11,
  getBoxNextCostGems,
  getCaliforniaDateInfo,
  isCalendarTodayClaimed,
  OpenPeleBoxResult,
  SkillMoveDef,
  StoreBundleOffer,
  WIN_REWARD_GEMS,
} from '../game/clubStore';
import { getOutfieldSlotsInOrder } from '../game/formations';
import {
  getLiveEventConfig,
  syncLaLigaEventState,
} from '../game/laLigaEvent';
import { LEGEND_IDS, PACK_POOL_IDS, PLAYERS } from '../game/legends';
import {
  APP_THEMES,
  CrowdQualitySetting,
  GrassBladesSetting,
  ResolutionScaleSetting,
  ShadowsQualitySetting,
  UserSettings,
} from '../game/settingsStore';
import {
  AIDifficulty,
  CameraMode,
  CardTier,
  ClubState,
  Formation11Id,
  LegendId,
  MatchConfig,
  PackedCardResult,
  PlayerId,
  PracticeDrill,
  SkillMoveId,
  SquadSource,
  StadiumAtmosphere,
  TeamKitId,
} from '../game/types';
import { useGamepadNavigation } from '../game/useGamepadNavigation';
import { AcademyView } from './AcademyView';
import { BoxOpeningView } from './BoxOpeningView';
import { CalendarView } from './CalendarView';
import { ClubCrest } from './ClubFlags';
import { DraftVoucherIcon } from './DraftVoucherBadge';
import { LaLigaEventView } from './LaLigaEventView';
import { MyClubView } from './MyClubView';
import { PackOpeningView, PackStoreMode } from './PackOpeningView';
import { PlayModesView } from './PlayModesView';
import { StarSigningsView } from './StarSigningsView';
import { Home } from 'lucide-react';
import fcHeroStadium from '../assets/images/fc_hero_stadium_1797658349009.jpg';
import fcPlayBackdrop from '../assets/images/fc_play_backdrop_1797658349217.jpg';
import fcEventBackdrop from '../assets/images/fc_event_backdrop_1797658349882.jpg';
import fcClubBackdrop from '../assets/images/fc_club_backdrop_1797658349334.jpg';
import fcCareerBackdrop from '../assets/images/fc_career_backdrop_1797658349038.jpg';
import { StoreView } from './StoreView';

interface MainMenuProps {
  club: ClubState;
  selectedStar: LegendId;
  atmosphere: StadiumAtmosphere;
  muted: boolean;
  commentaryEnabled: boolean;
  onSelectStar: (star: LegendId) => void;
  onChangeAtmosphere: (atmo: StadiumAtmosphere) => void;
  onToggleMute: () => void;
  onToggleCommentary: () => void;
  onStartMatch: (config: MatchConfig) => void;
  onOpenDraft: (
    count: 1 | 10,
    mode: PackStoreMode,
    useVouchers?: boolean,
  ) => PackedCardResult[] | null;
  onBuyStoreBundle: (offerId: string) => { offer: StoreBundleOffer } | null;
  onBuyStorePlayer: (playerId: PlayerId) => { costGems: number } | null;
  onBuySkillMove?: (skillId: SkillMoveId) => { skill: SkillMoveDef } | null;
  onEquipSkillMove?: (skillId: SkillMoveId) => void;
  onPullPeleBox: () => OpenPeleBoxResult | null;
  onSellPlayerForShards: (playerId: PlayerId) => { shardsEarned: number } | null;
  onBuyPlayerWithShards: (playerId: PlayerId) => { cost: number } | null;
  onClaimLoginReward: (day: number) => number | null;
  onPlayPackRevealAudio: (tier: CardTier) => void;
  onPlayPackLaserSweep?: () => void;
  onPlayPackPyroBlast?: () => void;
  onPlayPackWalkoutExplosion?: () => void;
  onAutoBuildClub: () => void;
  onAutoBuildClub11?: () => void;
  onAssignClubSlot: (slot: keyof ClubState['activeLineup'], playerId: PlayerId) => void;
  onAssignClubSlot11?: (slotKey: string, playerId: PlayerId) => void;
  onDragMoveClub11?: (
    from: DragSourceTarget11,
    to: { kind: 'slot'; slotKey: string } | { kind: 'sub'; subIdx: number },
  ) => void;
  onChangeFormation11?: (formationId: Formation11Id) => void;
  onChangeClubTeamSize?: (teamSize: 3 | 11) => void;
  onChangeTeamKit?: (kitId: TeamKitId) => void;
  onRankUpPlayer: (
    playerId: PlayerId,
    chancePct: 20 | 50 | 100,
  ) => { succeeded: boolean; newRank: number; pointsSpent: number } | null;
  onClaimLaLigaFree: (challengeId: string) => {
    rankUpPointsEarned: number;
    gemsEarned: number;
    shardsEarned: number;
    challengeTitle: string;
  } | null;
  onClaimLaLigaMilestone: (milestoneId: string) => {
    rankUpPointsEarned: number;
    gemsEarned: number;
    shardsEarned: number;
    label: string;
  } | null;
  onLaunchLaLigaSkill: (challengeId: string, drill: PracticeDrill) => void;
  onLaunchLaLigaMatch: (challengeId: string) => void;
  onOpenFriendMatch: () => void;
  career?: CareerState;
  onOpenCareer?: () => void;
  divisionState?: DivisionRivalsState;
  onOpenVsAttackLobby?: () => void;
  onOpenUpdates?: () => void;
  defaultSection?: MenuSection;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetSettings: () => void;
  cloudUser?: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  cloudBusy?: boolean;
  cloudNotice?: string | null;
  lastSavedAtMs?: number;
  dailyBackupDates?: string[];
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  onSaveNow?: () => Promise<void>;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => Promise<void>;
}

export type MenuSection =
  | 'play'
  | 'play_modes'
  | 'academy'
  | 'laliga'
  | 'club'
  | 'packs'
  | 'store'
  | 'box'
  | 'signings'
  | 'calendar'
  | 'settings';

export const MainMenu: React.FC<MainMenuProps> = ({
  club,
  selectedStar,
  atmosphere,
  muted,
  commentaryEnabled,
  onSelectStar,
  onChangeAtmosphere,
  onToggleMute,
  onToggleCommentary,
  onStartMatch,
  onOpenDraft,
  onBuyStoreBundle,
  onBuyStorePlayer,
  onBuySkillMove,
  onEquipSkillMove,
  onPullPeleBox,
  onSellPlayerForShards,
  onBuyPlayerWithShards,
  onClaimLoginReward,
  onPlayPackRevealAudio,
  onPlayPackLaserSweep,
  onPlayPackPyroBlast,
  onPlayPackWalkoutExplosion,
  onAutoBuildClub,
  onAutoBuildClub11,
  onAssignClubSlot,
  onAssignClubSlot11,
  onDragMoveClub11,
  onChangeFormation11,
  onChangeClubTeamSize,
  onChangeTeamKit,
  onRankUpPlayer,
  onClaimLaLigaFree,
  onClaimLaLigaMilestone,
  onLaunchLaLigaSkill,
  onLaunchLaLigaMatch,
  onOpenFriendMatch,
  career,
  onOpenCareer,
  divisionState,
  onOpenVsAttackLobby,
  onOpenUpdates,
  defaultSection = 'play',
  settings,
  onUpdateSettings,
  onResetSettings,
  cloudUser,
  cloudBusy = false,
  cloudNotice = null,
  lastSavedAtMs,
  dailyBackupDates = [],
  onSignInGoogle,
  onSignOutGoogle,
  onSaveNow,
  onExportBackup,
  onImportBackup,
}) => {
  const [cal, setCal] = useState(() => getCaliforniaDateInfo());
  const liveEvent = getLiveEventConfig(cal.dateKey);
  const [section, setSection] = useState<MenuSection>(defaultSection);
  const [packStoreMode, setPackStoreMode] = useState<PackStoreMode>(() =>
    liveEvent.isLegends ? 'legends' : 'ultimate',
  );
  const [heroShowcaseId, setHeroShowcaseId] = useState<'vinicius' | LegendId>('vinicius');
  const [practicePlayerQuery, setPracticePlayerQuery] = useState('');
  const [showControls, setShowControls] = useState(false);

  const squadSource = settings.squadSource;
  const difficulty = settings.difficulty;
  const cameraMode = settings.cameraMode;
  const matchDurationSec = settings.matchDurationSec;
  const practiceDrill = settings.practiceDrill;

  useEffect(() => {
    setSection(defaultSection);
  }, [defaultSection]);

  useEffect(() => {
    const id = window.setInterval(() => setCal(getCaliforniaDateInfo()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const star = PLAYERS[heroShowcaseId] || PLAYERS[selectedStar] || PLAYERS.vinicius;
  const clubTeamSize: 3 | 11 = club.preferredTeamSize ?? 11;
  const clubFormation11: Formation11Id = club.formation11 ?? '4-3-3-attack';
  const lineup11 = ensureLineup11(club);
  const clubCaptainId =
    clubTeamSize === 11 ? lineup11.s10 || club.activeLineup.forward : club.activeLineup.forward;
  const clubCaptain = PLAYERS[clubCaptainId] || PLAYERS.hojlund;
  const clubOvr = calculateSquadOvr(club, clubTeamSize);
  const clubOutfieldIds3: [PlayerId, PlayerId, PlayerId] = [
    club.activeLineup.forward,
    club.activeLineup.winger,
    club.activeLineup.midfielder,
  ];
  const clubOutfieldIds11: PlayerId[] = getOutfieldSlotsInOrder(clubFormation11).map(
    (slot) => lineup11[slot.key] || 'hojlund',
  );
  const todayLoginUnclaimed = !isCalendarTodayClaimed(club, cal);
  const laLigaState = syncLaLigaEventState(club);
  const laLigaDoneCount = laLigaState.completedChallengeIds.length;
  const laLigaTotalCount = liveEvent.challenges.length;
  const boxNextCost = getBoxNextCostGems(club.boxState?.pullsCount ?? 0);
  const boxLeftCount = Math.max(0, 6 - (club.boxState?.claimedRewardIds?.length ?? 0));

  const clubLevel = 1 + Math.floor(club.matchesWon / 2);
  const xpCurrent = (club.matchesWon * 45 + 128) % 180;

  const handleLaunch = (
    modeOverride: 'kickoff' | 'practice' | 'procam' | 'vs_attack' = 'kickoff',
    squadOverride?: SquadSource,
    eventType: 'standard' | 'ballondor' | 'laliga' = 'standard',
    drillOverride?: PracticeDrill,
    teamSizeOverride?: 3 | 11,
  ) => {
    if (modeOverride === 'vs_attack' && onOpenVsAttackLobby) {
      onOpenVsAttackLobby();
      return;
    }
    const sq = squadOverride ?? squadSource;
    const drill = drillOverride ?? practiceDrill;
    if (drillOverride) {
      onUpdateSettings({ practiceDrill: drillOverride });
    }
    const resolvedTeamSize: 3 | 11 =
      modeOverride === 'practice' || modeOverride === 'vs_attack'
        ? 3
        : teamSizeOverride ?? 3;
    onStartMatch({
      mode: modeOverride,
      cameraMode: modeOverride === 'procam' ? 'pro' : cameraMode,
      atmosphere,
      difficulty,
      matchDurationSec: modeOverride === 'vs_attack' ? 90 : matchDurationSec,
      selectedStar: modeOverride === 'practice' ? (settings.practicePlayerId || selectedStar) : selectedStar,
      practiceDrill: drill,
      squadSource: modeOverride === 'practice' ? 'legends' : sq,
      teamSize: resolvedTeamSize,
      homeFormation: resolvedTeamSize === 11 ? clubFormation11 : undefined,
      clubOutfieldIds: resolvedTeamSize === 11 ? clubOutfieldIds11 : clubOutfieldIds3,
      clubGkId:
        resolvedTeamSize === 11
          ? lineup11.gk || club.activeLineup.goalkeeper
          : club.activeLineup.goalkeeper,
      clubBenchIds: ensureSubs11(club),
      homeKitId: club.teamKitId,
      eventType,
    });
  };

  const tabOrder: MenuSection[] = ['play', 'calendar', 'signings', 'club', 'store', 'settings'];
  const connectedController = useGamepadNavigation({
    enabled: true,
    onBack: () => {
      if (showControls) {
        setShowControls(false);
      } else if (section !== 'play') {
        setSection('play');
      }
    },
    onStart: () => {
      if (!showControls && section === 'play') {
        setSection('play_modes');
      }
    },
    onTabPrev: () => {
      if (showControls || section === 'play_modes') return;
      setSection(
        (prev) => tabOrder[(tabOrder.indexOf(prev) - 1 + tabOrder.length) % tabOrder.length],
      );
    },
    onTabNext: () => {
      if (showControls || section === 'play_modes') return;
      setSection((prev) => tabOrder[(tabOrder.indexOf(prev) + 1) % tabOrder.length]);
    },
  });

  const controlsModal = showControls ? (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-2xl rounded-2xl bg-[#091520] border border-white/15 shadow-[0_28px_70px_rgba(0,0,0,0.8)] p-4 sm:p-6 max-h-[92dvh] overflow-y-auto text-white">
        <div className="flex items-center justify-between border-b border-white/12 pb-4">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-[#1DF59C]" />
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              Match Controls (Switch Controller, Desktop &amp; Mobile)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowControls(false)}
            aria-label="Close Controls Guide"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {connectedController && (
          <div className="mt-3 px-3.5 py-2 rounded-lg bg-[#0D2E25] border border-[#1DF59C]/40 flex items-center justify-between gap-2 text-xs">
            <span className="font-mono-tabular font-bold text-[#1DF59C] uppercase">
              Active Controller: {connectedController.name}
            </span>
            <span className="text-slate-300">Switch · Xbox · DualSense · HID Ready</span>
          </div>
        )}

        <div className="mt-4">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#38BDF8] font-bold mb-2">
            SL 27 Switch &amp; Console Controller (FC 26 Layout)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {[
              ['Left Stick / D-Pad', 'Move, Aim Shot & Navigate Menus'],
              ['Hold R / RB / R1', 'Hold to Sprint Burst'],
              ['Flick Right Stick ↑ (or Y / R3)', 'SKILL: Rainbow Flick Over Defender'],
              ['B / A(Xbox) / ✕(PS)', 'Ground Pass · Tackle off-ball'],
              ['A / B(Xbox) / ○(PS)', 'Power Shot (Hold) · Tackle off-ball'],
              ['X / Y(Xbox) / △(PS)', 'Through Ball / Lob Pass'],
              ['ZL / ZR + Shoot', 'Finesse Magnus Curve Shot'],
              ['L / LB / L1', 'Switch Player (Menu: Switch Tabs)'],
              ['Right Stick ← →', 'Pro Cam / Shot Aim Offset'],
              ['+ / Start · - / View', 'Pause Match · Cycle Camera'],
            ].map(([key, desc]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0D1E2C] border border-white/10"
              >
                <span className="font-mono-tabular text-xs font-bold text-[#1DF59C] whitespace-nowrap">
                  {key}
                </span>
                <span className="text-xs text-slate-300 text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 font-bold mb-2">
            Touch Gestures, Tap-to-Pass, Keyboard &amp; Mouse
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {[
              ['Tap / Hold Shoot', 'Normal Shot · Hold to Charge Power'],
              ['Swipe ↑ / ↓ on Shoot', 'Lob / Chip Shot · Driven Low Shot'],
              ['Swipe → / ← on Shoot', 'Power Shot · Finesse Curve Shot'],
              ['Swipe Skill / ↑ / ← →', 'Equipped Skill · Rainbow Flick · Cut'],
              ['Double Tap Sprint', 'Explosive Speed Boost'],
              ['Tap Any Teammate', 'Pass to Player + Target Ring'],
              ['WASD / J · K · V', 'Move · Pass · Through · Equipped Skill'],
              ['Space / E · Q · C', 'Shoot · Finesse · Switch · Camera'],
            ].map(([key, desc]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0D1E2C] border border-white/10"
              >
                <span className="font-mono-tabular text-xs font-bold text-white whitespace-nowrap">
                  {key}
                </span>
                <span className="text-xs text-slate-300 text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setShowControls(false)}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#1DF59C] hover:bg-[#17D98A] text-[#03140D] font-display text-base font-extrabold uppercase tracking-wide cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (section === 'play_modes') {
    return (
      <>
        <PlayModesView
          club={club}
          squadSource={squadSource}
          career={career}
          divisionState={divisionState}
          onBack={() => setSection('play')}
          onLaunchKickoff={(mode, sqOverride, evt, teamSz) =>
            handleLaunch(mode, sqOverride, evt, undefined, teamSz)
          }
          onLaunchSkillGame={(drill) => handleLaunch('practice', undefined, 'standard', drill)}
          onOpenVsAttackLobby={() => {
            if (onOpenVsAttackLobby) onOpenVsAttackLobby();
          }}
          onOpenLaLigaEvent={() => setSection('laliga')}
          onOpenAcademy={() => setSection('academy')}
          onOpenFriendMatch={onOpenFriendMatch}
          onOpenCareer={onOpenCareer}
          onOpenCalendar={() => setSection('calendar')}
          onOpenSignings={() => setSection('signings')}
          onOpenClub={() => setSection('club')}
          onOpenPacks={() => {
            setPackStoreMode('ultimate');
            setSection('packs');
          }}
          onOpenHandbook={() => setShowControls(true)}
        />
        {controlsModal}
      </>
    );
  }

  if (section === 'academy') {
    return (
      <AcademyView
        onBack={() => setSection('play_modes')}
        onStartMission={(drill) => handleLaunch('practice', undefined, 'standard', drill)}
      />
    );
  }

  if (section === 'store') {
    return (
      <StoreView
        club={club}
        onBuyBundle={onBuyStoreBundle}
        onBuyPlayer={onBuyStorePlayer}
        onBuySkillMove={onBuySkillMove}
        onOpenBox={() => setSection('box')}
        onOpenDraft={() => {
          setPackStoreMode(liveEvent.isLegends ? 'legends' : 'ultimate');
          setSection('packs');
        }}
        onGoToClub={() => setSection('club')}
        onBack={() => setSection('play')}
      />
    );
  }

  if (section === 'box') {
    return (
      <BoxOpeningView
        club={club}
        muted={muted}
        onPullBox={onPullPeleBox}
        onPlayRevealAudio={onPlayPackRevealAudio}
        onGoToClub={() => setSection('club')}
        onOpenDraft={() => {
          setPackStoreMode(liveEvent.isLegends ? 'legends' : 'ultimate');
          setSection('packs');
        }}
        onBack={() => setSection('play')}
      />
    );
  }

  if (section === 'laliga') {
    return (
      <LaLigaEventView
        club={club}
        onClaimFreeChallenge={onClaimLaLigaFree}
        onClaimMilestone={onClaimLaLigaMilestone}
        onLaunchChallengeSkill={onLaunchLaLigaSkill}
        onLaunchChallengeMatch={onLaunchLaLigaMatch}
        onOpenClub={() => setSection('club')}
        onOpenLaLigaDraft={() => {
          setPackStoreMode(liveEvent.isLegends ? 'legends' : 'laliga');
          setSection('packs');
        }}
        onBack={() => setSection('play')}
      />
    );
  }

  // Home view uses the dedicated FC Mobile dark charcoal & gold aesthetic; Pack/Club views sit neatly inside the shell.
  if (section === 'club') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col p-3 sm:p-5 bg-[#070A0F]/94">
        <MyClubView
          club={club}
          onAutoBuild={onAutoBuildClub}
          onAutoBuild11={onAutoBuildClub11}
          onAssignSlot={onAssignClubSlot}
          onAssignSlot11={onAssignClubSlot11}
          onDragMove11={onDragMoveClub11}
          onChangeFormation11={onChangeFormation11}
          onChangeTeamSize={onChangeClubTeamSize}
          onChangeTeamKit={onChangeTeamKit}
          onEquipSkillMove={onEquipSkillMove}
          onOpenSkillStore={() => setSection('store')}
          onRankUpPlayer={onRankUpPlayer}
          onOpenLaLigaEvent={() => setSection('laliga')}
          onPlayWithClub={(sz) => handleLaunch('kickoff', 'club', 'standard', undefined, sz)}
          onOpenPacks={() => setSection('packs')}
          onBack={() => setSection('play')}
        />
      </div>
    );
  }

  if (section === 'signings') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-auto flex flex-col bg-[#06080E]">
        <StarSigningsView
          club={club}
          onSellPlayer={onSellPlayerForShards}
          onBuyPlayer={onBuyPlayerWithShards}
          onOpenDraft={() => setSection('packs')}
          onGoToClub={() => setSection('club')}
          onBack={() => setSection('play')}
        />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-auto flex flex-col justify-between overflow-hidden select-none transition-colors duration-300"
      style={{ background: 'var(--app-bg)', color: 'var(--app-text)' }}
    >
      {/* Dynamic Theme Atmospheric Spotlight + FC Geometric Light Slashes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at 18% 28%, var(--app-glow), transparent 52%), radial-gradient(ellipse at 82% 16%, rgba(56,189,248,0.1), transparent 48%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(116deg,transparent_22%,rgba(255,255,255,0.022)_22%,rgba(255,255,255,0.022)_29%,transparent_29%,transparent_54%,rgba(29,245,156,0.035)_54%,rgba(29,245,156,0.035)_60%,transparent_60%)]"
      />
      {/* Subtle FC Triangle Prism Silhouette */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 700"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none fixed inset-0 w-full h-full -z-10 opacity-[0.045]"
      >
        <polygon points="180,0 560,0 260,700 -80,700" fill="#1DF59C" />
        <polygon points="740,0 1120,0 840,700 460,700" fill="#FFFFFF" />
      </svg>

      {/* TOP BAR: Authentic FC Mobile 26 Single-Line Resource Header */}
      <header
        className="relative z-20 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 lg:px-6 h-[3.6rem] fc-header-bar backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.2)] shrink-0"
      >
        {/* Top-Left: Slanted FC Crest + Wordmark + Manager Level Strip */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setSection('play')}
            className="text-left cursor-pointer group flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[4px] bg-gradient-to-br from-[#1DF59C] via-[#10B981] to-[#047857] text-[#03130D] font-display font-black text-base flex items-center justify-center shadow-[0_0_16px_rgba(29,245,156,0.3)] [clip-path:polygon(14%_0%,100%_0%,86%_100%,0%_100%)] shrink-0 transition-transform group-hover:scale-105">
              FC
            </div>
            <div className="flex flex-col">
              <div className="font-display text-lg sm:text-xl font-black tracking-wide uppercase leading-none flex items-baseline gap-1.5" style={{ color: 'var(--app-text)' }}>
                <span>SL 27</span>
                <span className="hidden lg:inline font-mono-tabular text-[10px] font-bold tracking-[0.16em] text-[#F5D27A]">
                  LEGENDS
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-mono-tabular text-[10px] font-extrabold text-[#1DF59C] leading-none tabular-nums">
                  LV {clubLevel}
                </span>
                <div className="w-14 sm:w-24 h-1 rounded-full bg-white/14 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1DF59C] to-[#C8FF29]"
                    style={{ width: `${Math.max(18, Math.round((xpCurrent / 180) * 100))}%` }}
                  />
                </div>
                <span className="hidden xl:inline font-mono-tabular text-[10px] text-slate-400 tabular-nums">
                  {xpCurrent}/180
                </span>
              </div>
            </div>
          </button>

          {(section === 'packs' || section === 'settings') && (
            <button
              type="button"
              onClick={() => setSection('play')}
              className="ml-1 px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/14 border border-white/14 text-[11px] font-bold uppercase tracking-wider text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              ← Home
            </button>
          )}
        </div>

        {/* Top-Right: Streamlined FC Mobile Economy Counters + Action Icons */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-x-auto no-scrollbar">
          {/* Unified Dark-Glass Currency Strip */}
          <div className="flex items-center h-9 rounded-md bg-[#0A131A] border border-white/10 divide-x divide-white/10 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPackStoreMode(liveEvent.isLegends ? 'legends' : 'ultimate');
                setSection('packs');
              }}
              title="Open Drafts (Redeem Vouchers or Gems)"
              className="h-full px-2 sm:px-2.5 hover:bg-emerald-500/12 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <DraftVoucherIcon className="w-4 h-3 shrink-0" />
              <span className="font-mono-tabular text-[11px] font-bold text-[#6EE7B7] tabular-nums">
                {club.draftVouchers ?? 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('club')}
              title="Rank Up Points · Upgrade Players in Club"
              className="h-full px-2 sm:px-2.5 hover:bg-emerald-500/12 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 text-[#1DF59C] shrink-0" />
              <span className="font-mono-tabular text-[11px] font-bold text-white tabular-nums">
                {(club.rankUpPoints ?? 0).toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('signings')}
              title="Shards · Transfer Market & Star Signings"
              className="h-full px-2 sm:px-2.5 hover:bg-cyan-500/12 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="font-mono-tabular text-[11px] font-bold text-white tabular-nums">
                {club.shards.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('store')}
              title="Gems · Open FC Store"
              className="h-full px-2 sm:px-2.5 hover:bg-rose-500/12 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Gem className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="font-mono-tabular text-[11px] font-bold text-white tabular-nums">
                {club.gems.toLocaleString()}
              </span>
              <span className="w-3.5 h-3.5 rounded-[3px] bg-[#1DF59C]/20 text-[#1DF59C] text-[11px] font-black flex items-center justify-center leading-none shrink-0">
                +
              </span>
            </button>
          </div>

          {/* Pelé Box Highlight Trigger */}
          <button
            type="button"
            onClick={() => setSection('box')}
            title="Open Pelé 124 Mystery Box"
            className="h-9 px-2.5 rounded-md bg-gradient-to-r from-[#2D1D06] to-[#171108] border border-[#F5D27A]/55 hover:border-[#FFE28A] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Gift className="w-3.5 h-3.5 text-[#F5D27A] shrink-0" />
            <span className="hidden sm:inline font-display text-sm font-bold uppercase tracking-wide text-[#FFE28A]">
              Pelé Box
            </span>
            {boxLeftCount > 0 && boxNextCost === 0 && (
              <span className="font-mono-tabular text-[9px] font-black uppercase text-[#1DF59C] leading-none">
                FREE
              </span>
            )}
          </button>

          {/* VS Friend */}
          <button
            type="button"
            onClick={onOpenFriendMatch}
            title="Play vs Friends with Invite Code"
            className="h-9 px-2.5 rounded-md bg-[#0A1824] hover:bg-[#11273A] border border-[#38BDF8]/35 hover:border-[#38BDF8] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span className="hidden md:inline font-display text-sm font-bold uppercase tracking-wide text-slate-100">
              VS Friend
            </span>
          </button>

          {onOpenUpdates && (
            <button
              type="button"
              onClick={onOpenUpdates}
              title="Patch Notes & Updates"
              aria-label="Patch Notes & Updates"
              className="w-9 h-9 rounded-md bg-[#0A131A] hover:bg-white/10 border border-white/10 flex items-center justify-center text-[#1DF59C] cursor-pointer transition-colors shrink-0"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setSection('settings')}
            title={
              cloudUser
                ? `Cloud Save Active (${cloudUser.displayName || cloudUser.email || 'Google'})`
                : 'Cloud Save & Account Settings'
            }
            aria-label="Cloud Save Settings"
            className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
              cloudUser
                ? 'bg-[#09241D] border-[#1DF59C]/45 text-[#1DF59C]'
                : 'bg-[#0A131A] border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Cloud className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowControls(true)}
            title={connectedController ? `Controller: ${connectedController.name}` : 'Controls Guide'}
            aria-label="Controls Guide"
            className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
              connectedController
                ? 'bg-[#09241D] border-[#1DF59C]/50 text-[#1DF59C]'
                : 'bg-[#0A131A] border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleCommentary}
            title={commentaryEnabled ? 'English Commentary: ON' : 'English Commentary: OFF'}
            aria-label="Toggle English Commentary"
            className={`hidden sm:flex w-9 h-9 rounded-md border items-center justify-center cursor-pointer transition-colors shrink-0 ${
              commentaryEnabled
                ? 'bg-[#09241D] border-[#1DF59C]/40 text-[#1DF59C]'
                : 'bg-[#0A131A] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {commentaryEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="w-9 h-9 rounded-md bg-[#0A131A] hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* BODY CONTENT: Calendar, Pack Store, Settings Tab, OR FC Mobile 26 Home Hub */}
      {section === 'calendar' ? (
        <CalendarView
          club={club}
          onClaimLoginReward={onClaimLoginReward}
          onOpenLaLigaEvent={() => setSection('laliga')}
          onOpenLaLigaDraft={() => {
            setPackStoreMode(liveEvent.isLegends ? 'legends' : 'laliga');
            setSection('packs');
          }}
          onBack={() => setSection('play')}
        />
      ) : section === 'packs' ? (
        <div className="flex-1 min-h-0 flex flex-col px-3 sm:px-6 lg:px-8 py-3 overflow-y-auto">
          <PackOpeningView
            gems={club.gems}
            shards={club.shards}
            draftVouchers={club.draftVouchers ?? 0}
            poolBPity={club.poolBPity}
            poolAPity={club.poolAPity}
            packsOpened={club.packsOpened}
            initialMode={packStoreMode}
            onOpenDraft={onOpenDraft}
            onPlayPackRevealAudio={onPlayPackRevealAudio}
            onPlayPackLaserSweep={onPlayPackLaserSweep}
            onPlayPackPyroBlast={onPlayPackPyroBlast}
            onPlayPackWalkoutExplosion={onPlayPackWalkoutExplosion}
            onGoToClub={() => setSection('club')}
            onOpenSignings={() => setSection('signings')}
            onOpenStore={() => setSection('store')}
            onAutoBuildSquad={() => {
              onAutoBuildClub();
              onUpdateSettings({ squadSource: 'club' });
              setSection('club');
            }}
            onBackToPlay={() => {
              setSection('play');
            }}
            onOpenLaLigaEvent={() => setSection('laliga')}
          />
        </div>
      ) : section === 'settings' ? (
        <main className="relative flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-5xl mx-auto flex flex-col gap-5 pb-6">
            {/* Settings Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/12">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1DF59C] text-[#03140D] flex items-center justify-center shadow-[0_0_20px_rgba(29,245,156,0.3)]">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-none">
                    Game Settings
                  </h1>
                  <p className="text-xs font-mono-tabular uppercase tracking-wider text-slate-400 mt-1">
                    Camera · Difficulty · Resolution &amp; Graphics · Practice Player
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowControls(true)}
                  className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0D1E2C] border border-white/15 hover:border-white/30 text-xs font-bold uppercase tracking-wider text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Gamepad2 className="w-4 h-4 text-[#1DF59C]" />
                  Controls Guide
                </button>
                <button
                  type="button"
                  onClick={onResetSettings}
                  className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0D1E2C] border border-white/15 hover:border-rose-400/60 text-xs font-bold uppercase tracking-wider text-slate-200 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={() => setSection('play')}
                  className="min-h-[38px] px-4 py-2 rounded-lg bg-[#1DF59C] hover:bg-[#17D98A] text-[#03140D] font-display text-sm font-extrabold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Done
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Visual Theme Selector — Bright Daylight & Signature Dark Themes */}
              <section className="lg:col-span-2 rounded-xl fc-theme-surface bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[var(--app-accent)]" />
                    <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                      App Visual Theme
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono-tabular uppercase text-slate-400">
                    Bright Daylight &amp; Dark Palettes
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {APP_THEMES.map((t) => {
                    const active = settings.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ theme: t.id })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          active
                            ? 'ring-2 ring-[var(--app-accent)] border-[var(--app-accent)]'
                            : 'hover:opacity-90'
                        }`}
                        style={{
                          background: t.bgHex,
                          borderColor: active ? t.accentHex : t.borderHex,
                          color: t.textHex,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                              style={{ background: t.surfaceHex }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                              style={{ background: t.accentHex }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                              style={{ background: t.secondaryHex }}
                            />
                          </div>
                          {active ? (
                            <span
                              className="text-[9px] font-mono-tabular font-black uppercase"
                              style={{ color: t.accentHex }}
                            >
                              ACTIVE
                            </span>
                          ) : t.isLight ? (
                            <span
                              className="text-[9px] font-mono-tabular font-bold uppercase opacity-75"
                              style={{ color: t.mutedHex }}
                            >
                              LIGHT
                            </span>
                          ) : null}
                        </div>
                        <div>
                          <div className="font-display text-sm font-extrabold uppercase leading-tight">
                            {t.name}
                          </div>
                          <div className="text-[10px] mt-0.5 leading-snug" style={{ color: t.mutedHex }}>
                            {t.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Cloud Save & Daily Autosave */}
              <section className="lg:col-span-2 rounded-xl bg-[#091622]/90 border border-[#1DF59C]/25 p-5 shadow-xl flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-[#1DF59C]" />
                    <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                      Cloud Save &amp; Daily Autosave
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono-tabular uppercase text-[#1DF59C]">
                    {club.ownedIds.length} Players · {dailyBackupDates.length || 1} Daily Snapshot
                    {(dailyBackupDates.length || 1) === 1 ? '' : 's'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Every player unlocked, Gem, Draft Voucher, Rank Up, Box reward, Career save, and Division progress autosaves continuously to local &amp; daily browser backups
                  {lastSavedAtMs
                    ? ` (last saved ${new Date(lastSavedAtMs).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}).`
                    : '.'}{' '}
                  Sign in with Google to also sync your club in the cloud across days and sessions.
                </p>

                {cloudNotice && (
                  <div className="px-3 py-2 rounded-lg bg-[#0D2B24] border border-[#1DF59C]/40 text-xs font-semibold text-[#6EE7B7]">
                    {cloudNotice}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {cloudUser ? (
                    <div className="flex flex-wrap items-center gap-3">
                      {cloudUser.photoURL && (
                        <img
                          src={cloudUser.photoURL}
                          alt={cloudUser.displayName || 'Google Account'}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full border border-[#1DF59C]/50 shrink-0"
                        />
                      )}
                      <div>
                        <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                          {cloudUser.displayName || 'Signed In Player'}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-400">
                          {cloudUser.email}
                        </div>
                      </div>
                    </div>
                  ) : (
                    onSignInGoogle && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => {
                          void onSignInGoogle();
                        }}
                        className="min-h-[42px] px-4 py-2 rounded-lg bg-[#1DF59C] hover:bg-[#34FFAB] disabled:opacity-60 text-[#03140D] font-display text-sm font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Cloud className="w-4 h-4" />
                        <span>{cloudBusy ? 'Connecting...' : 'Sign In with Google to Cloud Save'}</span>
                      </button>
                    )
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {onSaveNow && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => {
                          void onSaveNow();
                        }}
                        className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0D293D] hover:bg-[#133A56] disabled:opacity-60 border border-[#38BDF8]/40 text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>{cloudBusy ? 'Saving...' : 'Save Now'}</span>
                      </button>
                    )}

                    {onExportBackup && (
                      <button
                        type="button"
                        onClick={onExportBackup}
                        className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0D1E2C] hover:bg-[#142D42] border border-white/15 text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#F5D27A]" />
                        <span>Download Backup</span>
                      </button>
                    )}

                    {onImportBackup && (
                      <label className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0D1E2C] hover:bg-[#142D42] border border-white/15 text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#1DF59C]" />
                        <span>Restore File</span>
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void onImportBackup(f);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                    )}

                    {cloudUser && onSignOutGoogle && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => {
                          void onSignOutGoogle();
                        }}
                        className="min-h-[38px] px-3 py-2 rounded-lg bg-[#0D1E2C] hover:bg-rose-950/60 border border-white/15 hover:border-rose-400/50 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-rose-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Preferred Camera View */}
              <section className="rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#1DF59C]" />
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Preferred Camera View
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Applied as your starting camera across Kick Off, Career, VS Attack, and Friend Matches.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      ['broadcast', 'Tele Broadcast', 'FC Mobile horizontal left-to-right side view'],
                      ['stadium', 'High Broadcast', 'Wide elevated tactical touchline framing'],
                      ['pro', 'Pro Camera', 'Dynamic over-the-shoulder attack cam'],
                      ['dynamic', 'End-to-End', 'Wide vertical view tracking full runs'],
                    ] as [CameraMode, string, string][]
                  ).map(([val, label, desc]) => {
                    const active = cameraMode === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateSettings({ cameraMode: val })}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0C2E25] border-[#1DF59C] text-white'
                            : 'bg-[#0D1E2C] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-extrabold uppercase tracking-wide">
                            {label}
                          </span>
                          {active && (
                            <span className="text-[10px] font-mono-tabular font-black uppercase text-[#1DF59C]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{desc}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* AI & Goalkeeper Difficulty */}
              <section className="rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#38BDF8]" />
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    AI &amp; Goalkeeper Difficulty
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Controls opponent pressing speed, passing IQ, and goalkeeper dive reactions.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      ['beginner', 'Beginner', 'Easy pace, light pressing & gentle keepers'],
                      ['amateur', 'Amateur', 'Relaxed pressing & forgiving keepers'],
                      ['pro', 'Professional', 'Balanced authentic match pace'],
                      ['worldclass', 'World Class', 'Tight marking & elite reflexes'],
                    ] as [AIDifficulty, string, string][]
                  ).map(([val, label, desc]) => {
                    const active = difficulty === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateSettings({ difficulty: val })}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0D293D] border-[#38BDF8] text-white'
                            : 'bg-[#0D1E2C] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-extrabold uppercase tracking-wide">
                          {label}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-snug">{desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Stadium Atmosphere */}
                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    <Sun className="w-3.5 h-3.5 text-[#F5D27A]" />
                    <span>Stadium Lighting (HDRI Sky)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['midday', 'Orlando Day'],
                        ['sunset', 'Golden Dusk'],
                        ['night', 'Floodlights'],
                      ] as [StadiumAtmosphere, string][]
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onChangeAtmosphere(val)}
                        className={`min-h-[38px] py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          atmosphere === val
                            ? 'bg-[#1DF59C] text-[#03140D]'
                            : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Match Length, Default Skill Drill & Squad */}
              <section className="rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F5D27A]" />
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Match Rules &amp; Practice Defaults
                  </h2>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Match Length
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        [120, '2 Minutes'],
                        [180, '3 Minutes'],
                        [300, '5 Minutes'],
                      ] as [number, string][]
                    ).map(([sec, label]) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateSettings({ matchDurationSec: sec })}
                        className={`min-h-[40px] rounded-lg text-xs font-bold font-mono-tabular cursor-pointer transition-colors ${
                          matchDurationSec === sec
                            ? 'bg-[#1DF59C] text-[#03140D]'
                            : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-[#1DF59C]" />
                      <span>Default Skill Game</span>
                    </div>
                    <select
                      value={practiceDrill}
                      onChange={(e) =>
                        onUpdateSettings({ practiceDrill: e.target.value as PracticeDrill })
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D1E2C] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      <option value="freekick">Free Kick Target Challenge</option>
                      <option value="penalty">Penalty Shootout Duel</option>
                      <option value="dribbling">Dribbling Obstacle Course</option>
                      <option value="passing">Precision Passing Zones</option>
                      <option value="finesse">Finesse Curler</option>
                      <option value="power_shot">Power Shot Rocket</option>
                      <option value="skills">Skill Moves Lab</option>
                      <option value="counter">Fast Counter Attack</option>
                      <option value="freeplay">Free Play</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                      <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Default Kick Off Lineup</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ squadSource: 'legends' })}
                        className={`min-h-[40px] rounded-lg text-xs font-bold uppercase cursor-pointer transition-colors ${
                          squadSource === 'legends'
                            ? 'bg-[#1DF59C] text-[#03140D]'
                            : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        Legends XI
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ squadSource: 'club' })}
                        className={`min-h-[40px] rounded-lg text-xs font-bold uppercase cursor-pointer transition-colors ${
                          squadSource === 'club'
                            ? 'bg-[#38BDF8] text-[#041421]'
                            : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        My Club XI
                      </button>
                    </div>
                  </div>
                </div>

                {/* Practice Arena Player Selector */}
                <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                      <UserCheck className="w-3.5 h-3.5 text-[#1DF59C]" />
                      <span>Practice Arena Player</span>
                    </div>
                    <div className="relative flex-1 max-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={practicePlayerQuery}
                        onChange={(e) => setPracticePlayerQuery(e.target.value)}
                        placeholder="Filter player..."
                        className="w-full min-h-[32px] pl-8 pr-2.5 rounded-lg bg-[#0D1E2C] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1DF59C]"
                      />
                    </div>
                  </div>

                  {(() => {
                    const currentPractice =
                      PLAYERS[settings.practicePlayerId] || PLAYERS.messi;
                    const q = practicePlayerQuery.trim().toLowerCase();
                    const candidates = Object.values(PLAYERS)
                      .filter((p) => p.position !== 'GK')
                      .filter(
                        (p) =>
                          !q ||
                          p.name.toLowerCase().includes(q) ||
                          p.shirtName.toLowerCase().includes(q) ||
                          p.clubName.toLowerCase().includes(q) ||
                          p.position.toLowerCase().includes(q),
                      )
                      .sort((a, b) => b.ovr - a.ovr);
                    return (
                      <>
                        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0C2E25] border border-[#1DF59C]/50">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {currentPractice.photoUrl ? (
                              <img
                                src={currentPractice.photoUrl}
                                alt={currentPractice.name}
                                className="w-9 h-9 rounded-full object-cover object-top border border-[#1DF59C]/60 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-[#1DF59C]/20 flex items-center justify-center font-display font-bold text-xs text-[#1DF59C] shrink-0">
                                {currentPractice.number}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-display text-sm font-extrabold uppercase text-white truncate">
                                #{currentPractice.number} {currentPractice.name}
                              </div>
                              <div className="text-[11px] font-mono-tabular text-[#1DF59C] truncate">
                                {currentPractice.position} · OVR {currentPractice.ovr} · PAC {currentPractice.stats.pace} · SHO {currentPractice.stats.shooting}
                              </div>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#1DF59C] text-[#03140D] font-mono-tabular text-[10px] font-black uppercase shrink-0">
                            SELECTED
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                          {candidates.map((p) => {
                            const active = settings.practicePlayerId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onUpdateSettings({ practicePlayerId: p.id })}
                                className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2 min-w-0 ${
                                  active
                                    ? 'bg-[#0C2E25] border-[#1DF59C] text-white'
                                    : 'bg-[#0D1E2C] border-white/10 text-slate-200 hover:border-white/25'
                                }`}
                              >
                                <span className="font-mono-tabular text-[11px] font-black text-[#F5D27A] shrink-0">
                                  {p.ovr}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold truncate">{p.shirtName}</div>
                                  <div className="text-[10px] font-mono-tabular text-slate-400 truncate">
                                    {p.position} · PAC {p.stats.pace}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* Controls, Swipe Spin & Audio */}
              <section className="rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#1DF59C]" />
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Swipe Curve, Touch &amp; Audio
                  </h2>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Free Kick &amp; Penalty Swipe Curve Spin
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['standard', 'Standard Bend', 'Natural whip proportional to swipe arc'],
                        ['high', 'High Bend', 'Aggressive curl for tight wall bends'],
                      ] as ['standard' | 'high', string, string][]
                    ).map(([val, label, desc]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateSettings({ swipeCurveSensitivity: val })}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          settings.swipeCurveSensitivity === val
                            ? 'bg-[#0C2E25] border-[#1DF59C] text-white'
                            : 'bg-[#0D1E2C] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-xs font-extrabold uppercase">{label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    On-Screen Touch Controls
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['auto', 'Auto Detect'],
                        ['on', 'Always On'],
                        ['off', 'Always Off'],
                      ] as ['auto' | 'on' | 'off', string][]
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateSettings({ touchControlsMode: val })}
                        className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          settings.touchControlsMode === val
                            ? 'bg-[#1DF59C] text-[#03140D]'
                            : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`min-h-[42px] px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      !muted
                        ? 'bg-[#0C2E25] border-[#1DF59C]/50 text-[#1DF59C]'
                        : 'bg-[#0D1E2C] border-white/10 text-slate-400'
                    }`}
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleCommentary}
                    className={`min-h-[42px] px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      commentaryEnabled
                        ? 'bg-[#0C2E25] border-[#1DF59C]/50 text-[#1DF59C]'
                        : 'bg-[#0D1E2C] border-white/10 text-slate-400'
                    }`}
                  >
                    {commentaryEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{commentaryEnabled ? 'Commentary On' : 'Commentary Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ showControlsHint: !settings.showControlsHint })
                    }
                    className={`min-h-[42px] px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      settings.showControlsHint
                        ? 'bg-[#0D293D] border-[#38BDF8]/50 text-[#38BDF8]'
                        : 'bg-[#0D1E2C] border-white/10 text-slate-400'
                    }`}
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span>{settings.showControlsHint ? 'HUD Hints On' : 'HUD Hints Off'}</span>
                  </button>
                </div>
              </section>

              {/* Resolution & Graphics Settings */}
              <section className="lg:col-span-2 rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#38BDF8]" />
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Display Resolution &amp; Graphics
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Adjust render sharpness, dynamic shadows, seated crowd density, and 3D pitch grass detail live.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      Render Resolution
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        [
                          ['auto', 'Auto'],
                          ['720p', '720p'],
                          ['1080p', '1080p'],
                          ['1440p', '1440p'],
                          ['4k', '4K'],
                        ] as [ResolutionScaleSetting, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ resolutionScale: val })}
                          className={`min-h-[40px] px-1.5 rounded-lg text-xs font-bold font-mono-tabular cursor-pointer transition-colors ${
                            settings.resolutionScale === val
                              ? 'bg-[#38BDF8] text-[#041421]'
                              : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      Stadium Shadows
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          ['auto', 'Auto'],
                          ['off', 'Off'],
                          ['medium', 'Medium'],
                          ['high', 'High'],
                        ] as [ShadowsQualitySetting, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ shadowsQuality: val })}
                          className={`min-h-[40px] px-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            settings.shadowsQuality === val
                              ? 'bg-[#1DF59C] text-[#03140D]'
                              : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      Seated Crowd Density
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        [
                          ['auto', 'Auto'],
                          ['off', 'Off'],
                          ['low', 'Low'],
                          ['medium', 'Med'],
                          ['high', 'High'],
                        ] as [CrowdQualitySetting, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ crowdQuality: val })}
                          className={`min-h-[40px] px-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            settings.crowdQuality === val
                              ? 'bg-[#1DF59C] text-[#03140D]'
                              : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      3D Pitch Grass Blades
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['auto', 'Auto'],
                          ['on', 'Enabled'],
                          ['off', 'Off'],
                        ] as [GrassBladesSetting, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ grassBladesQuality: val })}
                          className={`min-h-[40px] px-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            settings.grassBladesQuality === val
                              ? 'bg-[#1DF59C] text-[#03140D]'
                              : 'bg-[#0D1E2C] border border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </main>
      ) : (
        /* AUTHENTIC FC MOBILE 26 FULL-BLEED POSTER HUB GRID */
        <main className="relative flex-1 min-h-0 flex flex-col sm:grid sm:grid-cols-12 gap-2.5 lg:gap-3.5 px-3 sm:px-5 lg:px-6 py-2.5 lg:py-3.5 overflow-y-auto sm:overflow-hidden">
          {/* LEFT HERO: Full-Bleed Stadium Showcase + Double-Exposure Cover Star */}
          <section className="relative sm:col-span-6 min-h-[17rem] sm:min-h-0 sm:h-full rounded-xl overflow-hidden border border-white/14 bg-[#070B10] shadow-[0_24px_60px_rgba(0,0,0,0.7)] flex flex-col justify-between">
            {/* Photorealistic Generated Stadium Backdrop */}
            <img
              src={fcHeroStadium}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-90"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: 'var(--app-hero-overlay)' }}
            />
            {/* Signature Diagonal FC Gold Light Slash */}
            <div
              aria-hidden="true"
              style={{ clipPath: 'polygon(36% 0%, 92% 0%, 56% 100%, 4% 100%)' }}
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F5D27A]/16 via-[#D9A73E]/6 to-transparent"
            />
            <div
              aria-hidden="true"
              style={{ clipPath: 'polygon(64% 0%, 65.2% 0%, 29.2% 100%, 28% 100%)' }}
              className="pointer-events-none absolute inset-0 bg-white/14"
            />

            {/* Ghosted Back Silhouette Double-Exposure */}
            <img
              src={star.photoUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute right-[2%] top-2 h-[96%] w-[60%] object-cover object-top opacity-22 sepia-[22%]"
              style={{
                maskImage: 'radial-gradient(ellipse 62% 84% at 56% 42%, black 30%, transparent 92%)',
                WebkitMaskImage: 'radial-gradient(ellipse 62% 84% at 56% 42%, black 30%, transparent 92%)',
              }}
            />

            {/* Hero Star Portrait */}
            <img
              src={star.photoUrl}
              alt={star.name}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute left-0 bottom-0 h-[96%] w-[78%] object-cover object-top drop-shadow-[0_22px_36px_rgba(0,0,0,0.88)] transition-all duration-300"
              style={{
                maskImage: 'radial-gradient(ellipse 68% 94% at 40% 46%, black 46%, rgba(0,0,0,0.4) 72%, transparent 94%)',
                WebkitMaskImage: 'radial-gradient(ellipse 68% 94% at 40% 46%, black 46%, rgba(0,0,0,0.4) 72%, transparent 94%)',
              }}
            />

            {/* Top Overlay: Segmented Lineup Switch + Iconic Clipped Gold OVR Shield */}
            <div className="relative z-20 p-3.5 sm:p-4 flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-0.5 bg-[#060C11]/75 backdrop-blur-sm p-0.5 rounded-md border border-white/14">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ squadSource: 'legends' })}
                  className={`px-3 py-1.5 rounded-[4px] font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                    squadSource === 'legends'
                      ? 'bg-[#1DF59C] text-[#03130D]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Legends XI
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ squadSource: 'club' })}
                  className={`px-3 py-1.5 rounded-[4px] font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                    squadSource === 'club'
                      ? 'bg-[#38BDF8] text-[#041320]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  My Club · {clubOvr}
                </button>
              </div>

              {/* Authentic FC Mobile Hex Shield Star Badge */}
              <div className="flex items-center gap-2.5 bg-[#060C11]/72 backdrop-blur-sm border border-[#F5D27A]/40 rounded-lg px-3 py-2 pointer-events-none shadow-lg">
                <ClubCrest clubName={star.clubName} tier={star.tier} size="sm" />
                <div className="text-right leading-none">
                  <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-[#F5D27A]">
                    {star.position} · {star.nationality}
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-0.5 tabular-nums">
                    {star.ovr}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Scrim: Star Identity + Carousel Bars + Instant 11v11 Kick Off */}
            <div className="relative z-20 px-4 pb-3.5 pt-10 bg-gradient-to-t from-[#04090E]/95 via-[#04090E]/68 to-transparent flex flex-col gap-2.5">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black italic uppercase tracking-tight text-white leading-[0.9] truncate drop-shadow-[0_4px_14px_rgba(0,0,0,0.7)]">
                    {star.shirtName}
                  </h1>
                  <div className="flex items-center gap-2 mt-1 text-xs font-mono-tabular text-slate-300 truncate">
                    <span className="truncate">{star.clubName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#1DF59C] font-bold">{star.ovr} OVR</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleLaunch('kickoff', squadSource, 'standard', undefined, 11)}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#1DF59C] hover:bg-[#34FFAB] active:scale-[0.98] text-[#03130D] font-display text-base sm:text-lg font-black italic uppercase tracking-wide flex items-center gap-2 shadow-[0_10px_28px_rgba(29,245,156,0.34)] cursor-pointer transition-all whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Kick Off 11v11</span>
                </button>
              </div>

              {/* Clean Star Carousel Indicator Bars */}
              <div className="flex items-center gap-1.5">
                {(['vinicius', ...LEGEND_IDS] as ('vinicius' | LegendId)[]).map((id) => {
                  const p = PLAYERS[id];
                  const active = heroShowcaseId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={p.name}
                      aria-label={`Showcase ${p.shirtName}`}
                      onClick={() => {
                        setHeroShowcaseId(id);
                        if (id !== 'vinicius') onSelectStar(id);
                      }}
                      className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                        active
                          ? 'w-7 bg-[#1DF59C] shadow-[0_0_10px_rgba(29,245,156,0.6)]'
                          : 'w-2.5 bg-white/32 hover:bg-white/68'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* RIGHT 6-COLUMN FC MOBILE 26 POSTER GRID */}
          <section className="sm:col-span-6 flex flex-col gap-2.5 lg:gap-3.5 min-h-0 sm:h-full">
            {/* UPPER TIER (~58%): Giant PLAY Poster + Featured LIVE EVENT Poster */}
            <div className="flex-[1.28] min-h-[10rem] sm:min-h-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5 lg:gap-3.5">
              {/* PLAY POSTER — Signature FC Mobile Emerald Pitch Tile */}
              <button
                type="button"
                onClick={() => setSection('play_modes')}
                className="group relative sm:col-span-7 min-h-[8.5rem] sm:min-h-0 rounded-xl overflow-hidden border border-[#1DF59C]/55 bg-[#031F18] p-4 sm:p-5 flex flex-col justify-between text-left cursor-pointer shadow-[0_20px_44px_rgba(0,0,0,0.6)] hover:border-[#34FFAB] active:scale-[0.99] transition-all"
              >
                <img
                  src={fcPlayBackdrop}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(2,28,21,0.88)_0%,rgba(4,54,39,0.52)_58%,rgba(2,18,14,0.72)_100%)]"
                />
                <img
                  src="/players/mbappe.jpg"
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute right-0 bottom-0 h-[96%] w-[54%] object-cover object-top opacity-82 group-hover:scale-105 transition-transform duration-300"
                  style={{
                    maskImage: 'linear-gradient(to left, black 48%, transparent 94%)',
                    WebkitMaskImage: 'linear-gradient(to left, black 48%, transparent 94%)',
                  }}
                />

                <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                  <div>
                    <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8FF29]">
                      {divisionState ? getDivisionDef(divisionState.divisionIndex).name : 'Division Rivals'}
                    </div>
                    <h2 className="font-display text-5xl sm:text-6xl font-black italic uppercase tracking-tight text-white leading-[0.88] mt-1 drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)]">
                      PLAY
                    </h2>
                  </div>

                  <span className="w-11 h-11 rounded-md bg-[#1DF59C] text-[#03130D] flex items-center justify-center shadow-[0_8px_22px_rgba(29,245,156,0.4)] group-hover:scale-105 transition-transform shrink-0">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/15">
                  <span className="font-mono-tabular text-[11px] font-semibold text-white/95 truncate">
                    H2H · VSA · Kick Off · +{WIN_REWARD_GEMS.toLocaleString()} Gems
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C8FF29] shrink-0 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>

              {/* LIVE EVENT POSTER — Championship Night Stadium */}
              <button
                type="button"
                onClick={() => setSection('laliga')}
                className={`group relative sm:col-span-5 min-h-[8.5rem] sm:min-h-0 rounded-xl overflow-hidden border p-4 flex flex-col justify-between text-left cursor-pointer shadow-[0_20px_44px_rgba(0,0,0,0.6)] active:scale-[0.99] transition-all ${
                  liveEvent.isLegends
                    ? 'border-[#F5D27A]/60 bg-[#1B1206] hover:border-[#FFE28A]'
                    : 'border-[#F87171]/55 bg-[#21070E] hover:border-[#FCA5A5]'
                }`}
              >
                <img
                  src={fcEventBackdrop}
                  alt=""
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ${
                    liveEvent.isLegends ? 'sepia-[35%] hue-rotate-[12deg]' : ''
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${
                    liveEvent.isLegends
                      ? 'bg-[linear-gradient(145deg,rgba(32,20,4,0.88)_0%,rgba(66,42,8,0.52)_56%,rgba(16,10,3,0.9)_100%)]'
                      : 'bg-[linear-gradient(145deg,rgba(38,6,14,0.88)_0%,rgba(90,14,26,0.52)_56%,rgba(18,5,9,0.9)_100%)]'
                  }`}
                />
                <img
                  src={liveEvent.isLegends ? '/futnext/players/henry.png' : '/players/yamal.jpg'}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute right-0 bottom-0 h-[92%] w-[58%] object-cover object-top opacity-78 group-hover:scale-105 transition-transform duration-300"
                  style={{
                    maskImage: 'linear-gradient(to left, black 44%, transparent 94%)',
                    WebkitMaskImage: 'linear-gradient(to left, black 44%, transparent 94%)',
                  }}
                />

                <div className="relative z-10">
                  <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5D27A]">
                    Live Event
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white leading-[0.9] mt-0.5 drop-shadow">
                    {liveEvent.name}
                  </h2>
                </div>

                <div className="relative z-10 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular font-bold text-white/95">
                    <span>{laLigaDoneCount}/{laLigaTotalCount} Done</span>
                    <ChevronRight className="w-4 h-4 text-[#F5D27A] group-hover:translate-x-1 transition-transform" />
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/55 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#F5D27A] to-[#F59E0B]"
                      style={{
                        width: `${Math.max(8, Math.round((laLigaDoneCount / Math.max(1, laLigaTotalCount)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </button>
            </div>

            {/* LOWER TIER (~42%): 3-Poster Row — CLUB · CAREER · TRAINING */}
            <div className="flex-1 min-h-[8.5rem] sm:min-h-0 grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:gap-3.5">
              {/* CLUB POSTER — Luxury Locker Room + Gold OVR Shield */}
              <button
                type="button"
                onClick={() => setSection('club')}
                className="group relative min-h-[7.2rem] sm:min-h-0 rounded-xl overflow-hidden border border-[#F5D27A]/35 bg-[#12161D] p-3.5 flex flex-col justify-between text-left cursor-pointer shadow-[0_16px_36px_rgba(0,0,0,0.52)] hover:border-[#F5D27A] active:scale-[0.99] transition-all"
              >
                <img
                  src={fcClubBackdrop}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,rgba(12,15,20,0.72)_0%,rgba(14,18,24,0.48)_48%,rgba(6,8,11,0.92)_100%)]"
                />

                <div className="relative z-10 flex items-center justify-between gap-1.5">
                  <span className="font-display text-2xl font-black italic uppercase tracking-tight text-white leading-none">
                    CLUB
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#F5D27A] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>

                <div className="relative z-10 flex items-center justify-around gap-2 my-auto py-1">
                  <div
                    style={{ clipPath: 'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)' }}
                    className="w-12 h-14 lg:w-[62px] lg:h-[74px] bg-gradient-to-b from-[#FDE68A] via-[#D9A73E] to-[#785312] p-[2px] shadow-xl flex items-center justify-center shrink-0"
                  >
                    <div
                      style={{ clipPath: 'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)' }}
                      className="w-full h-full bg-gradient-to-b from-[#B7882D] via-[#7A5615] to-[#3B2809] flex flex-col items-center justify-center"
                    >
                      <span className="text-[8px] font-bold uppercase tracking-widest text-[#FEF3C7]">
                        OVR
                      </span>
                      <span className="font-display text-2xl lg:text-3xl font-black text-white leading-none tabular-nums">
                        {clubOvr}
                      </span>
                    </div>
                  </div>
                  <div className="hidden lg:flex">
                    <ClubCrest clubName={clubCaptain.clubName} tier={clubCaptain.tier} size="md" />
                  </div>
                </div>

                <div className="relative z-10 font-mono-tabular text-[10px] font-semibold text-[#F5D27A] truncate">
                  {club.ownedIds.length}/{PACK_POOL_IDS.length} Cards · Edit XI
                </div>
              </button>

              {/* CAREER POSTER — Dramatic Royal-Blue Tunnel */}
              {onOpenCareer && (
                <button
                  type="button"
                  onClick={onOpenCareer}
                  className="group relative min-h-[7.2rem] sm:min-h-0 rounded-xl overflow-hidden border border-[#38BDF8]/35 bg-[#071524] p-3.5 flex flex-col justify-between text-left cursor-pointer shadow-[0_16px_36px_rgba(0,0,0,0.52)] hover:border-[#38BDF8] active:scale-[0.99] transition-all"
                >
                  <img
                    src={fcCareerBackdrop}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,rgba(4,14,28,0.68)_0%,rgba(6,22,42,0.42)_48%,rgba(3,9,18,0.92)_100%)]"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-1.5">
                    <span className="font-display text-2xl font-black italic uppercase tracking-tight text-white leading-none">
                      CAREER
                    </span>
                    <Briefcase className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  </div>

                  <div className="relative z-10 my-auto">
                    {career?.created ? (
                      <>
                        <div className="font-display text-xl font-black uppercase text-white leading-tight truncate">
                          #{career.player.number} {career.player.shirtName}
                        </div>
                        <div className="font-mono-tabular text-[11px] font-bold text-[#38BDF8] mt-0.5 tabular-nums">
                          Age {career.age} · {career.player.ovr} OVR
                        </div>
                        <div className="hidden lg:block font-mono-tabular text-[10px] text-slate-300 truncate mt-0.5">
                          {(CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic).name}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-display text-xl font-black uppercase text-white leading-tight">
                          Player Career
                        </div>
                        <div className="font-mono-tabular text-[11px] text-slate-200 mt-0.5">
                          Create Pro · Age 18
                        </div>
                      </>
                    )}
                  </div>

                  <div className="relative z-10 flex items-center justify-between font-mono-tabular text-[10px] font-bold text-[#38BDF8]">
                    <span className="truncate">{career?.created ? 'Continue Hub' : 'Start Career'}</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              )}

              {/* TRAINING / SKILL GAMES POSTER */}
              <div className="relative min-h-[7.2rem] sm:min-h-0 rounded-xl overflow-hidden border border-[#1DF59C]/35 bg-[linear-gradient(145deg,#062920_0%,#051A15_56%,#03110E_100%)] p-3.5 flex flex-col justify-between text-left shadow-[0_16px_36px_rgba(0,0,0,0.52)]">
                <svg
                  viewBox="0 0 180 140"
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 w-36 h-28 opacity-[0.14]"
                >
                  <circle cx="118" cy="86" r="34" fill="none" stroke="#1DF59C" strokeWidth="2.5" />
                  <circle cx="118" cy="86" r="5" fill="#1DF59C" />
                  <line x1="25" y1="125" x2="175" y2="25" stroke="#1DF59C" strokeWidth="2.5" />
                </svg>

                <button
                  type="button"
                  onClick={() => handleLaunch('practice')}
                  className="relative z-10 flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-90"
                >
                  <span className="font-display text-2xl font-black italic uppercase tracking-tight text-white leading-none">
                    TRAINING
                  </span>
                  <Crosshair className="w-4 h-4 text-[#1DF59C] shrink-0" />
                </button>

                <div className="relative z-10 grid grid-cols-2 gap-1.5 my-1.5">
                  {(
                    [
                      ['freekick', 'Free Kick'],
                      ['penalty', 'Penalty'],
                      ['dribbling', 'Dribbling'],
                      ['passing', 'Passing'],
                    ] as [PracticeDrill, string][]
                  ).map(([drillId, label]) => (
                    <button
                      key={drillId}
                      type="button"
                      onClick={() => handleLaunch('practice', undefined, 'standard', drillId)}
                      className={`px-2 py-1.5 rounded-md font-display text-xs font-bold uppercase tracking-wide text-left transition-colors cursor-pointer whitespace-nowrap truncate ${
                        practiceDrill === drillId
                          ? 'bg-[#C8FF29] text-[#03140D]'
                          : 'bg-white/8 hover:bg-white/16 text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleLaunch('practice')}
                  className="relative z-10 flex items-center justify-between font-mono-tabular text-[10px] font-bold text-[#1DF59C] cursor-pointer hover:underline whitespace-nowrap"
                >
                  <span>Skill Games Arena</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* BOTTOM 6-TAB FC MOBILE 26 SIGNATURE DOCK */}
      {(section === 'play' || section === 'settings') && (
        <footer className="relative z-20 grid grid-cols-6 border-t border-white/12 bg-[#060C11]/96 backdrop-blur-md shadow-[0_-10px_30px_rgba(0,0,0,0.75)] shrink-0">
          {(
            [
              {
                id: 'play',
                label: 'HOME',
                icon: Home,
                active: section === 'play',
                onClick: () => setSection('play'),
                accent: 'text-[#1DF59C]',
                extra: null,
              },
              {
                id: 'calendar',
                label: 'CALENDAR',
                icon: Calendar,
                active: false,
                onClick: () => setSection('calendar'),
                accent: 'text-[#F5D27A]',
                extra: todayLoginUnclaimed ? (
                  <span className="font-mono-tabular text-[9px] font-black uppercase text-[#1DF59C] leading-none">
                    NEW
                  </span>
                ) : null,
              },
              {
                id: 'signings',
                label: 'MARKET',
                icon: ArrowLeftRight,
                active: false,
                onClick: () => setSection('signings'),
                accent: 'text-cyan-400',
                extra: null,
              },
              {
                id: 'club',
                label: 'MY CLUB',
                icon: Users,
                active: false,
                onClick: () => setSection('club'),
                accent: 'text-slate-200',
                extra: null,
              },
              {
                id: 'store',
                label: 'STORE',
                icon: ShoppingCart,
                active: false,
                onClick: () => setSection('store'),
                accent: 'text-[#1DF59C]',
                extra: null,
              },
              {
                id: 'settings',
                label: 'SETTINGS',
                icon: Settings,
                active: section === 'settings',
                onClick: () => setSection(section === 'settings' ? 'play' : 'settings'),
                accent: 'text-[#1DF59C]',
                extra: null,
              },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                className={`relative min-h-[3.65rem] px-1.5 py-2 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  idx < 5 ? 'border-r border-white/8' : ''
                } ${
                  tab.active
                    ? 'bg-[linear-gradient(to_top,rgba(14,85,115,0.42)_0%,rgba(6,42,59,0.55)_65%,rgba(29,245,156,0.14)_100%)] text-white'
                    : 'hover:bg-white/6 text-slate-300'
                }`}
              >
                {tab.active && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 inset-x-0 h-[3px] bg-[#1DF59C] shadow-[0_0_12px_rgba(29,245,156,0.8)]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[2px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-[#1DF59C]"
                    />
                  </>
                )}
                <Icon
                  className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 ${
                    tab.active ? 'text-[#1DF59C]' : tab.accent
                  }`}
                />
                <span
                  className={`font-display text-[11px] sm:text-base font-extrabold uppercase tracking-wider leading-none ${
                    tab.active ? 'text-white' : 'text-slate-200'
                  }`}
                >
                  {tab.label}
                </span>
                {tab.extra}
              </button>
            );
          })}
        </footer>
      )}

      {controlsModal}
    </div>
  );
};
