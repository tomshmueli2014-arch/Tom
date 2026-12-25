import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence } from 'motion/react';
import { CareerModeView } from './components/CareerModeView';
import { OpenWorldCareerView } from './components/OpenWorldCareerView';
import { FriendMatchModal } from './components/FriendMatchModal';
import { IntroSplashScreen } from './components/IntroSplashScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu, MenuSection } from './components/MainMenu';
import { MatchHUD } from './components/MatchHUD';
import { TouchActionKind } from './components/MobileControls';
import { PackStoreMode } from './components/PackOpeningView';
import { PlayerCreatorModal } from './components/PlayerCreatorModal';
import { UpdateShortcutAction, UpdateSplashScreen } from './components/UpdateSplashScreen';
import { VsAttackLobbyView } from './components/VsAttackLobbyView';
import { auth, isCloudConfigured, signInWithGoogleCloud, signOutCloud } from './firebase';
import {
  cloudAutosave,
  FullLocalBundle,
  loadDailyAutosaveMeta,
  loadSelectedStar,
  mergeCareerStates,
  mergeClubStates,
  mergeDivisionStates,
  mirrorBundleToIndexedDb,
  recoverMissingLocalFromIndexedDb,
  saveSelectedStar,
} from './game/autosaveStore';
import {
  adjustCareerBankBalance,
  buildCareerMatchPayload,
  buildCareerPlayerProfile,
  CareerPlayerConfig,
  CareerState,
  createCareerFromWizard,
  loadCareerState,
  negotiateTransferOffer,
  recordCareerMatchResult,
  resetCareerState,
  resolveCareerDilemma,
  runCareerTrainingDrill,
  saveCareerState,
  setTargetTransferClub,
  simulateCareerMatch,
  SquadRole,
  syncCareerCalendar,
  unlockGrowthNode,
  updateCareerAppearance,
  updateCareerSettings,
} from './game/careerStore';
import {
  assignClubSlot11,
  autoBuildBestSquad,
  autoBuildBestSquad11,
  BALLONDOR_WIN_REWARD_GEMS,
  buyPlayerWithShards,
  buySkillMove,
  buyStoreBundle,
  buyStorePlayerWithGems,
  claimCalendarLoginReward,
  DragSourceTarget11,
  ensureLineup11,
  ensureSubs11,
  equipSkillMove,
  getCaliforniaDateInfo,
  getPlayerRank,
  getRankedPlayerProfile,
  loadClubState,
  MATCH_FINISH_GEMS,
  openDraftPack,
  openPeleBox,
  OpenPeleBoxResult,
  rankUpClubPlayer,
  saveClubState,
  sellPlayerForShards,
  setClubFormation11,
  setClubPreferredTeamSize,
  setClubTeamKit,
  SkillMoveDef,
  StoreBundleOffer,
  swapOrMoveClubPlayer11,
  WIN_REWARD_GEMS,
} from './game/clubStore';
import {
  applyVsAttackMatchOutcome,
  claimWeeklyMilestone,
  DivisionRivalsState,
  loadDivisionState,
  MatchmakingOpponent,
  saveDivisionState,
  syncDivisionTimers,
  triggerSeasonalSoftReset,
  VsAttackOutcomeSummary,
} from './game/divisionRivalsStore';
import { getOutfieldSlotsInOrder } from './game/formations';
import {
  claimLaLigaMilestone,
  completeLaLigaChallenge,
} from './game/laLigaEvent';
import { PLAYERS } from './game/legends';
import { MultiplayerClient } from './game/MultiplayerClient';
import { SoccerEngine } from './game/SoccerEngine';
import {
  DevicePerformanceProfile,
  resolveEffectivePerformanceProfile,
} from './game/devicePerformance';
import {
  applyAppTheme,
  DEFAULT_USER_SETTINGS,
  loadUserSettings,
  saveUserSettings,
  UserSettings,
} from './game/settingsStore';
import { useGamepadNavigation } from './game/useGamepadNavigation';
import {
  CardTier,
  ClubState,
  Formation11Id,
  HUDState,
  LegendId,
  MatchConfig,
  PackedCardResult,
  PlayerId,
  PlayerProfile,
  PracticeDrill,
  SkillMoveId,
  SquadSource,
  StadiumAtmosphere,
  TeamKitId,
} from './game/types';

