import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Building2,
  Car,
  Dumbbell,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  Moon,
  Palette,
  Play,
  Settings,
  Shirt,
  ShoppingBag,
  SkipForward,
  Sofa,
  Sparkles,
  Sun,
  Sunset,
  Trees,
  Trophy,
  Waves,
  X,
} from 'lucide-react';
import {
  buildCareerPlayerProfile,
  CAREER_CLUBS,
  CareerState,
} from '../game/careerStore';
import {
  ActiveStoreType,
  FastTravelId,
  FocusedStoreItemHud,
  OpenWorldEngine,
  OpenWorldHudSnapshot,
} from '../game/OpenWorldEngine';
import {
  CAR_CATALOG,
  CarId,
  HOME_OBJECT_CATALOG,
  HomeObjectId,
  HOUSE_CATALOG,
  HouseId,
  loadOpenWorldState,
  OUTFIT_CATALOG,
  OutfitId,
  OpenWorldState,
  OpenWorldTimeOfDay,
  saveOpenWorldState,
} from '../game/openWorldStore';
import {
  ActiveDialoguePayload,
  buildCarInspectionPitch,
  StoryNpcId,
  StoryObjectiveHud,
} from '../game/openWorldStory';

interface OpenWorldCareerViewProps {
  career: CareerState;
  onSpendCash: (amount: number) => boolean;
  onAddCash: (amount: number) => void;
  onOpenCareerSettings: () => void;
  onLaunchStadiumMatch: () => void;
  onBackToMainMenu: () => void;
  paused?: boolean;
}

const INITIAL_STORY_OBJECTIVE: StoryObjectiveHud = {
  chapterLabel: 'Chapter 1',
  title: 'Fresh Off the Bus',
  objective: 'Talk to Agent Maya outside your loft',
  targetNpcId: 'maya',
  targetX: -29,
  targetZ: 27,
  completedArcs: 0,
};

const INITIAL_HUD: OpenWorldHudSnapshot = {
  zoneName: 'Palm Ave Loft',
  inCar: false,
  inBoat: false,
  boatName: null,
  nearBoatName: null,
  swimming: false,
  carName: 'Rosso 458 GT',
  speedKmh: 0,
  gear: 1,
  drifting: false,
  nearCarName: null,
  nearHouseId: null,
  nearHouseOwned: false,
  nearHouseName: null,
  nearHousePrice: 0,
  insideOwnedHouse: false,
  activeStore: 'none',
  focusedStoreItem: null,
  streetMode: 'none',
  streetUserScore: 0,
  streetRivalScore: 0,
  streetRivalName: 'Rico',
  streetRivalReward: 25000,
  streetBanner: null,
  cutscene: 'none',
  cutsceneTitle: '',
  cutsceneSubtitle: '',
  playerX: -32,
  playerZ: 32,
  playerYaw: Math.PI * 0.5,
  camYaw: Math.PI * 0.5,
  distanceToStadium: 122,
  blips: [],
  insideStadium: false,
  nearStadiumMatchArch: false,
  nearStadiumExit: false,
  activeDialogue: null,
  storyObjective: INITIAL_STORY_OBJECTIVE,
  nearNpcId: null,
  nearNpcName: null,
  nearNpcRole: null,
  inspectedCarId: null,
  trainingActive: false,
  trainingTitle: '',
  trainingOrder: '',
  trainingProgress: 0,
  trainingTarget: 3,
  activeSkillName: 'Rainbow Flick',
};

