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
import { BoxOpeningView } from './BoxOpeningView';
import { CalendarView } from './CalendarView';
import { ClubCrest } from './ClubFlags';
import { DraftVoucherIcon } from './DraftVoucherBadge';
import { LaLigaEventView } from './LaLigaEventView';
import { MyClubView } from './MyClubView';
import { PackOpeningView, PackStoreMode } from './PackOpeningView';
import { PlayModesView } from './PlayModesView';
import { StarSigningsView } from './StarSigningsView';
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
      {/* Dynamic Theme Atmospheric Spotlight Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at 24% 32%, var(--app-glow), transparent 54%), radial-gradient(ellipse at 80% 20%, rgba(255,255,255,0.06), transparent 52%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(114deg,transparent_28%,rgba(255,255,255,0.025)_28%,rgba(255,255,255,0.025)_36%,transparent_36%,transparent_60%,rgba(255,255,255,0.03)_60%,rgba(255,255,255,0.03)_66%,transparent_66%)]"
      />

      {/* TOP BAR: Authentic FC Mobile 26 Dark-Glass Hub Header */}
      <header
        className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 lg:px-6 py-2 border-b backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)] shrink-0"
        style={{ background: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
      >
        {/* Top-Left: FC / SL 27 Emerald Crest + Level/XP */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSection('play')}
            className="text-left cursor-pointer group flex items-center gap-2.5"
          >
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#1DF59C] via-[#10B981] to-[#047857] text-[#03130D] font-display font-black text-base flex items-center justify-center shadow-[0_0_14px_rgba(29,245,156,0.35)] [clip-path:polygon(12%_0%,100%_0%,88%_100%,0%_100%)] shrink-0">
              FC
            </div>
            <div>
              <div className="font-display text-lg sm:text-xl font-black tracking-wide uppercase leading-none text-white flex items-baseline gap-1.5">
                <span>SL</span> <span className="text-[#1DF59C]">27</span>
                <span className="text-[9px] font-mono-tabular uppercase tracking-[0.2em] text-[#F5D27A] hidden md:inline">
                  SOCCER LEGENDS
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="px-1.5 py-0.5 rounded bg-[#1DF59C]/15 border border-[#1DF59C]/45 text-[#1DF59C] font-mono-tabular text-[10px] font-extrabold leading-none">
                  LV {clubLevel}
                </span>
                <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1DF59C] to-[#C8FF29]"
                    style={{ width: `${Math.max(18, Math.round((xpCurrent / 180) * 100))}%` }}
                  />
                </div>
                <span className="hidden sm:inline font-mono-tabular text-[10px] font-bold text-slate-300 tabular-nums">
                  {xpCurrent}/180 XP
                </span>
              </div>
            </div>
          </button>

          {(section === 'packs' || section === 'settings') && (
            <button
              type="button"
              onClick={() => setSection('play')}
              className="ml-2 px-3 py-1.5 rounded-md bg-[#0D1E2C] hover:bg-[#153147] border border-white/15 text-xs font-bold uppercase tracking-wider text-white cursor-pointer whitespace-nowrap"
            >
              ← Home
            </button>
          )}
        </div>

        {/* Top-Right: Streamlined Economy Strip + Quick Actions */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          {connectedController && (
            <button
              type="button"
              onClick={() => setShowControls(true)}
              title={`Controller Active: ${connectedController.name}`}
              className="hidden md:flex min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0B231E] border border-[#1DF59C]/45 hover:border-[#1DF59C] items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#1DF59C]" />
              <span className="font-mono-tabular text-[11px] font-bold text-[#1DF59C] max-w-[100px] truncate">
                {connectedController.name}
              </span>
            </button>
          )}

          {/* VS Friend */}
          <button
            type="button"
            onClick={onOpenFriendMatch}
            title="Play vs Friends with Invite Code"
            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0C1D2D] border border-[#38BDF8]/40 hover:border-[#38BDF8] hover:bg-[#122B42] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span className="font-mono-tabular text-[11px] font-extrabold text-[#E0F2FE] whitespace-nowrap">
              VS FRIEND
            </span>
          </button>

          {/* Pelé 124 Box Quick Trigger */}
          <button
            type="button"
            onClick={() => setSection('box')}
            title="Open Pelé 124 Mystery Box"
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#2D1D06] to-[#1A1308] border border-[#F5D27A]/65 hover:border-[#FFE28A] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Gift className="w-3.5 h-3.5 text-[#F5D27A]" />
            <span className="font-mono-tabular text-[11px] font-black text-[#FFE28A] whitespace-nowrap">
              PELÉ BOX
            </span>
            {boxLeftCount > 0 && boxNextCost === 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#10B981] text-[#03140D] font-mono-tabular text-[9px] font-black leading-none">
                FREE
              </span>
            )}
          </button>

          {/* Drafts / Draft Vouchers Quick Trigger */}
          <button
            type="button"
            onClick={() => {
              setPackStoreMode(liveEvent.isLegends ? 'legends' : 'ultimate');
              setSection('packs');
            }}
            title="Open Drafts (Redeem Vouchers or Gems)"
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#05261D] border border-[#10B981]/50 hover:border-[#34D399] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <DraftVoucherIcon className="w-5 h-3.5 shrink-0" />
            <span className="font-mono-tabular text-[11px] font-black text-[#6EE7B7] tabular-nums whitespace-nowrap">
              {club.draftVouchers ?? 0}
            </span>
            <span className="hidden xl:inline font-mono-tabular text-[10px] font-extrabold text-emerald-100 uppercase">
              DRAFTS
            </span>
          </button>

          {/* Economy Pill Group: RUP · Shards · Gems */}
          <div className="flex items-center rounded-lg bg-[#081521] border border-white/12 p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setSection('club')}
              title="Rank Up Points · Upgrade Player OVR & Stats in My Club"
              className="min-h-[32px] px-2.5 py-1 rounded-md hover:bg-emerald-500/12 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-[#1DF59C]" />
              <span className="font-mono-tabular text-[11px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {(club.rankUpPoints ?? 0).toLocaleString()}
              </span>
              <span className="hidden xl:inline font-mono-tabular text-[10px] font-extrabold text-[#1DF59C] uppercase">
                RUP
              </span>
            </button>

            <span aria-hidden="true" className="w-px h-4 bg-white/10" />

            <button
              type="button"
              onClick={() => setSection('signings')}
              title="Star Signings · Sell Players for Shards & Sign 124 OVR Stars"
              className="min-h-[32px] px-2.5 py-1 rounded-md hover:bg-cyan-500/12 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Coins className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-mono-tabular text-[11px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {club.shards.toLocaleString()}
              </span>
              <span className="hidden xl:inline font-mono-tabular text-[10px] font-extrabold text-cyan-300 uppercase">
                SHARDS
              </span>
            </button>

            <span aria-hidden="true" className="w-px h-4 bg-white/10" />

            <button
              type="button"
              onClick={() => setSection('store')}
              title="Open FC Store (Buy Vouchers, Rank Up Points & Players)"
              className="min-h-[32px] px-2.5 py-1 rounded-md hover:bg-rose-500/12 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Gem className="w-3.5 h-3.5 text-rose-400" />
              <span className="font-mono-tabular text-[11px] font-extrabold text-white tabular-nums whitespace-nowrap">
                {club.gems.toLocaleString()}
              </span>
              <span className="w-4 h-4 rounded bg-white/12 text-[#1DF59C] text-[11px] font-extrabold flex items-center justify-center leading-none">
                +
              </span>
            </button>
          </div>

          {onOpenUpdates && (
            <button
              type="button"
              onClick={onOpenUpdates}
              title="View Patch Notes & Updates"
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0B1B28] hover:bg-[#132C40] border border-[#1DF59C]/35 hover:border-[#1DF59C] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1DF59C]" />
              <span className="hidden lg:inline font-mono-tabular text-[11px] font-extrabold text-[#1DF59C] whitespace-nowrap">
                UPDATES
              </span>
            </button>
          )}

          {/* Cloud Save / Google Account Shortcut */}
          <button
            type="button"
            onClick={() => setSection('settings')}
            title={
              cloudUser
                ? `Cloud Save Active (${cloudUser.displayName || cloudUser.email || 'Google'})`
                : 'Cloud Save & Daily Backup (Sign in with Google in Settings)'
            }
            aria-label="Cloud Save Settings"
            className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
              cloudUser
                ? 'bg-[#0C2E24] border-[#1DF59C]/45 text-[#1DF59C]'
                : 'bg-[#0B1B28] border-white/12 text-slate-300 hover:text-white hover:border-[#38BDF8]/50'
            }`}
          >
            <Cloud className="w-4 h-4" />
          </button>

          {/* Utility Icons */}
          <button
            type="button"
            onClick={() => setShowControls(true)}
            title="Controller & Keyboard Controls"
            aria-label="Controls Guide"
            className="w-9 h-9 rounded-lg bg-[#0B1B28] hover:bg-[#132C40] border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
          >
            <Gamepad2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleCommentary}
            title={commentaryEnabled ? 'English Commentary: ON' : 'English Commentary: OFF'}
            aria-label="Toggle English Commentary"
            className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
              commentaryEnabled
                ? 'bg-[#0C2E24] border-[#1DF59C]/45 text-[#1DF59C]'
                : 'bg-[#0B1B28] border-white/12 text-slate-400 hover:text-white'
            }`}
          >
            {commentaryEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="w-9 h-9 rounded-lg bg-[#0B1B28] hover:bg-[#132C40] border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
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
              {/* Visual Theme Selector */}
              <section className="lg:col-span-2 rounded-xl bg-[#091622]/90 border border-white/12 p-5 shadow-xl flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[#F5D27A]" />
                    <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                      App Visual Theme
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono-tabular uppercase text-slate-400">
                    Instant UI Palette Switcher
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {APP_THEMES.map((t) => {
                    const active = settings.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ theme: t.id })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          active
                            ? 'border-white ring-2 ring-white/40 bg-white/12'
                            : 'border-white/12 bg-black/35 hover:border-white/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                              style={{ background: t.bgHex }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                              style={{ background: t.accentHex }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                              style={{ background: t.secondaryHex }}
                            />
                          </div>
                          {active && (
                            <span className="text-[9px] font-mono-tabular font-black uppercase text-[#1DF59C]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                            {t.name}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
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
                      <option value="freeplay">Free Play</option>
                      <option value="finesse">Finesse Curl</option>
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
        /* FC MOBILE 26 DARK STADIUM HUB GRID (1:1 Home Reference Parity) */
        <main className="relative flex-1 min-h-0 flex flex-col sm:grid sm:grid-cols-12 gap-2.5 lg:gap-3 px-3 sm:px-4 lg:px-6 py-2 lg:py-2.5 overflow-y-auto sm:overflow-hidden">
          {/* LEFT HERO: Warm Obsidian & Champagne Gold Double-Exposure Star Showcase */}
          <section className="relative sm:col-span-6 min-h-[14rem] sm:min-h-0 sm:h-full rounded-xl overflow-hidden border border-white/15 ring-1 ring-inset ring-white/10 bg-[radial-gradient(circle_at_36%_30%,rgba(245,210,122,0.22),transparent_56%),radial-gradient(circle_at_82%_75%,rgba(29,245,156,0.14),transparent_55%),linear-gradient(148deg,#14110A_0%,#1D180E_46%,#07090D_100%)] shadow-[0_22px_50px_rgba(0,0,0,0.68)] flex flex-col justify-between">
            {/* Angled Champagne Gold Stadium Light Slashes */}
            <div
              aria-hidden="true"
              style={{
                clipPath: 'polygon(32% 0%, 94% 0%, 60% 100%, 4% 100%)',
              }}
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F5D27A]/18 via-[#D9A73E]/10 to-transparent"
            />
            <div
              aria-hidden="true"
              style={{
                clipPath: 'polygon(64% 0%, 65.5% 0%, 31.5% 100%, 30% 100%)',
              }}
              className="pointer-events-none absolute inset-0 bg-white/14"
            />

            {/* Ghosted Back Silhouette Double-Exposure */}
            <img
              src={star.photoUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute right-[2%] top-1 h-[96%] w-[64%] object-cover object-top opacity-25 sepia-[25%]"
              style={{
                maskImage:
                  'radial-gradient(ellipse 62% 84% at 56% 42%, black 32%, transparent 94%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 62% 84% at 56% 42%, black 32%, transparent 94%)',
              }}
            />

            {/* Foreground Star Cutout */}
            <img
              src={star.photoUrl}
              alt={star.name}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute left-0 bottom-0 h-[97%] w-[78%] object-cover object-top drop-shadow-[0_18px_32px_rgba(0,0,0,0.85)]"
              style={{
                maskImage:
                  'radial-gradient(ellipse 66% 92% at 38% 46%, black 44%, rgba(0,0,0,0.45) 68%, transparent 92%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 66% 92% at 38% 46%, black 44%, rgba(0,0,0,0.45) 68%, transparent 92%)',
              }}
            />

            {/* Clean Top Corner Lineup Switcher + Compact Star Badge */}
            <div className="relative z-20 p-3 sm:p-3.5 flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-0.5 bg-black/70 p-0.5 rounded-md border border-white/15">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ squadSource: 'legends' })}
                  className={`px-2.5 py-1 rounded-[4px] text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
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
                  className={`px-2.5 py-1 rounded-[4px] text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                    squadSource === 'club'
                      ? 'bg-[#38BDF8] text-[#041320]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  My Club ({clubOvr})
                </button>
              </div>

              <div className="px-2.5 py-1.5 rounded-lg bg-black/70 border border-[#F5D27A]/40 flex items-center gap-2 pointer-events-none shadow-md">
                <ClubCrest clubName={star.clubName} tier={star.tier} size="sm" />
                <div className="text-right">
                  <div className="text-[9px] font-mono-tabular uppercase tracking-widest text-[#F5D27A] font-bold leading-none">
                    {star.nationality} · {star.position}
                  </div>
                  <div className="font-display text-lg sm:text-xl font-black uppercase text-white leading-tight mt-0.5">
                    {star.shirtName} <span className="text-[#1DF59C]">{star.ovr}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Scrim: Star Carousel Dots + Instant 11v11 Kick Off Button */}
            <div className="relative z-20 px-3.5 pb-3 pt-6 bg-gradient-to-t from-black/88 via-black/45 to-transparent flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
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
                      className={`h-2 rounded-sm transition-all cursor-pointer ${
                        active
                          ? 'w-5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                          : 'w-2 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleLaunch('kickoff', squadSource, 'standard', undefined, 11)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#1DF59C] hover:bg-[#34FFAB] text-[#03130D] font-display text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-1.5 shadow-[0_8px_20px_rgba(29,245,156,0.3)] cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Kick Off 11v11</span>
              </button>
            </div>
          </section>

          {/* RIGHT ACTION GRID matching FC Mobile 26 Hub */}
          <section className="sm:col-span-6 flex flex-col gap-2 lg:gap-3 min-h-0 sm:h-full">
            {/* TOP PLAY SECTION: KICK OFF / MODES + LA LIGA LIVE EVENT SIDE-BY-SIDE */}
            <div className="flex-1 min-h-[7rem] sm:min-h-0 flex flex-col sm:flex-row gap-2 lg:gap-3">
              {/* PLAY / KICK OFF POSTER */}
              <button
                type="button"
                onClick={() => setSection('play_modes')}
                className="group relative flex-[1.35] min-h-[6.5rem] sm:min-h-0 rounded-xl overflow-hidden border border-[#1DF59C]/55 ring-1 ring-inset ring-white/10 bg-[radial-gradient(circle_at_75%_34%,rgba(200,255,41,0.28),transparent_55%),linear-gradient(122deg,#03261D_0%,#076D4A_48%,#0FB677_100%)] p-3.5 sm:p-4 flex flex-col justify-between text-left cursor-pointer shadow-[0_18px_40px_rgba(0,0,0,0.58)] hover:brightness-105 hover:-translate-y-0.5 transition-all"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,transparent_42%,rgba(255,255,255,0.09)_42%,rgba(255,255,255,0.09)_55%,transparent_55%)]"
                />
                <img
                  src="/players/mbappe.jpg"
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute right-0 bottom-0 h-[100%] w-[52%] object-cover object-top opacity-75 group-hover:scale-105 transition-transform duration-300"
                  style={{
                    maskImage: 'linear-gradient(to left, black 50%, transparent 96%)',
                    WebkitMaskImage: 'linear-gradient(to left, black 50%, transparent 96%)',
                  }}
                />

                <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                  <div>
                    <h2 className="font-display text-4xl sm:text-5xl font-black italic uppercase tracking-tight text-white leading-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
                      PLAY
                    </h2>
                    <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#C8FF29] mt-1.5 drop-shadow">
                      {squadSource === 'club' ? `MY CLUB (${clubOvr} OVR)` : 'LEGENDS XI'} ·{' '}
                      <span className="text-white">
                        {divisionState ? getDivisionDef(divisionState.divisionIndex).name.toUpperCase() : 'RIVALS'}
                      </span>
                    </p>
                  </div>

                  <span className="w-10 h-10 rounded-lg bg-black/45 border border-white/30 flex items-center justify-center text-[#C8FF29] group-hover:bg-[#1DF59C] group-hover:text-[#03130D] transition-colors shrink-0">
                    <Play className="w-5 h-5 fill-current" />
                  </span>
                </div>

                <div className="relative z-10 flex items-center gap-1.5 text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-white drop-shadow">
                  <span className="truncate">Rivals, Kick Off &amp; +{WIN_REWARD_GEMS.toLocaleString()} Gems</span>
                  <ChevronRight className="w-4 h-4 text-[#C8FF29] shrink-0 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>

              {/* LIVE EVENT CARD INSIDE PLAY SECTION (LA LIGA TODAY -> LEGENDS TOMORROW) */}
              <button
                type="button"
                onClick={() => setSection('laliga')}
                className={`group relative flex-1 min-h-[6.5rem] sm:min-h-0 rounded-xl overflow-hidden border ring-1 ring-inset ring-white/10 p-3.5 sm:p-4 flex flex-col justify-between text-left cursor-pointer shadow-[0_18px_40px_rgba(0,0,0,0.58)] hover:brightness-110 hover:-translate-y-0.5 transition-all ${
                  liveEvent.isLegends
                    ? 'border-[#F5D27A]/65 bg-[radial-gradient(circle_at_78%_28%,rgba(245,210,122,0.28),transparent_54%),linear-gradient(135deg,#1D1406_0%,#4A320B_52%,#785212_100%)]'
                    : 'border-[#FF4B44]/65 bg-[radial-gradient(circle_at_78%_28%,rgba(245,158,11,0.28),transparent_54%),linear-gradient(135deg,#240811_0%,#5B111E_52%,#991B1B_100%)]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent_38%,rgba(255,255,255,0.08)_38%,rgba(255,255,255,0.08)_50%,transparent_50%)]"
                />
                <img
                  src={liveEvent.isLegends ? '/futnext/players/henry.png' : '/players/yamal.jpg'}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute right-0 bottom-0 h-[96%] w-[54%] object-cover object-top opacity-70 group-hover:scale-105 transition-transform duration-300"
                  style={{
                    maskImage: 'linear-gradient(to left, black 46%, transparent 95%)',
                    WebkitMaskImage: 'linear-gradient(to left, black 46%, transparent 95%)',
                  }}
                />

                <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                  <div>
                    <div
                      className={`font-mono-tabular text-[10px] font-black uppercase tracking-[0.18em] ${
                        liveEvent.isLegends ? 'text-[#FFE28A]' : 'text-amber-300'
                      }`}
                    >
                      {liveEvent.isLegends ? 'LIVE EVENT · PES 3D ICONS' : 'LIVE EVENT · LEGENDS TOMORROW'}
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white leading-none mt-0.5 drop-shadow">
                      {liveEvent.name}
                    </h2>
                  </div>

                  <span className="px-2 py-0.5 rounded bg-black/55 border border-amber-300/45 font-mono-tabular text-[10px] font-black text-amber-300 whitespace-nowrap shrink-0">
                    {laLigaDoneCount}/{laLigaTotalCount} DAILY
                  </span>
                </div>

                <div className="relative z-10 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular font-bold uppercase text-emerald-300">
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {liveEvent.isLegends ? '122–124 PES 3D Icons · RUP' : 'Daily Challenges · Rank Up Pts'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-white">
                    <span>Open Event</span>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </button>
            </div>

            {/* BOTTOM 3-COLUMN SPLIT: CAREER + CLUB (Gold OVR Shield + Crest) + SKILL GAMES */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 lg:gap-3 min-h-[6.5rem] sm:min-h-[7.2rem] lg:min-h-[8.5rem] shrink-0">
              {/* CAREER MODE TILE */}
              {onOpenCareer && (
                <button
                  type="button"
                  onClick={onOpenCareer}
                  className="group relative rounded-xl overflow-hidden border border-[#38BDF8]/40 ring-1 ring-inset ring-white/10 bg-gradient-to-br from-[#0A1E30] via-[#0B2A42] to-[#071524] p-2.5 lg:p-3.5 flex flex-col justify-between text-left cursor-pointer hover:border-[#38BDF8] hover:-translate-y-0.5 transition-all shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-display text-lg lg:text-2xl font-black uppercase tracking-tight text-white leading-none">
                      CAREER
                    </span>
                    <Briefcase className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#38BDF8] shrink-0" />
                  </div>

                  <div className="my-auto py-0.5">
                    {career?.created ? (
                      <>
                        <div className="font-display text-sm lg:text-lg font-black uppercase text-white leading-tight truncate">
                          #{career.player.number} {career.player.shirtName}
                        </div>
                        <div className="text-[10px] lg:text-[11px] font-mono-tabular text-[#38BDF8] font-bold mt-0.5 truncate">
                          Age {career.age} · OVR {career.player.ovr}
                        </div>
                        <div className="hidden lg:block text-[10px] font-mono-tabular text-slate-300 truncate mt-0.5">
                          {(CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic).name}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-display text-sm lg:text-lg font-black uppercase text-white leading-tight">
                          Player Career
                        </div>
                        <div className="hidden lg:block text-[11px] text-slate-300 mt-0.5">
                          Create Pro · Age 18 Debut
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-[9px] lg:text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#38BDF8]">
                    <span className="truncate whitespace-nowrap">{career?.created ? 'Career Hub' : 'Create Player'}</span>
                    <ChevronRight className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              )}

              {/* CLUB TILE — Clean Metallic Gray/Gold OVR Shield + Crest */}
              <button
                type="button"
                onClick={() => setSection('club')}
                className="group relative rounded-xl overflow-hidden border border-white/18 ring-1 ring-inset ring-white/10 bg-gradient-to-br from-[#2B313C] via-[#1F242D] to-[#12161D] p-2.5 lg:p-3.5 flex flex-col justify-between text-left cursor-pointer hover:border-[#F5D27A] hover:-translate-y-0.5 transition-all shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-lg lg:text-2xl font-black uppercase tracking-tight text-white leading-none">
                    CLUB
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#F5D27A] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>

                <div className="flex items-center justify-around gap-1.5 my-auto py-0.5">
                  {/* Gold OVR Shield */}
                  <div
                    style={{
                      clipPath:
                        'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)',
                    }}
                    className="w-11 h-14 lg:w-[66px] lg:h-[80px] bg-gradient-to-b from-[#FDE68A] via-[#D9A73E] to-[#785312] p-[2px] shadow-lg flex items-center justify-center shrink-0"
                  >
                    <div
                      style={{
                        clipPath:
                          'polygon(50% 0%, 94% 12%, 94% 72%, 50% 100%, 6% 72%, 6% 12%)',
                      }}
                      className="w-full h-full bg-gradient-to-b from-[#B7882D] via-[#835D17] to-[#4A330B] flex flex-col items-center justify-center"
                    >
                      <span className="text-[7px] lg:text-[9px] font-extrabold uppercase tracking-widest text-[#FEF3C7]">
                        OVR
                      </span>
                      <span className="font-display text-xl lg:text-3xl font-black text-white leading-none tabular-nums">
                        {clubOvr}
                      </span>
                    </div>
                  </div>

                  {/* Active Club Crest */}
                  <div className="hidden lg:flex flex-col items-center">
                    <ClubCrest
                      clubName={clubCaptain.clubName}
                      tier={clubCaptain.tier}
                      size="lg"
                    />
                  </div>
                </div>

                <div className="text-[9px] lg:text-[10px] font-mono-tabular uppercase tracking-wider text-[#F5D27A] font-bold truncate">
                  {club.ownedIds.length}/{PACK_POOL_IDS.length} Cards · Edit XI
                </div>
              </button>

              {/* SKILL GAMES ARENA TILE */}
              <div className="group relative rounded-xl overflow-hidden border border-[#1DF59C]/45 ring-1 ring-inset ring-white/10 bg-gradient-to-br from-[#062E24] via-[#09533F] to-[#05231B] p-2.5 lg:p-3.5 flex flex-col justify-between text-left shadow-[0_14px_30px_rgba(0,0,0,0.45)]">
                <svg
                  viewBox="0 0 180 140"
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 w-36 h-28 opacity-15"
                >
                  <circle cx="115" cy="85" r="36" fill="none" stroke="#1DF59C" strokeWidth="3" />
                  <circle cx="115" cy="85" r="6" fill="#1DF59C" />
                  <line x1="25" y1="125" x2="175" y2="25" stroke="#1DF59C" strokeWidth="3" />
                </svg>

                <button
                  type="button"
                  onClick={() => handleLaunch('practice')}
                  className="relative z-10 flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-95"
                >
                  <div>
                    <span className="font-display text-lg lg:text-2xl font-black uppercase tracking-tight text-white leading-none block">
                      TRAINING
                    </span>
                    <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#1DF59C]">
                      Skill Games
                    </span>
                  </div>
                  <Crosshair className="w-4 h-4 text-[#1DF59C] shrink-0" />
                </button>

                <div className="relative z-10 grid grid-cols-2 gap-1 lg:gap-1.5 my-1.5 lg:my-2">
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
                      className={`px-1.5 py-1 lg:px-2 lg:py-1.5 rounded font-mono-tabular text-[8.5px] lg:text-[10px] font-extrabold uppercase tracking-normal lg:tracking-wide text-left transition-colors cursor-pointer whitespace-nowrap truncate ${
                        practiceDrill === drillId
                          ? 'bg-[#C8FF29] text-[#03140D] shadow-sm'
                          : 'bg-black/35 hover:bg-black/55 text-white border border-white/12'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleLaunch('practice')}
                  className="relative z-10 flex items-center justify-between text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#C8FF29] cursor-pointer hover:underline whitespace-nowrap"
                >
                  <span>Launch {practiceDrill === 'freeplay' ? 'Arena' : practiceDrill}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* BOTTOM 6-TAB FC MOBILE SINGLE-ROW DOCK */}
      {(section === 'play' || section === 'settings') && (
        <footer className="relative z-20 grid grid-cols-6 border-t border-white/14 bg-[#10151E] shadow-[0_-8px_28px_rgba(0,0,0,0.72)] shrink-0">
          <button
            type="button"
            onClick={() => setSection('calendar')}
            className="relative min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 border-r border-white/10 hover:bg-white/6 transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-[#F5D27A] shrink-0" />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider text-slate-200 whitespace-nowrap">
              CALENDAR
            </span>
            {todayLoginUnclaimed && (
              <span className="px-1.5 py-0.5 rounded bg-[#1DF59C] text-[#03130D] font-mono-tabular text-[9px] font-black leading-none shrink-0">
                NEW
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSection('signings')}
            className="min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 border-r border-white/10 hover:bg-white/6 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider text-cyan-300 whitespace-nowrap">
              SIGNINGS
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleLaunch('practice')}
            className="min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 border-r border-white/10 hover:bg-white/6 transition-colors cursor-pointer"
          >
            <Target className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 shrink-0" />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider text-slate-200 whitespace-nowrap">
              PRACTICE
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSection('club')}
            className="min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 border-r border-white/10 hover:bg-white/6 transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 shrink-0" />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider text-slate-200 whitespace-nowrap">
              MY CLUB
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSection('store')}
            className="min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 border-r border-white/10 hover:bg-white/6 transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-[#1DF59C] shrink-0" />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider text-slate-200 whitespace-nowrap">
              STORE
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSection(section === 'settings' ? 'play' : 'settings')}
            className={`relative min-h-[3.35rem] px-1.5 py-1.5 flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              section === 'settings'
                ? 'bg-[linear-gradient(to_top,#0E5573_0%,#062A3B_68%,#04141D_100%)] text-white'
                : 'hover:bg-white/6 text-slate-200'
            }`}
          >
            {section === 'settings' && (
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
            <Settings
              className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                section === 'settings' ? 'text-[#1DF59C]' : 'text-slate-300'
              }`}
            />
            <span className="font-display text-xs sm:text-base font-extrabold uppercase tracking-wider whitespace-nowrap">
              SETTINGS
            </span>
          </button>
        </footer>
      )}

      {controlsModal}
    </div>
  );
};