const INITIAL_HUD: HUDState = {
  mode: 'menu',
  eventType: 'standard',
  paused: false,
  fullTime: false,
  isGoldenGoal: false,
  homeScore: 0,
  awayScore: 0,
  clockSeconds: 180,
  totalDurationSeconds: 180,
  cameraMode: 'broadcast',
  atmosphere: 'night',
  practiceDrill: 'freeplay',
  activePlayer: {
    id: 'messi',
    name: 'Lionel Messi',
    number: 10,
    ovr: 122,
    stamina: 100,
    hasBall: false,
  },
  shotCharge: 0,
  shotType: 'normal',
  fps: 60,
  webAssetsStatus: {
    skyLoaded: false,
    ballModelLoaded: false,
  },
  goalBanner: null,
  lastEventText: null,
  replay: null,
  walkoutCutscene: null,
  homeTeamShort: 'LEG',
  awayTeamShort: 'WLD',
  gamepadName: null,
  gamepadFamily: null,
  radar: [],
  substitution: null,
  stats: {
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeSaves: 0,
    awaySaves: 0,
    homePasses: 0,
    awayPasses: 0,
    homePossessionFrames: 1,
    awayPossessionFrames: 1,
    topShotKmh: 0,
    lastShotKmh: 0,
    lastShotCurveDeg: 0,
    streakSaves: 0,
    practiceGoals: 0,
    practiceAttempts: 0,
  },
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SoccerEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  if (!mpClientRef.current) {
    mpClientRef.current = new MultiplayerClient();
  }
  const lastMatchConfigRef = useRef<MatchConfig | null>(null);
  const pendingMatchConfigRef = useRef<MatchConfig | null>(null);
  const wasCareerSessionRef = useRef<boolean>(false);
  const wasVsAttackSessionRef = useRef<boolean>(false);
  const activeLaLigaChallengeRef = useRef<string | null>(null);

  const [club, setClub] = useState<ClubState>(() => loadClubState());
  const [career, setCareer] = useState<CareerState>(() => loadCareerState());
  const [divisionState, setDivisionState] = useState<DivisionRivalsState>(() => loadDivisionState());
  const [inCareerHub, setInCareerHub] = useState(false);
  const [inCareerSettingsOverlay, setInCareerSettingsOverlay] = useState(false);
  const [inVsAttackLobby, setInVsAttackLobby] = useState(false);
  const [menuDefaultSection, setMenuDefaultSection] = useState<MenuSection>('play');
  const [vsAttackSquadSource, setVsAttackSquadSource] = useState<SquadSource>('legends');
  const [careerCreatorMode, setCareerCreatorMode] = useState<'create' | 'edit' | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [showUpdateSplash, setShowUpdateSplash] = useState(false);
  const [basePerfProfile, setBasePerfProfile] = useState<DevicePerformanceProfile | null>(null);
  const [lastMatchReward, setLastMatchReward] = useState<number | null>(null);
  const [lastMatchRankPoints, setLastMatchRankPoints] = useState<number | null>(null);
  const [lastSkillReward, setLastSkillReward] = useState<{
    rankUpPoints: number;
    gems: number;
    shards: number;
  } | null>(null);
  const [lastVsAttackOutcome, setLastVsAttackOutcome] = useState<VsAttackOutcomeSummary | null>(null);
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const settingsRef = useRef<UserSettings>(settings);
  settingsRef.current = settings;
  const [selectedStar, setSelectedStar] = useState<LegendId>(() => loadSelectedStar());

  const clubRef = useRef<ClubState>(club);
  clubRef.current = club;
  const careerRef = useRef<CareerState>(career);
  careerRef.current = career;
  const divisionRef = useRef<DivisionRivalsState>(divisionState);
  divisionRef.current = divisionState;
  const selectedStarRef = useRef<LegendId>(selectedStar);
  selectedStarRef.current = selectedStar;

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const cloudUserRef = useRef<User | null>(null);
  cloudUserRef.current = cloudUser;
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [autosaveMeta, setAutosaveMeta] = useState(() => loadDailyAutosaveMeta());

  const idbReadyRef = useRef(false);

  const getCurrentBundle = useCallback(
    (): FullLocalBundle => ({
      club: clubRef.current,
      career: careerRef.current,
      divisionState: divisionRef.current,
      settings: settingsRef.current,
      selectedStar: selectedStarRef.current,
    }),
    [],
  );

  // Restore from redundant IndexedDB mirror on startup before enabling mirror writes
  useEffect(() => {
    let active = true;
    void recoverMissingLocalFromIndexedDb().then((recovered) => {
      if (!active) return;
      idbReadyRef.current = true;
      if (!recovered) {
        void mirrorBundleToIndexedDb(getCurrentBundle())
          .then(setAutosaveMeta)
          .catch(() => {});
        return;
      }
      const nextBundle: FullLocalBundle = {
        club: recovered.club ? mergeClubStates(clubRef.current, recovered.club) : clubRef.current,
        career: recovered.career
          ? mergeCareerStates(careerRef.current, recovered.career)
          : careerRef.current,
        divisionState: recovered.divisionState
          ? mergeDivisionStates(divisionRef.current, recovered.divisionState)
          : divisionRef.current,
        settings: recovered.settings || settingsRef.current,
        selectedStar: recovered.selectedStar || selectedStarRef.current,
      };
      if (recovered.club) setClub(nextBundle.club);
      if (recovered.career) setCareer(nextBundle.career);
      if (recovered.divisionState) setDivisionState(nextBundle.divisionState);
      if (recovered.settings) setSettings(nextBundle.settings);
      if (recovered.selectedStar) {
        setSelectedStar(nextBundle.selectedStar);
        engineRef.current?.setSelectedShowcaseStar(nextBundle.selectedStar);
      }
      void mirrorBundleToIndexedDb(nextBundle)
        .then(setAutosaveMeta)
        .catch(() => {});
    }).catch(() => {
      if (active) idbReadyRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [getCurrentBundle]);

  // Firebase Auth listener: automatic lossless merge + cross-day cloud sync
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCloudUser(user);
      cloudUserRef.current = user;
      if (!user) {
        cloudAutosave.resetSession();
        return;
      }
      setCloudBusy(true);
      try {
        const res = await cloudAutosave.bootstrapAndMergeForUser(user, getCurrentBundle());
        setClub(res.merged.club);
        setCareer(res.merged.career);
        setDivisionState(res.merged.divisionState);
        setSettings(res.merged.settings);
        setSelectedStar(res.merged.selectedStar);
        applyAppTheme(res.merged.settings.theme);
        engineRef.current?.setSelectedShowcaseStar(res.merged.selectedStar);
        engineRef.current?.setClubPreviewKit(res.merged.club.teamKitId || 'club_cobalt');
        setAutosaveMeta(loadDailyAutosaveMeta());
        if (res.restoredFromCloud) {
          setCloudNotice('Cloud progress restored & merged.');
        }
      } catch (err) {
        console.error('Cloud save sync error:', err);
      } finally {
        setCloudBusy(false);
      }
    });
    return unsubscribe;
  }, [getCurrentBundle]);

  // Reactive always-on localStorage + IndexedDB + Cloud debounced autosave per domain
  useEffect(() => {
    if (!idbReadyRef.current) return;
    saveClubState(club);
    saveSelectedStar(selectedStar);
    const bundle = {
      club,
      career: careerRef.current,
      divisionState: divisionRef.current,
      settings: settingsRef.current,
      selectedStar,
    };
    void mirrorBundleToIndexedDb(bundle)
      .then(setAutosaveMeta)
      .catch(() => {});
    cloudAutosave.scheduleSave(cloudUserRef.current, 'club', bundle);
  }, [club, selectedStar]);

  useEffect(() => {
    if (!idbReadyRef.current) return;
    saveCareerState(career);
    const bundle = {
      club: clubRef.current,
      career,
      divisionState: divisionRef.current,
      settings: settingsRef.current,
      selectedStar: selectedStarRef.current,
    };
    void mirrorBundleToIndexedDb(bundle)
      .then(setAutosaveMeta)
      .catch(() => {});
    cloudAutosave.scheduleSave(cloudUserRef.current, 'career', bundle);
  }, [career]);

  useEffect(() => {
    if (!idbReadyRef.current) return;
    saveDivisionState(divisionState);
    const bundle = {
      club: clubRef.current,
      career: careerRef.current,
      divisionState,
      settings: settingsRef.current,
      selectedStar: selectedStarRef.current,
    };
    void mirrorBundleToIndexedDb(bundle)
      .then(setAutosaveMeta)
      .catch(() => {});
    cloudAutosave.scheduleSave(cloudUserRef.current, 'division', bundle);
  }, [divisionState]);

  useEffect(() => {
    if (!idbReadyRef.current) return;
    saveUserSettings(settings);
    const bundle = {
      club: clubRef.current,
      career: careerRef.current,
      divisionState: divisionRef.current,
      settings,
      selectedStar: selectedStarRef.current,
    };
    void mirrorBundleToIndexedDb(bundle)
      .then(setAutosaveMeta)
      .catch(() => {});
    cloudAutosave.scheduleSave(cloudUserRef.current, 'settings', bundle);
  }, [settings]);

  // Lifecycle synchronous flush on tab hide / close so no progress is ever lost
  useEffect(() => {
    const flushSync = () => {
      if (!idbReadyRef.current) return;
      const bundle = getCurrentBundle();
      saveClubState(bundle.club);
      saveCareerState(bundle.career);
      saveDivisionState(bundle.divisionState);
      saveUserSettings(bundle.settings);
      saveSelectedStar(bundle.selectedStar);
      void cloudAutosave.flushAllNow(cloudUserRef.current, bundle, false).catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushSync();
    };
    window.addEventListener('pagehide', flushSync);
    window.addEventListener('beforeunload', flushSync);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushSync);
      window.removeEventListener('beforeunload', flushSync);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [getCurrentBundle]);

  const handleLoadingComplete = useCallback((profile: DevicePerformanceProfile) => {
    setBasePerfProfile(profile);
    engineRef.current?.applyPerformanceProfile(
      resolveEffectivePerformanceProfile(profile, settingsRef.current),
    );
    setIsLoading(false);
    setShowUpdateSplash(true);
  }, []);

  useEffect(() => {
    applyAppTheme(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    if (!basePerfProfile) return;
    engineRef.current?.applyPerformanceProfile(
      resolveEffectivePerformanceProfile(basePerfProfile, settings),
    );
  }, [
    basePerfProfile,
    settings.resolutionScale,
    settings.shadowsQuality,
    settings.crowdQuality,
    settings.grassBladesQuality,
  ]);

  const atmosphere = settings.atmosphere;
  const muted = settings.muted;
  const commentaryEnabled = settings.commentaryEnabled;
  const touchEnabled =
    settings.touchControlsMode === 'auto' ? detectTouchDevice() : settings.touchControlsMode === 'on';

  useEffect(() => {
    const runSync = () => {
      setCareer((prev) => syncCareerCalendar(prev));
      setDivisionState((prev) => {
        const res = syncDivisionTimers(prev);
        if (res.autoRewardGems > 0 || res.autoRewardShards > 0) {
          setClub((c) => {
            const nextClub: ClubState = {
              ...c,
              gems: c.gems + res.autoRewardGems,
              shards: c.shards + res.autoRewardShards,
            };
            saveClubState(nextClub);
            return nextClub;
          });
        }
        return res.nextState;
      });
      // Daily checkpoint roll-over if midnight PT passes while open
      const cal = getCaliforniaDateInfo();
      const meta = loadDailyAutosaveMeta();
      if (meta.lastSavedDateKey !== cal.dateKey && !cloudAutosave.isCooldownActive()) {
        void cloudAutosave
          .flushAllNow(cloudUserRef.current, getCurrentBundle(), true)
          .then(() => setAutosaveMeta(loadDailyAutosaveMeta()))
          .catch(() => {});
      }
    };
    runSync();
    const id = window.setInterval(runSync, 120000);
    return () => window.clearInterval(id);
  }, [getCurrentBundle]);

  const [initialInviteCode, setInitialInviteCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('invite');
    if (!raw) return null;
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    return clean.length >= 4 ? clean : null;
  });
  const [showFriendModal, setShowFriendModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const raw = new URLSearchParams(window.location.search).get('invite');
    return Boolean(raw && raw.trim().length >= 4);
  });

  useEffect(() => {
    if (initialInviteCode && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.toString());
    }
  }, [initialInviteCode]);

  useEffect(() => {
    const mp = mpClientRef.current;
    if (!mp) return;
    mp.setMatchStartedHandler((room, side) => {
      setLastMatchReward(null);
      setShowFriendModal(false);
      setInitialInviteCode(null);
      setSettings((prev) => {
        const next = { ...prev, atmosphere: room.atmosphere };
        saveUserSettings(next);
        return next;
      });
      engineRef.current?.startFriendMatch(room, side, mp, settingsRef.current.cameraMode);
    });
    return () => {
      mp.setMatchStartedHandler(null);
    };
  }, []);

  // Strictly ONE live WebGL2 context in the entire tab: unmount SoccerEngine while Open World Career is active!
  const openWorldActive = inCareerHub && hud.mode === 'menu';

  useEffect(() => {
    if (openWorldActive) return;
    const el = canvasMountRef.current;
    if (!el) return;

    const engine = new SoccerEngine(
      el,
      (nextHud) => {
        setHud(nextHud);
      },
      ({
        won,
        draw,
        homeScore,
        awayScore,
        eventType,
        homeGoalsByPlayer,
        homeAssistsByPlayer,
        careerContext,
      }) => {
        const lastCfg = lastMatchConfigRef.current;
        let extraPromoGems = 0;
        if (lastCfg?.mode === 'vs_attack') {
          const isRanked = Boolean(lastCfg.vsAttackRanked);
          const opp = lastCfg.vsAttackOpponent;
          setDivisionState((prev) => {
            const res = applyVsAttackMatchOutcome(prev, {
              isRanked,
              homeScore,
              awayScore,
              opponentName: opp?.name || 'Rival XI',
              opponentDivision: opp?.divisionName || 'Division 10',
              opponentOvr: opp?.ovr || 92,
            });
            extraPromoGems = res.summary.promotionBonusGems;
            setLastVsAttackOutcome(res.summary);
            return res.nextState;
          });
        }

        let reward =
          (eventType === 'ballondor'
            ? BALLONDOR_WIN_REWARD_GEMS
            : won
            ? WIN_REWARD_GEMS
            : MATCH_FINISH_GEMS) + extraPromoGems;
        const activeChallengeId = activeLaLigaChallengeRef.current;
        activeLaLigaChallengeRef.current = null;
        let challengeRankUpPts = 0;

        engine.playRewardChime();
        setClub((prev) => {
          let workingClub = prev;
          if (eventType === 'laliga' && activeChallengeId) {
            const challengeRes = completeLaLigaChallenge(prev, activeChallengeId, won);
            if (challengeRes) {
              workingClub = challengeRes.nextState;
              challengeRankUpPts = challengeRes.rankUpPointsEarned;
              reward += challengeRes.gemsEarned;
            }
          }
          const baseGemsBonus = eventType === 'laliga' && challengeRankUpPts > 0
            ? (won ? WIN_REWARD_GEMS : MATCH_FINISH_GEMS) + extraPromoGems
            : reward;
          const next: ClubState = {
            ...workingClub,
            gems: workingClub.gems + baseGemsBonus,
            matchesWon: workingClub.matchesWon + (won ? 1 : 0),
          };
          saveClubState(next);
          return next;
        });
        setLastMatchReward(reward);
        setLastMatchRankPoints(challengeRankUpPts > 0 ? challengeRankUpPts : null);
        if (careerContext) {
          setCareer((prev) =>
            recordCareerMatchResult(prev, {
              won,
              draw,
              homeScore,
              awayScore,
              opponentClubId: careerContext.opponentClubId,
              playerGoals: homeGoalsByPlayer?.[careerContext.lockedPlayerId] || 0,
              playerAssists: homeAssistsByPlayer?.[careerContext.lockedPlayerId] || 0,
            }),
          );
        }
      },
      ({ starsEarned }) => {
        const challengeId = activeLaLigaChallengeRef.current;
        if (!challengeId) return;
        activeLaLigaChallengeRef.current = null;
        const passed = starsEarned > 0;
        setClub((prev) => {
          const res = completeLaLigaChallenge(prev, challengeId, passed);
          if (!res) return prev;
          setLastSkillReward({
            rankUpPoints: res.rankUpPointsEarned,
            gems: res.gemsEarned,
            shards: res.shardsEarned,
          });
          engine.playRewardChime();
          return res.nextState;
        });
      },
    );
    engineRef.current = engine;
    const initSettings = loadUserSettings();
    engine.applyAtmosphere(initSettings.atmosphere);
    engine.setMuted(initSettings.muted);
    engine.setCommentaryEnabled(initSettings.commentaryEnabled);
    engine.setSwipeCurveSensitivity(initSettings.swipeCurveSensitivity);
    engine.setClubPreviewKit(loadClubState().teamKitId || 'club_cobalt');

    const pending = pendingMatchConfigRef.current;
    if (pending) {
      pendingMatchConfigRef.current = null;
      lastMatchConfigRef.current = pending;
      engine.startMatch(pending);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [openWorldActive]);

  const handleOpenDraft = (
    count: 1 | 10,
    mode: PackStoreMode,
    useVouchers = false,
  ): PackedCardResult[] | null => {
    const res = openDraftPack(club, count, mode, useVouchers);
    if (!res) return null;
    setClub(res.nextState);
    return res.cards;
  };

  const handleBuyStoreBundle = (offerId: string): { offer: StoreBundleOffer } | null => {
    const res = buyStoreBundle(club, offerId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return { offer: res.offer };
  };

  const handleBuyStorePlayer = (playerId: PlayerId): { costGems: number } | null => {
    const res = buyStorePlayerWithGems(club, playerId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return { costGems: res.costGems };
  };

  const handleBuySkillMove = (skillId: SkillMoveId): { skill: SkillMoveDef } | null => {
    const res = buySkillMove(club, skillId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return { skill: res.skill };
  };

  const handleEquipSkillMove = (skillId: SkillMoveId) => {
    const next = equipSkillMove(club, skillId);
    if (next) setClub(next);
  };

  const handlePullPeleBox = (): OpenPeleBoxResult | null => {
    const res = openPeleBox(club);
    if (!res) return null;
    setClub(res.nextState);
    return res;
  };

  const handleSellPlayerForShards = (playerId: PlayerId): { shardsEarned: number } | null => {
    const res = sellPlayerForShards(club, playerId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return { shardsEarned: res.shardsEarned };
  };

  const handleBuyPlayerWithShards = (playerId: PlayerId): { cost: number } | null => {
    const res = buyPlayerWithShards(club, playerId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return { cost: res.cost };
  };

  const handleClaimLoginReward = (day: number): number | null => {
    const res = claimCalendarLoginReward(club, day);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return res.gemsEarned;
  };

  const handleAutoBuildClub = () => {
    setClub((prev) => autoBuildBestSquad(prev));
  };

  const handleAutoBuildClub11 = () => {
    setClub((prev) => autoBuildBestSquad11(prev));
  };

  const handleAssignClubSlot11 = (slotKey: string, playerId: PlayerId) => {
    setClub((prev) => assignClubSlot11(prev, slotKey, playerId));
  };

  const handleDragMoveClub11 = (
    from: DragSourceTarget11,
    to: { kind: 'slot'; slotKey: string } | { kind: 'sub'; subIdx: number },
  ) => {
    setClub((prev) => swapOrMoveClubPlayer11(prev, from, to));
  };

  const handleChangeFormation11 = (formationId: Formation11Id) => {
    setClub((prev) => setClubFormation11(prev, formationId));
  };

  const handleChangeClubTeamSize = (teamSize: 3 | 11) => {
    setClub((prev) => setClubPreferredTeamSize(prev, teamSize));
  };

  const handleChangeTeamKit = (kitId: TeamKitId) => {
    setClub((prev) => setClubTeamKit(prev, kitId));
    engineRef.current?.setClubPreviewKit(kitId);
  };

  const handleRankUpPlayer = (
    playerId: PlayerId,
    chancePct: 20 | 50 | 100,
  ): { succeeded: boolean; newRank: number; pointsSpent: number } | null => {
    const res = rankUpClubPlayer(club, playerId, chancePct);
    if (!res) return null;
    setClub(res.nextState);
    if (res.succeeded) {
      engineRef.current?.playRewardChime();
    }
    return {
      succeeded: res.succeeded,
      newRank: res.newRank,
      pointsSpent: res.pointsSpent,
    };
  };

  const handleClaimLaLigaFree = (challengeId: string) => {
    const res = completeLaLigaChallenge(club, challengeId, true);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return {
      rankUpPointsEarned: res.rankUpPointsEarned,
      gemsEarned: res.gemsEarned,
      shardsEarned: res.shardsEarned,
      challengeTitle: res.challengeTitle,
    };
  };

  const handleClaimLaLigaMilestone = (milestoneId: string) => {
    const res = claimLaLigaMilestone(club, milestoneId);
    if (!res) return null;
    setClub(res.nextState);
    engineRef.current?.playRewardChime();
    return {
      rankUpPointsEarned: res.rankUpPointsEarned,
      gemsEarned: res.gemsEarned,
      shardsEarned: res.shardsEarned,
      label: res.label,
    };
  };

  const handleAssignClubSlot = (
    slot: keyof ClubState['activeLineup'],
    playerId: PlayerId,
  ) => {
    setClub((prev) => {
      const nextLineup = { ...prev.activeLineup };
      // If outfield player is already assigned to another outfield slot, swap cleanly
      if (slot !== 'goalkeeper') {
        const prevInSlot = nextLineup[slot];
        const outfieldKeys: ('forward' | 'winger' | 'midfielder')[] = [
          'forward',
          'winger',
          'midfielder',
        ];
        for (const k of outfieldKeys) {
          if (k !== slot && nextLineup[k] === playerId) {
            nextLineup[k] = prevInSlot;
          }
        }
      }
      nextLineup[slot] = playerId;
      const next: ClubState = { ...prev, activeLineup: nextLineup };
      saveClubState(next);
      return next;
    });
  };

  const handlePlayPackRevealAudio = (tier: CardTier) => {
    engineRef.current?.playPackReveal(tier);
  };

  const handlePlayPackLaserSweep = () => {
    engineRef.current?.playPackLaserSweep();
  };

  const handlePlayPackPyroBlast = () => {
    engineRef.current?.playPackPyroBlast();
  };

  const handlePlayPackWalkoutExplosion = () => {
    engineRef.current?.playPackWalkoutExplosion();
  };

  const handleSelectStar = (star: LegendId) => {
    setSelectedStar(star);
    engineRef.current?.setSelectedShowcaseStar(star);
  };

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next: UserSettings = { ...prev, ...patch };
      saveUserSettings(next);
      if (patch.atmosphere !== undefined) {
        engineRef.current?.applyAtmosphere(patch.atmosphere);
      }
      if (patch.muted !== undefined) {
        engineRef.current?.setMuted(patch.muted);
      }
      if (patch.commentaryEnabled !== undefined) {
        engineRef.current?.setCommentaryEnabled(patch.commentaryEnabled);
      }
      if (patch.swipeCurveSensitivity !== undefined) {
        engineRef.current?.setSwipeCurveSensitivity(patch.swipeCurveSensitivity);
      }
      if (patch.theme !== undefined) {
        applyAppTheme(patch.theme);
      }
      return next;
    });
  }, []);

  const handleResetSettings = useCallback(() => {
    const fresh: UserSettings = { ...DEFAULT_USER_SETTINGS };
    saveUserSettings(fresh);
    setSettings(fresh);
    applyAppTheme(fresh.theme);
    engineRef.current?.applyAtmosphere(fresh.atmosphere);
    engineRef.current?.setMuted(fresh.muted);
    engineRef.current?.setCommentaryEnabled(fresh.commentaryEnabled);
    engineRef.current?.setSwipeCurveSensitivity(fresh.swipeCurveSensitivity);
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    if (!isCloudConfigured) {
      setCloudNotice('Cloud Save is not configured on this host. Local & daily backups remain active.');
      return;
    }
    setCloudBusy(true);
    setCloudNotice(null);
    try {
      await signInWithGoogleCloud();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudNotice('Could not complete Google sign-in. Local & daily backups stay active.');
      }
      setCloudBusy(false);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    setCloudBusy(true);
    try {
      await cloudAutosave.flushAllNow(cloudUserRef.current, getCurrentBundle(), true);
      await signOutCloud();
      setCloudNotice('Signed out. Local & daily backups remain active.');
    } finally {
      setCloudBusy(false);
    }
  }, [getCurrentBundle]);

  const handleSaveNow = useCallback(async () => {
    setCloudBusy(true);
    setCloudNotice(null);
    try {
      await cloudAutosave.flushAllNow(cloudUserRef.current, getCurrentBundle(), true);
      setAutosaveMeta(loadDailyAutosaveMeta());
      setCloudNotice(
        cloudUserRef.current
          ? 'Saved to Cloud & Daily Backup.'
          : 'Saved locally & to Daily Backup.',
      );
    } catch (err) {
      console.error('Manual save error:', err);
      setCloudNotice('Saved locally; cloud sync will retry automatically.');
    } finally {
      setCloudBusy(false);
    }
  }, [getCurrentBundle]);

  const handleExportSaveFile = useCallback(() => {
    const bundle = getCurrentBundle();
    const cal = getCaliforniaDateInfo();
    const payload = JSON.stringify({ ...bundle, exportedDateKey: cal.dateKey }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sl27-save-${cal.dateKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setCloudNotice('Backup file downloaded.');
  }, [getCurrentBundle]);

  const handleImportSaveFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<FullLocalBundle>;
        if (!parsed || typeof parsed !== 'object') {
          setCloudNotice('Invalid backup file.');
          return;
        }
        const mergedClub = parsed.club
          ? mergeClubStates(clubRef.current, parsed.club)
          : clubRef.current;
        const mergedCareer = parsed.career
          ? mergeCareerStates(careerRef.current, parsed.career)
          : careerRef.current;
        const mergedDivision = parsed.divisionState
          ? mergeDivisionStates(divisionRef.current, parsed.divisionState)
          : divisionRef.current;
        const nextSettings = parsed.settings
          ? { ...DEFAULT_USER_SETTINGS, ...settingsRef.current, ...parsed.settings }
          : settingsRef.current;
        const nextStar =
          parsed.selectedStar === 'messi' ||
          parsed.selectedStar === 'ronaldo' ||
          parsed.selectedStar === 'pele'
            ? parsed.selectedStar
            : selectedStarRef.current;

        setClub(mergedClub);
        setCareer(mergedCareer);
        setDivisionState(mergedDivision);
        setSettings(nextSettings);
        setSelectedStar(nextStar);
        applyAppTheme(nextSettings.theme);

        await cloudAutosave.flushAllNow(
          cloudUserRef.current,
          {
            club: mergedClub,
            career: mergedCareer,
            divisionState: mergedDivision,
            settings: nextSettings,
            selectedStar: nextStar,
          },
          true,
        );
        setAutosaveMeta(loadDailyAutosaveMeta());
        setCloudNotice('Backup restored & merged cleanly.');
      } catch {
        setCloudNotice('Could not read that backup file.');
      }
    },
    [],
  );

  const handleChangeAtmosphere = (atmo: StadiumAtmosphere) => {
    handleUpdateSettings({ atmosphere: atmo });
  };

  const handleToggleMute = () => {
    handleUpdateSettings({ muted: !settings.muted });
  };

  const handleToggleCommentary = () => {
    handleUpdateSettings({ commentaryEnabled: !settings.commentaryEnabled });
  };

  const buildRankedClubProfiles = useCallback((): Record<string, PlayerProfile> => {
    const map: Record<string, PlayerProfile> = {};
    for (const id of club.ownedIds) {
      const base = PLAYERS[id];
      if (!base) continue;
      const rank = getPlayerRank(club, id);
      if (rank > 0) {
        map[id] = getRankedPlayerProfile(base, rank);
      }
    }
    return map;
  }, [club]);

  const handleStartMatch = (config: MatchConfig) => {
    setLastMatchReward(null);
    setLastMatchRankPoints(null);
    setLastSkillReward(null);
    setLastVsAttackOutcome(null);
    const rankedProfiles = buildRankedClubProfiles();
    const mergedConfig: MatchConfig = {
      ...config,
      homeKitId: config.homeKitId ?? club.teamKitId,
      equippedSkillMove: config.equippedSkillMove ?? club.equippedSkillMove ?? 'stepover',
      clubBenchIds: config.clubBenchIds ?? ensureSubs11(club),
      customProfiles:
        Object.keys(rankedProfiles).length > 0
          ? {
              ...rankedProfiles,
              ...(config.customProfiles || {}),
            }
          : config.customProfiles,
    };
    lastMatchConfigRef.current = mergedConfig;
    if (engineRef.current) {
      engineRef.current.startMatch(mergedConfig);
    } else {
      pendingMatchConfigRef.current = mergedConfig;
    }
  };

  const handleLaunchLaLigaSkill = (challengeId: string, drill: PracticeDrill) => {
    activeLaLigaChallengeRef.current = challengeId;
    handleStartMatch({
      mode: 'practice',
      cameraMode: settings.cameraMode === 'stadium' ? 'pro' : settings.cameraMode,
      atmosphere,
      difficulty: settings.difficulty,
      matchDurationSec: 180,
      selectedStar: settings.practicePlayerId || selectedStar,
      practiceDrill: drill,
      squadSource: 'legends',
      eventType: 'laliga',
      skipWalkout: true,
    });
  };

  const handleLaunchLaLigaMatch = (challengeId: string) => {
    activeLaLigaChallengeRef.current = challengeId;
    handleStartMatch({
      mode: 'kickoff',
      cameraMode: settings.cameraMode,
      atmosphere,
      difficulty: settings.difficulty,
      matchDurationSec: settings.matchDurationSec,
      selectedStar,
      practiceDrill: 'freeplay',
      squadSource: settings.squadSource,
      clubOutfieldIds: [
        club.activeLineup.forward,
        club.activeLineup.winger,
        club.activeLineup.midfielder,
      ],
      clubGkId: club.activeLineup.goalkeeper,
      awayOutfieldIds: ['mbappe', 'vinicius', 'bellingham'],
      awayGkId: 'courtois',
      eventType: 'laliga',
      skipWalkout: false,
    });
  };

  const handleRestartMatch = () => {
    setLastMatchReward(null);
    setLastMatchRankPoints(null);
    setLastSkillReward(null);
    setLastVsAttackOutcome(null);
    if (hud.isFriendMatch) {
      mpClientRef.current?.requestRematch();
      return;
    }
    if (lastMatchConfigRef.current) {
      engineRef.current?.startMatch(lastMatchConfigRef.current);
    }
  };

  const handleExitToMenu = () => {
    const wasLaLiga = lastMatchConfigRef.current?.eventType === 'laliga';
    activeLaLigaChallengeRef.current = null;
    setLastMatchReward(null);
    setLastMatchRankPoints(null);
    setLastSkillReward(null);
    setLastVsAttackOutcome(null);
    if (hud.isFriendMatch) {
      mpClientRef.current?.leaveRoom();
    }
    if (wasCareerSessionRef.current) {
      wasCareerSessionRef.current = false;
      setInCareerHub(true);
    } else if (wasVsAttackSessionRef.current) {
      wasVsAttackSessionRef.current = false;
      setInVsAttackLobby(true);
    } else {
      setMenuDefaultSection(wasLaLiga ? 'laliga' : 'play');
    }
    engineRef.current?.setupMenuShowcase();
  };

  const handleStartVsAttackFromLobby = (params: {
    isRanked: boolean;
    squadSource: SquadSource;
    opponent: MatchmakingOpponent;
  }) => {
    setInVsAttackLobby(false);
    wasVsAttackSessionRef.current = true;
    handleStartMatch({
      mode: 'vs_attack',
      cameraMode: settings.cameraMode,
      atmosphere,
      difficulty:
        settings.difficulty === 'worldclass' || params.opponent.divisionIndex >= 7
          ? 'worldclass'
          : settings.difficulty,
      matchDurationSec: 90,
      selectedStar,
      practiceDrill: 'freeplay',
      squadSource: params.squadSource,
      clubOutfieldIds: [
        club.activeLineup.forward,
        club.activeLineup.winger,
        club.activeLineup.midfielder,
      ],
      clubGkId: club.activeLineup.goalkeeper,
      vsAttackRanked: params.isRanked,
      vsAttackOpponent: {
        name: params.opponent.clubName,
        divisionName: params.opponent.divisionName,
        ovr: params.opponent.ovr,
        oppScoreIntervalSec: params.opponent.oppScoreIntervalSec,
      },
      skipWalkout: true,
    });
  };

  const handleSelectPracticeDrill = (drill: PracticeDrill) => {
    engineRef.current?.setPracticeDrill(drill);
  };

  const handleResetDrill = () => {
    engineRef.current?.setPracticeDrill(hud.practiceDrill);
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleJoystickMove = (nx: number, ny: number) => {
    engineRef.current?.setVirtualJoystick(nx, ny);
  };

  const handleTouchAction = (action: TouchActionKind, phase: 'start' | 'end') => {
    engineRef.current?.triggerTouchAction(action, phase);
  };

  const handleSwitchStar = () => {
    engineRef.current?.switchActiveStarFromUI();
  };

  const handleSkipReplay = () => {
    engineRef.current?.skipGoalReplay();
  };

  const handleSetReplaySpeed = (speed: 0.25 | 0.5 | 1) => {
    engineRef.current?.setReplaySpeed(speed);
  };

  const handleToggleReplayPause = () => {
    engineRef.current?.toggleReplayPause();
  };

  const handleRewindReplay = () => {
    engineRef.current?.rewindReplay(2.5);
  };

  const handleScrubReplay = (progress: number) => {
    engineRef.current?.scrubReplay(progress);
  };

  const handleSelectReplayAngle = (mode: 'auto' | 'orbit' | 'zoom' | 'ball') => {
    engineRef.current?.setReplayAngleMode(mode);
  };

  const handleSkipWalkout = () => {
    engineRef.current?.skipWalkoutCutscene();
  };

  const handleMakeSubstitution = (
    outId: PlayerId,
    inId: PlayerId,
    resumeMatch = true,
  ) => {
    engineRef.current?.performHomeSubstitution(outId, inId, resumeMatch);
  };

  const handleDismissSubPrompt = () => {
    engineRef.current?.dismissPostGoalSubPrompt();
  };

  const handleOpenCareer = () => {
    const synced = syncCareerCalendar(career);
    setCareer(synced);
    if (!synced.created) {
      setCareerCreatorMode('create');
    } else {
      setInCareerHub(true);
    }
  };

  const handleSaveCareerPlayer = (
    config: Omit<
      CareerPlayerConfig,
      'id' | 'ovr' | 'stats' | 'skillMoves' | 'weakFoot' | 'preferredFoot' | 'heightLabel'
    >,
  ) => {
    if (careerCreatorMode === 'create') {
      const next = createCareerFromWizard(career, config);
      setCareer(next);
      setCareerCreatorMode(null);
      setInCareerHub(true);
      engineRef.current?.playRewardChime();
    } else {
      const next = updateCareerAppearance(career, config);
      setCareer(next);
      setCareerCreatorMode(null);
    }
  };

  const handleLaunchCareerMatch = () => {
    if (career.injury.status === 'INJURED') {
      return;
    }
    setInCareerHub(false);
    wasCareerSessionRef.current = true;
    const payload = buildCareerMatchPayload(career);
    handleStartMatch({
      mode: 'kickoff',
      cameraMode: settings.cameraMode,
      atmosphere,
      difficulty: career.difficultySetting,
      matchDurationSec: career.matchDurationSec,
      selectedStar: 'messi',
      practiceDrill: 'freeplay',
      squadSource: 'club',
      clubOutfieldIds: payload.homeOutfieldIds,
      clubGkId: payload.homeGkId,
      awayOutfieldIds: payload.awayOutfieldIds,
      awayGkId: payload.awayGkId,
      customProfiles: payload.customProfiles,
      careerContext: {
        clubId: payload.homeClub.id,
        clubName: payload.homeClub.name,
        clubShort: payload.homeClub.short,
        opponentClubId: payload.opponentClub.id,
        opponentClubName: payload.opponentClub.name,
        opponentShort: payload.opponentClub.short,
        leagueName: payload.homeClub.leagueName,
        matchday: career.matchday,
        season: career.season,
        objectiveTitle: career.currentObjective.title,
        teamTalkTone: career.activeDrillBoost?.label,
        lockedPlayerId: 'career_you',
      },
      skipWalkout: false,
      eventType: 'standard',
    });
  };

  const handleLaunchCareerPractice = (drill: PracticeDrill) => {
    setInCareerHub(false);
    wasCareerSessionRef.current = true;
    const youProfile = buildCareerPlayerProfile(career);
    handleStartMatch({
      mode: 'practice',
      cameraMode: 'pro',
      atmosphere,
      difficulty: 'pro',
      matchDurationSec: 180,
      selectedStar: 'messi',
      practiceDrill: drill,
      customProfiles: {
        messi: youProfile,
      },
      skipWalkout: true,
    });
  };

  useGamepadNavigation({
    enabled: hud.mode !== 'menu' && (hud.paused || hud.fullTime),
    onBack: () => {
      if (hud.paused && !hud.fullTime) {
        engineRef.current?.togglePause();
      } else if (hud.fullTime) {
        handleExitToMenu();
      }
    },
    onStart: () => {
      if (hud.paused && !hud.fullTime) {
        engineRef.current?.togglePause();
      } else if (hud.fullTime) {
        handleRestartMatch();
      }
    },
  });

  const homeTeamLabel =
    lastMatchConfigRef.current?.teamSize === 11
      ? lastMatchConfigRef.current?.squadSource === 'club'
        ? 'My Club XI (11v11)'
        : 'Legends XI (11v11)'
      : lastMatchConfigRef.current?.squadSource === 'club' &&
        lastMatchConfigRef.current?.clubOutfieldIds
      ? lastMatchConfigRef.current.clubOutfieldIds
          .slice(0, 3)
          .map(
            (id) =>
              lastMatchConfigRef.current?.customProfiles?.[id]?.shirtName ||
              PLAYERS[id]?.shirtName ||
              id,
          )
          .join(' · ')
      : 'Messi · Ronaldo · Pelé';

  return (
    <main
      className={`relative w-full h-dvh overflow-hidden ${
        hud.mode === 'menu' ? 'bg-[#040B11]' : 'bg-[#07090E]'
      }`}
    >
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="w-full h-full"
        aria-label="3D Soccer Stadium Viewport"
      />

      {hud.mode === 'menu' ? (
        inCareerHub ? (
          <>
            <OpenWorldCareerView
              career={career}
              paused={inCareerSettingsOverlay || careerCreatorMode !== null}
              onSpendCash={(amount) => {
                if (careerRef.current.bankBalance < amount) return false;
                setCareer((prev) => adjustCareerBankBalance(prev, -amount));
                return true;
              }}
              onAddCash={(amount) => {
                setCareer((prev) => adjustCareerBankBalance(prev, amount));
              }}
              onOpenCareerSettings={() => setInCareerSettingsOverlay(true)}
              onLaunchStadiumMatch={() => {
                setInCareerSettingsOverlay(false);
                handleLaunchCareerMatch();
              }}
              onBackToMainMenu={() => {
                setInCareerSettingsOverlay(false);
                setInCareerHub(false);
              }}
            />
            {inCareerSettingsOverlay && (
              <CareerModeView
                career={career}
                backLabel="City"
                onEditPlayer={() => setCareerCreatorMode('edit')}
                onPlayMatch={() => {
                  setInCareerSettingsOverlay(false);
                  handleLaunchCareerMatch();
                }}
                onQuickSimMatch={() => {
                  const res = simulateCareerMatch(career);
                  setCareer(res.nextState);
                  engineRef.current?.playRewardChime();
                  return {
                    scoreline: res.scoreline,
                    playerGoals: res.playerGoals,
                    playerAssists: res.playerAssists,
                    won: res.won,
                  };
                }}
                onUnlockGrowthNode={(nodeId) => {
                  const res = unlockGrowthNode(career, nodeId);
                  if (!res) return null;
                  setCareer(res.nextState);
                  engineRef.current?.playRewardChime();
                  return { summary: res.summary };
                }}
                onRunDrill={(drillId) => {
                  const res = runCareerTrainingDrill(career, drillId);
                  if (!res) return null;
                  setCareer(res.nextState);
                  engineRef.current?.playRewardChime();
                  return { summary: res.summary, injuredNotice: res.injuredNotice };
                }}
                onLaunchPracticeDrill={(drill) => {
                  setInCareerSettingsOverlay(false);
                  handleLaunchCareerPractice(drill);
                }}
                onResolveDilemma={(choice) => {
                  const res = resolveCareerDilemma(career, choice);
                  if (!res) return null;
                  setCareer(res.nextState);
                  engineRef.current?.playRewardChime();
                  return { summary: res.summary };
                }}
                onSetTargetClub={(clubId) => {
                  setCareer((prev) => setTargetTransferClub(prev, clubId));
                }}
                onNegotiateOffer={(offerId, proposedWage, proposedRole: SquadRole, requestedClauseM) => {
                  const res = negotiateTransferOffer(
                    career,
                    offerId,
                    proposedWage,
                    proposedRole,
                    requestedClauseM,
                  );
                  setCareer(res.nextState);
                  if (res.accepted) {
                    engineRef.current?.playRewardChime();
                  }
                  return { accepted: res.accepted, message: res.message };
                }}
                onUpdateSettings={(patch) => {
                  setCareer((prev) => updateCareerSettings(prev, patch));
                }}
                onResetCareer={() => {
                  const fresh = resetCareerState();
                  setCareer(fresh);
                  setInCareerSettingsOverlay(false);
                  setInCareerHub(false);
                  setCareerCreatorMode('create');
                }}
                onBack={() => setInCareerSettingsOverlay(false)}
              />
            )}
          </>
        ) : inVsAttackLobby ? (
          <VsAttackLobbyView
            club={club}
            divisionState={divisionState}
            squadSource={vsAttackSquadSource}
            onChangeSquadSource={setVsAttackSquadSource}
            onBack={() => {
              setMenuDefaultSection('play');
              setInVsAttackLobby(false);
            }}
            onOpenClub={() => {
              setMenuDefaultSection('club');
              setInVsAttackLobby(false);
            }}
            onOpenPacks={() => {
              setMenuDefaultSection('packs');
              setInVsAttackLobby(false);
            }}
            onClaimWeeklyReward={(tier) => {
              const res = claimWeeklyMilestone(divisionState, tier);
              if (!res) return null;
              setDivisionState(res.nextState);
              setClub((prev) => {
                const nextClub: ClubState = {
                  ...prev,
                  gems: prev.gems + res.gemsEarned,
                  shards: prev.shards + res.shardsEarned,
                };
                saveClubState(nextClub);
                return nextClub;
              });
              engineRef.current?.playRewardChime();
              return { gemsEarned: res.gemsEarned, shardsEarned: res.shardsEarned };
            }}
            onSimulateSeasonReset={() => {
              const res = triggerSeasonalSoftReset(divisionState);
              setDivisionState(res.nextState);
              if (res.autoRewardGems > 0 || res.autoRewardShards > 0) {
                setClub((prev) => {
                  const nextClub: ClubState = {
                    ...prev,
                    gems: prev.gems + res.autoRewardGems,
                    shards: prev.shards + res.autoRewardShards,
                  };
                  saveClubState(nextClub);
                  return nextClub;
                });
              }
              engineRef.current?.playRewardChime();
              return res.seasonResetMessage;
            }}
            onStartVsAttackMatch={handleStartVsAttackFromLobby}
          />
        ) : (
          <MainMenu
            club={club}
            selectedStar={selectedStar}
            atmosphere={atmosphere}
            muted={muted}
            commentaryEnabled={commentaryEnabled}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={handleResetSettings}
            onSelectStar={handleSelectStar}
            onChangeAtmosphere={handleChangeAtmosphere}
            onToggleMute={handleToggleMute}
            onToggleCommentary={handleToggleCommentary}
            onStartMatch={handleStartMatch}
            onOpenDraft={handleOpenDraft}
            onBuyStoreBundle={handleBuyStoreBundle}
            onBuyStorePlayer={handleBuyStorePlayer}
            onBuySkillMove={handleBuySkillMove}
            onEquipSkillMove={handleEquipSkillMove}
            onPullPeleBox={handlePullPeleBox}
            onSellPlayerForShards={handleSellPlayerForShards}
            onBuyPlayerWithShards={handleBuyPlayerWithShards}
            onClaimLoginReward={handleClaimLoginReward}
            onPlayPackRevealAudio={handlePlayPackRevealAudio}
            onPlayPackLaserSweep={handlePlayPackLaserSweep}
            onPlayPackPyroBlast={handlePlayPackPyroBlast}
            onPlayPackWalkoutExplosion={handlePlayPackWalkoutExplosion}
            onAutoBuildClub={handleAutoBuildClub}
            onAutoBuildClub11={handleAutoBuildClub11}
            onAssignClubSlot={handleAssignClubSlot}
            onAssignClubSlot11={handleAssignClubSlot11}
            onDragMoveClub11={handleDragMoveClub11}
            onChangeFormation11={handleChangeFormation11}
            onChangeClubTeamSize={handleChangeClubTeamSize}
            onChangeTeamKit={handleChangeTeamKit}
            onRankUpPlayer={handleRankUpPlayer}
            onClaimLaLigaFree={handleClaimLaLigaFree}
            onClaimLaLigaMilestone={handleClaimLaLigaMilestone}
            onLaunchLaLigaSkill={handleLaunchLaLigaSkill}
            onLaunchLaLigaMatch={handleLaunchLaLigaMatch}
            onOpenFriendMatch={() => setShowFriendModal(true)}
            career={career}
            onOpenCareer={handleOpenCareer}
            divisionState={divisionState}
            onOpenVsAttackLobby={() => setInVsAttackLobby(true)}
            onOpenUpdates={() => setShowUpdateSplash(true)}
            defaultSection={menuDefaultSection}
            cloudUser={
              cloudUser
                ? {
                    uid: cloudUser.uid,
                    displayName: cloudUser.displayName,
                    email: cloudUser.email,
                    photoURL: cloudUser.photoURL,
                  }
                : null
            }
            cloudBusy={cloudBusy}
            cloudNotice={cloudNotice}
            lastSavedAtMs={autosaveMeta.lastCloudSyncAtMs || autosaveMeta.lastSavedAtMs}
            dailyBackupDates={autosaveMeta.dailyBackupDateKeys}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            onSaveNow={handleSaveNow}
            onExportBackup={handleExportSaveFile}
            onImportBackup={handleImportSaveFile}
          />
        )
      ) : (
        <MatchHUD
          hud={hud}
          touchEnabled={touchEnabled}
          playerRanks={club.playerRanks}
          defaultShowHints={settings.showControlsHint}
          lastMatchReward={lastMatchReward}
          lastMatchRankPoints={lastMatchRankPoints}
          lastSkillReward={lastSkillReward}
          lastVsAttackOutcome={lastVsAttackOutcome}
          homeTeamLabel={homeTeamLabel}
          onTogglePause={handleTogglePause}
          onSelectPracticeDrill={handleSelectPracticeDrill}
          onResetDrill={handleResetDrill}
          onRestartMatch={handleRestartMatch}
          onExitToMenu={handleExitToMenu}
          onJoystickMove={handleJoystickMove}
          onTouchAction={handleTouchAction}
          onSwitchStar={handleSwitchStar}
          onSkipReplay={handleSkipReplay}
          onSetReplaySpeed={handleSetReplaySpeed}
          onToggleReplayPause={handleToggleReplayPause}
          onRewindReplay={handleRewindReplay}
          onScrubReplay={handleScrubReplay}
          onSelectReplayAngle={handleSelectReplayAngle}
          onSkipWalkout={handleSkipWalkout}
          onMakeSubstitution={handleMakeSubstitution}
          onDismissSubPrompt={handleDismissSubPrompt}
        />
      )}

      {hud.mode === 'menu' && careerCreatorMode && (
        <PlayerCreatorModal
          career={career}
          mode={careerCreatorMode}
          onSave={handleSaveCareerPlayer}
          onClose={() => setCareerCreatorMode(null)}
        />
      )}

      {hud.mode === 'menu' && showFriendModal && mpClientRef.current && (
        <FriendMatchModal
          club={club}
          atmosphere={atmosphere}
          initialInviteCode={initialInviteCode}
          mpClient={mpClientRef.current}
          existingRoom={mpClientRef.current.currentRoom}
          existingSide={mpClientRef.current.mySide}
          onAtmosphereChange={handleChangeAtmosphere}
          onClose={() => {
            setShowFriendModal(false);
            setInitialInviteCode(null);
          }}
        />
      )}

      {/* Pre-Loading SL SPORTS "It's in the Game" Intro + Messi Loading Screen */}
      {showIntro && (
        <IntroSplashScreen
          initiallyMuted={false}
          onComplete={() => setShowIntro(false)}
        />
      )}
      <AnimatePresence>
        {!showIntro && isLoading && <LoadingScreen onComplete={handleLoadingComplete} />}
        {!showIntro && !isLoading && showUpdateSplash && hud.mode === 'menu' && (
          <UpdateSplashScreen
            onContinue={(target: UpdateShortcutAction) => {
              setShowUpdateSplash(false);
              if (target === 'laliga') {
                setMenuDefaultSection('laliga');
              } else if (target === 'club') {
                setMenuDefaultSection('club');
              } else if (target === '11v11') {
                const formId = club.formation11 ?? '4-3-3-attack';
                const lineup11 = ensureLineup11(club);
                handleStartMatch({
                  mode: 'kickoff',
                  cameraMode: settings.cameraMode,
                  atmosphere,
                  difficulty: settings.difficulty,
                  matchDurationSec: settings.matchDurationSec,
                  selectedStar,
                  practiceDrill: 'freeplay',
                  squadSource: settings.squadSource,
                  teamSize: 11,
                  homeFormation: formId,
                  clubOutfieldIds: getOutfieldSlotsInOrder(formId).map(
                    (s) => lineup11[s.key] || 'hojlund',
                  ),
                  clubGkId: lineup11.gk || club.activeLineup.goalkeeper,
                  eventType: 'standard',
                });
              } else {
                setMenuDefaultSection('play');
              }
            }}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