function fmtMoney(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

export const OpenWorldCareerView: React.FC<OpenWorldCareerViewProps> = ({
  career,
  onSpendCash,
  onAddCash,
  onOpenCareerSettings,
  onLaunchStadiumMatch,
  onBackToMainMenu,
  paused = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OpenWorldEngine | null>(null);
  const [worldState, setWorldState] = useState<OpenWorldState>(() => loadOpenWorldState());
  const worldStateRef = useRef(worldState);
  worldStateRef.current = worldState;

  const [hud, setHud] = useState<OpenWorldHudSnapshot>(INITIAL_HUD);
  const [drawer, setDrawer] = useState<ActiveStoreType | 'houses'>('none');
  const [showMap, setShowMap] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [engineKey, setEngineKey] = useState(0);
  const [dialogue, setDialogue] = useState<ActiveDialoguePayload | null>(null);
  const [inspectedCarId, setInspectedCarId] = useState<CarId | null>(null);

  // Touch thumbstick
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const callbacksRef = useRef({
    onSpendCash,
    onAddCash,
    onLaunchStadiumMatch,
    onBuyStoreItem: (_item: FocusedStoreItemHud) => {},
    onStoryReward: (
      _cashDelta: number,
      _repDelta: number,
      _npcId: StoryNpcId,
      _bondDelta: number,
      _advanceStory: boolean,
    ) => {},
    onTrainingReward: (_cash: number, _rep: number, _drillTitle: string) => {},
  });
  callbacksRef.current.onSpendCash = onSpendCash;
  callbacksRef.current.onAddCash = onAddCash;
  callbacksRef.current.onLaunchStadiumMatch = onLaunchStadiumMatch;

  const currentClub = CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic;
  const nextOpponent = CAREER_CLUBS[career.nextOpponentClubId] || CAREER_CLUBS.real_madrid;
  const playerProfile = useMemo(
    () => buildCareerPlayerProfile(career, currentClub),
    [career, currentClub],
  );

  useEffect(() => {
    setIsTouch(
      typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches),
    );
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Mount isolated 3D Open-World Engine with brief handoff delay so prior WebGL2 context releases cleanly
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setContextLost(false);
    let cancelled = false;
    let instance: OpenWorldEngine | null = null;

    const timer = window.setTimeout(() => {
      if (cancelled || !mountRef.current) return;
      try {
        instance = new OpenWorldEngine(mountRef.current, playerProfile, worldStateRef.current, {
          onHudUpdate: (snap) => setHud(snap),
          onEnterStore: (store) => {
            if (store !== 'none') setDrawer(store);
          },
          onBuyStoreItem: (item) => {
            callbacksRef.current.onBuyStoreItem(item);
          },
          onRequestStadiumMatch: () => {
            callbacksRef.current.onLaunchStadiumMatch();
          },
          onStreetGoalScored: (scorer, _rivalIdx, matchWon, rewardCash, repReward) => {
            if (rewardCash > 0) callbacksRef.current.onAddCash(rewardCash);
            setWorldState((prev) => {
              const next: OpenWorldState = {
                ...prev,
                streetGoals: prev.streetGoals + (scorer === 'user' ? 1 : 0),
                streetWins: prev.streetWins + (matchWon ? 1 : 0),
                streetStreak: matchWon ? prev.streetStreak + 1 : prev.streetStreak,
                streetRep: prev.streetRep + repReward,
              };
              saveOpenWorldState(next);
              return next;
            });
          },
          onIntroFinished: () => {
            setWorldState((prev) => {
              const next = { ...prev, seenIntroCutscene: true };
              saveOpenWorldState(next);
              return next;
            });
          },
          onContextLost: () => {
            setContextLost(true);
          },
          onDialogueChange: (payload) => {
            setDialogue(payload);
          },
          onInspectDealershipCar: (carId) => {
            setInspectedCarId(carId);
          },
          onStoryReward: (cashDelta, repDelta, npcId, bondDelta, advanceStory) => {
            callbacksRef.current.onStoryReward(cashDelta, repDelta, npcId, bondDelta, advanceStory);
          },
          onTrainingReward: (cash, rep, drillTitle) => {
            callbacksRef.current.onTrainingReward(cash, rep, drillTitle);
          },
        });
        engineRef.current = instance;
      } catch (err) {
        console.error('[OpenWorldCareerView] Failed to initialize world:', err);
        setContextLost(true);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (instance) {
        instance.dispose();
        instance = null;
      }
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineKey]);

  // Keep engine synced with open-world state & paused overlay
  useEffect(() => {
    engineRef.current?.syncState(worldState, playerProfile);
  }, [worldState, playerProfile]);

  useEffect(() => {
    engineRef.current?.setPaused(paused || showMap);
  }, [paused, showMap]);

  // Lazy-load heavy home furniture GLBs only when the player opens Casa Living showroom
  useEffect(() => {
    if (drawer === 'furniture') {
      engineRef.current?.ensureFurnitureLoaded();
    }
  }, [drawer]);

  const handleFastTravel = (dest: FastTravelId, label: string) => {
    setShowMap(false);
    setDrawer('none');
    engineRef.current?.teleportToLocation(dest);
    setToast(`Spawned at ${label}`);
  };

  const updateWorld = (fn: (prev: OpenWorldState) => OpenWorldState) => {
    setWorldState((prev) => {
      const next = fn(prev);
      saveOpenWorldState(next);
      return next;
    });
  };

  const closeDrawer = () => {
    setDrawer('none');
    engineRef.current?.closeStorePanel();
  };

  const handleBuyOrEquipHouse = (houseId: HouseId) => {
    const h = HOUSE_CATALOG.find((x) => x.id === houseId);
    if (!h) return;
    if (worldState.ownedHouses.includes(houseId)) {
      updateWorld((prev) => ({ ...prev, activeHouseId: houseId }));
      engineRef.current?.teleportToHouse(houseId);
      setDrawer('none');
      setToast(`Moved to ${h.name}`);
      return;
    }
    if (!onSpendCash(h.price)) {
      setToast(`Need ${fmtMoney(h.price)} for ${h.name}`);
      return;
    }
    updateWorld((prev) => ({
      ...prev,
      ownedHouses: [...prev.ownedHouses, houseId],
      activeHouseId: houseId,
    }));
    setDrawer('none');
    engineRef.current?.triggerHousePurchaseCutscene(houseId);
    setToast(`Purchased ${h.name}!`);
  };

  const handleBuyOrEquipCar = (carId: CarId) => {
    const c = CAR_CATALOG.find((x) => x.id === carId);
    if (!c) return;
    if (worldState.ownedCars.includes(carId)) {
      updateWorld((prev) => ({ ...prev, activeCarId: carId }));
      setToast(`Keys ready: ${c.name}`);
      return;
    }
    if (!onSpendCash(c.price)) {
      setToast(`Need ${fmtMoney(c.price)} for ${c.name}`);
      return;
    }
    updateWorld((prev) => ({
      ...prev,
      ownedCars: [...prev.ownedCars, carId],
      activeCarId: carId,
    }));
    setToast(`Bought ${c.name}! Delivered outside.`);
  };

  const handleBuyOrEquipOutfit = (outfitId: OutfitId) => {
    const o = OUTFIT_CATALOG.find((x) => x.id === outfitId);
    if (!o) return;
    if (worldState.ownedOutfits.includes(outfitId)) {
      updateWorld((prev) => ({ ...prev, activeOutfitId: outfitId }));
      setToast(`Equipped ${o.name}`);
      return;
    }
    if (!onSpendCash(o.price)) {
      setToast(`Need ${fmtMoney(o.price)} for ${o.name}`);
      return;
    }
    updateWorld((prev) => ({
      ...prev,
      ownedOutfits: [...prev.ownedOutfits, outfitId],
      activeOutfitId: outfitId,
    }));
    setToast(`Bought & equipped ${o.name}`);
  };

  const handleBuyHomeObject = (objId: HomeObjectId) => {
    const o = HOME_OBJECT_CATALOG.find((x) => x.id === objId);
    if (!o) return;
    if (worldState.ownedHomeObjects.includes(objId)) {
      setToast(`${o.name} is already placed in your home`);
      return;
    }
    if (!onSpendCash(o.price)) {
      setToast(`Need ${fmtMoney(o.price)} for ${o.name}`);
      return;
    }
    updateWorld((prev) => ({
      ...prev,
      ownedHomeObjects: [...prev.ownedHomeObjects, objId],
    }));
    setToast(`${o.name} delivered to your home!`);
  };

  const cycleTimeOfDay = (tod: OpenWorldTimeOfDay) => {
    updateWorld((prev) => ({ ...prev, timeOfDay: tod }));
  };

  callbacksRef.current.onBuyStoreItem = (item: FocusedStoreItemHud) => {
    if (item.kind === 'outfit') {
      handleBuyOrEquipOutfit(item.id as OutfitId);
    } else if (item.kind === 'furniture') {
      handleBuyHomeObject(item.id as HomeObjectId);
    } else if (item.kind === 'car') {
      handleBuyOrEquipCar(item.id as CarId);
    }
  };

  callbacksRef.current.onStoryReward = (cashDelta, repDelta, npcId, bondDelta, advanceStory) => {
    if (cashDelta > 0) callbacksRef.current.onAddCash(cashDelta);
    setWorldState((prev) => {
      const next: OpenWorldState = {
        ...prev,
        storyChapter: prev.storyChapter + (advanceStory ? 1 : 0),
        streetRep: prev.streetRep + Math.max(0, repDelta),
        npcBonds: {
          ...prev.npcBonds,
          [npcId]: Math.max(0, (prev.npcBonds[npcId] || 0) + bondDelta),
        },
      };
      saveOpenWorldState(next);
      return next;
    });
  };

  callbacksRef.current.onTrainingReward = (cash, rep, drillTitle) => {
    if (cash > 0) callbacksRef.current.onAddCash(cash);
    setWorldState((prev) => {
      const next: OpenWorldState = {
        ...prev,
        streetRep: prev.streetRep + rep,
        trainingDrillsCompleted: prev.trainingDrillsCompleted + 1,
      };
      saveOpenWorldState(next);
      return next;
    });
    setToast(`${drillTitle} complete! +${fmtMoney(cash)} · +${rep} Rep`);
  };

  // Joystick handlers
  const onJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
    const maxR = 38;
    const len = Math.hypot(dx, dy);
    const scale = len > maxR ? maxR / len : 1;
    const kx = dx * scale;
    const ky = dy * scale;
    setJoyKnob({ x: kx, y: ky });
    engineRef.current?.setTouchControls(kx / maxR, ky / maxR, false);
  };
  const onJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchControls(0, 0, false);
  };

  const showCutscene = hud.cutscene !== 'none';
  const activeDialogue = dialogue ?? hud.activeDialogue;
  const activeInspectedCar = inspectedCarId
    ? CAR_CATALOG.find((c) => c.id === inspectedCarId) || null
    : null;
  const showPitchControls =
    (hud.streetMode !== 'none' || hud.insideStadium) &&
    !hud.inCar &&
    !hud.inBoat &&
    !activeDialogue &&
    !activeInspectedCar &&
    drawer === 'none';
  const radarScale = 0.38; // px per meter (expanded Palm Bay grid)

  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-[#080d16] select-none text-white">
      {/* Full-viewport 3D Open-World Canvas */}
      <div ref={mountRef} className="w-full h-full" aria-label="Open World Career City Viewport" />

      {/* Friendly WebGL Recovery Overlay (prevents permanent black screen if mobile GPU resets) */}
      {contextLost && (
        <div className="fixed inset-0 z-50 bg-[#080d16] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm border border-white/15 bg-[#101826] p-6">
            <h2 className="text-lg font-bold tracking-wide text-white mb-2">Graphics Reset</h2>
            <p className="text-sm text-white/70 mb-5">
              Your device cleared the 3D view to free memory. Tap below to reload Palm Bay cleanly.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setEngineKey((k) => k + 1)}
                className="px-5 py-2.5 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
              >
                Reload City
              </button>
              <button
                type="button"
                onClick={onBackToMainMenu}
                className="px-4 py-2.5 text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinema Letterbox Bars during Cutscenes */}
      {showCutscene && (
        <>
          <div className="pointer-events-none absolute top-0 inset-x-0 h-[11%] bg-black z-30 flex items-end justify-center pb-3">
            <span className="text-[11px] font-semibold tracking-[0.28em] uppercase text-amber-300">
              {hud.cutsceneTitle}
            </span>
          </div>
          <div className="absolute bottom-0 inset-x-0 h-[13%] bg-black z-30 flex items-center justify-between px-6 sm:px-10">
            <span className="text-sm sm:text-base font-medium text-white/90">
              {hud.cutsceneSubtitle}
            </span>
            <button
              type="button"
              onClick={() => engineRef.current?.skipCutscene()}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-white/15 hover:bg-white/25 text-white border border-white/25 flex items-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Skip
            </button>
          </div>
        </>
      )}

      {/* Main Gameplay HUD (hidden during cutscenes) */}
      {!showCutscene && !paused && (
        <>
          {/* TOP LEFT: Clickable Circular Map Radar + Cash + Zone + Quick Spawn */}
          <div className="absolute top-4 left-4 z-20 flex items-start gap-3">
            <button
              type="button"
              onClick={() => setShowMap(true)}
              aria-label="Open Palm Bay City Map"
              title="Open City Map & Fast Travel"
              className="group w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-emerald-400/70 hover:border-amber-300 bg-[#070d16]/90 relative overflow-hidden shadow-xl shrink-0 cursor-pointer transition-colors"
            >
              {/* Road Grid Lines */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 112 112">
                <g transform="translate(56,56)">
                  {/* Expanded 7-Avenue Road Grid */}
                  <rect
                    x={(-90 - hud.playerX) * radarScale - 2.3}
                    y={(-118 - hud.playerZ) * radarScale}
                    width={4.6}
                    height={260 * radarScale}
                    fill="rgba(148,163,184,0.28)"
                  />
                  <rect
                    x={(10 - hud.playerX) * radarScale - 2.7}
                    y={(-108 - hud.playerZ) * radarScale}
                    width={5.4}
                    height={240 * radarScale}
                    fill="rgba(148,163,184,0.34)"
                  />
                  <rect
                    x={(92 - hud.playerX) * radarScale - 2.3}
                    y={(-118 - hud.playerZ) * radarScale}
                    width={4.6}
                    height={260 * radarScale}
                    fill="rgba(148,163,184,0.28)"
                  />
                  <rect
                    x={(-135 - hud.playerX) * radarScale}
                    y={(-82 - hud.playerZ) * radarScale - 2.5}
                    width={270 * radarScale}
                    height={5}
                    fill="rgba(148,163,184,0.28)"
                  />
                  <rect
                    x={(-135 - hud.playerX) * radarScale}
                    y={(-34 - hud.playerZ) * radarScale - 2.2}
                    width={270 * radarScale}
                    height={4.4}
                    fill="rgba(148,163,184,0.24)"
                  />
                  <rect
                    x={(-135 - hud.playerX) * radarScale}
                    y={(48 - hud.playerZ) * radarScale - 2.3}
                    width={270 * radarScale}
                    height={4.6}
                    fill="rgba(148,163,184,0.28)"
                  />
                  <rect
                    x={(-135 - hud.playerX) * radarScale}
                    y={(116 - hud.playerZ) * radarScale - 2.5}
                    width={270 * radarScale}
                    height={5}
                    fill="rgba(148,163,184,0.28)"
                  />
                  {/* Ocean & Central Park hints */}
                  <rect
                    x={(150 - hud.playerX) * radarScale}
                    y={-120}
                    width={160}
                    height={240}
                    fill="rgba(14,165,233,0.28)"
                  />
                  <rect
                    x={(-77 - hud.playerX) * radarScale}
                    y={(-79 - hud.playerZ) * radarScale}
                    width={54 * radarScale}
                    height={42 * radarScale}
                    rx={2}
                    fill="rgba(34,197,94,0.34)"
                  />
                  {hud.blips.map((b, i) => {
                    const bx = THREE_CLAMP((b.x - hud.playerX) * radarScale, -48, 48);
                    const bz = THREE_CLAMP((b.z - hud.playerZ) * radarScale, -48, 48);
                    return (
                      <circle
                        key={`${b.label}-${i}`}
                        cx={bx}
                        cy={bz}
                        r={
                          b.kind === 'stadium'
                            ? 5.0
                            : b.kind === 'park'
                            ? 4.2
                            : b.kind === 'court' || b.kind === 'duel'
                            ? 4.0
                            : b.kind === 'pier'
                            ? 3.4
                            : b.kind === 'boat'
                            ? 3.2
                            : 2.8
                        }
                        fill={b.color}
                      />
                    );
                  })}
                  {/* Player Heading Arrow */}
                  <polygon
                    points="0,-5 4,4 0,2 -4,4"
                    fill="#ffffff"
                    transform={`rotate(${((Math.PI - hud.playerYaw) * 180) / Math.PI})`}
                  />
                </g>
              </svg>
              <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/80 text-[9px] font-bold tracking-widest uppercase text-amber-300 group-hover:bg-amber-300 group-hover:text-slate-950 transition-colors">
                MAP
              </span>
            </button>

            <div className="pt-0.5 flex flex-col gap-1">
              <div className="pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                <div className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-emerald-300 leading-tight">
                  {fmtMoney(career.bankBalance)}
                </div>
                <div className="text-xs font-medium text-white/90 flex items-center gap-1.5">
                  <span>{hud.zoneName}</span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="text-amber-300 tabular-nums">Stadium {hud.distanceToStadium}m</span>
                </div>
                <div className="text-[11px] text-white/75">
                  Next: vs {nextOpponent.short} · Rep {worldState.streetRep}
                </div>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <button
                  type="button"
                  onClick={() => handleFastTravel('home', 'Home')}
                  className="px-2.5 py-1 rounded-md bg-[#070d16]/90 hover:bg-emerald-400 hover:text-slate-950 border border-white/20 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Home className="w-3 h-3 text-emerald-300" />
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => handleFastTravel('stadium', 'Legends Arena')}
                  className="px-2.5 py-1 rounded-md bg-[#070d16]/90 hover:bg-amber-400 hover:text-slate-950 border border-white/20 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3 h-3 text-amber-300" />
                  Stadium
                </button>
              </div>
              {hud.storyObjective && (
                <div className="mt-1 max-w-[240px] px-2.5 py-1.5 rounded-lg bg-[#070d16]/88 border-l-2 border-emerald-400 shadow-lg pointer-events-none">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <span>{hud.storyObjective.chapterLabel}</span>
                    {hud.storyObjective.completedArcs > 0 && (
                      <span className="text-amber-300">· Arc {hud.storyObjective.completedArcs}</span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-white/90 leading-snug">
                    {hud.storyObjective.objective}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* TOP RIGHT: Time Switch + Settings/Career Button + Menu */}
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
            <div className="hidden sm:flex items-center bg-[#070d16]/85 border border-white/15 rounded-lg p-0.5">
              {(
                [
                  { id: 'golden', icon: Sunset, label: 'Sunset' },
                  { id: 'day', icon: Sun, label: 'Day' },
                  { id: 'night', icon: Moon, label: 'Night' },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = worldState.timeOfDay === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => cycleTimeOfDay(t.id)}
                    title={t.label}
                    className={`p-2 rounded-md cursor-pointer transition-colors ${
                      active ? 'bg-amber-400 text-slate-950' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenCareerSettings}
              className="h-10 px-4 rounded-lg bg-[#070d16]/90 hover:bg-[#112233] border border-emerald-400/50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-lg"
            >
              <Settings className="w-4 h-4 text-emerald-300" />
              <span>Settings & Career</span>
            </button>

            <button
              type="button"
              onClick={onBackToMainMenu}
              title="Back to Main Menu"
              className="h-10 w-10 rounded-lg bg-[#070d16]/85 hover:bg-white/15 border border-white/15 text-white/85 flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* INSIDE STADIUM LIVE TRAINING BANNER */}
          {hud.insideStadium && hud.trainingActive && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[90vw]">
              <div className="px-4 py-1.5 rounded-lg bg-[#070d16]/92 border border-amber-400/55 flex items-center gap-2.5 text-xs font-bold tracking-wide text-amber-300 shadow-lg">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>{hud.trainingTitle}</span>
                <span className="text-white/35">·</span>
                <span className="text-emerald-300 tabular-nums">
                  {hud.trainingProgress}/{hud.trainingTarget}
                </span>
              </div>
              <div className="mt-1 px-3 py-1 rounded bg-[#070d16]/85 text-[11px] font-medium text-white/90 text-center">
                Coach Carlos: “{hud.trainingOrder}”
              </div>
            </div>
          )}

          {/* INSIDE STADIUM FREE-ROAM BADGE */}
          {hud.insideStadium && !hud.trainingActive && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
              <div className="px-4 py-1.5 rounded-lg bg-[#070d16]/90 border border-emerald-400/50 flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-emerald-300">
                <span>Legends Arena Pitch</span>
                <span className="text-white/35">·</span>
                <span className="text-white/80">Free Roam & Training</span>
              </div>
            </div>
          )}

          {/* STREET PRACTICE CAGE BADGE */}
          {!hud.insideStadium && hud.streetMode === 'practice' && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
              <div className="px-4 py-1.5 rounded-lg bg-[#070d16]/90 border border-emerald-400/50 flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-emerald-300">
                <span>Palm Practice Cage</span>
                <span className="text-white/35">·</span>
                <span className="text-white/80">Both Goals Open</span>
              </div>
            </div>
          )}

          {/* STREET 1v1 SCOREBOARD */}
          {hud.streetMode === 'duel' && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
              <div className="px-5 py-2 rounded-lg bg-[#070d16]/90 border border-amber-400/40 flex items-center gap-4 text-sm font-bold tabular-nums">
                <span className="text-emerald-300">YOU {hud.streetUserScore}</span>
                <span className="text-white/30">—</span>
                <span className="text-rose-300">{hud.streetRivalScore} {hud.streetRivalName.toUpperCase()}</span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-amber-200 drop-shadow">
                First to 3 · Winner takes {fmtMoney(hud.streetRivalReward)}
              </div>
            </div>
          )}

          {/* STREET BANNER / TOAST */}
          {(hud.streetBanner || toast) && (
            <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-20 px-5 py-2 rounded-lg bg-[#070d16]/92 border border-white/20 text-xs sm:text-sm font-semibold tracking-wide text-amber-300 shadow-xl max-w-[90vw] text-center">
              {toast || hud.streetBanner}
            </div>
          )}

          {/* NPC TALKING DIALOGUE CARD */}
          {activeDialogue && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(680px,94vw)] rounded-xl bg-[#070d16]/96 border border-white/20 shadow-2xl overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: activeDialogue.accentHex }} />
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base font-bold text-white">
                        {activeDialogue.npcName}
                      </span>
                      <span className="text-[11px] font-medium text-white/60">
                        {activeDialogue.npcRole}
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 mt-0.5">
                      {activeDialogue.chapterLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.closeDialogue()}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Close dialogue"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="mt-3 text-sm text-white/92 leading-relaxed">
                  “{activeDialogue.text}”
                </p>

                <div className="mt-4 flex flex-col sm:flex-row flex-wrap gap-2">
                  {activeDialogue.choices.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const res = engineRef.current?.chooseDialogueOption(c.id);
                        if (res?.reply) setToast(`${activeDialogue.npcName}: “${res.reply}”`);
                      }}
                      className={`flex-1 min-w-[170px] px-3.5 py-2.5 rounded-lg text-left text-xs font-semibold cursor-pointer transition-colors border ${
                        c.tone === 'confident'
                          ? 'bg-emerald-500/18 hover:bg-emerald-400 hover:text-slate-950 border-emerald-400/45 text-emerald-100'
                          : c.tone === 'hustler'
                          ? 'bg-amber-500/18 hover:bg-amber-400 hover:text-slate-950 border-amber-400/45 text-amber-100'
                          : 'bg-white/8 hover:bg-white/20 border-white/20 text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* APEX MOTORS CLICK-TO-INSPECT CAR CARD */}
          {activeInspectedCar && !activeDialogue && (() => {
            const owned = worldState.ownedCars.includes(activeInspectedCar.id);
            const active = worldState.activeCarId === activeInspectedCar.id;
            const pitch = buildCarInspectionPitch(activeInspectedCar, owned);
            return (
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(600px,94vw)] rounded-xl bg-[#070d16]/96 border border-amber-400/55 shadow-2xl overflow-hidden">
                <div className="h-1 w-full bg-amber-400" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: activeInspectedCar.paintHex }}
                        />
                        <h3 className="text-base font-bold text-white">{pitch.title}</h3>
                        <span className="text-[11px] font-medium text-amber-300">
                          {activeInspectedCar.brand}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/60 mt-0.5">{pitch.quirk}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.closeInspectedCar()}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      aria-label="Close car inspection"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="mt-3 text-xs sm:text-sm text-white/90 leading-relaxed">
                    Marcus Vance: “{pitch.bossNote}”
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-amber-200">{pitch.question}</p>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-white/5 rounded-lg p-2 border border-white/10">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55">Top Speed</div>
                      <div className="text-sm font-bold text-white tabular-nums">
                        {Math.round(activeInspectedCar.topSpeedMps * 3.6)} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55">Acceleration</div>
                      <div className="text-sm font-bold text-emerald-300 tabular-nums">
                        {Math.round(activeInspectedCar.accel)}/24
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55">Price</div>
                      <div className="text-sm font-bold text-amber-300 tabular-nums">
                        {owned ? 'OWNED' : fmtMoney(activeInspectedCar.price)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.closeInspectedCar()}
                      className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                    >
                      Not Now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleBuyOrEquipCar(activeInspectedCar.id);
                        engineRef.current?.closeInspectedCar();
                      }}
                      className={`px-5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        owned
                          ? active
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                            : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}
                    >
                      {owned ? (active ? 'Active Keys' : 'Take the Keys') : `Buy for ${fmtMoney(activeInspectedCar.price)}`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* BOTTOM CENTER: Zero-clutter contextual prompts & walk-in 3D store inspect-to-buy */}
          {drawer === 'none' && !activeDialogue && !activeInspectedCar && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[92vw]">
              {hud.focusedStoreItem && !hud.inCar && !hud.inBoat && (
                <div className="px-4 py-2.5 rounded-xl bg-[#070d16]/94 border border-amber-400/55 shadow-2xl flex items-center gap-3">
                  <ShoppingBag className="w-5 h-5 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
                      {hud.focusedStoreItem.name}
                    </div>
                    <div className="text-[11px] text-white/70 leading-tight truncate">
                      {hud.focusedStoreItem.subtitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerInteract()}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      hud.focusedStoreItem.equipped
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : hud.focusedStoreItem.owned
                        ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    {hud.focusedStoreItem.equipped
                      ? hud.focusedStoreItem.kind === 'furniture'
                        ? 'Placed ✓'
                        : 'Equipped ✓'
                      : hud.focusedStoreItem.owned
                      ? hud.focusedStoreItem.kind === 'car'
                        ? 'Drive [E]'
                        : 'Wear [E]'
                      : `Buy ${fmtMoney(hud.focusedStoreItem.price)} [E]`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawer(hud.focusedStoreItem!.store)}
                    className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white/85 cursor-pointer whitespace-nowrap"
                  >
                    All
                  </button>
                </div>
              )}

              {hud.nearBoatName && !hud.inBoat && !hud.inCar && !hud.focusedStoreItem && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg whitespace-nowrap"
                >
                  <Anchor className="w-4 h-4" />
                  Board {hud.nearBoatName} [E]
                </button>
              )}

              {hud.nearCarName && !hud.inCar && !hud.inBoat && !hud.focusedStoreItem && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg whitespace-nowrap"
                >
                  <Car className="w-4 h-4" />
                  Drive {hud.nearCarName} [E]
                </button>
              )}

              {hud.nearHouseId && !hud.nearHouseOwned && !hud.inCar && !hud.inBoat && !hud.focusedStoreItem && (
                <button
                  type="button"
                  onClick={() => handleBuyOrEquipHouse(hud.nearHouseId!)}
                  className="px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg whitespace-nowrap"
                >
                  <Building2 className="w-4 h-4" />
                  Buy {hud.nearHouseName} · {fmtMoney(hud.nearHousePrice)}
                </button>
              )}

              {hud.insideOwnedHouse && !hud.inCar && !hud.inBoat && !hud.focusedStoreItem && (
                <>
                  <button
                    type="button"
                    onClick={() => setDrawer('wardrobe')}
                    className="px-4 py-2 rounded-lg bg-[#070d16]/90 border border-white/20 hover:border-rose-400 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shirt className="w-4 h-4 text-rose-400" />
                    Wardrobe
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawer('furniture')}
                    className="px-4 py-2 rounded-lg bg-[#070d16]/90 border border-white/20 hover:border-sky-400 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sofa className="w-4 h-4 text-sky-400" />
                    Home Decor
                  </button>
                </>
              )}

              {hud.nearNpcId && !hud.inCar && !hud.inBoat && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.talkToNpc(hud.nearNpcId!)}
                  className="px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Talk to {hud.nearNpcName} [E]
                </button>
              )}

              {hud.insideStadium && !hud.inCar && !hud.inBoat && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startTrainingDrill()}
                    className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
                  >
                    <Dumbbell className="w-3.5 h-3.5" />
                    {hud.trainingActive ? 'Next Drill' : 'Team Training'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.requestStadiumMatchFromInside()}
                    className="px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Kickoff Match
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.exitStadiumInterior()}
                    className="px-3.5 py-2 rounded-lg bg-[#070d16]/90 border border-white/25 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Exit Arena
                  </button>
                </>
              )}

              {hud.streetMode !== 'none' && !hud.insideStadium && !hud.inCar && !hud.inBoat && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.leaveStreetCourt()}
                  className="px-3.5 py-2 rounded-lg bg-[#070d16]/90 border border-white/25 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Leave Court
                </button>
              )}

              {hud.swimming && !hud.inBoat && !hud.inCar && !hud.nearBoatName && (
                <div className="px-3.5 py-1.5 rounded-lg bg-[#070d16]/85 border border-cyan-400/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1.5 whitespace-nowrap">
                  <Waves className="w-3.5 h-3.5 text-cyan-300" />
                  Swimming · Shift Faster · Approach any boat to board
                </div>
              )}

              {!hud.inCar &&
                !hud.inBoat &&
                !hud.swimming &&
                !hud.focusedStoreItem &&
                !hud.nearBoatName &&
                !hud.nearNpcId &&
                !hud.insideStadium &&
                hud.streetMode === 'none' &&
                !hud.nearCarName && (
                  <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#070d16]/82 border border-white/15 text-[11px] text-white/80 whitespace-nowrap">
                    <span>WASD Move</span>
                    <span className="text-white/30">·</span>
                    <span>Drag Look</span>
                    <span className="text-white/30">·</span>
                    <span>Shift Sprint</span>
                    <span className="text-white/30">·</span>
                    <button
                      type="button"
                      onClick={() => setDrawer('houses')}
                      className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      Homes
                    </button>
                    <span className="text-white/30">·</span>
                    <button
                      type="button"
                      onClick={() => setDrawer('cars')}
                      className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
                    >
                      Garage
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* FC MOBILE-STYLE RIGHT-SIDE ACTION PAD (Street Courts + Legends Arena Pitch) */}
          {showPitchControls && (
            <div className="absolute bottom-5 right-5 z-20 flex flex-col items-end gap-2 select-none">
              <div className="relative w-48 h-44">
                {/* SKILL [Q] */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerSkillMove()}
                  title={hud.activeSkillName}
                  className="absolute top-0 right-1 w-16 h-16 rounded-full bg-amber-400/92 hover:bg-amber-300 active:scale-95 text-slate-950 border-2 border-amber-100/80 shadow-xl flex flex-col items-center justify-center cursor-pointer transition-transform"
                >
                  <Sparkles className="w-4 h-4 mb-0.5" />
                  <span className="text-[10px] font-black leading-none tracking-wide">SKILL</span>
                  <span className="text-[8px] font-bold opacity-80 mt-0.5 leading-none max-w-[54px] truncate">
                    [Q]
                  </span>
                </button>

                {/* THROUGH [C] */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerThroughBall()}
                  className="absolute top-4 left-6 w-14 h-14 rounded-full bg-sky-400/92 hover:bg-sky-300 active:scale-95 text-slate-950 border-2 border-sky-100/80 shadow-xl flex flex-col items-center justify-center cursor-pointer transition-transform"
                >
                  <span className="text-[9px] font-black leading-none tracking-wide">THRU</span>
                  <span className="text-[8px] font-bold opacity-75 mt-0.5 leading-none">[C]</span>
                </button>

                {/* PASS [X] */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerPass()}
                  className="absolute bottom-2 left-0 w-16 h-16 rounded-full bg-emerald-500/92 hover:bg-emerald-400 active:scale-95 text-slate-950 border-2 border-emerald-100/80 shadow-xl flex flex-col items-center justify-center cursor-pointer transition-transform"
                >
                  <span className="text-[11px] font-black leading-none tracking-wide">PASS</span>
                  <span className="text-[8px] font-bold opacity-80 mt-0.5 leading-none">[X]</span>
                </button>

                {/* TACKLE [Space] */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerTackle()}
                  className="absolute bottom-0 left-[72px] w-11 h-11 rounded-full bg-[#0b1322]/92 hover:bg-rose-500 active:scale-95 text-white border border-white/40 shadow-lg flex flex-col items-center justify-center cursor-pointer transition-colors"
                >
                  <span className="text-[8px] font-bold leading-none">TKL</span>
                  <span className="text-[7px] opacity-70 mt-0.5 leading-none">SPC</span>
                </button>

                {/* SHOOT [F] — primary large trigger */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerShoot(0.95)}
                  className="absolute bottom-1 right-0 w-[76px] h-[76px] rounded-full bg-rose-500 hover:bg-rose-400 active:scale-95 text-white border-2 border-white/85 shadow-2xl flex flex-col items-center justify-center cursor-pointer transition-transform"
                >
                  <span className="text-xs font-black tracking-wider leading-none">SHOOT</span>
                  <span className="text-[9px] font-bold opacity-85 mt-1 leading-none">[F]</span>
                </button>
              </div>
              <div className="text-[10px] font-semibold text-white/80 bg-[#070d16]/82 px-2.5 py-0.5 rounded border border-white/15 pointer-events-none">
                Skill: <span className="text-amber-300">{hud.activeSkillName}</span> · Aim w/ Camera
              </div>
            </div>
          )}

          {/* DRIVING HUD: Sleek Vice-City Digital Speedometer */}
          {hud.inCar && (
            <div className="absolute bottom-5 right-5 z-20 flex flex-col items-end gap-2">
              <div className="px-4 py-2.5 rounded-xl bg-[#070d16]/88 border border-white/20 text-right min-w-[132px]">
                <div className="text-3xl font-bold tabular-nums leading-none text-white">
                  {hud.speedKmh}
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-[10px] font-semibold uppercase tracking-wider text-white/65">
                  <span>{hud.drifting ? 'DRIFT' : `GEAR ${hud.gear}`}</span>
                  <span className="text-amber-300">KM/H</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="px-3.5 py-1.5 rounded-lg bg-[#070d16]/90 border border-white/20 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Exit {hud.carName} [E]
              </button>
            </div>
          )}

          {/* BOATING HUD: Marine Speedometer */}
          {hud.inBoat && (
            <div className="absolute bottom-5 right-5 z-20 flex flex-col items-end gap-2">
              <div className="px-4 py-2.5 rounded-xl bg-[#070d16]/88 border border-cyan-400/35 text-right min-w-[138px]">
                <div className="text-3xl font-bold tabular-nums leading-none text-cyan-200">
                  {Math.round(hud.speedKmh * 0.54)}
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  <span>{hud.boatName || 'BOAT'}</span>
                  <span className="text-cyan-300">KTS</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="px-3.5 py-1.5 rounded-lg bg-[#070d16]/90 border border-cyan-400/30 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Exit {hud.boatName} [E]
              </button>
            </div>
          )}

          {/* Mobile Thumb Joystick */}
          {isTouch && drawer === 'none' && (
            <div
              onPointerDown={onJoyStart}
              onPointerMove={onJoyMove}
              onPointerUp={onJoyEnd}
              onPointerCancel={onJoyEnd}
              className="absolute bottom-6 left-6 z-20 w-28 h-28 rounded-full bg-white/10 border border-white/25 flex items-center justify-center touch-none"
            >
              <div
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                className="w-12 h-12 rounded-full bg-white/40 border border-white/70 pointer-events-none"
              />
            </div>
          )}
        </>
      )}

      {/* SLEEK BOTTOM STORE / REAL ESTATE / WARDROBE DRAWER */}
      {drawer !== 'none' && !showCutscene && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(960px,95vw)] z-30 rounded-2xl bg-[#070d16]/95 border border-white/20 p-4 sm:p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              {drawer === 'houses' && <Home className="w-5 h-5 text-emerald-300" />}
              {drawer === 'cars' && <Car className="w-5 h-5 text-amber-300" />}
              {(drawer === 'drip' || drawer === 'wardrobe') && <Palette className="w-5 h-5 text-rose-400" />}
              {drawer === 'furniture' && <Sofa className="w-5 h-5 text-sky-400" />}
              <h2 className="text-base font-bold text-white">
                {drawer === 'houses'
                  ? 'Palm Bay Real Estate'
                  : drawer === 'cars'
                  ? 'Apex Motors Dealership'
                  : drawer === 'furniture'
                  ? 'Casa Living Showroom'
                  : 'Atelier Drip Store'}
              </h2>
              <span className="text-xs text-emerald-300 font-semibold tabular-nums">
                {fmtMoney(career.bankBalance)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1 bg-white/5 rounded-lg p-0.5 text-xs">
                {(['houses', 'cars', 'drip', 'furniture'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDrawer(tab)}
                    className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                      drawer === tab || (tab === 'drip' && drawer === 'wardrobe')
                        ? 'bg-white text-slate-950 font-semibold'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {tab === 'drip' ? 'Outfits' : tab === 'furniture' ? 'Home' : tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 max-h-[42vh] overflow-y-auto pr-1">
            {drawer === 'houses' &&
              HOUSE_CATALOG.map((h) => {
                const owned = worldState.ownedHouses.includes(h.id);
                const active = worldState.activeHouseId === h.id;
                return (
                  <div key={h.id} className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-white">{h.name}</div>
                      <div className="text-[11px] text-white/60 mt-0.5">
                        {h.neighborhood} · {h.bedrooms} BR · {h.garageSlots}-Car Garage
                      </div>
                      <p className="text-xs text-white/75 mt-2">{h.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyOrEquipHouse(h.id)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        owned
                          ? active
                            ? 'bg-white/15 text-white'
                            : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {owned ? (active ? 'Spawn Here' : 'Move & Spawn Here') : `Buy ${fmtMoney(h.price)}`}
                    </button>
                  </div>
                );
              })}

            {drawer === 'cars' &&
              CAR_CATALOG.map((c) => {
                const owned = worldState.ownedCars.includes(c.id);
                const active = worldState.activeCarId === c.id;
                return (
                  <div key={c.id} className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-white">{c.name}</span>
                        <span
                          className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: c.paintHex }}
                        />
                      </div>
                      <div className="text-[11px] text-white/60 mt-0.5">
                        {c.brand} · Top {Math.round(c.topSpeedMps * 3.6)} km/h
                      </div>
                      <p className="text-xs text-white/75 mt-2">{c.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyOrEquipCar(c.id)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        owned
                          ? active
                            ? 'bg-white/15 text-white'
                            : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {owned ? (active ? 'Active Vehicle' : 'Drive This Car') : `Buy ${fmtMoney(c.price)}`}
                    </button>
                  </div>
                );
              })}

            {(drawer === 'drip' || drawer === 'wardrobe') &&
              OUTFIT_CATALOG.map((o) => {
                const owned = worldState.ownedOutfits.includes(o.id);
                const active = worldState.activeOutfitId === o.id;
                return (
                  <div key={o.id} className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-lg border border-white/25 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${o.jerseyPrimary} 50%, ${o.jerseySecondary} 50%)`,
                        }}
                      />
                      <div>
                        <div className="font-semibold text-sm text-white">{o.name}</div>
                        <div className="text-[11px] text-white/60">{o.styleTag}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyOrEquipOutfit(o.id)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        owned
                          ? active
                            ? 'bg-white/15 text-white'
                            : 'bg-rose-400 text-slate-950 hover:bg-rose-300'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {owned ? (active ? 'Equipped' : 'Wear Outfit') : `Buy ${fmtMoney(o.price)}`}
                    </button>
                  </div>
                );
              })}

            {drawer === 'furniture' &&
              HOME_OBJECT_CATALOG.map((item) => {
                const owned = worldState.ownedHomeObjects.includes(item.id);
                return (
                  <div key={item.id} className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-white">{item.name}</div>
                      <div className="text-[11px] text-white/60 mt-0.5">{item.category}</div>
                      <p className="text-xs text-white/75 mt-2">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyHomeObject(item.id)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        owned
                          ? 'bg-white/15 text-emerald-300'
                          : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                      }`}
                    >
                      {owned ? 'Placed in Home' : `Buy ${fmtMoney(item.price)}`}
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}
      {/* INTERACTIVE PALM BAY WORLD MAP & FAST-TRAVEL SPAWN OVERLAY */}
      {showMap && !showCutscene && (
        <div className="fixed inset-0 z-40 bg-[#050b14]/94 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-4xl rounded-2xl bg-[#0b1322] border border-white/20 shadow-2xl overflow-hidden flex flex-col md:flex-row">
            {/* Interactive City Map Canvas */}
            <div className="relative flex-1 bg-[#0e6478] min-h-[340px] md:min-h-[460px]">
              <svg className="w-full h-full block" viewBox="-195 -195 450 385" preserveAspectRatio="xMidYMid meet">
                {/* Deep Ocean backdrop */}
                <rect x="-195" y="-195" width="450" height="385" fill="#0d5b6e" />
                {/* Island Landmass */}
                <rect x="-195" y="-195" width="335" height="385" fill="#173324" />
                {/* Beach Sand */}
                <rect x="132" y="-195" width="22" height="385" fill="#cbb282" />
                {/* Wooden Boardwalk */}
                <rect x="124" y="-140" width="4.5" height="295" fill="#7c5b3b" />
                {/* Marina Pier + Ferris Wheel */}
                <rect x="133" y="41.5" width="82" height="13" rx="1.5" fill="#8b6541" stroke="#4e3620" strokeWidth="1.2" />
                <g onClick={() => handleFastTravel('pier', 'Marina Pier')} className="cursor-pointer">
                  <circle cx="200" cy="48" r="10.5" fill="#38bdf8" fillOpacity="0.88" stroke="#f8fafc" strokeWidth="1.8" />
                  <circle cx="200" cy="48" r="4" fill="#fbbf24" />
                  <text x="200" y="68" textAnchor="middle" fill="#e0f2fe" fontSize="8.5" fontWeight="700">
                    PIER
                  </text>
                </g>

                {/* 7-Avenue City Road Grid */}
                {/* North-South */}
                <rect x="-96" y="-118" width="12" height="260" fill="#2c3647" />
                <rect x="3" y="-108" width="14" height="240" fill="#2f3a4d" />
                <rect x="86" y="-118" width="12" height="260" fill="#2c3647" />
                {/* East-West */}
                <rect x="-135" y="-88.5" width="270" height="13" fill="#2c3647" />
                <rect x="-135" y="-39.75" width="270" height="11.5" fill="#2c3647" />
                <rect x="-135" y="42" width="270" height="12" fill="#2f3a4d" />
                <rect x="-135" y="109.5" width="270" height="13" fill="#2c3647" />

                {/* Central Park (Open Lawn, Oaks & Fountain) */}
                <g onClick={() => handleFastTravel('park', 'Central Park')} className="cursor-pointer">
                  <rect x="-77" y="-79" width="54" height="42" rx="4" fill="#1e6f43" stroke="#4ade80" strokeWidth="2" />
                  <circle cx="-50" cy="-58" r="6" fill="#38bdf8" fillOpacity="0.8" />
                  <text x="-50" y="-44" textAnchor="middle" fill="#dcfce7" fontSize="6.4" fontWeight="800">
                    PARK
                  </text>
                </g>

                {/* Drivable Boats & Yachts */}
                <g onClick={() => handleFastTravel('boats', 'Marina Boats')} className="cursor-pointer">
                  <circle cx="176" cy="34" r="9.5" fill="#06b6d4" fillOpacity="0.9" stroke="#f8fafc" strokeWidth="1.8" />
                  <text x="176" y="18" textAnchor="middle" fill="#cffafe" fontSize="7.4" fontWeight="800">
                    BOATS
                  </text>
                  <circle cx="196" cy="18" r="4.5" fill="#f8fafc" />
                  <circle cx="204" cy="74" r="4.5" fill="#38bdf8" />
                </g>

                {/* Monumental Legends Arena Stadium */}
                <g onClick={() => handleFastTravel('stadium', 'Legends Arena')} className="cursor-pointer">
                  <circle cx="0" cy="-142" r="43" fill="#1e293b" stroke="#1df59c" strokeWidth="3.2" />
                  <ellipse cx="0" cy="-142" rx="23" ry="17" fill="#15803d" />
                  <text x="0" y="-139" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">
                    STADIUM
                  </text>
                  <circle cx="0" cy="-86" r="7.5" fill="#1df59c" stroke="#070d16" strokeWidth="2" />
                </g>

                {/* Palm Practice Cage (Solo, no NPC) */}
                <g onClick={() => handleFastTravel('practice', 'Practice Cage')} className="cursor-pointer">
                  <rect x="-33.5" y="-16.5" width="27" height="41" rx="2.5" fill="#16503a" stroke="#34d399" strokeWidth="2.4" />
                  <text x="-20" y="2" textAnchor="middle" fill="#a7f3d0" fontSize="6.8" fontWeight="800">
                    PRACTICE
                  </text>
                  <text x="-20" y="10" textAnchor="middle" fill="#ecfdf5" fontSize="5.4" fontWeight="600">
                    SOLO
                  </text>
                </g>

                {/* Sunset 1v1 Arena (Active Rival + Prize Ring) */}
                <g onClick={() => handleFastTravel('duel', 'Sunset 1v1 Arena')} className="cursor-pointer">
                  <rect x="39" y="-1.5" width="26" height="39" rx="2.5" fill="#462848" stroke="#fbbf24" strokeWidth="2.4" />
                  <text x="52" y="16" textAnchor="middle" fill="#fde68a" fontSize="7.4" fontWeight="800">
                    1v1
                  </text>
                  <text x="52" y="24" textAnchor="middle" fill="#fbcfe8" fontSize="5.2" fontWeight="600">
                    ARENA
                  </text>
                </g>

                {/* Houses */}
                {HOUSE_CATALOG.map((h) => {
                  const owned = worldState.ownedHouses.includes(h.id);
                  return (
                    <g
                      key={h.id}
                      onClick={() => {
                        if (owned) {
                          updateWorld((prev) => ({ ...prev, activeHouseId: h.id }));
                          engineRef.current?.teleportToHouse(h.id);
                          setShowMap(false);
                          setToast(`Spawned at ${h.name}`);
                        } else {
                          setShowMap(false);
                          setDrawer('houses');
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={h.pos.x}
                        cy={h.pos.z}
                        r="8.5"
                        fill={owned ? '#22c55e' : '#fbbf24'}
                        fillOpacity="0.92"
                        stroke="#070d16"
                        strokeWidth="2.2"
                      />
                      <text x={h.pos.x} y={h.pos.z + 18} textAnchor="middle" fill="#f8fafc" fontSize="7.2" fontWeight="700">
                        {owned ? 'HOME' : h.name.split(' ')[0].toUpperCase()}
                      </text>
                    </g>
                  );
                })}

                {/* Walk-In 3D Store District */}
                <g onClick={() => handleFastTravel('drip', 'Atelier Drip')} className="cursor-pointer">
                  <circle cx="34" cy="26" r="6.2" fill="#f43f5e" stroke="#070d16" strokeWidth="1.8" />
                  <text x="34" y="39" textAnchor="middle" fill="#fecdd3" fontSize="6.4" fontWeight="700">DRIP</text>
                </g>
                <g onClick={() => handleFastTravel('furniture', 'Casa Living')} className="cursor-pointer">
                  <circle cx="34" cy="4" r="6.2" fill="#38bdf8" stroke="#070d16" strokeWidth="1.8" />
                  <text x="34" y="16.5" textAnchor="middle" fill="#bae6fd" fontSize="6.1" fontWeight="700">DECOR</text>
                </g>
                <g onClick={() => handleFastTravel('cars', 'Apex Motors')} className="cursor-pointer">
                  <circle cx="38" cy="-18" r="6.2" fill="#f59e0b" stroke="#070d16" strokeWidth="1.8" />
                  <text x="38" y="-27" textAnchor="middle" fill="#fde68a" fontSize="6.4" fontWeight="700">CARS</text>
                </g>

                {/* Boardwalk quick click */}
                <g onClick={() => handleFastTravel('boardwalk', 'Ocean Boardwalk')} className="cursor-pointer">
                  <circle cx="126" cy="-10" r="6.5" fill="#38bdf8" stroke="#070d16" strokeWidth="1.8" />
                </g>

                {/* Live Player Marker */}
                <g transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${((Math.PI - hud.playerYaw) * 180) / Math.PI})`}>
                  <polygon points="0,-10 7.5,8 0,3.5 -7.5,8" fill="#ffffff" stroke="#050b14" strokeWidth="1.8" />
                </g>
              </svg>
              <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-bold tracking-widest uppercase text-white/90 drop-shadow">
                Palm Bay City Map
              </div>
            </div>

            {/* Fast-Travel Spawn Panel */}
            <div className="w-full md:w-72 p-4 sm:p-5 flex flex-col justify-between gap-4 border-t md:border-t-0 md:border-l border-white/10">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-amber-300" />
                    <h2 className="text-sm font-bold text-white">Fast Travel</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMap(false)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Close Map"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => handleFastTravel('home', 'Home')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    Spawn at Home
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('stadium', 'Legends Arena')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    Spawn Next to Stadium
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('practice', 'Practice Cage')}
                    className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-100 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-emerald-300" />
                    Practice Cage (Solo)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('duel', 'Sunset 1v1 Arena')}
                    className="w-full px-3.5 py-2 rounded-xl bg-rose-500/18 hover:bg-rose-500/30 border border-amber-400/30 text-amber-100 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-amber-300" />
                    Sunset 1v1 Arena
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('cars', 'Apex Motors')}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-amber-400" />
                    Apex Motors Dealership
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('drip', 'Atelier Drip')}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Shirt className="w-4 h-4 text-rose-400" />
                    Atelier Drip Store
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('furniture', 'Casa Living')}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Sofa className="w-4 h-4 text-sky-400" />
                    Casa Living Decor
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('park', 'Central Park')}
                    className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/30 border border-green-400/30 text-green-100 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trees className="w-4 h-4 text-green-300" />
                    Palm Bay Central Park
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('boats', 'Marina Boats')}
                    className="w-full px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/35 text-cyan-100 text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Anchor className="w-4 h-4 text-cyan-300" />
                    Marina Boats & Sea
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFastTravel('pier', 'Marina Pier')}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <Waves className="w-4 h-4 text-cyan-300" />
                    Marina Pier & Ferris Wheel
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-white/55">
                Tap any marker on the map or choose a spot above. Your car travels with you automatically.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
