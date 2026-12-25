import * as THREE from 'three';
import { AssetLoader, HeadTemplateMap, PlayerTemplateAsset } from './AssetLoader';
import { PlayerAnimState, PlayerRig, resolvePlayerHeadKey } from './PlayerModel';
import { PlayerProfile } from './types';
import {
  CAR_CATALOG,
  CarId,
  getCarById,
  getHouseById,
  getOutfitById,
  HOME_OBJECT_CATALOG,
  HomeObjectId,
  HOUSE_CATALOG,
  HouseId,
  OUTFIT_CATALOG,
  OutfitId,
  OpenWorldState,
  OpenWorldTimeOfDay,
  STREET_RIVALS,
} from './openWorldStore';
import { createOpenWorldTextures, ProceduralTextureSet } from './openWorldTextures';
import {
  AABBCollider,
  applyCarPaint,
  attachHouseGlbModel,
  buildBillboard,
  buildBoardwalkSection,
  buildCafeSet,
  buildCarRigFromConceptGlb,
  buildCarRigFromFerrariGlb,
  buildCrosswalk,
  buildFallbackCarRig,
  buildHomeObjectPlaceholder,
  buildLuxuryHouse,
  buildParkBench,
  buildPlazaFountain,
  buildStorefrontBuilding,
  buildTrafficGantry,
  BuiltHouse,
  createCompositeBroadleafTree,
  createLocalDracoGltfLoader,
  disposeCarRig,
  disposeSharedFoliage,
  LoadedCarRig,
  normalizeGlbToTargetSize,
  StreetCourtRefs,
  triggerStreetGoalNetBulge,
  updateStreetGoalNetBulge,
} from './openWorldModels';
import {
  buildInstancedMetropolis,
  buildInstancedPalms,
  buildInstancedStreetLamps,
  buildMarinaPierAndLandmarks,
  buildMonumentalStadiumExterior,
  buildStreetArenaStadium,
  createSkyDome,
  SkyDomeHandle,
} from './openWorldCity';

import {
  buildCentralPark,
  buildInstancedFromGlb,
  buildNormalizedGlbProp,
  buildOpenWalkInStorePavilions,
  createDrivableBoats,
  createRealisticOceanShader,
  DrivableBoat,
  GlbInstanceTransform,
  OceanShaderHandle,
  StoreDisplayItem,
  StoreItemKind,
  WalkInStoreSystem,
} from './openWorldWaterAndStores';
import {
  ActiveDialoguePayload,
  buildNpcDialogue,
  getStoryObjective,
  STADIUM_EXIT_POS,
  STADIUM_INTERIOR_CENTER,
  STADIUM_MATCH_ARCH_POS,
  STORY_NPCS,
  StoryNpcId,
  StoryObjectiveHud,
  TRAINING_DRILLS,
  TrainingDrillType,
} from './openWorldStory';
import {
  buildStoryNpcVisual,
  buildWalkInStadiumInterior,
  StoryNpcVisual,
  WalkInStadiumRefs,
} from './openWorldStadiumInterior';

export type FastTravelId =
  | 'home'
  | 'stadium'
  | 'practice'
  | 'duel'
  | 'court'
  | 'park'
  | 'drip'
  | 'furniture'
  | 'cars'
  | 'pier'
  | 'boats'
  | 'boardwalk';

export type CutsceneKind =
  | 'none'
  | 'intro'
  | 'car_enter'
  | 'boat_enter'
  | 'street_faceoff'
  | 'street_goal'
  | 'house_buy'
  | 'stadium_tunnel';

export type ActiveStoreType = 'none' | 'drip' | 'furniture' | 'cars' | 'wardrobe';

export interface FocusedStoreItemHud {
  kind: StoreItemKind;
  store: 'drip' | 'furniture' | 'cars';
  id: OutfitId | HomeObjectId | CarId;
  name: string;
  subtitle: string;
  price: number;
  owned: boolean;
  equipped: boolean;
}

export interface RadarBlip {
  x: number;
  z: number;
  color: string;
  kind: 'house' | 'house_sale' | 'store' | 'court' | 'duel' | 'stadium' | 'car' | 'boat' | 'park' | 'rival' | 'pier';
  label: string;
}

export interface OpenWorldHudSnapshot {
  zoneName: string;
  inCar: boolean;
  inBoat: boolean;
  boatName: string | null;
  nearBoatName: string | null;
  swimming: boolean;
  carName: string;
  speedKmh: number;
  gear: number;
  drifting: boolean;
  nearCarName: string | null;
  nearHouseId: HouseId | null;
  nearHouseOwned: boolean;
  nearHouseName: string | null;
  nearHousePrice: number;
  insideOwnedHouse: boolean;
  activeStore: ActiveStoreType;
  focusedStoreItem: FocusedStoreItemHud | null;
  streetMode: 'none' | 'practice' | 'duel';
  streetUserScore: number;
  streetRivalScore: number;
  streetRivalName: string;
  streetRivalReward: number;
  streetBanner: string | null;
  cutscene: CutsceneKind;
  cutsceneTitle: string;
  cutsceneSubtitle: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  distanceToStadium: number;
  blips: RadarBlip[];
  insideStadium: boolean;
  nearStadiumMatchArch: boolean;
  nearStadiumExit: boolean;
  activeDialogue: ActiveDialoguePayload | null;
  storyObjective: StoryObjectiveHud;
  nearNpcId: StoryNpcId | null;
  nearNpcName: string | null;
  nearNpcRole: string | null;
  inspectedCarId: CarId | null;
  trainingActive: boolean;
  trainingTitle: string;
  trainingOrder: string;
  trainingProgress: number;
  trainingTarget: number;
  activeSkillName: string;
}

export interface OpenWorldCallbacks {
  onHudUpdate: (snap: OpenWorldHudSnapshot) => void;
  onEnterStore: (store: ActiveStoreType) => void;
  onBuyStoreItem?: (item: FocusedStoreItemHud) => void;
  onRequestStadiumMatch: () => void;
  onStreetGoalScored: (scorer: 'user' | 'rival', rivalIdx: number, matchWon: boolean, rewardCash: number, repReward: number) => void;
  onIntroFinished: () => void;
  onContextLost?: () => void;
  onDialogueChange?: (dialogue: ActiveDialoguePayload | null) => void;
  onInspectDealershipCar?: (carId: CarId | null) => void;
  onStoryReward?: (cashDelta: number, repDelta: number, npcId: StoryNpcId, bondDelta: number, advanceStory: boolean) => void;
  onTrainingReward?: (cash: number, rep: number, drillTitle: string) => void;
}

function readIsSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  try {
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class OpenWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private assetLoader: AssetLoader;
  private dracoCtx: ReturnType<typeof createLocalDracoGltfLoader>;
  private textures: ProceduralTextureSet;
  private skyDome: SkyDomeHandle;
  private isSoftwareGl: boolean;
  private isMobileGpu: boolean;
  private callbacks: OpenWorldCallbacks;

  private playerProfile: PlayerProfile;
  private worldState: OpenWorldState;

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private oceanShader: OceanShaderHandle;
  private lampBulbMat: THREE.MeshStandardMaterial | null = null;
  private skylineGlassMat: THREE.MeshStandardMaterial | null = null;
  private stadiumHaloMat: THREE.MeshBasicMaterial | null = null;
  private tunnelHaloMat: THREE.MeshBasicMaterial | null = null;
  private stadiumPlaceholderGroup: THREE.Group | null = null;
  private stadiumGlbAnchor = new THREE.Group();
  private ferrisWheel: THREE.Group | null = null;
  private ferrisGlbWrap: THREE.Group | null = null;
  private yachts: THREE.Group[] = [];

  // Placeholder groups swapped cleanly to REAL CC0 3D GLB InstancedMeshes post-intro!
  private palmPlaceholderGroup: THREE.Group | null = null;
  private palmTransforms: GlbInstanceTransform[] = [];
  private lampPlaceholderGroup: THREE.Group | null = null;
  private lampTransforms: GlbInstanceTransform[] = [];
  private metroPlaceholderGroup: THREE.Group | null = null;
  private skyscraperGroups: GlbInstanceTransform[][] = [[], [], []];
  private midriseTransforms: GlbInstanceTransform[] = [];
  private parkPlaceholderTrees: THREE.Group[] = [];
  private parkTreeSpots: Array<{ x: number; z: number; kind: 'oak' | 'maple'; scale: number }> = [];
  private parkFountainSpots: Array<{ x: number; z: number }> = [];
  private parkBenchSpots: Array<{ x: number; z: number; rotY: number }> = [];
  private beachUmbrellaSpots: GlbInstanceTransform[] = [];
  private glbUpgradesGroup = new THREE.Group();

  // Drivable boats + swimming
  private boats: DrivableBoat[] = [];
  private activeBoat: DrivableBoat | null = null;
  private swimming = false;
  private swimRing: THREE.Mesh;

  // Walk-in 3D Stores + Parking Lot Raycast Inspection
  private walkInStores!: WalkInStoreSystem;
  private focusedStoreItem: StoreDisplayItem | null = null;
  private inspectedCarId: CarId | null = null;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private ptrDownX = 0;
  private ptrDownY = 0;
  private ptrDownTime = 0;
  private storeGreeted: Record<'cars' | 'drip' | 'furniture', boolean> = {
    cars: false,
    drip: false,
    furniture: false,
  };

  // Walk-in Legends Arena Stadium Interior & Team Training
  private stadiumInterior!: WalkInStadiumRefs;
  private insideStadium = false;
  private loggedFrameError = false;
  private stadiumExitCooldown = 0;
  private stadiumMatchCooldown = 0;
  private trainingActive = false;
  private trainingDrillIdx = 0;
  private trainingProgress = 0;
  private skillCycleIdx = 0;
  private activeSkillName = 'Rainbow Flick';
  private aimArrow!: THREE.Group;

  // Endless Branching Story & Talking NPCs
  private storyNpcs: StoryNpcVisual[] = [];
  private activeDialogue: ActiveDialoguePayload | null = null;
  private nearNpc: StoryNpcVisual | null = null;

  // Core Actors
  private playerRig: PlayerRig;
  private rivalRig: PlayerRig | null = null;
  private playerTemplate: PlayerTemplateAsset | null = null;
  private headTemplates: HeadTemplateMap | undefined;
  private ballMesh: THREE.Group;
  private ballPos = new THREE.Vector3(-20, 0.22, 4);
  private ballVel = new THREE.Vector3();
  private ballOwner: 'none' | 'user' | 'rival' = 'none';
  private ballKickCooldown = 0;

  // Houses & Stores
  private houses: BuiltHouse[] = [];
  private homeGlbCache = new Map<HomeObjectId, THREE.Group>();
  private loadingHomeIds = new Set<HomeObjectId>();
  private allFurnitureRequested = false;
  private furnitureShowroomGroup = new THREE.Group();
  private dripDoor = { x: 24, z: 24 };
  private furnitureDoor = { x: 24, z: 4 };
  private carStoreDoor = { x: 24, z: -18 };
  private activeStoreTriggerCooldown = 0;
  private currentStoreZone: ActiveStoreType = 'none';
  private stadiumCenter = { x: 0, z: -142 };
  private stadiumTunnelPos = { x: 0, z: -86 };
  private stadiumTunnelTriggered = false;
  private sunDirOffset = new THREE.Vector3(78, 56, 62);
  private lastSunFocus = new THREE.Vector3(999, 0, 999);

  // TWO GIANT STREET STADIUMS:
  //   practiceCourt -> HUGE solo practice arena (NO NPC standing inside!)
  //   duelCourt     -> Second coastal street stadium for 1v1 duels (rival + gold ring!)
  private practiceCourt: StreetCourtRefs;
  private duelCourt: StreetCourtRefs;

  // Cars & Traffic
  private ferrariTemplate: THREE.Group | null = null;
  private conceptTemplate: THREE.Group | null = null;
  private conceptLoading = false;
  private playerCarRig: LoadedCarRig;
  private carPos = new THREE.Vector3(-26, 0, 38);
  private carYaw = 0;
  private carSpeed = 0;
  private carSteer = 0;
  private carWheelSpin = 0;
  private carPitch = 0;
  private carRoll = 0;
  private inCar = false;
  private drifting = false;
  private showroomCarRig: LoadedCarRig | null = null;

  private trafficCars: Array<{
    rig: LoadedCarRig;
    axis: 'z' | 'x';
    lanePos: number;
    coord: number;
    minC: number;
    maxC: number;
    dir: 1 | -1;
    speed: number;
  }> = [];

  // Drift Smoke
  private smokeParticles: THREE.InstancedMesh;
  private smokeCount = 40;
  private smokeCursor = 0;
  private smokePos = new Float32Array(40 * 3);
  private smokeVel = new Float32Array(40 * 3);
  private smokeLife = new Float32Array(40);
  private _smokeDummy = new THREE.Object3D();

  // Player state
  private playerPos = new THREE.Vector3(-32, 0, 32);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI * 0.5;
  private playerSpeed = 0;
  private animState: PlayerAnimState = 'idle';

  // Camera state (tighter zoomed-in GTA 6 right-shoulder view!)
  private camYaw = Math.PI * 0.5;
  private camPitch = 0.16;
  private camCurrentPos = new THREE.Vector3(-16, 11, 54);
  private camCurrentLook = new THREE.Vector3(-32, 1.5, 32);
  private lastCameraFov = 48;
  private dragActive = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private manualLookTimer = 0;

  // Street state
  private streetMode: 'none' | 'practice' | 'duel' = 'none';
  private activeCourt: 'none' | 'practice' | 'duel' = 'none';
  private activeRivalIdx = 0;
  private rivalPos = new THREE.Vector3(52, 0, 14.8);
  private rivalVel = new THREE.Vector3();
  private rivalYaw = 0;
  private streetUserScore = 0;
  private streetRivalScore = 0;
  private streetBanner: string | null = null;
  private streetBannerTimer = 0;
  private duelGoalResetTimer = 0;
  private lastStreetGoalScorer: 'user' | 'rival' = 'user';
  private challengeRingCooldown = 0;

  // Cutscenes
  private cutscene: CutsceneKind = 'none';
  private cutsceneTime = 0;
  private cutsceneDuration = 0;
  private cutsceneTitle = '';
  private cutsceneSubtitle = '';
  private showcaseHouseId: HouseId | null = null;

  // Deferred Loading Gate (ZERO GLB decoding during intro cutscene!)
  private deferredAssetsStarted = false;
  private timers: number[] = [];

  // Colliders & Radar Blips
  private colliders: AABBCollider[] = [];
  private staticBlips: RadarBlip[] = [];

  // Input
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private mobilePaused = false;
  private paused = false;

  // Subtle Web Audio Synth
  private audioCtx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  // Loop
  private frameId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;

  // Pre-allocated scratch vectors
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _forward = new THREE.Vector3();
  private _right = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    playerProfile: PlayerProfile,
    initialWorldState: OpenWorldState,
    callbacks: OpenWorldCallbacks,
  ) {
    this.container = container;
    this.playerProfile = playerProfile;
    this.worldState = initialWorldState;
    this.callbacks = callbacks;

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    this.isMobileGpu =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || w < 820);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobileGpu,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.isSoftwareGl = readIsSoftwareGl(this.renderer.getContext());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    const maxDpr = this.isSoftwareGl ? 1 : this.isMobileGpu ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(maxDpr);
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xebb08f, 0.0016);

    this.camera = new THREE.PerspectiveCamera(48, w / Math.max(1, h), 0.2, 760);
    this.assetLoader = new AssetLoader(this.renderer);
    this.dracoCtx = createLocalDracoGltfLoader();
    this.scene.environment = this.assetLoader.getDefaultEnv();
    this.textures = createOpenWorldTextures(Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4));

    // Crisp zero-VRAM GLSL Sky Dome & Realistic Animated Ocean Shader!
    this.skyDome = createSkyDome(this.worldState.timeOfDay);
    this.scene.add(this.skyDome.mesh);
    this.oceanShader = createRealisticOceanShader(this.worldState.timeOfDay);
    this.scene.add(this.oceanShader.mesh);
    this.scene.add(this.glbUpgradesGroup);

    // Subtle swimming water ripple ring around player
    this.swimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.swimRing.rotation.x = -Math.PI / 2;
    this.swimRing.visible = false;
    this.scene.add(this.swimRing);

    // Sunlit 3-point lighting with smart shadow map size
    this.hemiLight = new THREE.HemisphereLight(0xffdec0, 0x263c2d, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b0, 2.35);
    this.sunLight.position.set(78, 56, 62);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileGpu ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const sd = 48;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.6);
    this.rimLight.position.set(-90, 50, -110);
    this.scene.add(this.rimLight);

    // Instant lightweight player avatar (Mixamo GLB swapped gently AFTER intro cutscene!)
    const activeOutfit = getOutfitById(this.worldState.activeOutfitId);
    this.playerRig = new PlayerRig(this.makeOutfitProfile(playerProfile, activeOutfit));
    this.playerRig.setActiveIndicator(false);
    this.playerRig.setNameplateVisible(false);
    const startHouse = getHouseById(this.worldState.activeHouseId);
    this.playerPos.set(startHouse.spawnPos.x, 0, startHouse.spawnPos.z);
    this.playerYaw = startHouse.spawnPos.yaw;
    this.camYaw = startHouse.spawnPos.yaw;
    this.playerRig.joints.root.position.copy(this.playerPos);
    this.playerRig.joints.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.joints.root);

    // Instant lightweight hero car (real Ferrari 458 GLB swapped gently AFTER intro cutscene!)
    const activeCar = getCarById(this.worldState.activeCarId);
    this.playerCarRig = buildFallbackCarRig(activeCar);
    this.carPos.set(activeCar.parkedPos.x, 0, activeCar.parkedPos.z);
    this.carYaw = activeCar.parkedPos.yaw;
    this.playerCarRig.root.position.copy(this.carPos);
    this.playerCarRig.root.rotation.y = this.carYaw;
    this.scene.add(this.playerCarRig.root);

    // Fast crisp procedural street ball
    this.ballMesh = this.assetLoader.createProceduralBall();
    this.ballMesh.position.copy(this.ballPos);
    this.scene.add(this.ballMesh);

    // Drift tire smoke
    this.smokeParticles = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.34, depthWrite: false }),
      this.smokeCount,
    );
    this.smokeParticles.frustumCulled = false;
    this._smokeDummy.scale.setScalar(0);
    this._smokeDummy.updateMatrix();
    for (let i = 0; i < this.smokeCount; i++) {
      this.smokeParticles.setMatrixAt(i, this._smokeDummy.matrix);
    }
    this.smokeParticles.instanceMatrix.needsUpdate = true;
    this.scene.add(this.smokeParticles);

    // Build TWO HUGE DISTINCT STREET STADIUMS:
    //   1) Palm Practice Cage (West, bigger, NO person standing inside!)
    //   2) Sunset 1v1 Arena (East Coastal Plaza, rival + golden ring!)
    const pBuilt = buildStreetArenaStadium({
      variant: 'practice',
      center: { x: -20, z: 4 },
      openSide: 'east',
    });
    this.practiceCourt = pBuilt.refs;
    this.colliders.push(...pBuilt.colliders);
    this.scene.add(this.practiceCourt.group);

    const dBuilt = buildStreetArenaStadium({
      variant: 'duel',
      center: { x: 52, z: 18 },
      openSide: 'west',
    });
    this.duelCourt = dBuilt.refs;
    this.colliders.push(...dBuilt.colliders);
    this.scene.add(this.duelCourt.group);

    // Spawn the 1v1 street rival ONLY inside Sunset 1v1 Arena (never in Practice Cage!)
    this.spawnStreetRivalRig();

    // Build the 10× bigger, richly detailed Palm Bay Metropolis!
    this.buildWorld();
    this.applyTimeOfDay(this.worldState.timeOfDay);

    if (!this.worldState.seenIntroCutscene) {
      this.startCutscene(
        'intro',
        5.2,
        'WELCOME TO PALM BAY',
        'Practice Cage · Sunset 1v1 Arena · Luxury Estates · Legends Arena',
      );
    } else {
      this.snapCameraBehindPlayer();
      // If intro already seen, still wait 850ms so frame 1 is instantaneous & zero-freeze!
      this.scheduleTimer(850, () => this.startDeferredAssetPipeline());
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private scheduleTimer(delayMs: number, fn: () => void): void {
    const id = window.setTimeout(() => {
      if (!this.disposed) fn();
    }, delayMs);
    this.timers.push(id);
  }

  private makeOutfitProfile(base: PlayerProfile, outfit: ReturnType<typeof getOutfitById>): PlayerProfile {
    return {
      ...base,
      appearance: {
        ...base.appearance,
        jerseyPrimary: outfit.jerseyPrimary,
        jerseySecondary: outfit.jerseySecondary,
        jerseyAccent: outfit.jerseyAccent,
        shortsHex: outfit.shortsHex,
        socksHex: outfit.socksHex,
      },
    };
  }

  private buildWorld(): void {
    // STRICT NON-OVERLAPPING Y-STACK across Palm Bay Island:
    // ground ends cleanly at x=144 so ZERO grass EVER covers the ocean!
    const grassTex = this.textures.grassLawnMap.clone();
    grassTex.needsUpdate = true;
    grassTex.repeat.set(46, 72);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(430, 680),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.01 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-71, -0.14, 0); // x = -286..+144 (NEVER enters ocean!)
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Wide golden sand beach sloping gently under the real turquoise ocean waves
    const beachGeo = new THREE.PlaneGeometry(28, 560, 4, 1);
    beachGeo.rotateX(-Math.PI / 2);
    const bPos = beachGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const lx = bPos.getX(i); // -14 (west, land) .. +14 (east, seabed)
      const t = (lx + 14) / 28;
      bPos.setY(i, THREE.MathUtils.lerp(-0.04, -0.68, t));
    }
    beachGeo.computeVertexNormals();
    const beach = new THREE.Mesh(
      beachGeo,
      new THREE.MeshStandardMaterial({ color: 0xe8d1a4, roughness: 0.92 }),
    );
    beach.position.set(145, 0, 0); // x = 131 (dry sand) .. 159 (submerged under waves!)
    beach.receiveShadow = true;
    this.scene.add(beach);

    // Grand wooden oceanfront boardwalk (340m!)
    const boardwalk = buildBoardwalkSection(340);
    boardwalk.position.set(126, 0.0, 0);
    this.scene.add(boardwalk);

    // Marina Pier + Glowing Rotating Ferris Wheel + Beach Umbrellas
    const marina = buildMarinaPierAndLandmarks();
    this.ferrisWheel = marina.ferrisWheel;
    this.yachts = []; // Replaced with real drivable GLB boats below!
    marina.yachts.forEach((y) => marina.group.remove(y));
    this.scene.add(marina.group);

    // Collect beach umbrella spots for real patio-umbrella.glb instancing
    for (let z = -135; z <= 135; z += 18) {
      this.beachUmbrellaSpots.push({
        x: 137 + Math.sin(z * 0.2) * 2.4,
        y: -0.05,
        z,
        rotY: z * 0.3,
        scale: 1.0,
      });
    }

    // 4 DRIVABLE REAL-3D BOATS moored off Marina Pier & Golden Beach!
    this.boats = createDrivableBoats();
    for (const b of this.boats) {
      this.scene.add(b.root);
    }

    // Lush Open Central Park (ZERO restricted fences — walk & drive right through!)
    const park = buildCentralPark(this.textures);
    this.parkTreeSpots = park.treeSpots;
    this.parkBenchSpots = park.benchSpots;
    this.parkFountainSpots = [park.fountainSpot, { x: 42, z: -62 }, { x: 18, z: 72 }];
    this.scene.add(park.group);

    // Walk-In Legends Arena Stadium Pitch & Training Ground (isolated far north at z=-340!)
    this.stadiumInterior = buildWalkInStadiumInterior(
      this.playerProfile.appearance.jerseyPrimary,
      this.playerProfile.appearance.jerseySecondary,
      this.playerProfile,
    );
    this.scene.add(this.stadiumInterior.group);

    // 7 Talking Story NPCs across Palm Bay & inside Legends Arena (real rigged 3D humanoid models!)
    this.storyNpcs = STORY_NPCS.map((def) => {
      const vis = buildStoryNpcVisual(def, this.playerProfile);
      this.scene.add(vis.root);
      return vis;
    });

    // Crisp on-pitch directional shot/pass aim arrow (follows camera look direction!)
    this.aimArrow = new THREE.Group();
    const aMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.55), aMat);
    shaft.rotation.x = -Math.PI / 2;
    shaft.position.set(0, 0.08, 1.1);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 3), aMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.08, 2.05);
    this.aimArrow.add(shaft, tip);
    this.aimArrow.visible = false;
    this.scene.add(this.aimArrow);

    // =========================================================================
    // GIANT DRIVABLE CITY ROAD GRID (420m × 420m)
    // =========================================================================
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf5c542 });
    const swMat = new THREE.MeshStandardMaterial({ map: this.textures.sidewalkMap, roughness: 0.8 });

    const addRoad = (x: number, z: number, w: number, l: number, alongZ: boolean) => {
      const roadY = alongZ ? 0.0 : 0.025;
      const aMap = this.textures.asphaltMap.clone();
      aMap.needsUpdate = true;
      aMap.repeat.set(alongZ ? 1 : l / 14, alongZ ? l / 14 : 1);
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(w, l),
        new THREE.MeshStandardMaterial({ map: aMap, roughness: 0.82, metalness: 0.08 }),
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, roadY, z);
      road.receiveShadow = true;
      this.scene.add(road);

      const lineLen = l - 2;
      for (const off of [-0.22, 0.22]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(alongZ ? 0.16 : lineLen, alongZ ? lineLen : 0.16), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x + (alongZ ? off : 0), roadY + 0.016, z + (alongZ ? 0 : off));
        this.scene.add(line);
      }

      // Raised concrete sidewalks
      const swW = 3.6;
      if (alongZ) {
        const swL = new THREE.Mesh(new THREE.BoxGeometry(swW, 0.18, l), swMat);
        swL.position.set(x - w * 0.5 - swW * 0.5, 0.0, z);
        swL.receiveShadow = true;
        const swR = swL.clone();
        swR.position.x = x + w * 0.5 + swW * 0.5;
        this.scene.add(swL, swR);
      } else {
        const swT = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, swW), swMat);
        swT.position.set(x, -0.01, z - l * 0.5 - swW * 0.5);
        swT.receiveShadow = true;
        const swB = swT.clone();
        swB.position.z = z + l * 0.5 + swW * 0.5;
        this.scene.add(swT, swB);
      }
    };

    // North-South Grand Avenues
    addRoad(10, 12, 14, 240, true);      // Legends Way (central spine to Stadium!)
    addRoad(92, 12, 12, 260, true);      // Oceanfront Blvd
    addRoad(-90, 12, 12, 260, true);     // West Hills Ave
    // East-West Cross Boulevards
    addRoad(0, -82, 270, 13, false);     // Stadium Ring Rd
    addRoad(0, -34, 270, 11.5, false);   // Midtown Ave
    addRoad(0, 48, 270, 12, false);      // Arena & Pier Crossway
    addRoad(0, 116, 270, 13, false);     // Downtown Grand Blvd

    // Zebra crosswalks & overhead traffic signal gantries
    this.scene.add(
      buildCrosswalk(10, -73, 13, false),
      buildCrosswalk(10, -25, 13, false),
      buildCrosswalk(10, 39, 13, false),
      buildCrosswalk(10, 107, 13, false),
      buildCrosswalk(92, 39, 11, false),
      buildCrosswalk(-90, 39, 11, false),
      buildTrafficGantry(10, -75, 15.5, 0),
      buildTrafficGantry(10, 40, 15.5, 0),
      buildTrafficGantry(92, 40, 13.5, 0),
      buildTrafficGantry(-90, 40, 13.5, 0),
    );

    // =========================================================================
    // INSTANCED PALMS (~132), STREETLAMPS (~92), SKYSCRAPERS (~64), MID-RISES (~44)!
    // =========================================================================
    const palmCoords: Array<{ x: number; z: number; h: number; lean: number }> = [];
    for (let z = -74; z <= 112; z += 18) {
      if (Math.abs(z + 34) > 8 && Math.abs(z - 48) > 9) {
        palmCoords.push({ x: 0.8, z, h: 10.2 + (Math.abs(z) % 4) * 0.7, lean: 0.65 });
        palmCoords.push({ x: 19.2, z: z + 4, h: 10.5 + (Math.abs(z) % 3) * 0.8, lean: -0.65 });
      }
      if (Math.abs(z + 34) > 8 && Math.abs(z - 48) > 9) {
        palmCoords.push({ x: 83, z, h: 9.8 + (Math.abs(z) % 3), lean: 0.5 });
        palmCoords.push({ x: -81, z, h: 9.5 + (Math.abs(z) % 3), lean: -0.5 });
      }
    }
    for (let z = -140; z <= 140; z += 18) {
      palmCoords.push({ x: 130 + Math.sin(z * 0.15) * 1.8, z, h: 11.2 + Math.abs(Math.sin(z)) * 2.5, lean: 1.05 });
    }
    for (let x = -110; x <= 110; x += 22) {
      if (Math.abs(x - 10) > 14 && Math.abs(x - 92) > 14 && Math.abs(x + 90) > 14) {
        palmCoords.push({ x, z: 57, h: 9.6, lean: 0.4 });
        palmCoords.push({ x, z: -91, h: 10.2, lean: -0.4 });
      }
    }
    this.palmTransforms = palmCoords.map((p) => ({
      x: p.x,
      y: -0.04,
      z: p.z,
      rotY: (p.x * 0.4 + p.z * 0.2),
      scale: p.h / 10.5,
    }));
    this.palmPlaceholderGroup = buildInstancedPalms(palmCoords);
    this.scene.add(this.palmPlaceholderGroup);

    const lampCoords: Array<{ x: number; z: number; rotY: number }> = [];
    for (let z = -70; z <= 108; z += 22) {
      lampCoords.push({ x: 1.5, z, rotY: 0 });
      lampCoords.push({ x: 18.5, z: z + 11, rotY: Math.PI });
      lampCoords.push({ x: 84.5, z, rotY: 0 });
      lampCoords.push({ x: -82.5, z, rotY: Math.PI });
    }
    this.lampTransforms = lampCoords.map((c) => ({ x: c.x, y: 0.06, z: c.z, rotY: c.rotY, scale: 1 }));
    const lampBuilt = buildInstancedStreetLamps(lampCoords);
    this.lampBulbMat = lampBuilt.bulbMat;
    this.lampPlaceholderGroup = lampBuilt.group;
    this.scene.add(lampBuilt.group);

    // Rich Metropolis Skyline Ring (64 soaring glass towers + 40 colorful mid-rises — upgraded to 4 real CC0 GLBs!)
    const skyColors = [0xdbeafe, 0xe2e8f0, 0xfef3c7, 0xcffafe, 0xf1f5f9, 0xede9fe];
    const midColors = [0xf8fafc, 0xf5e8d8, 0xdbeafe, 0xfde2e4, 0xdcfce7, 0xe2e8f0];
    const skyscrapers: Array<{ x: number; z: number; w: number; d: number; h: number; color: number }> = [];
    for (let i = 0; i < 16; i++) {
      const tx = -158 + i * 21;
      skyscrapers.push({ x: tx, z: 152 + (i % 3) * 18, w: 15 + (i % 3) * 4, d: 15 + ((i + 1) % 3) * 3, h: 38 + ((i * 19) % 72), color: skyColors[i % skyColors.length] });
    }
    for (let i = 0; i < 14; i++) {
      const tz = -155 + i * 24;
      skyscrapers.push({ x: -172 - (i % 2) * 20, z: tz, w: 16 + (i % 3) * 4, d: 16 + (i % 2) * 4, h: 36 + ((i * 23) % 66), color: skyColors[(i + 2) % skyColors.length] });
    }
    for (let i = 0; i < 8; i++) {
      skyscrapers.push({ x: -145 + i * 16, z: -192 - (i % 2) * 18, w: 14, d: 14, h: 42 + ((i * 17) % 52), color: skyColors[(i + 1) % skyColors.length] });
      skyscrapers.push({ x: 85 + i * 14, z: -182 - (i % 2) * 16, w: 14, d: 14, h: 40 + ((i * 13) % 58), color: skyColors[(i + 3) % skyColors.length] });
    }
    const accentTowers: Array<[number, number, number, number, number]> = [
      [-128, 82, 18, 16, 46], [-128, 16, 16, 16, 38], [-58, 82, 18, 14, 52],
      [-28, 82, 16, 14, 44], [52, 82, 20, 16, 56], [82, 82, 16, 16, 40],
      [-118, -124, 18, 16, 48], [116, -124, 18, 16, 54],
    ];
    accentTowers.forEach(([x, z, w, d, h], i) => {
      skyscrapers.push({ x, z, w, d, h, color: skyColors[i % skyColors.length] });
    });

    // Bucket skyscrapers across 3 real architectural GLB styles!
    this.skyscraperGroups = [[], [], []];
    skyscrapers.forEach((s, i) => {
      this.skyscraperGroups[i % 3].push({
        x: s.x,
        y: -0.1,
        z: s.z,
        rotY: (i % 4) * (Math.PI * 0.5),
        scaleX: s.w / 16,
        scaleY: s.h / 52,
        scaleZ: s.d / 16,
      });
    });

    const midrises: Array<{ x: number; z: number; w: number; d: number; h: number; color: number }> = [];
    for (let i = 0; i < 12; i++) {
      const mx = -132 + i * 22;
      if (Math.abs(mx - 10) > 16 && Math.abs(mx - 92) > 16 && Math.abs(mx + 90) > 16) {
        midrises.push({ x: mx, z: 132, w: 15, d: 12, h: 14 + (i % 4) * 6, color: midColors[i % midColors.length] });
      }
    }
    const blockSpots: Array<[number, number, number, number, number]> = [
      [58, -18, 16, 14, 20], [58, -58, 14, 12, 16], [58, 66, 16, 14, 22],
      [74, 66, 14, 14, 18], [112, 22, 14, 16, 18], [112, -2, 14, 16, 20],
      [-56, -18, 15, 14, 18], [-56, 66, 16, 14, 20], [-28, 66, 15, 12, 16],
      [-118, 64, 16, 14, 22], [-118, 32, 16, 14, 18], [-118, -62, 16, 16, 24],
      [-148, 42, 14, 16, 16], [-148, -18, 14, 16, 20], [-148, -72, 14, 16, 22],
    ];
    blockSpots.forEach(([x, z, w, d, h], i) => {
      midrises.push({ x, z, w, d, h, color: midColors[i % midColors.length] });
    });
    this.midriseTransforms = midrises.map((m, i) => ({
      x: m.x,
      y: -0.05,
      z: m.z,
      rotY: (i % 4) * (Math.PI * 0.5),
      scaleX: m.w / 15,
      scaleY: m.h / 20,
      scaleZ: m.d / 14,
    }));

    const metro = buildInstancedMetropolis(this.textures, skyscrapers, midrises);
    this.skylineGlassMat = metro.glassMat;
    this.metroPlaceholderGroup = metro.group;
    this.scene.add(metro.group);

    // Broadleaf lush park trees framing Central Park & Residential Hills (upgraded to oak/maple GLBs!)
    this.parkPlaceholderTrees = [];
    for (const sp of this.parkTreeSpots) {
      const tr = createCompositeBroadleafTree(sp.scale);
      tr.position.set(sp.x, -0.05, sp.z);
      this.parkPlaceholderTrees.push(tr);
      this.scene.add(tr);
    }

    // Grand Central Fountain Plazas & Billboards
    const f1 = buildPlazaFountain(-22, -62);
    const f2 = buildPlazaFountain(42, -62);
    const f3 = buildPlazaFountain(18, 72);
    this.scene.add(f1.group, f2.group, f3.group);

    const bb1 = buildBillboard('LEGENDS ARENA', 'Walk Into Tunnel · Live Matchday', '#1df59c');
    bb1.position.set(28, 0, -68);
    bb1.rotation.y = -Math.PI * 0.25;
    const bb2 = buildBillboard('PRACTICE CAGE', 'Big Solo Street Court · West Side', '#fbbf24');
    bb2.position.set(-14, 0, 28);
    bb2.rotation.y = Math.PI * 0.35;
    const bb3 = buildBillboard('SUNSET 1V1 ARENA', 'Challenge Rivals · Oceanfront East', '#38bdf8');
    bb3.position.set(78, 0, 22);
    bb3.rotation.y = -Math.PI * 0.4;
    this.scene.add(bb1, bb2, bb3);

    // =========================================================================
    // THREE REAL 3D ARCHITECTURAL HOMES (CC0 GLBs loaded gently after intro!)
    // =========================================================================
    for (const def of HOUSE_CATALOG) {
      const built = buildLuxuryHouse(def, this.textures);
      built.forSaleSign.visible = !this.worldState.ownedHouses.includes(def.id);
      this.houses.push(built);
      this.colliders.push(...built.colliders);
      this.scene.add(built.group);
    }
    this.syncOwnedHomeFurniture();

    // =========================================================================
    // OPEN WALK-IN 3D STORES (Inspect Real 3D Outfits, Furniture & Cars Inside!)
    // =========================================================================
    this.walkInStores = buildOpenWalkInStorePavilions(this.textures);
    this.dripDoor = this.walkInStores.storeCenters.drip;
    this.furnitureDoor = this.walkInStores.storeCenters.furniture;
    this.carStoreDoor = this.walkInStores.storeCenters.cars;
    this.colliders.push(...this.walkInStores.colliders);
    this.scene.add(this.walkInStores.group);

    // Cafe umbrellas & benches lining Boutique Row & Central Park
    const cafeColors = ['#f43f5e', '#38bdf8', '#f59e0b', '#10b981'];
    [31, 18, 10, -4, -12, -26].forEach((cz, idx) => {
      const cafe = buildCafeSet(cafeColors[idx % cafeColors.length]);
      cafe.position.set(22.2, 0.09, cz);
      this.scene.add(cafe);
    });
    [22, 0, -24, 64, 88].forEach((bz) => {
      this.parkBenchSpots.push({ x: 0.2, z: bz, rotY: Math.PI / 2 });
      const bench = buildParkBench();
      bench.position.set(0.2, 0.09, bz);
      bench.rotation.y = Math.PI / 2;
      this.scene.add(bench);
    });

    // =========================================================================
    // MONUMENTAL LEGENDS ARENA STADIUM EXTERIOR (Upgraded to real domed-sports-stadium.glb!)
    // =========================================================================
    const stadium = buildMonumentalStadiumExterior(this.stadiumCenter.x, this.stadiumCenter.z, this.textures);
    this.stadiumHaloMat = stadium.haloMat;
    this.stadiumPlaceholderGroup = stadium.group;
    this.scene.add(stadium.group);
    this.stadiumGlbAnchor.position.set(this.stadiumCenter.x, 0, this.stadiumCenter.z);
    this.scene.add(this.stadiumGlbAnchor);

    // Grand Emerald Carpet & Glowing Walk-In Tunnel Archway
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.85 }),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.08, -92);
    this.scene.add(carpet);

    const archMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.28 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.56, 10, 28, Math.PI), archMat);
    arch.position.set(0, 0.08, -88);
    this.tunnelHaloMat = new THREE.MeshBasicMaterial({ color: 0x22f5a0 });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.18, 8, 28, Math.PI), this.tunnelHaloMat);
    halo.position.set(0, 0.08, -87.92);
    this.scene.add(arch, halo);

    const tunnelRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 40),
      new THREE.MeshBasicMaterial({ color: 0x1df59c, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    tunnelRing.rotation.x = -Math.PI / 2;
    tunnelRing.position.set(this.stadiumTunnelPos.x, 0.11, this.stadiumTunnelPos.z);
    this.scene.add(tunnelRing);

    // =========================================================================
    // AMBIENT BOULEVARD TRAFFIC across the entire giant avenue grid (14 real web 3D vehicles!)
    const trafficSpecs: Array<{ axis: 'z' | 'x'; lane: number; start: number; minC: number; maxC: number; dir: 1 | -1; color: string; speed: number }> = [
      { axis: 'z', lane: 13.5, start: -40, minC: -95, maxC: 120, dir: 1, color: '#e2e8f0', speed: 15 },
      { axis: 'z', lane: 6.5, start: 65, minC: -95, maxC: 120, dir: -1, color: '#1e293b', speed: 16.5 },
      { axis: 'z', lane: 13.5, start: 30, minC: -95, maxC: 120, dir: 1, color: '#ef4444', speed: 17.5 },
      { axis: 'z', lane: 95.0, start: -20, minC: -95, maxC: 120, dir: 1, color: '#facc15', speed: 14 },
      { axis: 'z', lane: 89.0, start: 85, minC: -95, maxC: 120, dir: -1, color: '#38bdf8', speed: 15.5 },
      { axis: 'z', lane: -87.0, start: 0, minC: -95, maxC: 120, dir: 1, color: '#f59e0b', speed: 13.5 },
      { axis: 'z', lane: -93.0, start: 50, minC: -95, maxC: 120, dir: -1, color: '#10b981', speed: 15 },
      { axis: 'x', lane: 45.2, start: -60, minC: -120, maxC: 120, dir: 1, color: '#2563eb', speed: 14.5 },
      { axis: 'x', lane: 50.8, start: 40, minC: -120, maxC: 120, dir: -1, color: '#f8fafc', speed: 13.5 },
      { axis: 'x', lane: 45.2, start: 18, minC: -120, maxC: 120, dir: 1, color: '#ef4444', speed: 18 },
      { axis: 'x', lane: -36.8, start: -40, minC: -120, maxC: 120, dir: 1, color: '#ec4899', speed: 16 },
      { axis: 'x', lane: -31.2, start: 70, minC: -120, maxC: 120, dir: -1, color: '#facc15', speed: 15 },
      { axis: 'x', lane: 113.0, start: -80, minC: -120, maxC: 120, dir: 1, color: '#94a3b8', speed: 17 },
      { axis: 'x', lane: 119.0, start: 60, minC: -120, maxC: 120, dir: -1, color: '#14b8a6', speed: 16.5 },
    ];
    for (const sp of trafficSpecs) {
      const rig = buildFallbackCarRig({ ...CAR_CATALOG[0], paintHex: sp.color });
      rig.root.position.set(
        sp.axis === 'z' ? sp.lane : sp.start,
        sp.axis === 'z' ? 0.0 : 0.025,
        sp.axis === 'z' ? sp.start : sp.lane,
      );
      rig.root.rotation.y = sp.axis === 'z' ? (sp.dir > 0 ? 0 : Math.PI) : sp.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(rig.root);
      this.trafficCars.push({ rig, axis: sp.axis, lanePos: sp.lane, coord: sp.start, minC: sp.minC, maxC: sp.maxC, dir: sp.dir, speed: sp.speed });
    }

    this.rebuildStaticBlips();
  }

  // =========================================================================
  // ZERO-CRASH DEFERRED ASSET PIPELINE (Strictly AFTER intro cutscene ends!)
  //   Loads ONE lightweight model at a time with generous GPU breathing room!
  // =========================================================================
  private startDeferredAssetPipeline(): void {
    if (this.deferredAssetsStarted || this.disposed) return;
    this.deferredAssetsStarted = true;
    void this.runSequentialAssetLoads();
  }

  private waitMs(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const id = window.setTimeout(resolve, ms);
      this.timers.push(id);
    });
  }

  private loadGlbAsync(url: string): Promise<THREE.Group | null> {
    return new Promise((resolve) => {
      this.dracoCtx.loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        () => resolve(null),
      );
    });
  }

  private async runSequentialAssetLoads(): Promise<void> {
    const safeRun = async (label: string, fn: () => Promise<void>) => {
      try {
        if (this.disposed) return;
        await fn();
      } catch (err) {
        if (typeof console !== 'undefined') console.warn(`[OpenWorld] Skipped ${label}:`, err);
      }
    };

    // 1. Load real Mixamo player + real 3D face scans for Player, Rival, all 7 Story NPCs & 3 Stadium Teammates!
    await safeRun('player', async () => {
      const tpl = await this.assetLoader.loadUploadedPlayerTemplate();
      if (this.disposed) return;
      this.playerTemplate = tpl;
      const playerHeadKey = resolvePlayerHeadKey(this.playerProfile);
      const headKeys = Array.from(
        new Set([
          playerHeadKey,
          ...this.storyNpcs.map((n) => n.def.headVariant),
          ...this.stadiumInterior.teammates.map((tm) => tm.headVariant),
          STREET_RIVALS[this.activeRivalIdx].headVariant,
        ]),
      );
      const heads = await this.assetLoader.loadHeadTemplates(headKeys);
      if (this.disposed) return;
      this.headTemplates = heads;
      if (tpl) {
        this.playerRig.attachUploadedGlb(tpl.scene, tpl.animations, heads, false);
        await this.waitMs(25);
        if (this.disposed) return;
        if (this.rivalRig) {
          this.rivalRig.attachUploadedGlb(tpl.scene, tpl.animations, heads, false);
        }
        for (const npc of this.storyNpcs) {
          if (this.disposed) return;
          npc.rig.attachUploadedGlb(tpl.scene, tpl.animations, heads, false);
          await this.waitMs(20);
        }
        for (const tm of this.stadiumInterior.teammates) {
          if (this.disposed) return;
          tm.rig.attachUploadedGlb(tpl.scene, tpl.animations, heads, false);
          await this.waitMs(20);
        }
      }
    });
    await this.waitMs(220);

    // 2. Load real Ferrari 458 GT (ONE hero car + ONE flagship Apex Motors turntable — never duplicate 358K tris 4x!)
    await safeRun('ferrari', async () => {
      const ferrariScene = await this.loadGlbAsync('/models/openworld/ferrari.glb');
      if (this.disposed || !ferrariScene) return;
      this.ferrariTemplate = ferrariScene;
      this.swapActivePlayerCarMesh();
      const heroShowroom = this.walkInStores.items.find((it) => it.kind === 'car' && !it.upgradedGlb);
      if (heroShowroom) {
        const def = CAR_CATALOG.find((c) => c.id === heroShowroom.id) || CAR_CATALOG[0];
        const rig = buildCarRigFromFerrariGlb(ferrariScene, def);
        rig.root.scale.setScalar(0.84);
        rig.bodyTilt.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
        });
        heroShowroom.turntable.add(rig.root);
        heroShowroom.upgradedGlb = true;
      }
    });
    await this.waitMs(240);

    // 3. Load 7 DISTINCT REAL CC0 WEB 3D TRAFFIC CARS EARLY (shared geometries, crisp 512px textures = ~14MB total VRAM!)
    const trafficUrls = [
      '/models/openworld/red-sports-car.glb',
      '/models/openworld/yellow-sports-car.glb',
      '/models/openworld/silver-sports-car.glb',
      '/models/openworld/luxury-sedan.glb',
      '/models/openworld/black-coupe-suv.glb',
      '/models/openworld/white-suv.glb',
      '/models/openworld/black-and-white-police-car.glb',
    ];
    const loadedTrafficModels: THREE.Group[] = [];
    const upgradedTraffic = new Set<number>();
    const hlGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
    const attachTrafficGlb = (tc: (typeof this.trafficCars)[number], carGlb: THREE.Group, isSuv: boolean) => {
      while (tc.rig.bodyTilt.children.length > 0) tc.rig.bodyTilt.remove(tc.rig.bodyTilt.children[0]);
      const prop = buildNormalizedGlbProp(carGlb, isSuv ? 4.9 : 4.65, 'length', 0.02, 0, {
        castShadow: false,
        envMapIntensity: 1.35,
      });
      const hL = new THREE.Mesh(hlGeo, hlMat);
      hL.position.set(-0.62, 0.72, 2.22);
      const hR = new THREE.Mesh(hlGeo, hlMat);
      hR.position.set(0.62, 0.72, 2.22);
      const tL = new THREE.Mesh(hlGeo, tlMat);
      tL.position.set(-0.62, 0.78, -2.22);
      const tR = new THREE.Mesh(hlGeo, tlMat);
      tR.position.set(0.62, 0.78, -2.22);
      tc.rig.bodyTilt.add(prop, hL, hR, tL, tR);
    };
    for (let ti = 0; ti < trafficUrls.length; ti++) {
      await safeRun(`traffic_${ti}`, async () => {
        const carGlb = await this.loadGlbAsync(trafficUrls[ti]);
        if (this.disposed || !carGlb) return;
        loadedTrafficModels.push(carGlb);
        const isSuv = trafficUrls[ti].includes('suv');
        // Immediately upgrade matching boulevard traffic cars as each model finishes streaming!
        this.trafficCars.forEach((tc, idx) => {
          if (idx % trafficUrls.length === ti) {
            attachTrafficGlb(tc, carGlb, isSuv);
            upgradedTraffic.add(idx);
          }
        });
        // Also populate remaining Apex Motors showroom turntables with sleek real web 3D sports cars!
        if (ti < 3) {
          const openTurntable = this.walkInStores.items.find((it) => it.kind === 'car' && !it.upgradedGlb);
          if (openTurntable) {
            const prop = buildNormalizedGlbProp(carGlb, 4.3, 'length', 0.06, 0, {
              castShadow: false,
              envMapIntensity: 1.4,
            });
            openTurntable.turntable.add(prop);
            openTurntable.upgradedGlb = true;
          }
        }
      });
      await this.waitMs(140);
    }
    // Backfill any leftover traffic slots if a single car download failed
    if (!this.disposed && loadedTrafficModels.length > 0) {
      this.trafficCars.forEach((tc, idx) => {
        if (!upgradedTraffic.has(idx)) {
          attachTrafficGlb(tc, loadedTrafficModels[idx % loadedTrafficModels.length], false);
        }
      });
    }

    // 4. Load ALL 3 REAL CC0 3D ARCHITECTURAL HOMES strictly ONE AT A TIME
    for (const house of this.houses) {
      await safeRun(`house_${house.def.id}`, async () => {
        const houseScene = await this.loadGlbAsync(house.def.modelUrl);
        if (this.disposed || !houseScene) return;
        attachHouseGlbModel(house, houseScene);
      });
      await this.waitMs(220);
    }

    // 5. Load real DOMED SPORTS STADIUM
    await safeRun('stadium', async () => {
      const stadiumGlb = await this.loadGlbAsync('/models/openworld/domed-sports-stadium.glb');
      if (this.disposed || !stadiumGlb) return;
      const prop = buildNormalizedGlbProp(stadiumGlb, 118, 'maxHoriz', -0.4, 0, { envMapIntensity: 1.3 });
      if (this.stadiumPlaceholderGroup) this.stadiumPlaceholderGroup.visible = false;
      this.stadiumGlbAnchor.add(prop);
    });
    await this.waitMs(200);

    // 6. Load real 3D BOATS so players can board & drive real yachts/speedboats!
    for (const boat of this.boats) {
      await safeRun(`boat_${boat.id}`, async () => {
        const bs = await this.loadGlbAsync(boat.modelUrl);
        if (this.disposed || !bs) return;
        while (boat.bodyTilt.children.length > 0) boat.bodyTilt.remove(boat.bodyTilt.children[0]);
        const prop = buildNormalizedGlbProp(bs, boat.targetLength, 'length', -0.22, 0, { envMapIntensity: 1.3 });
        boat.bodyTilt.add(prop);
        boat.upgradedGlb = true;
      });
      await this.waitMs(180);
    }

    // 7. Upgrade ALL Palms & Park Trees via 1-draw-call frustum-culled InstancedMesh GLBs!
    await safeRun('palms', async () => {
      const palmGlb = await this.loadGlbAsync('/models/openworld/coconut-palm-with-coconuts.glb');
      if (this.disposed || !palmGlb) return;
      const inst = buildInstancedFromGlb(palmGlb, this.palmTransforms, { normalizeBy: 'height', targetSize: 11.2, sinkY: -0.05 });
      if (inst) {
        if (this.palmPlaceholderGroup) this.palmPlaceholderGroup.visible = false;
        this.glbUpgradesGroup.add(inst);
      }
    });
    await this.waitMs(160);

    await safeRun('oak_trees', async () => {
      const oakGlb = await this.loadGlbAsync('/models/openworld/oak-tree.glb');
      if (this.disposed || !oakGlb) return;
      const spots = this.parkTreeSpots.filter((s) => s.kind === 'oak').map((s, i) => ({ x: s.x, y: -0.05, z: s.z, rotY: i * 1.3, scale: s.scale }));
      const inst = buildInstancedFromGlb(oakGlb, spots, { normalizeBy: 'height', targetSize: 10.5 });
      if (inst) this.glbUpgradesGroup.add(inst);
    });
    await safeRun('maple_trees', async () => {
      const mapleGlb = await this.loadGlbAsync('/models/openworld/maple-tree.glb');
      if (this.disposed || !mapleGlb) return;
      const spots = this.parkTreeSpots.filter((s) => s.kind === 'maple').map((s, i) => ({ x: s.x, y: -0.05, z: s.z, rotY: i * 1.9, scale: s.scale }));
      const inst = buildInstancedFromGlb(mapleGlb, spots, { normalizeBy: 'height', targetSize: 9.8 });
      if (inst) this.glbUpgradesGroup.add(inst);
      this.parkPlaceholderTrees.forEach((tr) => (tr.visible = false));
    });
    await this.waitMs(180);

    // 8. Upgrade ENTIRE City Skyline (3 skyscraper styles + apartment mid-rises = 4 draw calls!)
    const skyUrls = [
      '/models/openworld/glass-skyscraper-tower.glb',
      '/models/openworld/art-deco-skyscraper.glb',
      '/models/openworld/glass-office-building.glb',
    ];
    let anySkyLoaded = false;
    for (let i = 0; i < skyUrls.length; i++) {
      await safeRun(`sky_${i}`, async () => {
        const g = await this.loadGlbAsync(skyUrls[i]);
        if (this.disposed || !g) return;
        const inst = buildInstancedFromGlb(g, this.skyscraperGroups[i], { normalizeBy: 'height', targetSize: 52, sinkY: -0.2 });
        if (inst) {
          this.glbUpgradesGroup.add(inst);
          anySkyLoaded = true;
        }
      });
      await this.waitMs(180);
    }
    await safeRun('apartments', async () => {
      const aptGlb = await this.loadGlbAsync('/models/openworld/apartment-tower-block.glb');
      if (this.disposed || !aptGlb) return;
      const inst = buildInstancedFromGlb(aptGlb, this.midriseTransforms, { normalizeBy: 'height', targetSize: 21, sinkY: -0.1 });
      if (inst) {
        this.glbUpgradesGroup.add(inst);
        anySkyLoaded = true;
      }
    });
    if (anySkyLoaded && this.metroPlaceholderGroup) {
      this.metroPlaceholderGroup.visible = false;
    }
    await this.waitMs(160);

    // 9. Streetlights, Benches, Park Fountains, Beach Umbrellas & Real Pier Ferris Wheel!
    await safeRun('lamps', async () => {
      const lampGlb = await this.loadGlbAsync('/models/openworld/street-light.glb');
      if (this.disposed || !lampGlb) return;
      const inst = buildInstancedFromGlb(lampGlb, this.lampTransforms, { normalizeBy: 'height', targetSize: 8.2 });
      if (inst) {
        if (this.lampPlaceholderGroup) this.lampPlaceholderGroup.visible = false;
        this.glbUpgradesGroup.add(inst);
      }
    });
    await safeRun('benches', async () => {
      const benchGlb = await this.loadGlbAsync('/models/openworld/park-bench.glb');
      if (this.disposed || !benchGlb) return;
      const inst = buildInstancedFromGlb(benchGlb, this.parkBenchSpots, { normalizeBy: 'maxHoriz', targetSize: 2.3 });
      if (inst) this.glbUpgradesGroup.add(inst);
    });
    await safeRun('umbrellas', async () => {
      const umbGlb = await this.loadGlbAsync('/models/openworld/patio-umbrella.glb');
      if (this.disposed || !umbGlb) return;
      const inst = buildInstancedFromGlb(umbGlb, this.beachUmbrellaSpots, { normalizeBy: 'height', targetSize: 3.1 });
      if (inst) this.glbUpgradesGroup.add(inst);
    });
    await safeRun('fountains', async () => {
      const fountGlb = await this.loadGlbAsync('/models/openworld/stone-garden-fountain.glb');
      if (this.disposed || !fountGlb) return;
      for (const fp of this.parkFountainSpots) {
        const prop = buildNormalizedGlbProp(fountGlb, 4.2, 'height', 0.05, 0, { envMapIntensity: 1.25 });
        prop.position.set(fp.x, 0, fp.z);
        this.glbUpgradesGroup.add(prop);
      }
    });
    await safeRun('ferris_wheel', async () => {
      const fwGlb = await this.loadGlbAsync('/models/openworld/ferris-wheel.glb');
      if (this.disposed || !fwGlb) return;
      const fw = buildNormalizedGlbProp(fwGlb, 32, 'height', 0.3, Math.PI * 0.5, { envMapIntensity: 1.3 });
      fw.position.set(200, 0, 48);
      if (this.ferrisWheel?.parent) this.ferrisWheel.parent.visible = false;
      this.ferrisGlbWrap = fw;
      this.glbUpgradesGroup.add(fw);
    });
    await this.waitMs(160);

    // 10. Real 3D Store Display Items inside Atelier Drip (Jerseys)
    await safeRun('jerseys', async () => {
      const jerseyGlb = await this.loadGlbAsync('/models/openworld/blank-soccer-jersey.glb');
      if (this.disposed || !jerseyGlb) return;
      for (const item of this.walkInStores.items) {
        if (item.kind === 'outfit' && !item.upgradedGlb) {
          const outfit = OUTFIT_CATALOG.find((o) => o.id === item.id);
          while (item.turntable.children.length > 0) item.turntable.remove(item.turntable.children[0]);
          const prop = buildNormalizedGlbProp(jerseyGlb, 1.35, 'height', 0.25, 0, { envMapIntensity: 1.2 });
          if (outfit) {
            prop.traverse((o) => {
              const m = o as THREE.Mesh;
              if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial) {
                const cm = m.material.clone();
                cm.color.set(outfit.jerseyPrimary);
                m.material = cm;
              }
            });
          }
          item.turntable.add(prop);
          item.upgradedGlb = true;
        }
      }
    });

    // 11. Upgrade the Sunset 1v1 Arena rival with Mixamo rig + active rival face
    await safeRun('rival', async () => {
      if (!this.playerTemplate) return;
      const rv = STREET_RIVALS[this.activeRivalIdx];
      const extra = await this.assetLoader.loadHeadTemplates([rv.headVariant]);
      if (!this.disposed) {
        this.headTemplates = { ...(this.headTemplates || {}), ...extra };
        this.spawnStreetRivalRig();
      }
    });

    // 12. Load ALL 6 real home furniture GLBs for BOTH owned homes & Casa Living 3D Showroom!
    for (const obj of HOME_OBJECT_CATALOG) {
      if (this.disposed) return;
      this.loadSingleHomeObject(obj.id);
      await this.waitMs(220);
    }
  }

  private loadSingleHomeObject(objId: HomeObjectId): void {
    if (this.homeGlbCache.has(objId) || this.loadingHomeIds.has(objId)) return;
    const obj = HOME_OBJECT_CATALOG.find((o) => o.id === objId);
    if (!obj) return;
    this.loadingHomeIds.add(objId);
    this.dracoCtx.loader.load(
      obj.modelUrl,
      (gltf) => {
        this.loadingHomeIds.delete(objId);
        if (this.disposed) return;
        this.homeGlbCache.set(obj.id, gltf.scene);
        this.syncOwnedHomeFurniture();
        if (obj.id === 'retro_boombox') {
          const courtBox = normalizeGlbToTargetSize(gltf.scene, 0.85);
          courtBox.position.set(this.duelCourt.center.x - 10.5, 0.08, this.duelCourt.center.z + 8);
          courtBox.rotation.y = Math.PI * 0.4;
          this.scene.add(courtBox);
        }
        // Populate Casa Living 3D Showroom pedestal with real rotating GLB!
        for (const item of this.walkInStores.items) {
          if (item.kind === 'furniture' && item.id === obj.id && !item.upgradedGlb) {
            while (item.turntable.children.length > 0) item.turntable.remove(item.turntable.children[0]);
            const display = normalizeGlbToTargetSize(gltf.scene, Math.min(2.2, obj.targetSize));
            item.turntable.add(display);
            item.upgradedGlb = true;
          }
        }
      },
      undefined,
      () => {
        this.loadingHomeIds.delete(objId);
      },
    );
  }

  public ensureFurnitureLoaded(): void {
    if (this.allFurnitureRequested) return;
    this.allFurnitureRequested = true;
    HOME_OBJECT_CATALOG.forEach((obj, idx) => {
      this.scheduleTimer(idx * 240, () => this.loadSingleHomeObject(obj.id));
    });
  }

  private swapActivePlayerCarMesh(): void {
    const def = getCarById(this.worldState.activeCarId);
    if (def.modelType === 'concept') {
      if (this.conceptTemplate) {
        this.replacePlayerCarRig(buildCarRigFromConceptGlb(this.conceptTemplate, def));
      } else if (!this.conceptLoading) {
        this.conceptLoading = true;
        this.dracoCtx.loader.load(
          '/models/openworld/car_concept.glb',
          (gltf) => {
            this.conceptLoading = false;
            if (this.disposed) return;
            this.conceptTemplate = gltf.scene;
            if (getCarById(this.worldState.activeCarId).modelType === 'concept') {
              this.replacePlayerCarRig(buildCarRigFromConceptGlb(gltf.scene, getCarById(this.worldState.activeCarId)));
            }
          },
          undefined,
          () => {
            this.conceptLoading = false;
          },
        );
      }
      return;
    }
    if (this.ferrariTemplate) {
      this.replacePlayerCarRig(buildCarRigFromFerrariGlb(this.ferrariTemplate, def));
    } else {
      applyCarPaint(this.playerCarRig, def);
    }
  }

  private replacePlayerCarRig(next: LoadedCarRig): void {
    const wasInCar = this.inCar;
    if (wasInCar && this.playerRig.joints.root.parent === this.playerCarRig.bodyTilt) {
      this.scene.add(this.playerRig.joints.root);
    }
    this.scene.remove(this.playerCarRig.root);
    disposeCarRig(this.playerCarRig);
    this.playerCarRig = next;
    this.playerCarRig.root.position.copy(this.carPos);
    this.playerCarRig.root.rotation.y = this.carYaw;
    this.scene.add(this.playerCarRig.root);
    if (wasInCar) this.mountPlayerInsideCar();
    this.applyCarLightingState();
  }

  private mountPlayerInsideCar(): void {
    const def = getCarById(this.worldState.activeCarId);
    this.playerCarRig.bodyTilt.add(this.playerRig.joints.root);
    this.playerRig.joints.shadowDisc.visible = false;
    this.playerRig.joints.root.visible = true;
    // Seat player visibly inside the cockpit behind the transparent windshield!
    if (def.modelType === 'concept') {
      this.playerRig.joints.root.position.set(-0.32, 0.14, -0.05);
      this.playerRig.joints.root.scale.setScalar(0.6);
    } else {
      this.playerRig.joints.root.position.set(-0.35, 0.18, -0.08);
      this.playerRig.joints.root.scale.setScalar(0.62);
    }
    this.playerRig.joints.root.rotation.set(0, 0, 0);
  }

  private mountPlayerOnBoat(boat: DrivableBoat): void {
    boat.bodyTilt.add(this.playerRig.joints.root);
    this.playerRig.joints.shadowDisc.visible = false;
    this.playerRig.joints.root.visible = true;
    this.playerRig.joints.root.scale.setScalar(0.95);
    this.playerRig.joints.root.position.set(boat.helmOffset.x, boat.helmOffset.y, boat.helmOffset.z);
    this.playerRig.joints.root.rotation.set(0, 0, 0);
  }

  private unmountPlayerToWorld(): void {
    if (this.playerRig.joints.root.parent !== this.scene) {
      this.scene.add(this.playerRig.joints.root);
    }
    this.playerRig.joints.root.scale.setScalar(1.0);
    this.playerRig.joints.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.joints.shadowDisc.visible = !this.swimming;
    this.playerRig.joints.root.visible = true;
  }

  private spawnStreetRivalRig(): void {
    const rv = STREET_RIVALS[this.activeRivalIdx];
    if (this.rivalRig) {
      this.scene.remove(this.rivalRig.joints.root);
      this.rivalRig.dispose();
    }
    const rProfile: PlayerProfile = {
      ...this.playerProfile,
      id: rv.id,
      name: rv.name,
      shirtName: rv.name.toUpperCase(),
      appearance: {
        ...this.playerProfile.appearance,
        headVariant: rv.headVariant,
        skinHex: rv.skinHex,
        jerseyPrimary: rv.jerseyPrimary,
        jerseySecondary: rv.jerseySecondary,
        jerseyAccent: rv.jerseyAccent,
        shortsHex: rv.shortsHex,
        socksHex: rv.socksHex,
      },
    };
    this.rivalRig = new PlayerRig(rProfile);
    this.rivalRig.setActiveIndicator(false);
    this.rivalRig.setNameplateVisible(false);
    if (this.playerTemplate) {
      this.rivalRig.attachUploadedGlb(this.playerTemplate.scene, this.playerTemplate.animations, this.headTemplates, false);
    }
    // Stand strictly inside SUNSET 1V1 ARENA (NEVER inside Practice Cage!)
    this.rivalPos.set(this.duelCourt.challengerSpot.x, 0, this.duelCourt.challengerSpot.z - 1.2);
    this.rivalRig.joints.root.position.copy(this.rivalPos);
    this.scene.add(this.rivalRig.joints.root);
  }

  private syncOwnedHomeFurniture(): void {
    for (const h of this.houses) {
      h.forSaleSign.visible = !this.worldState.ownedHouses.includes(h.def.id);
      if (!this.worldState.ownedHouses.includes(h.def.id)) continue;
      while (h.interiorAnchor.children.length > 0) {
        h.interiorAnchor.remove(h.interiorAnchor.children[0]);
      }
      const slots = [
        { x: -1.8, z: -2.4, yaw: Math.PI * 0.5 },
        { x: -1.2, z: 2.3, yaw: Math.PI * 0.25 },
        { x: 1.8, z: -3.2, yaw: 0.25 },
        { x: 1.6, z: 3.1, yaw: Math.PI },
        { x: -3.4, z: 0.0, yaw: Math.PI * 0.5 },
        { x: 0.0, z: -3.8, yaw: 0 },
      ];
      this.worldState.ownedHomeObjects.forEach((objId, idx) => {
        const slot = slots[idx % slots.length];
        const def = HOME_OBJECT_CATALOG.find((o) => o.id === objId);
        const tpl = this.homeGlbCache.get(objId);
        const item = tpl ? normalizeGlbToTargetSize(tpl, def?.targetSize ?? 1.2) : buildHomeObjectPlaceholder(objId);
        item.position.set(slot.x, 0, slot.z);
        item.rotation.y = slot.yaw;
        h.interiorAnchor.add(item);
      });
    }
  }

  private rebuildStaticBlips(): void {
    this.staticBlips = [
      ...this.houses.map((h) => ({
        x: h.def.pos.x,
        z: h.def.pos.z,
        color: this.worldState.ownedHouses.includes(h.def.id) ? '#22c55e' : '#fbbf24',
        kind: (this.worldState.ownedHouses.includes(h.def.id) ? 'house' : 'house_sale') as RadarBlip['kind'],
        label: h.def.name,
      })),
      { x: 34, z: 26, color: '#f43f5e', kind: 'store', label: 'Drip' },
      { x: 34, z: 4, color: '#38bdf8', kind: 'store', label: 'Home' },
      { x: 35, z: -18, color: '#f59e0b', kind: 'store', label: 'Cars' },
      { x: -50, z: -58, color: '#4ade80', kind: 'park', label: 'Park' },
      { x: this.practiceCourt.center.x, z: this.practiceCourt.center.z, color: '#22c55e', kind: 'court', label: 'Practice' },
      { x: this.duelCourt.center.x, z: this.duelCourt.center.z, color: '#38bdf8', kind: 'duel', label: '1v1 Arena' },
      { x: 200, z: 48, color: '#f472b6', kind: 'pier', label: 'Pier' },
      { x: 168, z: 36, color: '#0ea5e9', kind: 'boat', label: 'Boats' },
      { x: this.stadiumTunnelPos.x, z: this.stadiumTunnelPos.z, color: '#1df59c', kind: 'stadium', label: 'Stadium' },
    ];
  }

  public syncState(next: OpenWorldState, playerProfile?: PlayerProfile): void {
    const prevCar = this.worldState.activeCarId;
    const prevOutfit = this.worldState.activeOutfitId;
    const prevTime = this.worldState.timeOfDay;
    const prevHouses = this.worldState.ownedHouses.length;
    const prevObjs = this.worldState.ownedHomeObjects.length;
    this.worldState = next;
    if (playerProfile) this.playerProfile = playerProfile;

    if (prevCar !== next.activeCarId) this.swapActivePlayerCarMesh();
    if (prevOutfit !== next.activeOutfitId) {
      const outfit = getOutfitById(next.activeOutfitId);
      const nextProf = this.makeOutfitProfile(this.playerProfile, outfit);
      const pos = this.playerRig.joints.root.position.clone();
      const yaw = this.playerRig.joints.root.rotation.y;
      const vis = this.playerRig.joints.root.visible;
      this.scene.remove(this.playerRig.joints.root);
      this.playerRig.dispose();
      this.playerRig = new PlayerRig(nextProf);
      this.playerRig.setActiveIndicator(false);
      this.playerRig.setNameplateVisible(false);
      if (this.playerTemplate) {
        this.playerRig.attachUploadedGlb(this.playerTemplate.scene, this.playerTemplate.animations, this.headTemplates, false);
      }
      this.playerRig.joints.root.position.copy(pos);
      this.playerRig.joints.root.rotation.y = yaw;
      this.playerRig.joints.root.visible = vis;
      this.scene.add(this.playerRig.joints.root);
    }
    if (prevTime !== next.timeOfDay) this.applyTimeOfDay(next.timeOfDay);
    if (prevHouses !== next.ownedHouses.length || prevObjs !== next.ownedHomeObjects.length) {
      for (const objId of next.ownedHomeObjects) this.loadSingleHomeObject(objId);
      this.syncOwnedHomeFurniture();
      this.rebuildStaticBlips();
    }
  }

  public triggerHousePurchaseCutscene(houseId: HouseId): void {
    this.showcaseHouseId = houseId;
    const h = getHouseById(houseId);
    this.startCutscene('house_buy', 4.0, h.name.toUpperCase(), 'Keys unlocked · Move in anytime');
    this.playChime();
  }

  public teleportToHouse(houseId: HouseId): void {
    const h = getHouseById(houseId);
    this.cutscene = 'none';
    this.streetMode = 'none';
    this.activeCourt = 'none';
    this.ballOwner = 'none';
    this.insideStadium = false;
    this.trainingActive = false;
    this.trainingProgress = 0;
    this.closeDialogue();
    this.closeInspectedCar();
    this.exitCar();
    this.playerPos.set(h.spawnPos.x, 0, h.spawnPos.z);
    this.playerYaw = h.spawnPos.yaw;
    this.camYaw = h.spawnPos.yaw;
    this.carPos.set(h.spawnPos.x + (h.id === 'oceanfront_mansion' ? -5 : 5), 0, h.spawnPos.z + 6);
    this.carYaw = 0;
    this.syncActorTransforms();
    this.snapCameraBehindPlayer();
  }

  public teleportToLocation(dest: FastTravelId): void {
    this.cutscene = 'none';
    this.cutsceneTime = 0;
    this.streetMode = 'none';
    this.activeCourt = 'none';
    this.ballOwner = 'none';
    this.insideStadium = false;
    this.trainingActive = false;
    this.trainingProgress = 0;
    this.closeDialogue();
    this.closeInspectedCar();
    this.streetBanner = null;
    this.activeStoreTriggerCooldown = 1.8;
    this.challengeRingCooldown = 1.8;
    this.stadiumTunnelTriggered = false;
    this.exitCar();

    if (dest === 'home') {
      this.teleportToHouse(this.worldState.activeHouseId);
      return;
    }

    const targets: Record<Exclude<FastTravelId, 'home'>, { px: number; pz: number; yaw: number; cx: number; cz: number; cyaw: number }> = {
      stadium: { px: 4, pz: -64, yaw: Math.PI, cx: 12, cz: -58, cyaw: Math.PI },
      practice: { px: -2, pz: 4, yaw: -Math.PI * 0.5, cx: 6, cz: 14, cyaw: 0 },
      court: { px: -2, pz: 4, yaw: -Math.PI * 0.5, cx: 6, cz: 14, cyaw: 0 },
      duel: { px: 34, pz: 18, yaw: Math.PI * 0.5, cx: 28, cz: 26, cyaw: 0 },
      park: { px: -28, pz: -58, yaw: -Math.PI * 0.5, cx: -22, cz: -52, cyaw: Math.PI * 0.5 },
      drip: { px: 24, pz: 26, yaw: Math.PI * 0.5, cx: 15, cz: 32, cyaw: 0 },
      furniture: { px: 24, pz: 4, yaw: Math.PI * 0.5, cx: 15, cz: 10, cyaw: 0 },
      cars: { px: 24, pz: -18, yaw: Math.PI * 0.5, cx: 15, cz: -12, cyaw: 0 },
      pier: { px: 160, pz: 48, yaw: Math.PI * 0.5, cx: 104, cz: 48, cyaw: Math.PI * 0.5 },
      boats: { px: 162, pz: 42, yaw: Math.PI * 0.4, cx: 104, cz: 48, cyaw: Math.PI * 0.5 },
      boardwalk: { px: 126, pz: 12, yaw: Math.PI * 0.5, cx: 96, cz: 18, cyaw: 0 },
    };
    if (this.activeBoat) this.exitBoat();
    const t = targets[dest];
    this.playerPos.set(t.px, 0, t.pz);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = t.yaw;
    this.camYaw = t.yaw;
    this.carPos.set(t.cx, 0, t.cz);
    this.carYaw = t.cyaw;
    this.swimming = false;
    this.syncActorTransforms();
    this.snapCameraBehindPlayer();
  }

  private syncActorTransforms(): void {
    this.unmountPlayerToWorld();
    this.playerRig.joints.root.position.copy(this.playerPos);
    this.playerRig.joints.root.rotation.y = this.playerYaw;
    this.playerCarRig.root.position.copy(this.carPos);
    this.playerCarRig.root.rotation.y = this.carYaw;
  }

  public closeStorePanel(): void {
    this.activeStoreTriggerCooldown = 2.2;
    this.currentStoreZone = 'none';
  }

  public triggerInteract(): void {
    if (this.cutscene !== 'none') {
      this.skipCutscene();
      return;
    }
    if (this.activeDialogue) {
      return;
    }
    if (this.inCar) {
      this.exitCar();
      return;
    }
    if (this.activeBoat) {
      this.exitBoat();
      return;
    }
    // 0. Inside Stadium Arches (Matchday kickoff or Exit tunnel)
    if (this.insideStadium) {
      const dm = Math.hypot(this.playerPos.x - STADIUM_MATCH_ARCH_POS.x, this.playerPos.z - STADIUM_MATCH_ARCH_POS.z);
      if (dm < 4.5) {
        this.requestStadiumMatchFromInside();
        return;
      }
      const de = Math.hypot(this.playerPos.x - STADIUM_EXIT_POS.x, this.playerPos.z - STADIUM_EXIT_POS.z);
      if (de < 4.5) {
        this.exitStadiumInterior();
        return;
      }
    }
    // 1. Talk to nearby Story NPC!
    if (this.nearNpc) {
      this.talkToNpc(this.nearNpc.def.id);
      return;
    }
    // 2. Direct 3D Walk-In Store Purchase / Dealership Car Inspection!
    if (this.focusedStoreItem) {
      if (this.focusedStoreItem.kind === 'car') {
        this.inspectStoreCar(this.focusedStoreItem.id as CarId);
        return;
      }
      const hudItem = this.buildFocusedStoreItemHud(this.focusedStoreItem);
      this.callbacks.onBuyStoreItem?.(hudItem);
      return;
    }
    // 3. Board nearby Boat / Yacht / Jet Ski!
    const nb = this.findNearestBoat(9.5);
    if (nb) {
      this.enterBoat(nb);
      return;
    }
    // 4. Enter player Car!
    const dc = Math.hypot(this.playerPos.x - this.carPos.x, this.playerPos.z - this.carPos.z);
    if (dc < 5.0 && this.streetMode !== 'duel' && !this.insideStadium) {
      this.enterCar();
    }
  }

  public talkToNpc(npcId?: StoryNpcId, isStoreGreeting = false): void {
    const id = npcId ?? this.nearNpc?.def.id;
    if (!id) return;
    const payload = buildNpcDialogue(id, this.worldState, isStoreGreeting);
    this.activeDialogue = payload;
    this.callbacks.onDialogueChange?.(payload);
  }

  public chooseDialogueOption(choiceId: string): { reply: string; closed: boolean } {
    if (!this.activeDialogue) return { reply: '', closed: true };
    const d = this.activeDialogue;
    const choice = d.choices.find((c) => c.id === choiceId);
    if (!choice) {
      this.closeDialogue();
      return { reply: '', closed: true };
    }
    if (choice.cashDelta || choice.repDelta || choice.bondDelta || choice.advanceStory) {
      this.callbacks.onStoryReward?.(
        choice.cashDelta ?? 0,
        choice.repDelta ?? 0,
        d.npcId,
        choice.bondDelta ?? 1,
        Boolean(choice.advanceStory),
      );
    }
    this.activeDialogue = null;
    this.callbacks.onDialogueChange?.(null);

    if (choice.action === 'start_training') {
      if (!this.insideStadium) this.enterStadiumInterior();
      this.startTrainingDrill();
    } else if (choice.action === 'launch_match') {
      this.requestStadiumMatchFromInside();
    } else if (choice.action === 'open_cars') {
      this.callbacks.onEnterStore('cars');
    } else if (choice.action === 'open_drip') {
      this.callbacks.onEnterStore('drip');
    } else if (choice.action === 'open_furniture') {
      this.callbacks.onEnterStore('furniture');
    }
    return { reply: choice.reply, closed: true };
  }

  public closeDialogue(): void {
    this.activeDialogue = null;
    this.callbacks.onDialogueChange?.(null);
  }

  public inspectStoreCar(carId: CarId): void {
    this.inspectedCarId = carId;
    this.callbacks.onInspectDealershipCar?.(carId);
    const item = this.walkInStores.items.find((i) => i.kind === 'car' && i.id === carId);
    if (item) {
      // Smoothly frame the clicked car in the Apex Motors parking lot!
      this.camCurrentLook.lerp(item.worldPos, 0.25);
    }
  }

  public closeInspectedCar(): void {
    this.inspectedCarId = null;
    this.callbacks.onInspectDealershipCar?.(null);
  }

  public enterStadiumInterior(): void {
    this.exitCar();
    if (this.activeBoat) this.exitBoat();
    this.insideStadium = true;
    this.streetMode = 'none';
    this.activeCourt = 'none';
    this.ballOwner = 'none';
    this.stadiumExitCooldown = 2.0;
    this.stadiumMatchCooldown = 2.5;
    this.playerPos.set(STADIUM_INTERIOR_CENTER.x, 0, STADIUM_INTERIOR_CENTER.z + 30);
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.ballPos.set(STADIUM_INTERIOR_CENTER.x, 0.22, STADIUM_INTERIOR_CENTER.z + 20);
    this.ballVel.set(0, 0, 0);
    this.snapCameraBehindPlayer();
    this.streetBanner = 'LEGENDS ARENA · TALK TO COACH CARLOS FOR TRAINING';
    this.streetBannerTimer = 3.2;
  }

  public exitStadiumInterior(): void {
    this.insideStadium = false;
    this.trainingActive = false;
    this.ballOwner = 'none';
    this.playerPos.set(this.stadiumTunnelPos.x, 0, this.stadiumTunnelPos.z + 10);
    this.playerYaw = 0;
    this.camYaw = 0;
    this.snapCameraBehindPlayer();
  }

  public requestStadiumMatchFromInside(): void {
    this.silenceEngine();
    this.callbacks.onRequestStadiumMatch();
  }

  public startTrainingDrill(explicitType?: TrainingDrillType): void {
    if (!this.insideStadium) this.enterStadiumInterior();
    if (explicitType) {
      const idx = TRAINING_DRILLS.findIndex((d) => d.type === explicitType);
      this.trainingDrillIdx = idx >= 0 ? idx : 0;
    }
    this.trainingActive = true;
    this.trainingProgress = 0;
    const drill = TRAINING_DRILLS[this.trainingDrillIdx % TRAINING_DRILLS.length];
    this.ballPos.set(this.playerPos.x + Math.sin(this.playerYaw) * 1.2, 0.22, this.playerPos.z + Math.cos(this.playerYaw) * 1.2);
    this.ballVel.set(0, 0, 0);
    this.ballOwner = 'user';
    this.streetBanner = `${drill.title.toUpperCase()} · ${drill.coachOrder}`;
    this.streetBannerTimer = 3.4;
    this.playChime();
  }

  private advanceTrainingProgress(type: TrainingDrillType): void {
    if (!this.trainingActive || !this.insideStadium) return;
    const drill = TRAINING_DRILLS[this.trainingDrillIdx % TRAINING_DRILLS.length];
    if (drill.type !== type) return;
    this.trainingProgress += 1;
    if (this.trainingProgress >= drill.targetCount) {
      this.trainingActive = false;
      this.trainingDrillIdx = (this.trainingDrillIdx + 1) % TRAINING_DRILLS.length;
      this.trainingProgress = 0;
      this.callbacks.onTrainingReward?.(drill.rewardCash, drill.rewardRep, drill.title);
      this.streetBanner = `DRILL COMPLETE! +$${drill.rewardCash.toLocaleString()} · TALK TO COACH FOR NEXT`;
      this.streetBannerTimer = 3.4;
      this.playChime();
    } else {
      this.streetBanner = `${drill.title}: ${this.trainingProgress}/${drill.targetCount}`;
      this.streetBannerTimer = 1.6;
    }
  }

  private findNearestBoat(maxDist: number): DrivableBoat | null {
    let best: DrivableBoat | null = null;
    let bestD = maxDist;
    for (const b of this.boats) {
      const d = Math.hypot(this.playerPos.x - b.pos.x, this.playerPos.z - b.pos.z);
      const radius = b.targetLength * 0.45 + 3.8;
      if (d < Math.max(bestD, radius) && d < radius + 3.0) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  private enterBoat(boat: DrivableBoat): void {
    this.activeBoat = boat;
    this.swimming = false;
    this.swimRing.visible = false;
    this.mountPlayerOnBoat(boat);
    this.startCutscene('boat_enter', 0.9, boat.name.toUpperCase(), 'WASD Sail · Shift Turbo · E Exit');
    this.startEngineAudio();
  }

  private exitBoat(): void {
    if (!this.activeBoat) return;
    const b = this.activeBoat;
    b.speed *= 0.25;
    this.activeBoat = null;
    this.silenceEngine();
    const outX = b.pos.x - Math.cos(b.yaw) * 4.5;
    const outZ = b.pos.z + Math.sin(b.yaw) * 4.5;
    this.playerPos.set(outX, outX > 149 ? -0.35 : 0, outZ);
    this.playerYaw = b.yaw;
    this.unmountPlayerToWorld();
    this.playerRig.joints.root.position.copy(this.playerPos);
  }

  private getCurrentCourt(): StreetCourtRefs {
    return this.activeCourt === 'duel' ? this.duelCourt : this.practiceCourt;
  }

  private isOnAnyPitch(): boolean {
    return this.insideStadium || this.streetMode !== 'none';
  }

  // Shoot STRAIGHT in the direction the player is looking (camYaw) — works on BOTH goals!
  public triggerShoot(power = 1.0): void {
    if (this.inCar || this.activeBoat || !this.isOnAnyPitch()) return;
    if (this.ballOwner === 'user' || this.playerPos.distanceTo(this.ballPos) < 3.0) {
      const aimX = Math.sin(this.camYaw);
      const aimZ = Math.cos(this.camYaw);
      const speed = THREE.MathUtils.clamp(21.5 * power, 16, 28);
      const loft = THREE.MathUtils.clamp(2.9 * power, 2.2, 4.4);
      this.ballVel.set(aimX * speed, loft, aimZ * speed);
      this.ballOwner = 'none';
      this.ballKickCooldown = 0.42;
      this.playerYaw = this.camYaw;
      this.playerRig.triggerKick(power < 0.9);
      this.playKickSound();
    }
  }

  // Driven ground Pass aimed along camera look (snaps smartly to teammates in Stadium Training!)
  public triggerPass(): void {
    if (this.inCar || this.activeBoat || !this.isOnAnyPitch()) return;
    if (this.ballOwner !== 'user' && this.playerPos.distanceTo(this.ballPos) > 3.0) return;

    let aimX = Math.sin(this.camYaw);
    let aimZ = Math.cos(this.camYaw);
    let hitTeammate = false;

    if (this.insideStadium) {
      let bestDot = 0.55;
      for (const tm of this.stadiumInterior.teammates) {
        const dx = tm.pos.x - this.playerPos.x;
        const dz = tm.pos.z - this.playerPos.z;
        const dl = Math.hypot(dx, dz);
        if (dl < 2 || dl > 36) continue;
        const dot = (dx / dl) * aimX + (dz / dl) * aimZ;
        if (dot > bestDot) {
          bestDot = dot;
          aimX = dx / dl;
          aimZ = dz / dl;
          hitTeammate = true;
        }
      }
      if (hitTeammate) {
        this.advanceTrainingProgress('passing');
      }
    }

    this.ballVel.set(aimX * 16.5, 0.55, aimZ * 16.5);
    this.ballOwner = 'none';
    this.ballKickCooldown = 0.36;
    this.playerYaw = Math.atan2(aimX, aimZ);
    this.playerRig.triggerPass();
    this.playKickSound();
  }

  // Lofted Through Ball in camera look direction!
  public triggerThroughBall(): void {
    if (this.inCar || this.activeBoat || !this.isOnAnyPitch()) return;
    if (this.ballOwner !== 'user' && this.playerPos.distanceTo(this.ballPos) > 3.0) return;
    const aimX = Math.sin(this.camYaw);
    const aimZ = Math.cos(this.camYaw);
    this.ballVel.set(aimX * 18.5, 4.9, aimZ * 18.5);
    this.ballOwner = 'none';
    this.ballKickCooldown = 0.42;
    this.playerYaw = this.camYaw;
    this.playerRig.triggerPass();
    this.playKickSound();
    this.streetBanner = 'THROUGH BALL';
    this.streetBannerTimer = 0.9;
  }

  // 4 Real Working Cycling Skill Moves!
  public triggerSkillMove(): void {
    if (this.inCar || this.activeBoat || !this.isOnAnyPitch()) return;
    const skills = ['Rainbow Flick', 'Roulette Spin', 'Heel Burst', 'Elastico Feint'] as const;
    const move = skills[this.skillCycleIdx % skills.length];
    this.skillCycleIdx = (this.skillCycleIdx + 1) % skills.length;
    this.activeSkillName = move;

    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const rx = -fz;
    const rz = fx;
    this.playerYaw = this.camYaw;

    if (move === 'Rainbow Flick') {
      this.playerRig.triggerRainbowFlick();
      this.playerPos.x += fx * 2.1;
      this.playerPos.z += fz * 2.1;
      if (this.ballOwner === 'user') {
        this.ballVel.set(fx * 9.5, 5.1, fz * 9.5);
        this.ballOwner = 'none';
        this.ballKickCooldown = 0.28;
      }
    } else if (move === 'Roulette Spin') {
      this.playerRig.triggerRouletteSpin(1);
      this.playerPos.x += fx * 2.0 + rx * 0.9;
      this.playerPos.z += fz * 2.0 + rz * 0.9;
      this.playerVel.set(fx * 11, 0, fz * 11);
    } else if (move === 'Heel Burst') {
      this.playerRig.triggerRouletteSpin(-1);
      this.playerPos.x += fx * 2.6;
      this.playerPos.z += fz * 2.6;
      this.playerVel.set(fx * 12.5, 0, fz * 12.5);
    } else {
      this.playerRig.triggerRainbowFlick();
      this.playerPos.x += fx * 1.9 - rx * 1.1;
      this.playerPos.z += fz * 1.9 - rz * 1.1;
      this.playerVel.set(fx * 11.2, 0, fz * 11.2);
    }

    this.playKickSound();
    this.streetBanner = `${move.toUpperCase()}!`;
    this.streetBannerTimer = 1.15;
    if (this.insideStadium) this.advanceTrainingProgress('skills');
  }

  public triggerTackle(): void {
    if (this.inCar || this.activeBoat || !this.isOnAnyPitch()) return;
    if (this.streetMode === 'duel' && this.ballOwner === 'rival' && this.playerPos.distanceTo(this.rivalPos) < 3.4) {
      this.ballOwner = 'user';
      this.playerRig.triggerTackle();
      this.playKickSound();
      this.streetBanner = 'CLEAN TACKLE!';
      this.streetBannerTimer = 1.0;
    } else {
      this.playerRig.triggerTackle();
      this.playerPos.x += Math.sin(this.camYaw) * 1.6;
      this.playerPos.z += Math.cos(this.camYaw) * 1.6;
      this.playKickSound();
    }
  }

  public triggerSkillSteal(): void {
    if (this.streetMode === 'duel' && this.ballOwner === 'rival' && this.playerPos.distanceTo(this.rivalPos) < 3.4) {
      this.triggerTackle();
    } else {
      this.triggerSkillMove();
    }
  }

  public leaveStreetCourt(): void {
    if (this.insideStadium) {
      this.exitStadiumInterior();
      return;
    }
    const ct = this.getCurrentCourt();
    const outX = this.activeCourt === 'duel' ? ct.center.x - ct.halfW - 3.5 : ct.center.x + ct.halfW + 3.5;
    this.streetMode = 'none';
    this.activeCourt = 'none';
    this.ballOwner = 'none';
    this.streetBanner = null;
    this.challengeRingCooldown = 3.0;
    this.playerPos.set(outX, 0, ct.center.z);
    this.playerYaw = Math.PI * 0.5;
    this.camYaw = Math.PI * 0.5;
  }

  public setTouchControls(moveX: number, moveY: number, sprint: boolean): void {
    this.touchMoveX = moveX;
    this.touchMoveY = moveY;
    this.touchSprint = sprint;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.silenceEngine();
  }

  public skipCutscene(): void {
    if (this.cutscene === 'none') return;
    const ended = this.cutscene;
    this.cutscene = 'none';
    this.cutsceneTime = 0;
    if (ended === 'intro') {
      this.callbacks.onIntroFinished();
      this.snapCameraBehindPlayer();
      // Only start loading heavy GLBs AFTER intro cutscene is cleanly finished!
      this.scheduleTimer(200, () => this.startDeferredAssetPipeline());
    } else if (ended === 'stadium_tunnel') {
      // Walk straight inside Legends Arena pitch — DO NOT auto-launch the match!
      this.enterStadiumInterior();
    } else if (ended === 'street_faceoff') {
      this.beginStreetDuelPlay();
    }
  }

  private applyTimeOfDay(tod: OpenWorldTimeOfDay): void {
    const isNight = tod === 'night';
    const isGolden = tod === 'golden';
    this.skyDome.updateTimeOfDay(tod);
    this.scene.fog = new THREE.FogExp2(isNight ? 0x0a1528 : isGolden ? 0xebb08f : 0xa5d2f5, isNight ? 0.0024 : 0.00145);
    this.sunLight.color.setHex(isNight ? 0x93c5fd : isGolden ? 0xffddb0 : 0xffffff);
    this.sunLight.intensity = isNight ? 0.55 : isGolden ? 2.4 : 2.3;
    this.sunDirOffset.set(isGolden ? 78 : 62, isGolden ? 44 : 74, 58);
    this.lastSunFocus.set(999, 0, 999);
    this.hemiLight.color.setHex(isNight ? 0x1e3a5f : isGolden ? 0xffdec0 : 0xcce8ff);
    this.hemiLight.groundColor.setHex(isNight ? 0x0b111b : 0x2a4030);
    this.hemiLight.intensity = isNight ? 0.58 : 0.96;
    this.renderer.toneMappingExposure = isNight ? 1.15 : isGolden ? 1.1 : 1.04;

    if (this.skylineGlassMat) this.skylineGlassMat.emissiveIntensity = isNight ? 1.45 : isGolden ? 0.58 : 0.1;
    if (this.lampBulbMat) this.lampBulbMat.emissiveIntensity = isNight ? 2.6 : isGolden ? 1.25 : 0.12;
    this.applyCarLightingState();
  }

  private applyCarLightingState(): void {
    const glow = this.worldState.timeOfDay === 'night' ? 2.4 : this.worldState.timeOfDay === 'golden' ? 1.1 : 0.35;
    const cones = this.worldState.timeOfDay !== 'day';
    for (const m of this.playerCarRig.headlightMats) m.emissiveIntensity = glow;
    for (const c of this.playerCarRig.headlightCones) c.visible = cones && this.inCar;
  }

  private startCutscene(kind: CutsceneKind, duration: number, title: string, subtitle: string): void {
    this.cutscene = kind;
    this.cutsceneTime = 0;
    this.cutsceneDuration = duration;
    this.cutsceneTitle = title;
    this.cutsceneSubtitle = subtitle;
  }

  private enterCar(): void {
    this.inCar = true;
    this.swimming = false;
    this.swimRing.visible = false;
    this.mountPlayerInsideCar();
    this.startCutscene('car_enter', 0.85, getCarById(this.worldState.activeCarId).name.toUpperCase(), 'Space Handbrake · Shift Boost · E Exit');
    this.applyCarLightingState();
    this.startEngineAudio();
  }

  private exitCar(): void {
    if (!this.inCar) return;
    this.inCar = false;
    this.carSpeed *= 0.25;
    this.drifting = false;
    this.silenceEngine();
    const sideX = Math.cos(this.carYaw) * 2.2;
    const sideZ = -Math.sin(this.carYaw) * 2.2;
    this.playerPos.set(this.carPos.x - sideX, 0, this.carPos.z - sideZ);
    this.playerYaw = this.carYaw;
    this.unmountPlayerToWorld();
    this.playerRig.joints.root.position.copy(this.playerPos);
    this.applyCarLightingState();
  }

  private beginStreetDuelPlay(): void {
    this.streetMode = 'duel';
    this.activeCourt = 'duel';
    this.resetStreetKickoff();
    this.streetBanner = `VS ${STREET_RIVALS[this.activeRivalIdx].name.toUpperCase()} · FIRST TO 3`;
    this.streetBannerTimer = 2.0;
  }

  private resetStreetKickoff(): void {
    const ct = this.duelCourt;
    this.playerPos.set(ct.center.x, 0, ct.center.z + 6.5);
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.rivalPos.set(ct.center.x, 0, ct.center.z - 6.5);
    this.rivalYaw = 0;
    this.ballPos.set(ct.center.x, 0.22, ct.center.z + 3.2);
    this.ballVel.set(0, 0, 0);
    this.ballOwner = 'none';
  }

  private snapCameraBehindPlayer(): void {
    // Tight GTA 6 right-shoulder framing
    const dist = 2.38;
    const shoulder = 0.52;
    const rx = -Math.cos(this.camYaw) * shoulder;
    const rz = Math.sin(this.camYaw) * shoulder;
    this.camCurrentPos.set(this.playerPos.x - Math.sin(this.camYaw) * dist + rx, 1.56, this.playerPos.z - Math.cos(this.camYaw) * dist + rz);
    this.camCurrentLook.set(this.playerPos.x + Math.sin(this.camYaw) * 1.45 + rx * 0.42, 1.38, this.playerPos.z + Math.cos(this.camYaw) * 1.45 + rz * 0.42);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    this.camera.fov = 48;
    this.lastCameraFov = 48;
    this.camera.updateProjectionMatrix();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.add(code);
    if (this.paused) return;
    if (code === 'KeyE') this.triggerInteract();
    if (code === 'KeyF') this.triggerShoot(1.0);
    if (code === 'KeyX') this.triggerPass();
    if (code === 'KeyC') this.triggerThroughBall();
    if (code === 'KeyQ') this.triggerSkillMove();
    if (code === 'Space' && !this.inCar && !this.activeBoat && this.isOnAnyPitch()) this.triggerTackle();
    if (code === 'Escape') {
      if (this.activeDialogue) this.closeDialogue();
      else if (this.inspectedCarId) this.closeInspectedCar();
      else if (this.cutscene !== 'none') this.skipCutscene();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.dragActive = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.ptrDownX = e.clientX;
    this.ptrDownY = e.clientY;
    this.ptrDownTime = performance.now();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragActive) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.camYaw -= dx * 0.0052;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0036, 0.06, 0.62);
    this.manualLookTimer = 1.6;
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.dragActive = false;
    // Detect crisp click/tap (not camera drag) to inspect ANY car inside Apex Motors parking lot!
    const moved = Math.hypot(e.clientX - this.ptrDownX, e.clientY - this.ptrDownY);
    const heldMs = performance.now() - this.ptrDownTime;
    if (moved < 9 && heldMs < 350 && !this.paused && this.cutscene === 'none' && !this.activeDialogue) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.walkInStores.group.children, true);
      for (const h of hits) {
        const carId = h.object.userData?.storeCarId as CarId | undefined;
        if (carId && h.distance < 34) {
          this.inspectStoreCar(carId);
          break;
        }
      }
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.silenceEngine();
    this.callbacks.onContextLost?.();
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.scene.environment = this.assetLoader.getDefaultEnv();
  };

  private onVisibilityChange = (): void => {
    this.mobilePaused = document.hidden;
    if (document.hidden) {
      this.keys.clear();
      this.silenceEngine();
    } else {
      this.lastTs = performance.now();
    }
  };

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    if (!this.mobilePaused && !this.paused && !this.contextLost) {
      try {
        this.update(dt);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        if (!this.loggedFrameError) {
          this.loggedFrameError = true;
          console.error('[OpenWorldEngine] Frame error:', err);
        }
      }
    }

    if (this.isSoftwareGl) {
      // Safe non-blocking throttle on software WebGL (zero fenceSync deadlock!)
      this.frameId = window.setTimeout(() => this.loop(performance.now()), 33);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.manualLookTimer > 0) this.manualLookTimer = Math.max(0, this.manualLookTimer - dt);
    if (this.activeStoreTriggerCooldown > 0) this.activeStoreTriggerCooldown = Math.max(0, this.activeStoreTriggerCooldown - dt);
    if (this.challengeRingCooldown > 0) this.challengeRingCooldown = Math.max(0, this.challengeRingCooldown - dt);
    if (this.stadiumExitCooldown > 0) this.stadiumExitCooldown = Math.max(0, this.stadiumExitCooldown - dt);
    if (this.stadiumMatchCooldown > 0) this.stadiumMatchCooldown = Math.max(0, this.stadiumMatchCooldown - dt);
    if (this.ballKickCooldown > 0) this.ballKickCooldown = Math.max(0, this.ballKickCooldown - dt);
    if (this.streetBannerTimer > 0) {
      this.streetBannerTimer -= dt;
      if (this.streetBannerTimer <= 0) this.streetBanner = null;
    }

    // Animated ocean shader, Ferris wheel spin, bobbing boats & rotating non-car store pedestals!
    this.oceanShader.update(this.elapsed, this.worldState.timeOfDay);
    if (this.ferrisWheel) this.ferrisWheel.rotation.z += dt * 0.14;
    if (this.ferrisGlbWrap) this.ferrisGlbWrap.rotation.z += dt * 0.1;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      if (b !== this.activeBoat) {
        b.pos.y = 0.0 + Math.sin(this.elapsed * 0.95 + i * 1.6) * 0.16;
        b.root.position.set(b.pos.x, b.pos.y, b.pos.z);
        b.bodyTilt.rotation.z = Math.sin(this.elapsed * 0.72 + i * 1.2) * 0.028;
        b.bodyTilt.rotation.x = Math.cos(this.elapsed * 0.65 + i) * 0.018;
      }
    }
    for (const item of this.walkInStores.items) {
      // Keep dealership parking-lot cars parked cleanly inside white bays! Only spin jerseys/decor.
      if (item.kind !== 'car') {
        item.turntable.rotation.y += dt * (item === this.focusedStoreItem ? 0.95 : 0.35);
        const scale = item === this.focusedStoreItem ? 1.1 + Math.sin(this.elapsed * 5) * 0.04 : 1.0;
        item.turntable.scale.setScalar(scale);
      }
    }
    // Animate Story NPCs (real Mixamo skeletal idle, bobbing quest gem, bright pulse on active chapter NPC)
    const obj = getStoryObjective(this.worldState);
    for (let i = 0; i < this.storyNpcs.length; i++) {
      const n = this.storyNpcs[i];
      const isQuest = n.def.id === obj.targetNpcId;
      n.marker.position.y = 2.42 + Math.sin(this.elapsed * (isQuest ? 4.2 : 2.1) + i) * 0.14;
      n.marker.rotation.y += dt * (isQuest ? 2.4 : 1.0);
      n.marker.scale.setScalar(isQuest ? 1.35 : 0.72);
      n.ringMat.opacity = isQuest ? 0.78 + Math.sin(this.elapsed * 3.8) * 0.2 : 0.38;
      n.rig.updateAnimation(dt, 0, 'idle');
    }
    // Animate Stadium training teammates jogging open rondo routes with real running animation
    for (const tm of this.stadiumInterior.teammates) {
      const nx = tm.baseX + Math.cos(this.elapsed * 0.55 + tm.phase) * 5.2;
      const nz = tm.baseZ + Math.sin(this.elapsed * 0.48 + tm.phase) * 4.5;
      const dx = nx - tm.pos.x;
      const dz = nz - tm.pos.z;
      const spd = dt > 0.0001 ? Math.hypot(dx, dz) / dt : 0;
      tm.pos.set(nx, 0, nz);
      tm.root.position.copy(tm.pos);
      if (Math.hypot(dx, dz) > 0.001) tm.root.rotation.y = Math.atan2(dx, dz);
      tm.rig.updateAnimation(dt, spd, spd > 0.4 ? 'run' : 'idle');
    }
    const pulse = 0.72 + Math.sin(this.elapsed * 3.0) * 0.28;
    if (this.stadiumHaloMat) this.stadiumHaloMat.color.setRGB(0.11 * pulse, 0.96 * pulse, 0.62 * pulse);
    if (this.tunnelHaloMat) this.tunnelHaloMat.color.setRGB(0.11 * pulse, 0.96 * pulse, 0.62 * pulse);
    this.duelCourt.challengeRing.scale.setScalar(1 + Math.sin(this.elapsed * 3.2) * 0.06);

    this.updateTraffic(dt);
    this.updateSmoke(dt);
    updateStreetGoalNetBulge(this.practiceCourt, dt);
    updateStreetGoalNetBulge(this.duelCourt, dt);
    updateStreetGoalNetBulge(this.stadiumInterior, dt);

    // Show crisp aim arrow along camera look direction whenever on a street court or stadium pitch!
    const showAim = !this.inCar && !this.activeBoat && this.isOnAnyPitch() && this.ballPos.distanceTo(this.playerPos) < 3.4;
    this.aimArrow.visible = showAim;
    if (showAim) {
      this.aimArrow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
      this.aimArrow.rotation.y = this.camYaw;
    }

    // Tight dynamic shadow frustum tracking player
    if (this.lastSunFocus.distanceToSquared(this.playerPos) > 16) {
      this.lastSunFocus.copy(this.playerPos);
      this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.sunLight.position.set(this.playerPos.x + this.sunDirOffset.x, this.sunDirOffset.y, this.playerPos.z + this.sunDirOffset.z);
      this.sunLight.target.updateMatrixWorld();
    }

    if (this.cutscene !== 'none') {
      this.updateCutscene(dt);
      this.playerRig.updateAnimation(dt, 0, this.animState);
      if (this.rivalRig) this.rivalRig.updateAnimation(dt, 0, 'idle');
      this.emitHud(dt);
      return;
    }

    if (this.activeBoat) this.updateBoating(dt);
    else if (this.inCar) this.updateDriving(dt);
    else this.updateOnFoot(dt);

    this.updateStreetFootball(dt);
    this.checkZeroButtonWalkIns();
    this.updateCamera(dt);
    this.emitHud(dt);
  }

  private updateCutscene(dt: number): void {
    this.cutsceneTime += dt;
    const t = THREE.MathUtils.clamp(this.cutsceneTime / Math.max(0.01, this.cutsceneDuration), 0, 1);
    const ease = t * t * (3 - 2 * t);

    if (this.cutscene === 'intro') {
      // Smooth ultra-safe flyover showcasing Giant City, Legends Arena, Sunset 1v1 Arena & Practice Cage!
      if (t < 0.36) {
        const k = t / 0.36;
        this.camera.position.set(THREE.MathUtils.lerp(75, 22, k), THREE.MathUtils.lerp(56, 32, k), THREE.MathUtils.lerp(-40, -76, k));
        this.camera.lookAt(0, 10, -140);
      } else if (t < 0.72) {
        const k = (t - 0.36) / 0.36;
        this.camera.position.set(THREE.MathUtils.lerp(95, 18, k), THREE.MathUtils.lerp(36, 18, k), THREE.MathUtils.lerp(36, 26, k));
        this.camera.lookAt(THREE.MathUtils.lerp(52, -20, k), 2, THREE.MathUtils.lerp(18, 4, k));
      } else {
        const k = (t - 0.72) / 0.28;
        const sm = k * k * (3 - 2 * k);
        const targetPos = this._v1.set(this.playerPos.x - 4.4, 2.2, this.playerPos.z);
        this.camera.position.lerpVectors(this._v2.set(18, 18, 26), targetPos, sm);
        this.camera.lookAt(this.playerPos.x, 1.5, this.playerPos.z);
      }
      if (Math.abs(this.lastCameraFov - 54) > 0.08) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, dt * 6);
        this.lastCameraFov = this.camera.fov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cutscene === 'car_enter') {
      const ox = Math.sin(this.carYaw) * THREE.MathUtils.lerp(2.8, 4.6, ease);
      const oz = Math.cos(this.carYaw) * THREE.MathUtils.lerp(2.8, 4.6, ease);
      this.camera.position.set(this.carPos.x - ox + Math.cos(this.carYaw) * (1 - ease) * 2.0, THREE.MathUtils.lerp(1.3, 1.9, ease), this.carPos.z - oz);
      this.camera.lookAt(this.carPos.x, 0.9, this.carPos.z);
    } else if (this.cutscene === 'boat_enter' && this.activeBoat) {
      const b = this.activeBoat;
      this.camera.position.set(b.pos.x - Math.sin(b.yaw) * 14 + Math.cos(b.yaw) * 4, 4.2, b.pos.z - Math.cos(b.yaw) * 14);
      this.camera.lookAt(b.pos.x, 1.2, b.pos.z);
    } else if (this.cutscene === 'street_faceoff') {
      const angle = t * Math.PI * 1.15;
      this.camera.position.set(this.duelCourt.center.x + Math.cos(angle) * 8.5, 2.0, this.duelCourt.center.z + Math.sin(angle) * 8.5);
      this.camera.lookAt(this.duelCourt.center.x, 1.35, this.duelCourt.center.z);
    } else if (this.cutscene === 'street_goal') {
      const target = this.lastStreetGoalScorer === 'user' ? this.playerPos : this.rivalPos;
      this.camera.position.set(target.x + Math.sin(t * 2.2) * 4.0, 1.55, target.z + Math.cos(t * 2.2) * 4.0);
      this.camera.lookAt(target.x, 1.35, target.z);
    } else if (this.cutscene === 'house_buy' && this.showcaseHouseId) {
      const h = getHouseById(this.showcaseHouseId);
      const ang = t * Math.PI * 0.9 - 0.35;
      this.camera.position.set(h.pos.x + Math.cos(ang) * 26, 9.5 + Math.sin(t * Math.PI) * 4, h.pos.z + Math.sin(ang) * 26);
      this.camera.lookAt(h.pos.x, 3.8, h.pos.z);
    } else if (this.cutscene === 'stadium_tunnel') {
      this.camera.position.set(Math.sin(t * 1.6) * 2.0, THREE.MathUtils.lerp(4.2, 2.0, ease), THREE.MathUtils.lerp(-66, -98, ease));
      this.camera.lookAt(0, 6.0, -142);
    }

    if (this.cutsceneTime >= this.cutsceneDuration) this.skipCutscene();
  }

  private updateOnFoot(dt: number): void {
    let moveFwd = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
      moveRight = this.touchMoveX;
      moveFwd = -this.touchMoveY;
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const len = Math.hypot(moveFwd, moveRight);
    if (len > 0.05) {
      moveFwd /= Math.max(1, len);
      moveRight /= Math.max(1, len);
      this._forward.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
      this._right.set(-this._forward.z, 0, this._forward.x);
      const tx = this._forward.x * moveFwd + this._right.x * moveRight;
      const tz = this._forward.z * moveFwd + this._right.z * moveRight;
      const targetSpd = sprinting ? 10.5 : 6.0;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, tx * targetSpd, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, tz * targetSpd, 14, dt);
      const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
      let dYaw = targetYaw - this.playerYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.playerYaw += dYaw * Math.min(1, dt * 14);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 16, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 16, dt);
    }

    // OPEN UNRESTRICTED ROAM (or bounded cleanly inside Walk-In Legends Arena pitch!)
    let nx = this.playerPos.x + this.playerVel.x * dt;
    let nz = this.playerPos.z + this.playerVel.z * dt;
    if (this.insideStadium) {
      nx = THREE.MathUtils.clamp(nx, this.stadiumInterior.center.x - this.stadiumInterior.halfW + 0.8, this.stadiumInterior.center.x + this.stadiumInterior.halfW - 0.8);
      nz = THREE.MathUtils.clamp(nz, this.stadiumInterior.center.z - this.stadiumInterior.halfL + 0.8, this.stadiumInterior.center.z + this.stadiumInterior.halfL - 0.8);
      this.playerPos.x = nx;
      this.playerPos.z = nz;
    } else {
      nx = THREE.MathUtils.clamp(nx, -260, 460);
      nz = THREE.MathUtils.clamp(nz, -240, 240);
      if (!this.hitsCollider(nx, this.playerPos.z, 0.45)) this.playerPos.x = nx;
      if (!this.hitsCollider(this.playerPos.x, nz, 0.45)) this.playerPos.z = nz;
    }

    // Auto-swim smoothly when walking past the beach shoreline (outside Marina Pier!)
    const onPier = this.playerPos.x >= 130 && this.playerPos.x <= 216 && Math.abs(this.playerPos.z - 48) < 6.8;
    const inSea = !this.insideStadium && this.playerPos.x > 149.5 && !onPier;
    this.swimming = inSea;
    if (inSea) {
      this.playerPos.y = -0.22 + Math.sin(this.elapsed * 3.1) * 0.08;
      this.playerRig.joints.shadowDisc.visible = false;
      this.swimRing.visible = true;
      this.swimRing.position.set(this.playerPos.x, -0.04, this.playerPos.z);
      this.swimRing.scale.setScalar(1 + Math.sin(this.elapsed * 3.6) * 0.14);
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, 0, 12, dt);
      this.playerRig.joints.shadowDisc.visible = true;
      this.swimRing.visible = false;
    }

    this.playerSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.animState = this.playerSpeed > 7.5 ? 'sprint' : this.playerSpeed > 0.6 ? 'run' : 'idle';
    this.playerRig.joints.root.position.copy(this.playerPos);
    this.playerRig.joints.root.rotation.y = this.playerYaw;
    this.playerRig.updateAnimation(dt, inSea ? Math.max(1.5, this.playerSpeed * 0.7) : this.playerSpeed, this.animState);
  }

  private updateBoating(dt: number): void {
    const b = this.activeBoat;
    if (!b) return;
    let throttle = 0;
    let steerInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
    if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
      steerInput = -this.touchMoveX;
      throttle = -this.touchMoveY;
    }
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const maxSpd = b.maxSpeed * (boost ? 1.3 : 1.0);
    if (throttle > 0) b.speed = Math.min(maxSpd, b.speed + b.accel * dt);
    else if (throttle < 0) b.speed = Math.max(-8, b.speed - b.accel * dt);
    else b.speed = THREE.MathUtils.damp(b.speed, 0, 1.2, dt);

    b.yaw += steerInput * b.turnRate * (0.45 + Math.min(0.8, Math.abs(b.speed) / 14)) * dt;
    const nx = THREE.MathUtils.clamp(b.pos.x + Math.sin(b.yaw) * b.speed * dt, 152, 540);
    const nz = THREE.MathUtils.clamp(b.pos.z + Math.cos(b.yaw) * b.speed * dt, -360, 360);
    b.pos.set(nx, -0.15 + Math.sin(this.elapsed * 1.4) * 0.14, nz);
    b.root.position.copy(b.pos);
    b.root.rotation.y = b.yaw;
    b.bodyTilt.rotation.x = THREE.MathUtils.damp(b.bodyTilt.rotation.x, -Math.min(0.11, Math.abs(b.speed) * 0.004), 6, dt);
    b.bodyTilt.rotation.z = THREE.MathUtils.damp(b.bodyTilt.rotation.z, steerInput * Math.min(0.18, Math.abs(b.speed) * 0.007), 6, dt);
    const wm = b.wakeMesh.material as THREE.MeshBasicMaterial;
    wm.opacity = Math.min(0.65, Math.abs(b.speed) * 0.025);
    this.playerPos.copy(b.pos);
    this.playerYaw = b.yaw;
    this.playerRig.updateAnimation(dt, 0, 'idle');
    this.updateEngineAudio(Math.abs(b.speed) / maxSpd);
  }

  private updateDriving(dt: number): void {
    const def = getCarById(this.worldState.activeCarId);
    let throttle = 0;
    let steerInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
    if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
      steerInput = -this.touchMoveX;
      throttle = -this.touchMoveY;
    }

    const handbrake = this.keys.has('Space');
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const maxSpd = def.topSpeedMps * (boost ? 1.25 : 1.0);

    if (handbrake) this.carSpeed = THREE.MathUtils.damp(this.carSpeed, 0, 2.8, dt);
    else if (throttle > 0) this.carSpeed = Math.min(maxSpd, this.carSpeed + def.accel * (boost ? 1.4 : 1.0) * dt);
    else if (throttle < 0) this.carSpeed = Math.max(-15, this.carSpeed - def.accel * 1.4 * dt);
    else this.carSpeed = THREE.MathUtils.damp(this.carSpeed, 0, 1.5, dt);

    this.carSteer = THREE.MathUtils.damp(this.carSteer, steerInput * 0.42, 10, dt);
    const turnScale = THREE.MathUtils.clamp(Math.abs(this.carSpeed) / 7.5, 0, 1) * (this.carSpeed >= 0 ? 1 : -1);
    this.carYaw += this.carSteer * def.handling * turnScale * (handbrake ? 1.48 : 1.0) * dt;
    this.drifting = handbrake && Math.abs(this.carSpeed) > 8 && Math.abs(steerInput) > 0.1;

    // Drive freely across the ENTIRE island, Central Park & Beach!
    const nx = THREE.MathUtils.clamp(this.carPos.x + Math.sin(this.carYaw) * this.carSpeed * dt, -240, 148);
    const nz = THREE.MathUtils.clamp(this.carPos.z + Math.cos(this.carYaw) * this.carSpeed * dt, -200, 200);
    if (!this.hitsCollider(nx, nz, 1.85)) {
      this.carPos.x = nx;
      this.carPos.z = nz;
    } else {
      this.carSpeed *= -0.35;
    }

    this.playerPos.copy(this.carPos);
    this.playerYaw = this.carYaw;
    this.carWheelSpin += (this.carSpeed / Math.max(0.2, this.playerCarRig.wheelSpinRadius)) * dt;
    this.carPitch = THREE.MathUtils.damp(this.carPitch, throttle < 0 || handbrake ? 0.03 : throttle > 0 ? -0.022 : 0, 9, dt);
    this.carRoll = THREE.MathUtils.damp(this.carRoll, -steerInput * Math.min(0.065, Math.abs(this.carSpeed) * 0.0022), 9, dt);

    this.playerCarRig.root.position.copy(this.carPos);
    this.playerCarRig.root.rotation.y = this.carYaw;
    this.playerCarRig.bodyTilt.rotation.x = this.carPitch;
    this.playerCarRig.bodyTilt.rotation.z = this.carRoll;
    // Slight visible steering lean on seated driver inside cockpit!
    this.playerRig.joints.root.rotation.z = steerInput * 0.08;
    this.playerRig.updateAnimation(dt, 0, 'idle');

    const w = this.playerCarRig.wheels;
    if (w.fl) { w.fl.rotation.x = -this.carWheelSpin; w.fl.rotation.y = this.carSteer; }
    if (w.fr) { w.fr.rotation.x = -this.carWheelSpin; w.fr.rotation.y = this.carSteer; }
    if (w.rl) w.rl.rotation.x = -this.carWheelSpin;
    if (w.rr) w.rr.rotation.x = -this.carWheelSpin;

    const braking = throttle < 0 || handbrake;
    for (const tm of this.playerCarRig.taillightMats) tm.emissiveIntensity = braking ? 3.2 : 0.65;
    if (this.drifting) this.spawnSmoke(this.carPos.x - Math.sin(this.carYaw) * 1.4, this.carPos.z - Math.cos(this.carYaw) * 1.4);
    this.updateEngineAudio(Math.abs(this.carSpeed) / maxSpd);
  }

  private updateStreetFootball(dt: number): void {
    if (!this.insideStadium && this.streetMode === 'none') {
      // Park ball visibly inside Practice Cage center
      this.ballMesh.position.set(this.practiceCourt.center.x, 0.22, this.practiceCourt.center.z);
      if (this.rivalRig) this.rivalRig.updateAnimation(dt, 0, 'idle');
      return;
    }

    const ct = this.insideStadium
      ? {
          center: this.stadiumInterior.center,
          halfW: this.stadiumInterior.halfW,
          halfL: this.stadiumInterior.halfL,
          northGoalZ: this.stadiumInterior.northGoalZ,
          southGoalZ: this.stadiumInterior.southGoalZ,
          goalHalfW: this.stadiumInterior.goalHalfW,
          goalH: this.stadiumInterior.goalH,
          goalNets: this.stadiumInterior.goalNets,
        }
      : this.getCurrentCourt();

    if (this.duelGoalResetTimer > 0) {
      this.duelGoalResetTimer -= dt;
      if (this.duelGoalResetTimer <= 0) this.resetStreetKickoff();
      return;
    }

    if (this.ballKickCooldown <= 0 && !this.inCar) {
      if (Math.hypot(this.playerPos.x - this.ballPos.x, this.playerPos.z - this.ballPos.z) < 1.25 && this.ballPos.y < 1.2) {
        this.ballOwner = 'user';
      }
      if (!this.insideStadium && this.streetMode === 'duel') {
        if (Math.hypot(this.rivalPos.x - this.ballPos.x, this.rivalPos.z - this.ballPos.z) < 1.05 && this.ballPos.y < 1.1 && this.ballOwner !== 'user') {
          this.ballOwner = 'rival';
        }
      }
    }

    if (this.ballOwner === 'user') {
      this.ballPos.set(this.playerPos.x + Math.sin(this.playerYaw) * 0.82, 0.22, this.playerPos.z + Math.cos(this.playerYaw) * 0.82);
      this.ballVel.set(this.playerVel.x, 0, this.playerVel.z);
      this.ballMesh.rotation.x += this.playerSpeed * dt * 2.5;
    } else if (this.ballOwner === 'rival') {
      this.ballPos.set(this.rivalPos.x + Math.sin(this.rivalYaw) * 0.78, 0.22, this.rivalPos.z + Math.cos(this.rivalYaw) * 0.78);
      this.ballVel.set(this.rivalVel.x, 0, this.rivalVel.z);
    } else {
      this.ballVel.y -= 9.8 * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);
      if (this.ballPos.y < 0.22) {
        this.ballPos.y = 0.22;
        this.ballVel.y = Math.abs(this.ballVel.y) > 1.2 ? -this.ballVel.y * 0.55 : 0;
        this.ballVel.x *= Math.exp(-1.7 * dt);
        this.ballVel.z *= Math.exp(-1.7 * dt);
      }
      const minX = ct.center.x - ct.halfW + 0.4;
      const maxX = ct.center.x + ct.halfW - 0.4;
      if (this.ballPos.x < minX) { this.ballPos.x = minX; this.ballVel.x = Math.abs(this.ballVel.x) * 0.72; }
      if (this.ballPos.x > maxX) { this.ballPos.x = maxX; this.ballVel.x = -Math.abs(this.ballVel.x) * 0.72; }
      this.ballMesh.rotation.x += this.ballVel.z * dt * 1.4;
      this.ballMesh.rotation.z -= this.ballVel.x * dt * 1.4;
    }

    // BOTH GOALS SCOREABLE in Practice Cage AND Legends Arena Stadium Pitch!
    const inGoalX = Math.abs(this.ballPos.x - ct.center.x) < ct.goalHalfW;
    if (inGoalX && this.ballPos.y < ct.goalH) {
      if (this.ballPos.z < ct.northGoalZ - 0.15) {
        if (this.insideStadium) this.onStadiumTrainingGoal('north');
        else this.onStreetGoal('user', 'north');
      } else if (this.ballPos.z > ct.southGoalZ + 0.15) {
        if (this.insideStadium) this.onStadiumTrainingGoal('south');
        else if (this.streetMode === 'practice') this.onStreetGoal('user', 'south');
        else if (this.streetMode === 'duel') this.onStreetGoal('rival', 'south');
      }
    }

    if (!inGoalX) {
      const minZ = ct.center.z - ct.halfL + 0.45;
      const maxZ = ct.center.z + ct.halfL - 0.45;
      if (this.ballPos.z < minZ) { this.ballPos.z = minZ; this.ballVel.z = Math.abs(this.ballVel.z) * 0.65; }
      if (this.ballPos.z > maxZ) { this.ballPos.z = maxZ; this.ballVel.z = -Math.abs(this.ballVel.z) * 0.65; }
    }
    this.ballMesh.position.copy(this.ballPos);

    if (!this.insideStadium && this.streetMode === 'duel' && this.rivalRig) {
      const rv = STREET_RIVALS[this.activeRivalIdx];
      let tx = this.ballPos.x;
      let tz = this.ballPos.z;
      if (this.ballOwner === 'rival') {
        tx = this.duelCourt.center.x;
        tz = this.duelCourt.southGoalZ - 2.0;
        if (this.rivalPos.z > this.duelCourt.center.z + 7 && Math.random() < dt * 1.8) {
          this.ballOwner = 'none';
          this.ballKickCooldown = 0.45;
          const dx = this.duelCourt.center.x - this.rivalPos.x;
          const dz = this.duelCourt.southGoalZ - this.rivalPos.z;
          const dl = Math.hypot(dx, dz) || 1;
          this.ballVel.set((dx / dl) * 16.5, 2.4, (dz / dl) * 16.5);
          this.rivalRig.triggerKick(false);
          this.playKickSound();
        }
      } else if (this.ballOwner === 'user') {
        tx = THREE.MathUtils.lerp(this.playerPos.x, this.duelCourt.center.x, 0.25);
        tz = Math.max(this.duelCourt.northGoalZ + 2.8, this.playerPos.z - 3.0);
        if (this.rivalPos.distanceTo(this.playerPos) < 1.35 && Math.random() < dt * 1.1 * rv.difficulty) {
          this.ballOwner = 'rival';
          this.rivalRig.triggerTackle();
          this.playKickSound();
        }
      }
      const dx = tx - this.rivalPos.x;
      const dz = tz - this.rivalPos.z;
      const dist = Math.hypot(dx, dz);
      const rSpd = dist > 0.35 ? 6.2 * rv.difficulty : 0;
      if (dist > 0.35) {
        this.rivalVel.set((dx / dist) * rSpd, 0, (dz / dist) * rSpd);
        this.rivalPos.addScaledVector(this.rivalVel, dt);
        this.rivalYaw = Math.atan2(dx, dz);
      } else {
        this.rivalVel.set(0, 0, 0);
      }
      this.rivalPos.x = THREE.MathUtils.clamp(this.rivalPos.x, this.duelCourt.center.x - this.duelCourt.halfW + 0.9, this.duelCourt.center.x + this.duelCourt.halfW - 0.9);
      this.rivalPos.z = THREE.MathUtils.clamp(this.rivalPos.z, this.duelCourt.center.z - this.duelCourt.halfL + 1.4, this.duelCourt.center.z + this.duelCourt.halfL - 1.4);
      this.rivalRig.joints.root.position.copy(this.rivalPos);
      this.rivalRig.joints.root.rotation.y = this.rivalYaw;
      this.rivalRig.updateAnimation(dt, rSpd, rSpd > 0.4 ? 'run' : 'idle');
    } else if (this.rivalRig) {
      this.rivalRig.updateAnimation(dt, 0, 'idle');
    }
  }

  private onStadiumTrainingGoal(side: 'north' | 'south'): void {
    triggerStreetGoalNetBulge(this.stadiumInterior, side);
    this.streetBanner = side === 'north' ? 'TOP BINS! NORTH GOAL' : 'CLINICAL! SOUTH GOAL';
    this.streetBannerTimer = 1.6;
    this.ballPos.set(this.stadiumInterior.center.x, 0.22, this.stadiumInterior.center.z + (side === 'north' ? -10 : 10));
    this.ballVel.set(0, 0, 0);
    this.ballOwner = 'none';
    this.playChime();
    this.advanceTrainingProgress('finishing');
  }

  private onStreetGoal(scorer: 'user' | 'rival', side: 'north' | 'south' = 'north'): void {
    const ct = this.getCurrentCourt();
    triggerStreetGoalNetBulge(ct, side);

    if (this.streetMode === 'practice') {
      this.streetBanner = side === 'north' ? 'TOP BINS! NORTH GOAL' : 'CRISP FINISH! SOUTH GOAL';
      this.streetBannerTimer = 1.6;
      this.ballPos.set(ct.center.x, 0.22, ct.center.z);
      this.ballVel.set(0, 0, 0);
      this.ballOwner = 'none';
      this.playChime();
      return;
    }

    this.lastStreetGoalScorer = scorer;
    this.ballOwner = 'none';
    this.ballVel.set(0, 0, 0);
    if (scorer === 'user') this.streetUserScore += 1;
    else this.streetRivalScore += 1;

    const rv = STREET_RIVALS[this.activeRivalIdx];
    const matchWon = this.streetUserScore >= 3;
    const matchLost = this.streetRivalScore >= 3;
    this.callbacks.onStreetGoalScored(
      scorer,
      this.activeRivalIdx,
      matchWon,
      matchWon ? rv.rewardCash : scorer === 'user' ? 5000 : 0,
      matchWon ? rv.repReward : scorer === 'user' ? 25 : 0,
    );
    this.playChime();
    this.startCutscene(
      'street_goal',
      1.6,
      matchWon ? 'ARENA CHAMPION!' : matchLost ? 'REMATCH READY' : scorer === 'user' ? 'STREET GOAL!' : `${rv.name.toUpperCase()} SCORES`,
      matchWon ? `+$${rv.rewardCash.toLocaleString()} · Next rival unlocked` : `Score ${this.streetUserScore} — ${this.streetRivalScore}`,
    );

    if (matchWon || matchLost) {
      this.streetUserScore = 0;
      this.streetRivalScore = 0;
      if (matchWon) {
        this.activeRivalIdx = (this.activeRivalIdx + 1) % STREET_RIVALS.length;
        this.spawnStreetRivalRig();
      }
      this.streetMode = 'none';
      this.activeCourt = 'none';
      this.challengeRingCooldown = 3.5;
    } else {
      this.duelGoalResetTimer = 0.25;
    }
  }

  private checkZeroButtonWalkIns(): void {
    const px = this.playerPos.x;
    const pz = this.playerPos.z;

    // 0. Nearest Talkable Story NPC
    let bestNpc: StoryNpcVisual | null = null;
    if (!this.inCar && !this.activeBoat) {
      let bestNpcDist = 4.5;
      for (const n of this.storyNpcs) {
        if (Boolean(n.def.insideStadium) !== this.insideStadium) continue;
        const dn = Math.hypot(px - n.def.pos.x, pz - n.def.pos.z);
        if (dn < bestNpcDist) {
          bestNpcDist = dn;
          bestNpc = n;
        }
      }
    }
    this.nearNpc = bestNpc;

    // Inside Stadium walk-in triggers (ONLY exit or launch match when player steps on them!)
    if (this.insideStadium) {
      this.focusedStoreItem = null;
      this.currentStoreZone = 'none';
      const de = Math.hypot(px - STADIUM_EXIT_POS.x, pz - STADIUM_EXIT_POS.z);
      if (de < 2.8 && this.stadiumExitCooldown <= 0) {
        this.exitStadiumInterior();
        return;
      }
      const dm = Math.hypot(px - STADIUM_MATCH_ARCH_POS.x, pz - STADIUM_MATCH_ARCH_POS.z);
      if (dm < 2.8 && this.stadiumMatchCooldown <= 0) {
        this.stadiumMatchCooldown = 4.0;
        this.requestStadiumMatchFromInside();
        return;
      }
      return;
    }

    // 1. Stadium Matchday Tunnel Walk-In -> ENTERS walk-in stadium interior (NO auto-match!)
    const dst = Math.hypot(px - this.stadiumTunnelPos.x, pz - this.stadiumTunnelPos.z);
    if (dst < 4.8 && !this.stadiumTunnelTriggered) {
      this.stadiumTunnelTriggered = true;
      this.silenceEngine();
      this.startCutscene('stadium_tunnel', 1.25, 'LEGENDS ARENA', 'Entering pitch & training ground...');
      return;
    } else if (dst > 11.0) {
      this.stadiumTunnelTriggered = false;
    }

    // 2. Palm Practice Cage (SOLO ONLY — both goals open!)
    const inPractice =
      !this.inCar &&
      Math.abs(px - this.practiceCourt.center.x) < this.practiceCourt.halfW + 0.6 &&
      Math.abs(pz - this.practiceCourt.center.z) < this.practiceCourt.halfL + 0.6;
    if (inPractice && this.streetMode === 'none') {
      this.activeCourt = 'practice';
      this.streetMode = 'practice';
      this.ballPos.set(this.practiceCourt.center.x, 0.22, this.practiceCourt.center.z);
      this.ballVel.set(0, 0, 0);
      this.streetBanner = 'PRACTICE CAGE · BOTH GOALS · AIM WITH CAMERA';
      this.streetBannerTimer = 2.8;
    } else if (!inPractice && this.activeCourt === 'practice' && this.streetMode === 'practice') {
      this.streetMode = 'none';
      this.activeCourt = 'none';
      this.ballOwner = 'none';
    }

    // 3. Sunset 1v1 Arena (Dedicated rival 1v1 street stadium!)
    const inDuelCourt =
      !this.inCar &&
      Math.abs(px - this.duelCourt.center.x) < this.duelCourt.halfW + 0.6 &&
      Math.abs(pz - this.duelCourt.center.z) < this.duelCourt.halfL + 0.6;
    if (inDuelCourt && this.streetMode !== 'duel' && this.challengeRingCooldown <= 0) {
      const dr = Math.hypot(px - this.duelCourt.challengerSpot.x, pz - this.duelCourt.challengerSpot.z);
      if (dr < 3.4) {
        const rv = STREET_RIVALS[this.activeRivalIdx];
        this.activeCourt = 'duel';
        this.startCutscene('street_faceoff', 2.0, `VS ${rv.name.toUpperCase()}`, `${rv.title} · Winner takes $${(rv.rewardCash / 1000).toFixed(0)}K`);
      }
    }

    // 4. Auto-greeting from Store Bosses when walking in (once per visit!)
    if (!this.inCar && !this.activeBoat && !this.activeDialogue && !this.inspectedCarId) {
      const dCars = Math.hypot(px - this.walkInStores.storeCenters.cars.x, pz - this.walkInStores.storeCenters.cars.z);
      if (dCars < 15.5 && !this.storeGreeted.cars) {
        this.storeGreeted.cars = true;
        this.talkToNpc('marcus', true);
      } else if (dCars > 24) {
        this.storeGreeted.cars = false;
      }

      const dDrip = Math.hypot(px - this.walkInStores.storeCenters.drip.x, pz - this.walkInStores.storeCenters.drip.z);
      if (dDrip < 7.8 && !this.storeGreeted.drip) {
        this.storeGreeted.drip = true;
        this.talkToNpc('sora', true);
      } else if (dDrip > 16) {
        this.storeGreeted.drip = false;
      }

      const dFurn = Math.hypot(px - this.walkInStores.storeCenters.furniture.x, pz - this.walkInStores.storeCenters.furniture.z);
      if (dFurn < 7.8 && !this.storeGreeted.furniture) {
        this.storeGreeted.furniture = true;
        this.talkToNpc('elena', true);
      } else if (dFurn > 16) {
        this.storeGreeted.furniture = false;
      }
    }

    // 5. Open Walk-In 3D Store Item Inspection (ZERO popup hijack!)
    let bestItem: StoreDisplayItem | null = null;
    if (!this.inCar && !this.activeBoat) {
      let bestDist = 4.5;
      for (const item of this.walkInStores.items) {
        const d = Math.hypot(px - item.worldPos.x, pz - item.worldPos.z);
        const reach = item.kind === 'car' ? 5.2 : 2.9;
        if (d < reach && d < bestDist + 1.0) {
          bestDist = d;
          bestItem = item;
        }
      }
    }
    this.focusedStoreItem = bestItem;
    this.currentStoreZone = bestItem ? bestItem.store : 'none';
  }

  private buildFocusedStoreItemHud(item: StoreDisplayItem): FocusedStoreItemHud {
    if (item.kind === 'outfit') {
      const id = item.id as OutfitId;
      return {
        kind: 'outfit',
        store: item.store,
        id,
        name: item.name,
        subtitle: item.subtitle,
        price: item.price,
        owned: this.worldState.ownedOutfits.includes(id),
        equipped: this.worldState.activeOutfitId === id,
      };
    }
    if (item.kind === 'car') {
      const id = item.id as CarId;
      return {
        kind: 'car',
        store: item.store,
        id,
        name: item.name,
        subtitle: item.subtitle,
        price: item.price,
        owned: this.worldState.ownedCars.includes(id),
        equipped: this.worldState.activeCarId === id,
      };
    }
    const id = item.id as HomeObjectId;
    return {
      kind: 'furniture',
      store: item.store,
      id,
      name: item.name,
      subtitle: item.subtitle,
      price: item.price,
      owned: this.worldState.ownedHomeObjects.includes(id),
      equipped: false,
    };
  }

  private updateTraffic(dt: number): void {
    for (const tc of this.trafficCars) {
      tc.coord += tc.dir * tc.speed * dt;
      if (tc.coord > tc.maxC) tc.coord = tc.minC;
      if (tc.coord < tc.minC) tc.coord = tc.maxC;
      if (tc.axis === 'z') tc.rig.root.position.set(tc.lanePos, 0, tc.coord);
      else tc.rig.root.position.set(tc.coord, 0.025, tc.lanePos);
    }
  }

  private spawnSmoke(x: number, z: number): void {
    const i = this.smokeCursor;
    this.smokeCursor = (this.smokeCursor + 1) % this.smokeCount;
    this.smokePos[i * 3] = x + (Math.random() - 0.5) * 1.2;
    this.smokePos[i * 3 + 1] = 0.22;
    this.smokePos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.2;
    this.smokeVel[i * 3] = (Math.random() - 0.5) * 1.4;
    this.smokeVel[i * 3 + 1] = 0.9 + Math.random() * 0.8;
    this.smokeVel[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    this.smokeLife[i] = 0.55;
  }

  private updateSmoke(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.smokeCount; i++) {
      if (this.smokeLife[i] <= 0) continue;
      dirty = true;
      this.smokeLife[i] -= dt;
      if (this.smokeLife[i] <= 0) {
        this._smokeDummy.scale.setScalar(0);
      } else {
        const i3 = i * 3;
        this.smokePos[i3] += this.smokeVel[i3] * dt;
        this.smokePos[i3 + 1] += this.smokeVel[i3 + 1] * dt;
        this.smokePos[i3 + 2] += this.smokeVel[i3 + 2] * dt;
        this._smokeDummy.position.set(this.smokePos[i3], this.smokePos[i3 + 1], this.smokePos[i3 + 2]);
        this._smokeDummy.scale.setScalar(Math.max(0.15, (1.2 - this.smokeLife[i]) * 1.45));
      }
      this._smokeDummy.updateMatrix();
      this.smokeParticles.setMatrixAt(i, this._smokeDummy.matrix);
    }
    if (dirty) this.smokeParticles.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    let targetFov = 48;
    if (this.activeBoat) {
      const b = this.activeBoat;
      if (this.manualLookTimer <= 0) {
        let diff = b.yaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 4.5);
      }
      const dist = b.targetLength * 0.9 + 5.2;
      this._v1.set(b.pos.x - Math.sin(this.camYaw) * dist, 3.4 + Math.sin(this.camPitch) * 3.0, b.pos.z - Math.cos(this.camYaw) * dist);
      this._v2.set(b.pos.x + Math.sin(b.yaw) * 3.5, 1.4, b.pos.z + Math.cos(b.yaw) * 3.5);
      targetFov = 54 + Math.min(10, Math.abs(b.speed) * 0.35);
    } else if (this.inCar) {
      if (this.manualLookTimer <= 0) {
        let diff = this.carYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 6.5);
      }
      // Closer GTA 6 low-slung chase camera!
      const speedFrac = THREE.MathUtils.clamp(Math.abs(this.carSpeed) / 42, 0, 1);
      const dist = 4.1 + speedFrac * 1.25;
      this._v1.set(this.carPos.x - Math.sin(this.camYaw) * dist, 1.58 + speedFrac * 0.28 + Math.sin(this.camPitch) * 1.2, this.carPos.z - Math.cos(this.camYaw) * dist);
      this._v2.set(this.carPos.x + Math.sin(this.carYaw) * 2.4, 1.02, this.carPos.z + Math.cos(this.carYaw) * 2.4);
      targetFov = 52 + speedFrac * 13;
    } else {
      if (this.manualLookTimer <= 0 && this.playerSpeed > 1.2) {
        let diff = this.playerYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 2.2);
      }
      // Tighter zoomed-in GTA 6 over-the-shoulder view!
      const dist = this.streetMode === 'duel' ? 3.85 : this.focusedStoreItem ? 2.1 : 2.38;
      const shoulder = this.streetMode === 'duel' ? 0.28 : 0.52;
      const rx = -Math.cos(this.camYaw) * shoulder;
      const rz = Math.sin(this.camYaw) * shoulder;
      const bob = this.playerSpeed > 0.8 ? Math.sin(this.elapsed * (this.playerSpeed > 7.2 ? 12 : 8.5)) * 0.032 : 0;
      const baseH = this.swimming ? 1.15 : this.streetMode === 'duel' ? 1.58 : 1.48;
      this._v1.set(this.playerPos.x - Math.sin(this.camYaw) * dist + rx, baseH + Math.sin(this.camPitch) * 1.55 + bob, this.playerPos.z - Math.cos(this.camYaw) * dist + rz);
      const lookTarget = this.focusedStoreItem ? this.focusedStoreItem.worldPos : null;
      if (lookTarget) {
        this._v2.set(
          THREE.MathUtils.lerp(this.playerPos.x, lookTarget.x, 0.55),
          lookTarget.y,
          THREE.MathUtils.lerp(this.playerPos.z, lookTarget.z, 0.55),
        );
      } else {
        this._v2.set(this.playerPos.x + Math.sin(this.camYaw) * 1.45 + rx * 0.42, this.swimming ? 0.2 : 1.38, this.playerPos.z + Math.cos(this.camYaw) * 1.45 + rz * 0.42);
      }
      targetFov = this.streetMode === 'duel' ? 51 : this.playerSpeed > 7.2 ? 53 : 48;
    }

    if (Math.abs(targetFov - this.lastCameraFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.lastCameraFov = this.camera.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camCurrentPos.lerp(this._v1, Math.min(1, dt * 11));
    this.camCurrentLook.lerp(this._v2, Math.min(1, dt * 13));
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private hitsCollider(x: number, z: number, r: number): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  private emitHud(dt: number): void {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum < 0.09) return;
    this.hudEmitAccum = 0;

    let nearHouseId: HouseId | null = null;
    let nearHouseOwned = false;
    let nearHouseName: string | null = null;
    let nearHousePrice = 0;
    let insideOwnedHouse = false;
    for (const h of this.houses) {
      const d = Math.hypot(this.playerPos.x - h.def.pos.x, this.playerPos.z - h.def.pos.z);
      const dd = Math.hypot(this.playerPos.x - h.def.doorPos.x, this.playerPos.z - h.def.doorPos.z);
      const owned = this.worldState.ownedHouses.includes(h.def.id);
      if (owned && d < 10) insideOwnedHouse = true;
      if (dd < 7.5) {
        nearHouseId = h.def.id;
        nearHouseOwned = owned;
        nearHouseName = h.def.name;
        nearHousePrice = h.def.price;
      }
    }

    const dc = Math.hypot(this.playerPos.x - this.carPos.x, this.playerPos.z - this.carPos.z);
    const activeCar = getCarById(this.worldState.activeCarId);
    const nearBoat = !this.inCar && !this.activeBoat ? this.findNearestBoat(9.5) : null;
    const speedKmh = this.activeBoat
      ? Math.round(Math.abs(this.activeBoat.speed) * 3.6)
      : Math.round(Math.abs(this.carSpeed) * 3.6);
    const gear = speedKmh < 2 ? 1 : Math.min(7, 1 + Math.floor(speedKmh / 26));
    const rv = STREET_RIVALS[this.activeRivalIdx];

    let zoneName = 'Legends Way';
    if (this.insideStadium) zoneName = 'Legends Arena Pitch';
    else if (this.activeBoat) zoneName = 'Palm Bay Open Sea';
    else if (this.swimming) zoneName = 'Palm Bay Ocean';
    else if (insideOwnedHouse) zoneName = getHouseById(this.worldState.activeHouseId).name;
    else if (this.activeCourt === 'practice') zoneName = 'Palm Practice Cage';
    else if (this.activeCourt === 'duel') zoneName = 'Sunset 1v1 Arena';
    else if (this.playerPos.x > -76 && this.playerPos.x < -24 && this.playerPos.z > -78 && this.playerPos.z < -38) zoneName = 'Palm Bay Central Park';
    else if (this.playerPos.x > 134) zoneName = 'Marina Pier & Beach';
    else if (this.playerPos.z < -76) zoneName = 'Legends Arena Plaza';
    else if (this.playerPos.z > 105) zoneName = 'Downtown Grand Blvd';
    else if (this.playerPos.x > 20 && this.playerPos.x < 56) zoneName = 'Boutique Row';
    else if (this.playerPos.x < -80) zoneName = 'West Hills Estates';

    const drill = TRAINING_DRILLS[this.trainingDrillIdx % TRAINING_DRILLS.length];
    const nearStadiumExit =
      this.insideStadium &&
      Math.hypot(this.playerPos.x - STADIUM_EXIT_POS.x, this.playerPos.z - STADIUM_EXIT_POS.z) < 6.0;
    const nearStadiumMatchArch =
      this.insideStadium &&
      Math.hypot(this.playerPos.x - STADIUM_MATCH_ARCH_POS.x, this.playerPos.z - STADIUM_MATCH_ARCH_POS.z) < 6.0;
    const storyObjective = getStoryObjective(this.worldState);

    this.callbacks.onHudUpdate({
      zoneName,
      inCar: this.inCar,
      inBoat: Boolean(this.activeBoat),
      boatName: this.activeBoat ? this.activeBoat.name : null,
      nearBoatName: nearBoat ? nearBoat.name : null,
      swimming: this.swimming,
      carName: activeCar.name,
      speedKmh,
      gear,
      drifting: this.drifting,
      nearCarName: !this.inCar && !this.activeBoat && !this.insideStadium && dc < 5.0 ? activeCar.name : null,
      nearHouseId,
      nearHouseOwned,
      nearHouseName,
      nearHousePrice,
      insideOwnedHouse,
      activeStore: this.currentStoreZone,
      focusedStoreItem: this.focusedStoreItem ? this.buildFocusedStoreItemHud(this.focusedStoreItem) : null,
      streetMode: this.streetMode,
      streetUserScore: this.streetUserScore,
      streetRivalScore: this.streetRivalScore,
      streetRivalName: rv.name,
      streetRivalReward: rv.rewardCash,
      streetBanner: this.streetBanner,
      cutscene: this.cutscene,
      cutsceneTitle: this.cutsceneTitle,
      cutsceneSubtitle: this.cutsceneSubtitle,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      camYaw: this.camYaw,
      distanceToStadium: this.insideStadium
        ? 0
        : Math.round(Math.hypot(this.playerPos.x - this.stadiumTunnelPos.x, this.playerPos.z - this.stadiumTunnelPos.z)),
      blips: [...this.staticBlips, { x: this.carPos.x, z: this.carPos.z, color: '#ef4444', kind: 'car', label: activeCar.name }],
      insideStadium: this.insideStadium,
      nearStadiumMatchArch,
      nearStadiumExit,
      activeDialogue: this.activeDialogue,
      storyObjective,
      nearNpcId: this.nearNpc ? this.nearNpc.def.id : null,
      nearNpcName: this.nearNpc ? this.nearNpc.def.name : null,
      nearNpcRole: this.nearNpc ? this.nearNpc.def.role : null,
      inspectedCarId: this.inspectedCarId,
      trainingActive: this.trainingActive,
      trainingTitle: this.trainingActive ? drill.title : '',
      trainingOrder: this.trainingActive ? drill.coachOrder : '',
      trainingProgress: this.trainingProgress,
      trainingTarget: drill.targetCount,
      activeSkillName: this.activeSkillName,
    });
  }

  private ensureAudio(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AC();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private startEngineAudio(): void {
    const ctx = this.ensureAudio();
    if (!ctx || this.engineOsc) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    gain.gain.value = 0.032;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = gain;
  }

  private updateEngineAudio(speedFrac: number): void {
    if (!this.engineOsc || !this.engineGain || !this.audioCtx) return;
    const t = this.audioCtx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(52 + speedFrac * 155, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.024 + speedFrac * 0.036, t, 0.08);
  }

  private silenceEngine(): void {
    if (this.engineOsc) {
      try { this.engineOsc.stop(); this.engineOsc.disconnect(); } catch { /* ignore */ }
      this.engineOsc = null;
    }
    if (this.engineGain) {
      try { this.engineGain.disconnect(); } catch { /* ignore */ }
      this.engineGain = null;
    }
  }

  private playKickSound(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  private playChime(): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    [523.25, 659.25, 783.99].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const st = ctx.currentTime + idx * 0.07;
      osc.type = 'triangle';
      osc.frequency.value = n;
      g.gain.setValueAtTime(0.09, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.36);
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.silenceEngine();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver?.disconnect();
    this.playerRig.dispose();
    this.rivalRig?.dispose();
    for (const npc of this.storyNpcs) npc.rig.dispose();
    for (const tm of this.stadiumInterior.teammates) tm.rig.dispose();
    this.oceanShader.dispose();
    this.skyDome.dispose();
    disposeSharedFoliage();
    this.textures.dispose();
    this.dracoCtx.dispose();
    this.assetLoader.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
