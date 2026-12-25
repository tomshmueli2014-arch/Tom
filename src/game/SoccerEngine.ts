import * as THREE from 'three';
import { AssetLoader, HeadVariantKey, PlayerTemplateAsset } from './AssetLoader';
import { AudioEngine } from './AudioEngine';
import { applyShotDistanceDispersion, computeBallAirAccel } from './BallAerodynamics';
import { CommentaryEngine } from './CommentaryEngine';
import { recordAcademyResult } from './academyStore';
import { GamepadManager } from './GamepadManager';
import { GoalkeeperController } from './GoalkeeperAI';
import {
  applyKitToProfile,
  getTeamKitPreset,
  pickContrastingAwayKit,
} from './clubStore';
import {
  FORMATIONS_11V11,
  FormationSlotDef,
  getEffectiveSlotOvr,
  getOutfieldSlotsInOrder,
  getPositionOvrPenalty,
  LALIGA_11V11_ROSTER,
  LEGENDS_11V11_ROSTER,
  WORLD_11V11_ROSTER,
} from './formations';
import { LEGEND_IDS, OPPONENT_IDS, PLAYERS } from './legends';
import { PopupPool, PooledPopupTone } from './ObjectPool';
import { PhysicsEngine, SetPieceKind } from './PhysicsEngine';
import {
  PlayerAnimState,
  PlayerRig,
  preloadPesKitTextures,
  ReplayOneShotKind,
  resolvePesKitKey,
  resolvePlayerHeadKey,
} from './PlayerModel';
import { FoulDecision, RefereeSystem } from './RefereeSystem';
import { ReplayRingBuffer, ReplaySnapshot } from './ReplayBuffer';
import { SkillGameArena } from './SkillGameArena';
import { StadiumBuilder } from './StadiumBuilder';
import {
  DevicePerformanceProfile,
  getDefaultPerformanceProfile,
  getDowngradedProfile,
} from './devicePerformance';
import type { MultiplayerClient } from './MultiplayerClient';
import type {
  FriendRoomSnapshot,
  FriendSide,
  MpActionType,
  MpMatchEvent,
  MpMatchSnapshot,
} from './multiplayerTypes';
import {
  AIDifficulty,
  CameraMode,
  CareerMatchContext,
  Formation11Id,
  GameMode,
  GoalBannerState,
  HUDState,
  LegendId,
  LiveSubPlayerInfo,
  MatchConfig,
  MatchStats,
  PITCH,
  PITCH_11V11,
  PitchDimensions,
  PlayerId,
  PlayerProfile,
  PracticeDrill,
  RadarDot,
  SkillMoveId,
  StadiumAtmosphere,
  TeamKitId,
  TeamKitPreset,
  TeamSide,
} from './types';

interface FieldPlayer {
  id: PlayerId;
  team: TeamSide;
  rig: PlayerRig;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  prevYaw: number;
  stamina: number;
  laneX: number; // tactical lateral lane
  slotIndex: number;
  formationSlot?: FormationSlotDef;
  animAccumDt?: number;
  kickCooldown: number;
  tackleTimer: number;
  tackleCooldown: number;
  tackleWonBallTimer: number;
  tackleDirX: number;
  tackleDirZ: number;
  animState: PlayerAnimState;
  sentOff: boolean;
  aiThinkTimer: number;
  aiActionCooldown: number;
  aiDribbleSide: -1 | 1;
}

interface AIDifficultyProfile {
  speedMult: number;
  sprintMult: number;
  turnAccel: number;
  markTightness: number;
  tackleCooldownMult: number;
  tackleRange: number;
  tackleRate: number;
  passTendency: number;
  throughChance: number;
  passSpeedScale: number;
  shootRange: number;
  shotSpeedMin: number;
  shotSpeedMax: number;
  shotPrecision: number;
  finesseChance: number;
  skillRate: number;
  interceptSense: number;
  pressUnderPressureDist: number;
  passThinkCooldown: number;
}

const DIFFICULTY_AI_PROFILES: Record<AIDifficulty, AIDifficultyProfile> = {
  beginner: {
    speedMult: 0.64,
    sprintMult: 0.62,
    turnAccel: 5.2,
    markTightness: 0.10,
    tackleCooldownMult: 2.5,
    tackleRange: 1.25,
    tackleRate: 0.55,
    passTendency: 0.22,
    throughChance: 0.02,
    passSpeedScale: 0.78,
    shootRange: 16.5,
    shotSpeedMin: 12.5,
    shotSpeedMax: 16.2,
    shotPrecision: 0.24,
    finesseChance: 0.0,
    skillRate: 0.0,
    interceptSense: 0.04,
    pressUnderPressureDist: 2.0,
    passThinkCooldown: 1.55,
  },
  amateur: {
    speedMult: 0.78,
    sprintMult: 0.76,
    turnAccel: 7.8,
    markTightness: 0.25,
    tackleCooldownMult: 1.75,
    tackleRange: 1.55,
    tackleRate: 1.35,
    passTendency: 0.38,
    throughChance: 0.08,
    passSpeedScale: 0.88,
    shootRange: 20.0,
    shotSpeedMin: 15.0,
    shotSpeedMax: 19.2,
    shotPrecision: 0.42,
    finesseChance: 0.0,
    skillRate: 0.0,
    interceptSense: 0.12,
    pressUnderPressureDist: 2.5,
    passThinkCooldown: 1.15,
  },
  pro: {
    speedMult: 0.99,
    sprintMult: 0.99,
    turnAccel: 14.8,
    markTightness: 0.78,
    tackleCooldownMult: 0.90,
    tackleRange: 2.05,
    tackleRate: 5.8,
    passTendency: 0.82,
    throughChance: 0.46,
    passSpeedScale: 1.02,
    shootRange: 25.5,
    shotSpeedMin: 20.5,
    shotSpeedMax: 25.8,
    shotPrecision: 0.82,
    finesseChance: 0.48,
    skillRate: 0.28,
    interceptSense: 0.68,
    pressUnderPressureDist: 3.85,
    passThinkCooldown: 0.62,
  },
  worldclass: {
    speedMult: 1.11,
    sprintMult: 1.12,
    turnAccel: 21.5,
    markTightness: 1.0,
    tackleCooldownMult: 0.56,
    tackleRange: 2.28,
    tackleRate: 12.0,
    passTendency: 0.96,
    throughChance: 0.72,
    passSpeedScale: 1.09,
    shootRange: 28.0,
    shotSpeedMin: 24.0,
    shotSpeedMax: 29.8,
    shotPrecision: 0.96,
    finesseChance: 0.78,
    skillRate: 0.85,
    interceptSense: 1.0,
    pressUnderPressureDist: 4.9,
    passThinkCooldown: 0.40,
  },
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createEmptyStats(): MatchStats {
  return {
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
  };
}

export class SoccerEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;
  private resizeObserver: ResizeObserver | null = null;

  private readonly assetLoader: AssetLoader;
  private readonly audio = new AudioEngine();
  private readonly commentary = new CommentaryEngine();
  private readonly stadium: StadiumBuilder;
  private readonly physics = new PhysicsEngine();

  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.AmbientLight;

  private readonly ballRoot = new THREE.Group();
  private readonly ballShadowDisc: THREE.Mesh;
  private readonly aimChevron: THREE.Mesh;

  // Pooled zero-GC turf dust, sweat droplets & grass-spray particle system
  private static readonly MAX_TURF_PARTICLES = 64;
  private readonly turfParticlesMesh: THREE.InstancedMesh;
  private readonly tpActive = new Uint8Array(SoccerEngine.MAX_TURF_PARTICLES);
  private readonly tpPos = new Float32Array(SoccerEngine.MAX_TURF_PARTICLES * 3);
  private readonly tpVel = new Float32Array(SoccerEngine.MAX_TURF_PARTICLES * 3);
  private readonly tpLife = new Float32Array(SoccerEngine.MAX_TURF_PARTICLES);
  private readonly tpMaxLife = new Float32Array(SoccerEngine.MAX_TURF_PARTICLES);
  private readonly tpScale = new Float32Array(SoccerEngine.MAX_TURF_PARTICLES);
  private tpCursor = 0;
  private tpHasActive = false;
  private readonly _tpDummy = new THREE.Object3D();
  private readonly _tpColor = new THREE.Color();
  private readonly _grassTrampleScratch: Array<{ x: number; z: number }> = [
    { x: 0, z: -100 },
    { x: 0, z: -100 },
    { x: 0, z: -100 },
    { x: 0, z: -100 },
  ];
  private readonly _grassTrampleDistSq = [1e9, 1e9, 1e9, 1e9];

  // Pooled zero-GC aerodynamic ball vapor trail InstancedMesh
  private static readonly MAX_TRAIL_PARTICLES = 36;
  private readonly ballTrailMesh: THREE.InstancedMesh;
  private readonly trailActive = new Uint8Array(SoccerEngine.MAX_TRAIL_PARTICLES);
  private readonly trailPos = new Float32Array(SoccerEngine.MAX_TRAIL_PARTICLES * 3);
  private readonly trailLife = new Float32Array(SoccerEngine.MAX_TRAIL_PARTICLES);
  private readonly trailMaxLife = new Float32Array(SoccerEngine.MAX_TRAIL_PARTICLES);
  private readonly trailScale = new Float32Array(SoccerEngine.MAX_TRAIL_PARTICLES);
  private trailCursor = 0;
  private trailHasActive = false;
  private trailEmitAccum = 0;

  // Fixed-timestep simulation decoupling & pooled HUD popups
  private static readonly FIXED_SIM_DT = 1 / 60;
  private static readonly INPUT_BUFFER_WINDOW = 0.28; // 280ms one-touch pre-arrival action buffer
  private simAccumulator = 0;
  private readonly popupPool = new PopupPool(6);
  private readonly referee = new RefereeSystem();
  private foulCallCooldown = 0;
  private pendingFoulRestart: {
    kind: 'free_kick' | 'penalty';
    team: TeamSide;
    spotX: number;
    spotZ: number;
  } | null = null;

  private fieldPlayers: FieldPlayer[] = [];
  private goalkeepers: GoalkeeperController[] = [];

  private mode: GameMode = 'menu';
  private eventType: 'standard' | 'ballondor' | 'laliga' = 'standard';
  private activeTeamSize: 3 | 11 = 3;
  private activePitch: PitchDimensions = PITCH;
  private homeFormationId: Formation11Id = '4-3-3-attack';
  private awayFormationId: Formation11Id = '4-3-3-attack';
  private homeFormationSlots: FormationSlotDef[] = [];
  private awayFormationSlots: FormationSlotDef[] = [];
  private lastKickoffTeam: TeamSide = 'home';
  private animFrameParity = 0;
  private cameraMode: CameraMode = 'broadcast';
  private atmosphere: StadiumAtmosphere = 'night';
  private difficulty: AIDifficulty = 'pro';
  private practiceDrill: PracticeDrill = 'freeplay';
  private selectedStar: PlayerId = 'messi';
  private activeUserPlayerId: PlayerId = 'messi';

  // Four Core Skill Games & Swipe-with-Spin state
  private readonly skillArena = new SkillGameArena();
  private skillHighScores: Partial<Record<PracticeDrill, number>> = {};
  private skillScore = 0;
  private skillCombo = 1;
  private skillMaxCombo = 1;
  private skillTimeLeftSec: number | null = null;
  private skillAttemptsLeft: number | null = null;
  private skillBannerText: string | null = null;
  private skillBannerTone: 'lime' | 'gold' | 'cyan' | 'rose' = 'lime';
  private skillBannerTimer = 0;
  private skillFinished = false;
  private skillStarsEarned: 0 | 1 | 2 | 3 = 0;

  // Free Kick Challenge state
  private freeKickSpotIndex = 0;
  private freeKickRound = 1;
  private freeKickWaitingReset = false;
  private freeKickResetTimer = 0;
  private freeKickFlightTimer = 0;
  private freeKickLastCurveDeg = 0;
  private freeKickShotResultScored = false;

  // Penalty Shootout Duel state
  private penaltyPhase: 'kick_ready' | 'kick_flight' | 'save_ready' | 'save_flight' | 'round_result' | 'duel_over' = 'kick_ready';
  private penaltyRound = 1;
  private readonly penaltyMaxRounds = 5;
  private penaltyHomeResults: ('goal' | 'miss' | 'save')[] = [];
  private penaltyAwayResults: ('goal' | 'miss' | 'save')[] = [];
  private penaltyWinner: 'home' | 'away' | null = null;
  private penaltyPhaseTimer = 0;
  private penaltyAiWindupTimer = 0;
  private penaltyAiTargetX = 0;
  private penaltyAiTargetY = 1.0;

  // Dribbling Obstacle Course state
  private dribblingNextGate = 0;
  private dribblingFinishReady = false;
  private dribblingConeHits = 0;

  // Precision Passing Zones state
  private passingRequiredKind: 'ground' | 'lofted' = 'ground';
  private passingHits = 0;
  private passingReloadTimer = 0;

  // Swipe-with-Spin input tracker
  private swipeCurveSensitivity: 'standard' | 'high' = 'standard';
  private swipeActive = false;
  private swipeMode: 'shoot' | 'dive' = 'shoot';
  private swipePointerId: number | null = null;
  private swipeStartTime = 0;
  private readonly swipePoints: { x: number; y: number }[] = [];
  private swipePowerPct = 0;
  private swipeCurveDeg = 0;
  private swipeSpinDir: -1 | 0 | 1 = 0;
  private readonly _swipeVel = new THREE.Vector3();
  private readonly _swipeSpin = new THREE.Vector3();
  private readonly _swipeRaycaster = new THREE.Raycaster();
  private readonly _swipeNdc = new THREE.Vector2();
  private readonly _goalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), PITCH.HALF_LENGTH);
  private readonly _rayHit = new THREE.Vector3();
  private readonly _solPos = new THREE.Vector3();
  private readonly _solVel = new THREE.Vector3();
  private readonly _solAcc = new THREE.Vector3();
  private readonly _solCross = new THREE.Vector3();

  private paused = false;
  private appHidden = false;
  private fullTime = false;
  private isGoldenGoal = false;
  private homeScore = 0;
  private awayScore = 0;
  private clockSeconds = 180;
  private totalDurationSeconds = 180;
  private stats: MatchStats = createEmptyStats();

  private goalCelebrationTimer = 0;
  private goalImpactSlowMoTimer = 0;
  private celebrationScorerId: PlayerId | null = null;
  private incomingPassReceiverId: PlayerId | null = null;
  private incomingPassTimer = 0;
  private incomingPassIsThrough = false;
  private goalBanner: GoalBannerState | null = null;
  private setPiece: {
    kind: SetPieceKind;
    team: TeamSide;
    takerId: PlayerId;
    spotX: number;
    spotZ: number;
    aiTimer: number;
    elapsed: number;
  } | null = null;

  // Instant Replay System (pre-allocated 450-frame circular ring buffer: 15s @ 30Hz, 24 actors for 11v11)
  private static readonly REPLAY_INTRO_DURATION = 0.92;
  private readonly replayBuffer = new ReplayRingBuffer(450, 24, 30);
  private replayActive = false;
  private replayTriggerKind: 'goal' | 'foul' = 'goal';
  private replayIntroTimer = 0;
  private replayTailFramesLeft = 0;
  private replayTimeCursor = 0;
  private replayTotalDuration = 0;
  private replaySpeed: 0.25 | 0.5 | 1 = 0.5;
  private replayPaused = false;
  private replayAngleMode: 'auto' | 'orbit' | 'zoom' | 'ball' = 'auto';
  private replayAngleCutApplied = false;
  private replayLastAutoCut = -1;
  private replayManualSpeedOverride = false;
  private replayLastNetIdx = -1;
  private replayScoringTeam: TeamSide = 'home';
  private replayScorerName = '';
  private replayHeadline = '';
  private replaySubline = '';
  private replayShotKmh = 0;
  private replayCardEvent: {
    card: 'yellow' | 'second_yellow_red' | 'red';
    playerName: string;
    team: TeamSide;
    penaltyKick: boolean;
  } | null = null;
  private readonly replayLastOneShotSeq = new Map<string, number>();

  // Input state
  private keys = new Set<string>();
  private touchJoyX = 0;
  private touchJoyY = 0;
  private touchSprinting = false;
  private buttonSprinting = false;
  private pressMarkHeld = false;
  private secondDefHeld = false;
  private touchGkRushTimer = 0;
  private sprintBoostTimer = 0;
  private sprintBoostCooldown = 0;
  private equippedSkillMove: SkillMoveId = 'stepover';
  private manualPassTargetId: PlayerId | null = null;
  private manualPassTargetTimer = 0;
  private bufferedPassTargetId: PlayerId | null = null;
  private passAndGoRunnerId: PlayerId | null = null;
  private passAndGoTimer = 0;
  private gpSprinting = false;
  private readonly gamepad = new GamepadManager();
  private wasGamepadConnected = false;
  private chargingKind: 'none' | 'normal' | 'finesse' | 'chip' | 'power' | 'driven' = 'none';
  private chargeLevel = 0;
  private bufferedAction:
    | 'none'
    | 'pass'
    | 'lob_pass'
    | 'driven_pass'
    | 'pass_and_go'
    | 'through'
    | 'lob_through'
    | 'skill'
    | 'skill_lane'
    | 'skill_left'
    | 'skill_right'
    | 'shoot'
    | 'finesse'
    | 'chip'
    | 'power_shot'
    | 'driven_shot'
    | 'fake_shot' = 'none';
  private bufferedActionTimer = 0;
  private bufferedShotPower = 0.42;
  private pendingRainbowPlayerId: PlayerId | null = null;
  private pendingRainbowTimer = 0;
  private activeSkillCarry: {
    playerId: PlayerId;
    kind:
      | 'rainbow_flick'
      | 'roulette_spin'
      | 'stepover'
      | 'elastico_whip'
      | 'heel_chop'
      | 'lane_change'
      | 'fake_shot';
    elapsed: number;
    duration: number;
    dirX: number;
    dirZ: number;
    side: 1 | -1;
    baseSpeed: number;
  } | null = null;
  private canvasPointerId: number | null = null;
  private mouseSteerX = 0; // subtle aim offset

  // Camera smoothing state
  private readonly camPosTarget = new THREE.Vector3(0, 14, 24);
  private readonly camLookCurrent = new THREE.Vector3(0, 1, 0);
  private readonly camLookTarget = new THREE.Vector3(0, 1, 0);
  private shotCamKick = 0;
  private hitstopTimer = 0;
  private camShakeTrauma = 0;
  private powerZoomAmount = 0;
  private ballTrailKind: 'pass' | 'power' | 'finesse' | 'driven' | 'chip' = 'pass';
  private dribbleStridePhase = 0;

  // Web asset & custom career/club state
  private skyLoaded = false;
  private ballModelLoaded = false;
  private playerTemplate: PlayerTemplateAsset | null = null;
  private rewardClaimedThisMatch = false;
  private customProfiles: Record<PlayerId, PlayerProfile> = {};
  private careerContext: CareerMatchContext | null = null;
  private homeTeamShort = 'LEG';
  private awayTeamShort = 'WLD';
  private walkoutTimer = 0;
  private readonly walkoutDuration = 7.2;
  private homeGoalsByPlayer: Record<PlayerId, number> = {};
  private homeAssistsByPlayer: Record<PlayerId, number> = {};
  private lastHomeTouchId: PlayerId | null = null;
  private prevHomeTouchId: PlayerId | null = null;

  // Unified team kits & live post-goal substitution state
  private homeKitPreset: TeamKitPreset = getTeamKitPreset('club_cobalt');
  private awayKitPreset: TeamKitPreset = pickContrastingAwayKit('club_cobalt');
  private appliedHomeKitId: TeamKitId | null = null;
  private homeBenchIds: PlayerId[] = [];
  private homeSubsUsed = 0;
  private readonly maxHomeSubs = 5;
  private postGoalSubPromptActive = false;
  private subbedOutIds = new Set<PlayerId>();

  // VS Attack Arcade Shootout state (90s live clock + instant chance resets)
  private vsAttackPhase: 'idle' | 'playing' | 'pre_fade' | 'fade_out' | 'fade_in' = 'idle';
  private vsAttackFadeAlpha = 0;
  private vsAttackPreFadeTimer = 0;
  private vsAttackOutcomeText: string | null = null;
  private vsAttackChanceNumber = 0;
  private vsAttackScenarioTitle = '1V1 BREAKAWAY';
  private vsAttackChanceQuality: 'GREAT CHANCE' | 'GOOD CHANCE' | 'COUNTER' = 'GREAT CHANCE';
  private vsAttackChanceElapsed = 0;
  private vsAttackOppNextScoreAt = 999;
  private vsAttackOppFlashTimer = 0;
  private vsAttackSaveGraceTimer = 0;
  private vsAttackIsRanked = false;
  private vsAttackOpponentInfo: {
    name: string;
    divisionName: string;
    ovr: number;
    oppScoreIntervalSec: number;
  } | null = null;

  // Online Friend Match state
  private isFriendMatch = false;
  private friendSide: FriendSide = 'home';
  private mpClient: MultiplayerClient | null = null;
  private friendRoom: FriendRoomSnapshot | null = null;
  private friendActiveSlot = 1;
  private friendPeerLeftMsg: string | null = null;
  private mpSnapshot: MpMatchSnapshot | null = null;
  private mpLastInputSentAt = 0;
  private mpLastSentMoveX = 0;
  private mpLastSentMoveZ = 0;
  private mpLastSentSprint = false;
  private mpCelebrationScorerSlot: number | null = null;

  // Loop & HUD callback
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTime = performance.now();
  private smoothedDt = 1 / 60;
  private elapsed = 0;
  private fpsAvg = 60;
  private lowFpsTimer = 0;
  private currentPixelRatio = 1;
  private perfProfile: DevicePerformanceProfile = getDefaultPerformanceProfile();
  private proceduralSkyTex: THREE.Texture | null = null;
  private hudEmitAccum = 0;
  private readonly onHudUpdate: (hud: HUDState) => void;
  private readonly onMatchComplete?: (result: {
    won: boolean;
    draw: boolean;
    homeScore: number;
    awayScore: number;
    eventType: 'standard' | 'ballondor' | 'laliga';
    homeGoalsByPlayer?: Record<PlayerId, number>;
    homeAssistsByPlayer?: Record<PlayerId, number>;
    careerContext?: CareerMatchContext | null;
  }) => void;
  private readonly onSkillGameComplete?: (result: {
    drill: PracticeDrill;
    score: number;
    starsEarned: 0 | 1 | 2 | 3;
  }) => void;

  // Scratch vectors & reusable buffers (zero GC)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();
  private readonly _inputDir = new THREE.Vector2();
  private readonly _tackleVel = new THREE.Vector3();
  private readonly _aiSpin = new THREE.Vector3();
  private readonly _shotSpin = new THREE.Vector3();
  private readonly _zeroVec = new THREE.Vector3(0, 0, 0);
  private readonly _gkDistTarget = new THREE.Vector3(0, 0, 0);
  private readonly _gkAttackerPos = new THREE.Vector3(0, 0, 0);
  private readonly _gkAttackerVel = new THREE.Vector3(0, 0, 0);
  private readonly _qA = new THREE.Quaternion();
  private readonly _interpPos = new THREE.Vector3();
  private readonly _ballSnap = {
    pos: this.physics.ballPos,
    vel: this.physics.ballVel,
    spin: this.physics.ballSpin,
    shotActive: false,
    isControlledByDribbler: false,
    attackerPos: undefined as THREE.Vector3 | undefined,
    attackerVel: undefined as THREE.Vector3 | undefined,
  };
  private readonly _teammatesBuf: FieldPlayer[] = [];

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HUDState) => void,
    onMatchComplete?: (result: {
      won: boolean;
      draw: boolean;
      homeScore: number;
      awayScore: number;
      eventType: 'standard' | 'ballondor' | 'laliga';
      homeGoalsByPlayer?: Record<PlayerId, number>;
      homeAssistsByPlayer?: Record<PlayerId, number>;
      careerContext?: CareerMatchContext | null;
    }) => void,
    onSkillGameComplete?: (result: {
      drill: PracticeDrill;
      score: number;
      starsEarned: 0 | 1 | 2 | 3;
    }) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMatchComplete = onMatchComplete;
    this.onSkillGameComplete = onSkillGameComplete;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.perfProfile.antialias !== false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentPixelRatio = this.isSoftwareGl
      ? 1.0
      : this.perfProfile.forcePixelRatio
      ? this.perfProfile.maxPixelRatio
      : Math.min(nativeDpr, this.perfProfile.maxPixelRatio || 1.75);
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.perfProfile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x09101c, 0.0042);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.25, 450);
    this.camera.position.set(0, 6.5, 16);

    // AssetLoader + Studio Env
    this.assetLoader = new AssetLoader(this.renderer);
    this.scene.environment = this.assetLoader.getDefaultEnv();

    // 3-Point Stadium Lighting Rig + Floodlight Ambient Fill
    this.fillLight = new THREE.AmbientLight(0xdbeafe, 0.56);
    this.scene.add(this.fillLight);

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x285630, 0.96);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e2, 2.35);
    this.keyLight.position.set(28, 46, 22);
    this.keyLight.castShadow = !this.isSoftwareGl && this.perfProfile.shadowsEnabled;
    const shadowSize = this.perfProfile.shadowMapSize;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 135;
    this.keyLight.shadow.camera.left = -30;
    this.keyLight.shadow.camera.right = 30;
    this.keyLight.shadow.camera.top = 46;
    this.keyLight.shadow.camera.bottom = -46;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.022;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 1.32);
    this.rimLight.position.set(-24, 22, -28);
    this.scene.add(this.rimLight);

    // Stadium with downloaded web PBR grass/concrete textures + 3D models
    const rawMaxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAniso = this.perfProfile.isMobile ? Math.min(4, rawMaxAniso) : rawMaxAniso;
    this.stadium = new StadiumBuilder(maxAniso, this.assetLoader);
    this.scene.add(this.stadium.group);

    // Ball + Ground Shadow + Aim Chevron
    const procBall = this.assetLoader.createProceduralBall();
    this.ballRoot.add(procBall);
    this.scene.add(this.ballRoot);

    this.ballShadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(PITCH.BALL_RADIUS * 1.35, 24),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    this.ballShadowDisc.rotation.x = -Math.PI / 2;
    this.ballShadowDisc.position.y = 0.018;
    this.scene.add(this.ballShadowDisc);

    // Aim chevron on turf
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.45);
    chevShape.lineTo(-0.28, -0.15);
    chevShape.lineTo(0, 0.02);
    chevShape.lineTo(0.28, -0.15);
    chevShape.closePath();
    this.aimChevron = new THREE.Mesh(
      new THREE.ShapeGeometry(chevShape),
      new THREE.MeshBasicMaterial({
        color: 0xc8ff29,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.aimChevron.rotation.x = -Math.PI / 2;
    this.aimChevron.position.y = 0.025;
    this.aimChevron.visible = false;
    this.scene.add(this.aimChevron);

    // Pre-allocated pooled PES grass-blade clippings & soil-fleck InstancedMesh
    const bladeGeom = new THREE.BufferGeometry();
    bladeGeom.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.011, 0.0, 0.0,
           0.011, 0.0, 0.0,
          -0.008, 0.048, 0.006,
           0.008, 0.048, 0.006,
           0.0,   0.098, 0.016,
        ],
        3,
      ),
    );
    bladeGeom.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    bladeGeom.computeVertexNormals();
    this.turfParticlesMesh = new THREE.InstancedMesh(
      bladeGeom,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      SoccerEngine.MAX_TURF_PARTICLES,
    );
    this.turfParticlesMesh.frustumCulled = false;
    this._tpDummy.scale.setScalar(0);
    this._tpDummy.updateMatrix();
    for (let i = 0; i < SoccerEngine.MAX_TURF_PARTICLES; i++) {
      this.turfParticlesMesh.setMatrixAt(i, this._tpDummy.matrix);
      const r = i % 7;
      this._tpColor.setHex(
        r === 0 ? 0x6a5534 : r === 1 || r === 2 ? 0x68b33b : r === 3 || r === 4 ? 0x368224 : 0x1c4f17,
      );
      this.turfParticlesMesh.setColorAt(i, this._tpColor);
    }
    this.turfParticlesMesh.instanceMatrix.needsUpdate = true;
    if (this.turfParticlesMesh.instanceColor) {
      this.turfParticlesMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.turfParticlesMesh);

    // Pre-allocated pooled ball aerodynamic trail InstancedMesh (zero GC)
    this.ballTrailMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.115, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xc8ff29,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      SoccerEngine.MAX_TRAIL_PARTICLES,
    );
    this.ballTrailMesh.frustumCulled = false;
    this._tpDummy.scale.setScalar(0);
    this._tpDummy.updateMatrix();
    for (let i = 0; i < SoccerEngine.MAX_TRAIL_PARTICLES; i++) {
      this.ballTrailMesh.setMatrixAt(i, this._tpDummy.matrix);
    }
    this.ballTrailMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.ballTrailMesh);

    // Skill Games 3D Props & Curve Trajectory Preview
    this.scene.add(this.skillArena.root);
    this.loadSkillHighScores();

    // Build Roster & Goalkeepers
    this.buildPlayers();

    // Load uploaded HDRI sky, ball.glb, and rigged football-player.glb
    this.applyAtmosphere(this.atmosphere);
    this.loadUploadedAssetsAsync();

    // Setup Menu Showcase formation
    this.setupMenuShowcase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private resetReplayRing(): void {
    this.replayActive = false;
    this.replayIntroTimer = 0;
    this.replayPaused = false;
    this.replayTailFramesLeft = 0;
    this.replayCardEvent = null;
    this.replayBuffer.reset();
  }

  private buildPlayers(): void {
    // Home Legends: Messi, Ronaldo, Pelé
    const lanes = [-12.5, 0, 12.5];
    LEGEND_IDS.forEach((id, idx) => {
      const rig = new PlayerRig(PLAYERS[id]);
      this.scene.add(rig.joints.root);
      this.fieldPlayers.push({
        id,
        team: 'home',
        rig,
        pos: new THREE.Vector3(lanes[idx], 0, 6),
        prevPos: new THREE.Vector3(lanes[idx], 0, 6),
        vel: new THREE.Vector3(),
        yaw: Math.PI,
        prevYaw: Math.PI,
        stamina: 100,
        laneX: lanes[idx],
        slotIndex: idx,
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleWonBallTimer: 0,
        tackleDirX: 0,
        tackleDirZ: -1,
        animState: 'idle',
        sentOff: false,
        aiThinkTimer: 0,
        aiActionCooldown: 0,
        aiDribbleSide: idx % 2 === 0 ? 1 : -1,
      });
    });

    // Away World XI: Mbappé, Haaland, Bellingham
    OPPONENT_IDS.forEach((id, idx) => {
      const rig = new PlayerRig(PLAYERS[id]);
      this.scene.add(rig.joints.root);
      this.fieldPlayers.push({
        id,
        team: 'away',
        rig,
        pos: new THREE.Vector3(lanes[idx], 0, -6),
        prevPos: new THREE.Vector3(lanes[idx], 0, -6),
        vel: new THREE.Vector3(),
        yaw: 0,
        prevYaw: 0,
        stamina: 100,
        laneX: lanes[idx],
        slotIndex: idx,
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleWonBallTimer: 0,
        tackleDirX: 0,
        tackleDirZ: 1,
        animState: 'idle',
        sentOff: false,
        aiThinkTimer: 0,
        aiActionCooldown: 0,
        aiDribbleSide: idx % 2 === 0 ? 1 : -1,
      });
    });

    // Goalkeepers
    const awayGK = new GoalkeeperController('away', PLAYERS.gk_away);
    const homeGK = new GoalkeeperController('home', PLAYERS.gk_home);
    this.scene.add(awayGK.rig.joints.root);
    this.scene.add(homeGK.rig.joints.root);
    this.goalkeepers.push(awayGK, homeGK);
  }

  private loadUploadedAssetsAsync(): void {
    let initialHeads = Array.from(
      new Set(
        [...this.fieldPlayers, ...this.goalkeepers].map((actor) =>
          resolvePlayerHeadKey(actor.rig.profile),
        ),
      ),
    );
    if (this.perfProfile.isMobile && this.activeTeamSize === 11 && initialHeads.length > 8) {
      const essential: HeadVariantKey[] = ['head_euro_1', 'head_latino_1', 'head_afro_1'];
      const capped = new Set<HeadVariantKey>(essential);
      for (const hk of initialHeads) {
        if (capped.size >= 8) break;
        capped.add(hk);
      }
      initialHeads = Array.from(capped);
    }

    // Launch all core 3D assets in parallel immediately (eliminating sequential waterfall)
    Promise.all([
      this.assetLoader.loadUploadedPlayerTemplate(initialHeads),
      this.assetLoader.loadHeadTemplates(initialHeads),
    ]).then(([playerTemplate, headTemplates]) => {
      if (this.disposed || !playerTemplate) return;
      this.playerTemplate = {
        ...playerTemplate,
        headTemplates: {
          ...playerTemplate.headTemplates,
          ...headTemplates,
        },
      };
      const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;
      this.fieldPlayers.forEach((fp) => {
        fp.rig.attachUploadedGlb(
          this.playerTemplate!.scene,
          this.playerTemplate!.animations,
          this.playerTemplate!.headTemplates,
          compact,
        );
      });
      this.goalkeepers.forEach((gk) => {
        gk.rig.attachUploadedGlb(
          this.playerTemplate!.scene,
          this.playerTemplate!.animations,
          this.playerTemplate!.headTemplates,
          compact,
        );
      });
      this.ensureMissingHeadsLoaded([
        ...this.fieldPlayers.map((p) => p.rig.profile),
        ...this.goalkeepers.map((g) => g.rig.profile),
      ]);
    }).catch(() => {});

    this.assetLoader.loadUploadedBallModel().then((uploadedBall) => {
      if (this.disposed || !uploadedBall) return;
      while (this.ballRoot.children.length > 0) {
        this.ballRoot.remove(this.ballRoot.children[0]);
      }
      this.ballRoot.add(uploadedBall);
      this.ballModelLoaded = true;
    }).catch(() => {});

    this.assetLoader.loadGoalAsset().then((goalAsset) => {
      if (this.disposed || !goalAsset) return;
      this.stadium.attachGoalAsset(goalAsset);
    }).catch(() => {});

    this.assetLoader.loadSkillArenaAssets().then((skillAssets) => {
      if (this.disposed) return;
      this.skillArena.attachWebAssets(skillAssets);
    }).catch(() => {});

    this.assetLoader.loadCrowdSpectatorAsset().then((crowdAsset) => {
      if (this.disposed || !crowdAsset) return;
      this.stadium.attachCrowdSpectatorAsset(crowdAsset);
    }).catch(() => {});

    // Skip heavy 14MB / 50-texture stadium.glb download on mobile to preserve VRAM and sub-second load
    if (!this.perfProfile.isMobile) {
      this.assetLoader.loadStadiumBowlModel().then((stadiumBowl) => {
        if (this.disposed || !stadiumBowl) return;
        this.stadium.attachStadiumBowlModel(stadiumBowl);
      }).catch(() => {});
    }
  }

  public async applyAtmosphere(atmosphere: StadiumAtmosphere): Promise<void> {
    this.atmosphere = atmosphere;
    this.stadium.setAtmosphere(atmosphere);

    if (atmosphere === 'midday') {
      this.keyLight.color.setHex(0xfffaf0);
      this.keyLight.intensity = 2.25;
      this.hemiLight.intensity = 0.92;
      this.fillLight.intensity = 0.48;
      this.rimLight.intensity = 1.08;
      this.scene.fog = new THREE.FogExp2(0x87b8e6, 0.0011);
    } else if (atmosphere === 'sunset') {
      this.keyLight.color.setHex(0xffb478);
      this.keyLight.intensity = 2.42;
      this.hemiLight.intensity = 0.96;
      this.fillLight.intensity = 0.56;
      this.rimLight.intensity = 1.22;
      this.scene.fog = new THREE.FogExp2(0x4a3556, 0.0022);
    } else {
      this.keyLight.color.setHex(0xf8fafc);
      this.keyLight.intensity = 2.55;
      this.hemiLight.intensity = 1.15;
      this.fillLight.intensity = 0.72;
      this.rimLight.intensity = 1.45;
      this.scene.fog = new THREE.FogExp2(0x0c1729, 0.0018);
    }

    if (this.proceduralSkyTex) {
      this.proceduralSkyTex.dispose();
      this.proceduralSkyTex = null;
    }
    const immediateBg = this.assetLoader.createProceduralSkyTexture(atmosphere);
    this.proceduralSkyTex = immediateBg;
    this.scene.background = immediateBg;

    const sky = await this.assetLoader.loadStadiumSky(atmosphere);
    if (!this.disposed) {
      this.scene.background = sky.background;
      if (sky.background !== this.proceduralSkyTex && this.proceduralSkyTex) {
        this.proceduralSkyTex.dispose();
        this.proceduralSkyTex = null;
      }
      // Preserve floodlight studio IBL at night so players, skin, and stands stay vividly lit instead of black silhouettes
      this.scene.environment =
        atmosphere === 'night' ? this.assetLoader.getDefaultEnv() : sky.environment;
      this.skyLoaded = sky.fromWeb;
    }
  }

  public setSelectedShowcaseStar(star: LegendId): void {
    this.selectedStar = star;
  }

  private getProfile(id: PlayerId): PlayerProfile {
    return this.customProfiles[id] || PLAYERS[id] || PLAYERS.messi;
  }

  public skipWalkoutCutscene(): void {
    if (this.walkoutTimer <= 0) return;
    this.walkoutTimer = 0;
    this.resetKickoffFormation();
    this.audio.playWhistle('short');
    const isBd = this.eventType === 'ballondor';
    const isLaLiga = this.eventType === 'laliga';
    this.showTransientEvent(
      this.careerContext
        ? `KICK OFF · ${this.careerContext.clubShort} VS ${this.careerContext.opponentShort}`
        : isLaLiga
        ? 'LA LIGA LIVE · RANK UP SHOWDOWN'
        : isBd
        ? "BALLON D'OR EVENT · +20,000 GEMS/GAME"
        : 'KICK OFF',
    );
    this.emitHud(1);
  }

  public setupMenuShowcase(): void {
    this.isFriendMatch = false;
    this.mpClient?.setMatchListeners(null);
    this.mpClient = null;
    this.mpSnapshot = null;
    this.friendPeerLeftMsg = null;
    this.customProfiles = {};
    this.careerContext = null;
    this.homeTeamShort = 'LEG';
    this.awayTeamShort = 'WLD';
    this.walkoutTimer = 0;
    this.resetVsAttackState();
    this.mode = 'menu';
    this.eventType = 'standard';
    this.activeTeamSize = 3;
    this.homeFormationSlots = [];
    this.awayFormationSlots = [];
    this.applyMatchPitch(PITCH);
    this.stadium.setHighCameraClearance(false);
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.paused = false;
    this.fullTime = false;
    this.goalBanner = null;
    this.setPiece = null;
    this.commentary.stopAll();
    this.resetReplayRing();
    this.skillArena.setActiveDrill('freeplay');
    this.swipeActive = false;
    this.physics.resetBall(0, PITCH.BALL_RADIUS, 2.2);

    // Ensure showcase shows classic Legends XI (Messi, Ronaldo, Pelé) if squad was switched
    this.rebuildHomeSquad(['messi', 'ronaldo', 'pele'], 'gk_home');
    this.rebuildAwaySquad(['mbappe', 'haaland', 'bellingham'], 'gk_away', false);

    const spots: [number, number, number][] = [
      [-2.2, 0, 1.4],
      [0, 0, 0.6],
      [2.2, 0, 1.4],
    ];

    let homeIdx = 0;
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.sentOff = false;
      fp.rig.setActiveIndicator(false);
      if (fp.team === 'home') {
        const s = spots[homeIdx % spots.length];
        homeIdx++;
        fp.pos.set(s[0], s[1], s[2]);
        fp.yaw = 0.15;
        fp.rig.joints.root.visible = true;
      } else {
        fp.rig.joints.root.visible = false;
      }
      fp.prevPos.copy(fp.pos);
      fp.prevYaw = fp.yaw;
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
    });

    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.rig.joints.root.visible = true;
    });
  }

  private applyMatchPitch(pitch: PitchDimensions): void {
    this.activePitch = pitch;
    this.physics.setPitch(pitch);
    this.referee.setPitch(pitch);
    const isMobile11 = this.perfProfile.isMobile && pitch === PITCH_11V11;
    this.stadium.setPitchDimensions(pitch, isMobile11);
    this.goalkeepers.forEach((gk) => gk.setPitch(pitch));
    this._goalPlane.constant = pitch.HALF_LENGTH;

    if (this.perfProfile.isMobile && pitch === PITCH_11V11) {
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      this.stadium.setPerformanceQuality({
        crowdDensity: Math.min(0.35, this.perfProfile.crowdDensity),
        grassBladesEnabled: false,
        crowdUpdateHz: Math.min(10, this.perfProfile.crowdUpdateHz),
      });
    } else {
      this.applyPerformanceProfile(this.perfProfile);
    }
    this.renderer.renderLists.dispose();

    if (this.keyLight.castShadow) {
      this.keyLight.shadow.camera.left = -(pitch.HALF_WIDTH + 6);
      this.keyLight.shadow.camera.right = pitch.HALF_WIDTH + 6;
      this.keyLight.shadow.camera.top = pitch.HALF_LENGTH + 6;
      this.keyLight.shadow.camera.bottom = -(pitch.HALF_LENGTH + 6);
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }
  }

  public setClubPreviewKit(kitId: TeamKitId): void {
    const nextKit = getTeamKitPreset(kitId);
    if (this.homeKitPreset.id === nextKit.id && this.appliedHomeKitId === nextKit.id) return;
    this.homeKitPreset = nextKit;
    this.awayKitPreset = pickContrastingAwayKit(nextKit.id);
    if (this.mode === 'menu') {
      const homeIds = this.fieldPlayers
        .filter((p) => p.team === 'home')
        .map((p) => p.id);
      const homeGk = this.goalkeepers.find((g) => g.side === 'home')?.rig.profile.id || 'gk_home';
      if (homeIds.length > 0) {
        this.rebuildHomeSquad(homeIds, homeGk);
        this.fieldPlayers
          .filter((p) => p.team === 'home')
          .forEach((fp) => {
            fp.rig.joints.root.position.copy(fp.pos);
            fp.rig.joints.root.rotation.y = fp.yaw;
          });
      }
    }
  }

  private rebuildHomeSquad(
    outfieldIds: PlayerId[],
    gkId: PlayerId,
    slots?: FormationSlotDef[],
  ): void {
    const existingHome = this.fieldPlayers.filter((p) => p.team === 'home');
    const hasCustom = Object.keys(this.customProfiles).length > 0;
    const sameOutfield =
      !hasCustom &&
      this.appliedHomeKitId === this.homeKitPreset.id &&
      existingHome.length === outfieldIds.length &&
      existingHome.every((p, idx) => p.id === outfieldIds[idx]);

    const lanes3 = [-12.5, 0, 12.5];
    const resolveLaneX = (idx: number): number => {
      const s = slots?.[idx];
      return s ? s.anchorXFrac * this.activePitch.HALF_WIDTH : lanes3[idx % 3];
    };

    const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;

    if (sameOutfield) {
      existingHome.forEach((fp, idx) => {
        fp.slotIndex = idx;
        fp.formationSlot = slots?.[idx];
        fp.laneX = resolveLaneX(idx);
      });
    } else {
      existingHome.forEach((p) => {
        this.scene.remove(p.rig.joints.root);
        p.rig.dispose();
      });
      const awayPlayers = this.fieldPlayers.filter((p) => p.team === 'away');
      const newHome: FieldPlayer[] = outfieldIds.map((id, idx) => {
        const baseProf = this.getProfile(id);
        const prof = applyKitToProfile(baseProf, this.homeKitPreset, false);
        const rig = new PlayerRig(prof);
        if (this.playerTemplate) {
          rig.attachUploadedGlb(
            this.playerTemplate.scene,
            this.playerTemplate.animations,
            this.playerTemplate.headTemplates,
            compact,
          );
        }
        this.scene.add(rig.joints.root);
        const lx = resolveLaneX(idx);
        return {
          id: prof.id,
          team: 'home',
          rig,
          pos: new THREE.Vector3(lx, 0, 6),
          prevPos: new THREE.Vector3(lx, 0, 6),
          vel: new THREE.Vector3(),
          yaw: Math.PI,
          prevYaw: Math.PI,
          stamina: 100,
          laneX: lx,
          slotIndex: idx,
          formationSlot: slots?.[idx],
          kickCooldown: 0,
          tackleTimer: 0,
          tackleCooldown: 0,
          tackleWonBallTimer: 0,
          tackleDirX: 0,
          tackleDirZ: -1,
          animState: 'idle',
          sentOff: false,
          aiThinkTimer: 0,
          aiActionCooldown: 0,
          aiDribbleSide: idx % 2 === 0 ? 1 : -1,
        };
      });
      this.fieldPlayers = [...newHome, ...awayPlayers];
    }

    const homeGkIdx = this.goalkeepers.findIndex((g) => g.side === 'home');
    const currentHomeGk = homeGkIdx >= 0 ? this.goalkeepers[homeGkIdx] : null;
    const rawGkProf = this.customProfiles[gkId] || PLAYERS[gkId] || PLAYERS.gk_home;
    const targetGkProf = applyKitToProfile(rawGkProf, this.homeKitPreset, true);
    if (
      currentHomeGk &&
      (hasCustom ||
        this.appliedHomeKitId !== this.homeKitPreset.id ||
        currentHomeGk.rig.profile.id !== targetGkProf.id)
    ) {
      this.scene.remove(currentHomeGk.rig.joints.root);
      currentHomeGk.rig.dispose();
      const replacement = new GoalkeeperController('home', targetGkProf, this.activePitch);
      replacement.setDifficulty(this.difficulty);
      if (this.playerTemplate) {
        replacement.rig.attachUploadedGlb(
          this.playerTemplate.scene,
          this.playerTemplate.animations,
          this.playerTemplate.headTemplates,
          compact,
        );
      }
      this.scene.add(replacement.rig.joints.root);
      this.goalkeepers[homeGkIdx] = replacement;
    } else if (currentHomeGk) {
      currentHomeGk.setPitch(this.activePitch);
    }

    this.appliedHomeKitId = this.homeKitPreset.id;
    this.ensureMissingHeadsLoaded([
      ...this.fieldPlayers.filter((p) => p.team === 'home').map((p) => p.rig.profile),
      targetGkProf,
    ]);
  }

  private ensureMissingHeadsLoaded(profiles: PlayerProfile[]): void {
    const tmpl = this.playerTemplate;
    if (!tmpl || profiles.length === 0) return;

    const cachedCount = Object.keys(tmpl.headTemplates || {}).length;
    if (this.perfProfile.isMobile && this.activeTeamSize === 11 && cachedCount >= 8) {
      // Keep iOS WebKit memory lean during 11v11 by falling back to the 8 core loaded head models
      return;
    }

    let missing = Array.from(
      new Set(profiles.map((p) => resolvePlayerHeadKey(p))),
    ).filter((k: HeadVariantKey) => !tmpl.headTemplates?.[k]);
    if (missing.length === 0) return;

    if (this.perfProfile.isMobile && this.activeTeamSize === 11) {
      missing = missing.slice(0, Math.max(0, 8 - cachedCount));
      if (missing.length === 0) return;
    }

    const missingSet = new Set(missing);
    this.assetLoader.loadHeadTemplates(missing).then((loadedHeads) => {
      if (this.disposed || !this.playerTemplate) return;
      this.playerTemplate.headTemplates = {
        ...this.playerTemplate.headTemplates,
        ...loadedHeads,
      };
      const t = this.playerTemplate;
      const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;
      this.fieldPlayers.forEach((fp) => {
        if (missingSet.has(resolvePlayerHeadKey(fp.rig.profile))) {
          if (!fp.rig.refreshHead(t.headTemplates, compact)) {
            fp.rig.attachUploadedGlb(t.scene, t.animations, t.headTemplates, compact);
          }
        }
      });
      this.goalkeepers.forEach((gk) => {
        if (missingSet.has(resolvePlayerHeadKey(gk.rig.profile))) {
          if (!gk.rig.refreshHead(t.headTemplates, compact)) {
            gk.rig.attachUploadedGlb(t.scene, t.animations, t.headTemplates, compact);
          }
        }
      });
    });
  }

  private rebuildAwaySquad(
    outfieldIds: PlayerId[],
    gkId: PlayerId,
    useAwayCrimsonKit: boolean,
    slots?: FormationSlotDef[],
  ): void {
    const existingAway = this.fieldPlayers.filter((p) => p.team === 'away');
    const homePlayers = this.fieldPlayers.filter((p) => p.team === 'home');
    const lanes3 = [-12.5, 0, 12.5];
    const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;

    existingAway.forEach((p) => {
      this.scene.remove(p.rig.joints.root);
      p.rig.dispose();
    });

    const newAway: FieldPlayer[] = outfieldIds.map((id, idx) => {
      const base = this.customProfiles[id] || PLAYERS[id] || PLAYERS.mbappe;
      const prof = useAwayCrimsonKit
        ? applyKitToProfile(base, this.awayKitPreset, false)
        : base;
      const rig = new PlayerRig(prof);
      if (this.playerTemplate) {
        rig.attachUploadedGlb(
          this.playerTemplate.scene,
          this.playerTemplate.animations,
          this.playerTemplate.headTemplates,
          compact,
        );
      }
      this.scene.add(rig.joints.root);
      const s = slots?.[idx];
      const lx = s ? -s.anchorXFrac * this.activePitch.HALF_WIDTH : lanes3[idx % 3];
      return {
        id: prof.id,
        team: 'away',
        rig,
        pos: new THREE.Vector3(lx, 0, -6),
        prevPos: new THREE.Vector3(lx, 0, -6),
        vel: new THREE.Vector3(),
        yaw: 0,
        prevYaw: 0,
        stamina: 100,
        laneX: lx,
        slotIndex: idx,
        formationSlot: s,
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleWonBallTimer: 0,
        tackleDirX: 0,
        tackleDirZ: 1,
        animState: 'idle',
        sentOff: false,
        aiThinkTimer: 0,
        aiActionCooldown: 0,
        aiDribbleSide: idx % 2 === 0 ? 1 : -1,
      };
    });
    this.fieldPlayers = [...homePlayers, ...newAway];

    const awayGkIdx = this.goalkeepers.findIndex((g) => g.side === 'away');
    const currentAwayGk = awayGkIdx >= 0 ? this.goalkeepers[awayGkIdx] : null;
    const baseGk = this.customProfiles[gkId] || PLAYERS[gkId] || PLAYERS.gk_away;
    const targetGkProf = useAwayCrimsonKit
      ? applyKitToProfile(baseGk, this.awayKitPreset, true)
      : baseGk;
    const hasCustom = Object.keys(this.customProfiles).length > 0;
    if (
      currentAwayGk &&
      (hasCustom || useAwayCrimsonKit || currentAwayGk.rig.profile.id !== targetGkProf.id)
    ) {
      this.scene.remove(currentAwayGk.rig.joints.root);
      currentAwayGk.rig.dispose();
      const replacement = new GoalkeeperController('away', targetGkProf, this.activePitch);
      replacement.setDifficulty(this.difficulty);
      if (this.playerTemplate) {
        replacement.rig.attachUploadedGlb(
          this.playerTemplate.scene,
          this.playerTemplate.animations,
          this.playerTemplate.headTemplates,
          compact,
        );
      }
      this.scene.add(replacement.rig.joints.root);
      this.goalkeepers[awayGkIdx] = replacement;
    } else if (currentAwayGk) {
      currentAwayGk.setPitch(this.activePitch);
    }

    this.ensureMissingHeadsLoaded([
      ...this.fieldPlayers.filter((p) => p.team === 'away').map((p) => p.rig.profile),
      targetGkProf,
    ]);
  }

  public startMatch(config: MatchConfig): void {
    this.audio.unlock();
    this.isFriendMatch = false;
    this.mpClient?.setMatchListeners(null);
    this.mpClient = null;
    this.mpSnapshot = null;
    this.friendPeerLeftMsg = null;

    this.customProfiles = config.customProfiles ? { ...config.customProfiles } : {};
    this.careerContext = config.careerContext || null;
    this.homeTeamShort = config.careerContext?.clubShort || (config.squadSource === 'club' ? 'CLUB' : 'LEG');
    this.awayTeamShort = config.careerContext?.opponentShort || 'WLD';
    this.homeGoalsByPlayer = {};
    this.homeAssistsByPlayer = {};
    this.lastHomeTouchId = null;
    this.prevHomeTouchId = null;
    this.walkoutTimer = 0;
    this.lastKickoffTeam = 'home';

    this.homeKitPreset = getTeamKitPreset(config.homeKitId);
    this.awayKitPreset = pickContrastingAwayKit(this.homeKitPreset.id);
    this.appliedHomeKitId = null;
    this.homeSubsUsed = 0;
    this.postGoalSubPromptActive = false;
    this.subbedOutIds.clear();

    this.mode = config.mode;
    this.eventType = config.mode === 'vs_attack' ? 'standard' : config.eventType ?? 'standard';
    this.activeTeamSize =
      config.teamSize === 11 && config.mode !== 'practice' && config.mode !== 'vs_attack'
        ? 11
        : 3;
    this.applyMatchPitch(this.activeTeamSize === 11 ? PITCH_11V11 : PITCH);

    let activeHomeIds: PlayerId[] = [];
    let activeHomeGkId: PlayerId = 'gk_home';

    if (this.activeTeamSize === 11) {
      const useClub11 =
        config.squadSource === 'club' &&
        config.clubOutfieldIds &&
        config.clubOutfieldIds.length >= 10;
      const resolvedHomeFormation: Formation11Id = useClub11
        ? config.homeFormation || '4-3-3-attack'
        : config.homeFormation || LEGENDS_11V11_ROSTER.formation;
      this.homeFormationId = resolvedHomeFormation;
      this.homeFormationSlots = getOutfieldSlotsInOrder(resolvedHomeFormation);

      const awayRoster =
        this.eventType === 'laliga' ? LALIGA_11V11_ROSTER : WORLD_11V11_ROSTER;
      const resolvedAwayFormation: Formation11Id =
        config.awayFormation || awayRoster.formation;
      this.awayFormationId = resolvedAwayFormation;
      this.awayFormationSlots = getOutfieldSlotsInOrder(resolvedAwayFormation);

      const rawHomeOutfield: PlayerId[] = useClub11
        ? config.clubOutfieldIds!.slice(0, 10)
        : this.homeFormationSlots.map(
            (slot) => LEGENDS_11V11_ROSTER.outfieldBySlot[slot.key] || 'hojlund',
          );
      const rawHomeGk: PlayerId = useClub11
        ? config.clubGkId || 'alisson'
        : LEGENDS_11V11_ROSTER.gkId;
      activeHomeIds = rawHomeOutfield;
      activeHomeGkId = rawHomeGk;

      const rawAwayOutfield: PlayerId[] =
        config.awayOutfieldIds && config.awayOutfieldIds.length >= 10
          ? config.awayOutfieldIds.slice(0, 10)
          : this.awayFormationSlots.map(
              (slot) => awayRoster.outfieldBySlot[slot.key] || 'mbappe',
            );
      const rawAwayGk: PlayerId = config.awayGkId || awayRoster.gkId;

      const homeSet = new Set<PlayerId>(rawHomeOutfield);
      const fallbackAwayPool: PlayerId[] = [
        ...Object.values(WORLD_11V11_ROSTER.outfieldBySlot),
        ...Object.values(LALIGA_11V11_ROSTER.outfieldBySlot),
        ...Object.values(LEGENDS_11V11_ROSTER.outfieldBySlot),
        'hojlund',
        'garnacho',
        'madueke',
        'morganrogers',
        'mainoo',
        'adams',
        'ricolewis',
        'hujisen',
        'simakan',
        'dalot',
      ];
      const awayUsed = new Set<PlayerId>();
      const dedupAwayOutfield = rawAwayOutfield.map((id) => {
        if (!homeSet.has(id) && !awayUsed.has(id)) {
          awayUsed.add(id);
          return id;
        }
        const sub =
          fallbackAwayPool.find((c) => !homeSet.has(c) && !awayUsed.has(c)) || id;
        awayUsed.add(sub);
        return sub;
      });

      this.rebuildHomeSquad(rawHomeOutfield, rawHomeGk, this.homeFormationSlots);
      this.rebuildAwaySquad(dedupAwayOutfield, rawAwayGk, true, this.awayFormationSlots);
      this.activeUserPlayerId = config.careerContext?.lockedPlayerId || rawHomeOutfield[0];
    } else {
      this.homeFormationSlots = [];
      this.awayFormationSlots = [];
      this.rebuildAwaySquad(
        config.awayOutfieldIds || ['mbappe', 'haaland', 'bellingham'],
        config.awayGkId || 'gk_away',
        config.mode !== 'practice',
      );
      if (config.mode === 'practice') {
        const chosen: PlayerId =
          config.selectedStar && (this.customProfiles[config.selectedStar] || PLAYERS[config.selectedStar])
            ? config.selectedStar
            : 'messi';
        const rest = (['messi', 'ronaldo', 'pele'] as PlayerId[]).filter((id) => id !== chosen);
        activeHomeIds = [chosen, ...rest].slice(0, 3);
        activeHomeGkId = 'gk_home';
        this.rebuildHomeSquad(activeHomeIds, activeHomeGkId);
        this.activeUserPlayerId = chosen;
      } else if (config.squadSource === 'club' && config.clubOutfieldIds) {
        activeHomeIds = config.clubOutfieldIds;
        activeHomeGkId = config.clubGkId || 'alisson';
        this.rebuildHomeSquad(config.clubOutfieldIds, activeHomeGkId);
        this.activeUserPlayerId = config.careerContext?.lockedPlayerId || config.clubOutfieldIds[0];
      } else {
        activeHomeIds = ['messi', 'ronaldo', 'pele'];
        activeHomeGkId = 'gk_home';
        this.rebuildHomeSquad(activeHomeIds, activeHomeGkId);
        this.activeUserPlayerId = config.selectedStar;
      }
    }

    // Build Home substitutes bench (from Club subs or curated fallback stars not in starting XI)
    if (config.mode === 'practice' || config.mode === 'vs_attack') {
      this.homeBenchIds = [];
    } else {
      const usedSet = new Set<PlayerId>([...activeHomeIds, activeHomeGkId]);
      const chosenBench: PlayerId[] = [];
      for (const cid of config.clubBenchIds || []) {
        if (cid && !usedSet.has(cid) && !chosenBench.includes(cid)) {
          chosenBench.push(cid);
        }
      }
      if (chosenBench.length < 5) {
        const starFallbackPool: PlayerId[] = [
          'henry',
          'neymar',
          'salah',
          'debruyne',
          'kane',
          'pedri',
          'haaland',
          'rodrygo',
          'lewandowski',
          'palmer',
          'saka',
          'foden',
          'buffon',
        ];
        for (const sid of starFallbackPool) {
          if (chosenBench.length >= 7) break;
          if (!usedSet.has(sid) && !chosenBench.includes(sid) && PLAYERS[sid]) {
            chosenBench.push(sid);
          }
        }
      }
      this.homeBenchIds = chosenBench.slice(0, 7);
    }

    this.resetVsAttackState();
    this.vsAttackIsRanked = Boolean(config.vsAttackRanked);
    this.vsAttackOpponentInfo = config.vsAttackOpponent ? { ...config.vsAttackOpponent } : null;
    if (config.mode === 'vs_attack' && config.vsAttackOpponent) {
      this.awayTeamShort = config.vsAttackOpponent.name.slice(0, 3).toUpperCase();
    }
    this.cameraMode = config.mode === 'procam' ? 'pro' : config.cameraMode;
    this.stadium.setHighCameraClearance(this.cameraMode !== 'pro');
    const matchKits = Array.from(
      new Set([
        ...this.fieldPlayers.slice(0, 1).map((p) => resolvePesKitKey(p.rig.profile)),
        ...this.fieldPlayers
          .filter((p) => p.team === 'away')
          .slice(0, 1)
          .map((p) => resolvePesKitKey(p.rig.profile)),
        ...this.goalkeepers.map((g) => resolvePesKitKey(g.rig.profile)),
      ]),
    );
    void preloadPesKitTextures(matchKits);
    this.difficulty = config.difficulty;
    this.selectedStar = config.selectedStar;
    this.equippedSkillMove = config.equippedSkillMove || 'stepover';
    this.practiceDrill = config.practiceDrill;
    const durSec = config.mode === 'vs_attack' ? 90 : config.matchDurationSec;
    this.totalDurationSeconds = durSec;
    this.clockSeconds = durSec;
    this.homeScore = 0;
    this.awayScore = 0;
    this.paused = false;
    this.fullTime = false;
    this.isGoldenGoal = false;
    this.rewardClaimedThisMatch = false;
    this.goalBanner = null;
    this.goalCelebrationTimer = 0;
    this.celebrationScorerId = null;
    this.setPiece = null;
    this.pendingFoulRestart = null;
    this.foulCallCooldown = 0;
    this.simAccumulator = 0;
    this.referee.reset();
    this.popupPool.clear();
    this.clearBallTrail();
    this.resetReplayRing();
    this.stats = createEmptyStats();
    this.resetTransientInputs();
    this.chargingKind = 'none';
    this.chargeLevel = 0;

    if (config.atmosphere !== this.atmosphere) {
      this.applyAtmosphere(config.atmosphere);
    }

    this.skillArena.setActiveDrill(this.mode === 'practice' ? this.practiceDrill : 'freeplay');
    this.swipeActive = false;
    this.goalkeepers.forEach((gk) => {
      gk.setDifficulty(config.difficulty);
      gk.manualSaveOnly = false;
      gk.manualControl =
        gk.side === 'home' &&
        (config.mode === 'kickoff' ||
          config.mode === 'procam' ||
          (config.mode === 'practice' && config.practiceDrill === 'freeplay'));
    });
    this.commentary.preloadPlayers([
      ...this.fieldPlayers.map((p) => p.id),
      ...this.goalkeepers.map((g) => g.rig.profile.id),
    ]);

    if (this.mode === 'practice') {
      this.setupPracticeDrill(this.practiceDrill);
      this.snapSkillCameraImmediate();
    } else if (this.mode === 'vs_attack') {
      this.vsAttackPhase = 'playing';
      this.vsAttackFadeAlpha = 0;
      this.scheduleNextVsAttackOppScore(true);
      this.setupVsAttackScenario(0);
      this.snapCameraImmediate();
      this.audio.playWhistle('short');
      this.showTransientEvent('VS ATTACK · 90S SHOOTOUT');
      this.commentary.announceKickoff();
    } else if (!config.skipWalkout) {
      this.startWalkoutCutscene();
    } else {
      this.resetKickoffFormation('home');
      this.snapCameraImmediate();
      this.audio.playWhistle('short');
      const isBd = this.eventType === 'ballondor';
      const isLaLiga = this.eventType === 'laliga';
      this.showTransientEvent(
        this.activeTeamSize === 11
          ? isLaLiga
            ? 'LA LIGA 11V11 · FULL MATCH'
            : config.squadSource === 'club'
            ? `11V11 · ${FORMATIONS_11V11[this.homeFormationId]?.shortLabel || 'MY CLUB XI'}`
            : '11V11 LEGENDS VS WORLD XI'
          : isLaLiga
          ? 'LA LIGA LIVE · RANK UP SHOWDOWN'
          : isBd
          ? "BALLON D'OR EVENT · +20,000 GEMS/GAME"
          : config.squadSource === 'club'
          ? 'KICK OFF · MY CLUB XI'
          : 'KICK OFF · 3v3 LEGENDS',
      );
      this.commentary.announceKickoff();
    }
  }

  private startWalkoutCutscene(): void {
    this.walkoutTimer = this.walkoutDuration;
    this.physics.resetBall(0, this.activePitch.BALL_RADIUS, 0);
    this.setPiece = null;

    // Position all players at the stadium tunnel mouth ready to jog onto the turf
    const tunnelX = -this.activePitch.HALF_WIDTH + 2.2;
    const stepZ = this.activeTeamSize === 11 ? 0.85 : 1.4;
    let hIdx = 0;
    let aIdx = 0;
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.rig.joints.root.visible = true;
      fp.rig.setActiveIndicator(false);
      if (fp.team === 'home') {
        fp.pos.set(tunnelX, 0, 1.2 + hIdx * stepZ);
        hIdx++;
      } else {
        fp.pos.set(tunnelX, 0, -1.2 - aIdx * stepZ);
        aIdx++;
      }
      fp.yaw = Math.PI / 2;
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
    });

    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.rig.joints.root.visible = true;
    });

    // Snap camera immediately to high stadium drone aerial vantage inside the bowl
    const camScale = this.activeTeamSize === 11 ? 1.22 : 1.0;
    this.camera.position.set(-24 * camScale, 18.5 * camScale, -22 * camScale);
    this.camLookCurrent.set(0, 1.0, 0);
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.camLookCurrent);

    this.audio.triggerCrowdRoar(0.85);
    this.stadium.triggerCrowdExcitement(1.1);
    this.commentary.announceWalkoutLineup(this.fieldPlayers.slice(0, 8).map((p) => p.id));
  }

  private updateWalkoutCutscene(dt: number): void {
    this.walkoutTimer = Math.max(0, this.walkoutTimer - dt);
    const p = THREE.MathUtils.clamp(1 - this.walkoutTimer / this.walkoutDuration, 0, 1);

    const homeSpots: [number, number][] = this.careerContext
      ? [
          [0, 1.5],
          [-11.5, 8.0],
          [11.5, 8.0],
        ]
      : [
          [-11.5, 8.0],
          [0, 1.5],
          [11.5, 8.0],
        ];
    const awaySpotList: [number, number][] = [
      [-11.0, -8.2],
      [0, -3.5],
      [11.0, -8.2],
    ];

    const walkProgress = THREE.MathUtils.smoothstep(p, 0.14, 0.94);
    let hIdx = 0;
    let aIdx = 0;
    const tunnelX = -this.activePitch.HALF_WIDTH + 2.2;
    const stepZ = this.activeTeamSize === 11 ? 0.85 : 1.4;

    this.fieldPlayers.forEach((fp) => {
      let startX = tunnelX;
      let startZ = 0;
      let targetX = 0;
      let targetZ = 0;
      let endYaw = 0;
      if (fp.team === 'home') {
        startZ = 1.2 + hIdx * stepZ;
        if (this.activeTeamSize === 11 && fp.formationSlot) {
          targetX = fp.formationSlot.kickoffXFrac * this.activePitch.HALF_WIDTH;
          targetZ = Math.max(
            fp.slotIndex === 0 ? 1.35 : this.activePitch.CENTER_CIRCLE_RADIUS + 0.6,
            fp.formationSlot.kickoffZFrac * this.activePitch.HALF_LENGTH,
          );
        } else {
          const s = homeSpots[hIdx % homeSpots.length];
          targetX = s[0];
          targetZ = s[1];
        }
        endYaw = Math.PI;
        hIdx++;
      } else {
        startZ = -1.2 - aIdx * stepZ;
        if (this.activeTeamSize === 11 && fp.formationSlot) {
          targetX = -fp.formationSlot.kickoffXFrac * this.activePitch.HALF_WIDTH;
          targetZ = -Math.max(
            this.activePitch.CENTER_CIRCLE_RADIUS + 1.0,
            fp.formationSlot.kickoffZFrac * this.activePitch.HALF_LENGTH,
          );
        } else {
          const s = awaySpotList[aIdx % awaySpotList.length];
          targetX = s[0];
          targetZ = s[1];
        }
        endYaw = 0;
        aIdx++;
      }

      const nextX = THREE.MathUtils.lerp(startX, targetX, walkProgress);
      const nextZ = THREE.MathUtils.lerp(startZ, targetZ, walkProgress);
      const dx = nextX - fp.pos.x;
      const dz = nextZ - fp.pos.z;
      const moveDist = Math.hypot(dx, dz);
      const speed = moveDist / Math.max(0.008, dt);

      fp.pos.set(nextX, 0, nextZ);
      if (speed > 0.25) {
        fp.yaw = this.dampAngle(fp.yaw, Math.atan2(dx, dz), 10, dt);
      } else {
        fp.yaw = this.dampAngle(fp.yaw, endYaw, 7, dt);
      }
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
      fp.rig.updateAnimation(dt, speed, speed > 0.45 ? 'run' : 'idle');
    });

    this.goalkeepers.forEach((gk) => gk.rig.updateAnimation(dt, 0, 'gk_crouch'));

    if (p < 0.36) {
      // Phase 1: Stadium Drone Aerial Flyover sweeping cleanly inside upper bowl roof
      const t = p / 0.36;
      const smoothT = t * t * (3 - 2 * t);
      const angle = THREE.MathUtils.lerp(-2.3, -0.85, smoothT);
      const radius = THREE.MathUtils.lerp(33, 25, smoothT);
      this.camPosTarget.set(
        Math.sin(angle) * radius,
        THREE.MathUtils.lerp(19.5, 14.5, smoothT),
        Math.cos(angle) * radius,
      );
      this.camLookTarget.set(0, 1.1, 0);
      this.setCameraFovSmooth(THREE.MathUtils.lerp(50, 45, smoothT), 5, dt);
      this.dampCamera(dt, 4.5);
    } else if (p < 0.7) {
      // Phase 2: Drone swoops down toward tunnel mouth as players jog onto turf
      const t = (p - 0.36) / 0.34;
      const smoothT = t * t * (3 - 2 * t);
      this.camPosTarget.set(
        THREE.MathUtils.lerp(-24.0, -8.5, smoothT),
        THREE.MathUtils.lerp(20.0, 3.4, smoothT),
        THREE.MathUtils.lerp(20.0, 8.5, smoothT),
      );
      this.camLookTarget.set(
        THREE.MathUtils.lerp(-14.0, -1.5, smoothT),
        1.22,
        THREE.MathUtils.lerp(0.4, 0.3, smoothT),
      );
      this.setCameraFovSmooth(THREE.MathUtils.lerp(48, 42, smoothT), 5.5, dt);
      this.dampCamera(dt, 5.2);
    } else {
      // Phase 3: Low hero tracking shot showing faces, real hair, and bold black jersey backs
      const t = (p - 0.7) / 0.3;
      const smoothT = t * t * (3 - 2 * t);
      this.camPosTarget.set(
        THREE.MathUtils.lerp(-6.4, 3.2, smoothT),
        THREE.MathUtils.lerp(3.1, 2.05, smoothT),
        THREE.MathUtils.lerp(6.8, 4.9, smoothT),
      );
      this.camLookTarget.set(
        THREE.MathUtils.lerp(-1.2, 0.1, smoothT),
        1.28,
        THREE.MathUtils.lerp(0.3, 0.55, smoothT),
      );
      this.setCameraFovSmooth(THREE.MathUtils.lerp(42, 39, smoothT), 6, dt);
      this.dampCamera(dt, 5.6);
    }

    if (this.walkoutTimer <= 0) {
      this.skipWalkoutCutscene();
    }
  }

  public startFriendMatch(
    room: FriendRoomSnapshot,
    mySide: FriendSide,
    mpClient: MultiplayerClient,
    cameraMode: CameraMode = 'broadcast',
  ): void {
    this.audio.unlock();
    this.isFriendMatch = true;
    this.friendSide = mySide;
    this.mpClient = mpClient;
    this.friendRoom = room;
    this.friendPeerLeftMsg = null;
    this.mpSnapshot = null;
    this.mpCelebrationScorerSlot = null;

    this.mode = cameraMode === 'pro' ? 'procam' : 'kickoff';
    this.eventType = 'standard';
    this.activeTeamSize = 3;
    this.homeFormationSlots = [];
    this.awayFormationSlots = [];
    this.applyMatchPitch(PITCH);
    this.cameraMode = cameraMode;
    this.stadium.setHighCameraClearance(
      this.cameraMode !== 'pro',
      mySide === 'away' ? 'west' : 'east',
    );
    this.difficulty = room.difficulty;
    this.totalDurationSeconds = room.matchDurationSec;
    this.clockSeconds = room.matchDurationSec;
    this.homeScore = 0;
    this.awayScore = 0;
    this.paused = false;
    this.fullTime = false;
    this.isGoldenGoal = false;
    this.rewardClaimedThisMatch = false;
    this.goalBanner = null;
    this.goalCelebrationTimer = 0;
    this.celebrationScorerId = null;
    this.setPiece = null;
    this.resetReplayRing();
    this.stats = createEmptyStats();
    this.resetTransientInputs();
    this.chargingKind = 'none';
    this.chargeLevel = 0;

    this.rebuildHomeSquad(room.home.squad.outfieldIds, room.home.squad.gkId || 'gk_home');
    this.rebuildAwaySquad(
      room.away?.squad.outfieldIds || ['mbappe', 'haaland', 'bellingham'],
      room.away?.squad.gkId || 'gk_away',
      true,
    );

    this.friendActiveSlot = mySide === 'home' ? 1 : 4;
    this.activeUserPlayerId = this.fieldPlayers[this.friendActiveSlot]?.id || 'messi';

    if (room.atmosphere !== this.atmosphere) {
      this.applyAtmosphere(room.atmosphere);
    }

    const kickoffLanes = [-12.5, 0, 12.5];
    this.fieldPlayers.forEach((fp, idx) => {
      const laneIdx = idx % 3;
      const isHome = idx < 3;
      fp.pos.set(kickoffLanes[laneIdx], 0, isHome ? 10 : -10);
      fp.vel.set(0, 0, 0);
      fp.yaw = isHome ? Math.PI : 0;
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
      fp.rig.joints.root.visible = true;
      fp.rig.setActiveIndicator(idx === this.friendActiveSlot);
    });
    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.rig.joints.root.visible = true;
    });
    this.physics.ballPos.set(0, PITCH.BALL_RADIUS, 0);
    this.physics.visualBallPos.copy(this.physics.ballPos);
    this.updateCamera(10);
    this.camera.position.copy(this.camPosTarget);
    this.camLookCurrent.copy(this.camLookTarget);
    this.camera.lookAt(this.camLookCurrent);

    mpClient.setMatchListeners({
      onSnapshot: (snap) => this.applyFriendSnapshot(snap),
      onEvent: (ev) => this.handleFriendEvent(ev),
      onDisconnected: (msg) => {
        this.friendPeerLeftMsg = msg;
        this.showTransientEvent(msg.toUpperCase());
      },
    });

    this.commentary.preloadPlayers([
      ...this.fieldPlayers.map((p) => p.id),
      ...this.goalkeepers.map((g) => g.rig.profile.id),
    ]);
    this.audio.playWhistle('short');
    this.showTransientEvent(
      `FRIEND MATCH · ${room.home.name.toUpperCase()} VS ${(room.away?.name || 'FRIEND').toUpperCase()}`,
    );
    this.commentary.announceKickoff();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.stadium.setHighCameraClearance(
      mode !== 'pro',
      this.isFriendMatch && this.friendSide === 'away' ? 'west' : 'east',
    );
    this.showTransientEvent(
      mode === 'pro'
        ? 'PRO CAMERA'
        : mode === 'stadium'
        ? 'HIGH STADIUM BROADCAST'
        : mode === 'broadcast'
        ? 'TELE BROADCAST'
        : 'DYNAMIC STADIUM',
    );
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['broadcast', 'stadium', 'pro', 'dynamic'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
  }

  public setPracticeStar(star: PlayerId): void {
    this.selectedStar = star;
    this.activeUserPlayerId = star;
    if (this.mode === 'practice') {
      const hasOnPitch = this.fieldPlayers.some((fp) => fp.team === 'home' && fp.id === star);
      if (!hasOnPitch) {
        const rest = (['messi', 'ronaldo', 'pele'] as PlayerId[]).filter((id) => id !== star);
        this.rebuildHomeSquad([star, ...rest].slice(0, 3), 'gk_home');
      }
      this.setupPracticeDrill(this.practiceDrill);
      this.showTransientEvent(`${this.getProfile(star).name.toUpperCase()} ON PITCH`);
    }
  }

  public setPracticeDrill(drill: PracticeDrill): void {
    this.practiceDrill = drill;
    if (this.mode === 'practice') {
      this.setupPracticeDrill(drill);
    }
  }

  public togglePause(): void {
    if (this.mode === 'menu' || this.fullTime) return;
    this.setPaused(!this.paused);
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (!p && this.postGoalSubPromptActive) {
      this.postGoalSubPromptActive = false;
      this.audio.playWhistle('short');
    }
    this.gamepad.clearEdges();
    if (p) {
      this.resetTransientInputs();
      this.commentary.stopAll();
    }
    this.emitHud(1);
  }

  public dismissPostGoalSubPrompt(): void {
    if (!this.postGoalSubPromptActive) return;
    this.postGoalSubPromptActive = false;
    this.paused = false;
    this.resetTransientInputs();
    this.gamepad.clearEdges();
    this.audio.playWhistle('short');
    this.emitHud(1);
  }

  public performHomeSubstitution(
    outPlayerId: PlayerId,
    inPlayerId: PlayerId,
    resumeMatch = true,
  ): boolean {
    if (
      this.isFriendMatch ||
      this.fullTime ||
      this.mode === 'menu' ||
      this.mode === 'practice' ||
      this.mode === 'vs_attack'
    ) {
      return false;
    }
    if (this.homeSubsUsed >= this.maxHomeSubs) return false;
    if (!this.homeBenchIds.includes(inPlayerId)) return false;

    const baseInProf = this.getProfile(inPlayerId);
    const homeGkIdx = this.goalkeepers.findIndex((g) => g.side === 'home');
    const homeGk = homeGkIdx >= 0 ? this.goalkeepers[homeGkIdx] : null;
    const fpIdx = this.fieldPlayers.findIndex(
      (p) => p.team === 'home' && !p.sentOff && p.id === outPlayerId,
    );

    const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;
    let outName = '';
    if (fpIdx >= 0) {
      const oldFp = this.fieldPlayers[fpIdx];
      outName = oldFp.rig.profile.shirtName || oldFp.rig.profile.name;
      const styledIn = applyKitToProfile(baseInProf, this.homeKitPreset, false);
      const rig = new PlayerRig(styledIn);
      if (this.playerTemplate) {
        rig.attachUploadedGlb(
          this.playerTemplate.scene,
          this.playerTemplate.animations,
          this.playerTemplate.headTemplates,
          compact,
        );
      }
      rig.joints.root.position.copy(oldFp.pos);
      rig.joints.root.rotation.y = oldFp.yaw;
      this.scene.remove(oldFp.rig.joints.root);
      oldFp.rig.dispose();
      this.scene.add(rig.joints.root);

      const wasActive = this.activeUserPlayerId === oldFp.id;
      const replacement: FieldPlayer = {
        ...oldFp,
        id: styledIn.id,
        rig,
        vel: new THREE.Vector3(),
        stamina: 100,
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleWonBallTimer: 0,
        animState: 'idle',
      };
      this.fieldPlayers[fpIdx] = replacement;
      if (wasActive) {
        this.activeUserPlayerId = replacement.id;
      }
      replacement.rig.setActiveIndicator(
        replacement.team === 'home' && replacement.id === this.activeUserPlayerId,
      );
      this.ensureMissingHeadsLoaded([styledIn]);
    } else if (homeGk && homeGk.rig.profile.id === outPlayerId) {
      outName = homeGk.rig.profile.shirtName || homeGk.rig.profile.name;
      const styledGk = applyKitToProfile(baseInProf, this.homeKitPreset, true);
      const replacementGk = new GoalkeeperController('home', styledGk, this.activePitch);
      replacementGk.setDifficulty(this.difficulty);
      if (this.playerTemplate) {
        replacementGk.rig.attachUploadedGlb(
          this.playerTemplate.scene,
          this.playerTemplate.animations,
          this.playerTemplate.headTemplates,
          compact,
        );
      }
      replacementGk.reset();
      this.scene.remove(homeGk.rig.joints.root);
      homeGk.rig.dispose();
      this.scene.add(replacementGk.rig.joints.root);
      this.goalkeepers[homeGkIdx] = replacementGk;
      this.ensureMissingHeadsLoaded([styledGk]);
    } else {
      return false;
    }

    this.homeBenchIds = this.homeBenchIds.filter((id) => id !== inPlayerId);
    this.subbedOutIds.add(outPlayerId);
    this.homeSubsUsed++;

    const inLabel = baseInProf.shirtName || baseInProf.name;
    this.showTransientEvent(`SUB · ON ${inLabel} · OFF ${outName}`, 'gold', 2.4);

    if (resumeMatch) {
      this.postGoalSubPromptActive = false;
      this.paused = false;
      this.resetTransientInputs();
      this.gamepad.clearEdges();
      this.audio.playWhistle('short');
    }
    this.emitHud(1);
    return true;
  }

  private resetTransientInputs(): void {
    this.keys.clear();
    this.touchJoyX = 0;
    this.touchJoyY = 0;
    this.touchSprinting = false;
    this.buttonSprinting = false;
    this.pressMarkHeld = false;
    this.secondDefHeld = false;
    this.touchGkRushTimer = 0;
    this.sprintBoostTimer = 0;
    this.sprintBoostCooldown = 0;
    this.manualPassTargetId = null;
    this.manualPassTargetTimer = 0;
    this.bufferedPassTargetId = null;
    this.passAndGoRunnerId = null;
    this.passAndGoTimer = 0;
    this.gpSprinting = false;
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;
    this.canvasPointerId = null;
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    this.commentary.setMuted(muted);
  }

  public setCommentaryEnabled(enabled: boolean): void {
    this.commentary.setEnabled(enabled);
  }

  public setSwipeCurveSensitivity(sensitivity: 'standard' | 'high'): void {
    this.swipeCurveSensitivity = sensitivity;
  }

  public skipGoalReplay(): void {
    if (!this.replayActive) return;
    this.finishGoalReplay();
  }

  public setReplaySpeed(speed: 0.25 | 0.5 | 1): void {
    this.replaySpeed = speed;
    this.replayManualSpeedOverride = true;
  }

  public toggleReplayPause(): void {
    if (!this.replayActive) return;
    this.replayPaused = !this.replayPaused;
  }

  public rewindReplay(seconds = 2.5): void {
    if (!this.replayActive) return;
    this.replayIntroTimer = 0;
    this.replayTimeCursor = Math.max(0, this.replayTimeCursor - seconds);
    const sample = this.replayBuffer.sampleAtTime(this.replayTimeCursor);
    if (sample) {
      for (let i = 0; i < sample.actorCount; i++) {
        this.replayLastOneShotSeq.set(sample.actors[i].id, sample.actors[i].oneShotSeq);
      }
      this.replayLastNetIdx = Math.min(this.replayLastNetIdx, sample.frameIndexA - 1);
    }
  }

  public scrubReplay(progress: number): void {
    if (!this.replayActive) return;
    this.replayIntroTimer = 0;
    this.replayTimeCursor = THREE.MathUtils.clamp(progress, 0, 0.99) * this.replayTotalDuration;
    const sample = this.replayBuffer.sampleAtTime(this.replayTimeCursor);
    if (sample) {
      for (let i = 0; i < sample.actorCount; i++) {
        this.replayLastOneShotSeq.set(sample.actors[i].id, sample.actors[i].oneShotSeq);
      }
      this.replayLastNetIdx = Math.min(this.replayLastNetIdx, sample.frameIndexA - 1);
    }
  }

  public setReplayAngleMode(mode: 'auto' | 'orbit' | 'zoom' | 'ball'): void {
    this.replayAngleMode = mode;
    this.replayAngleCutApplied = false;
  }

  public cycleReplayAngleMode(): void {
    const order: ('auto' | 'orbit' | 'zoom' | 'ball')[] = ['auto', 'orbit', 'zoom', 'ball'];
    const next = order[(order.indexOf(this.replayAngleMode) + 1) % order.length];
    this.setReplayAngleMode(next);
  }

  public playPackReveal(tier: 'icon' | 'hero' | 'gold'): void {
    this.audio.playPackReveal(tier);
  }

  public playPackLaserSweep(): void {
    this.audio.playPackLaserSweep();
  }

  public playPackPyroBlast(): void {
    this.audio.playPackPyroBlast();
  }

  public playPackWalkoutExplosion(): void {
    this.audio.playPackWalkoutExplosion();
  }

  public playRewardChime(): void {
    this.audio.playRewardChime();
  }

  public setVirtualJoystick(nx: number, ny: number): void {
    this.touchJoyX = THREE.MathUtils.clamp(nx, -1, 1);
    this.touchJoyY = THREE.MathUtils.clamp(ny, -1, 1);
    this.touchSprinting = Math.hypot(this.touchJoyX, this.touchJoyY) > 0.78;
  }

  public switchActiveStarFromUI(): void {
    this.audio.unlock();
    if (this.isFriendMatch) {
      this.mpClient?.sendAction('switch');
      return;
    }
    this.switchActiveUserPlayer();
  }

  public triggerTouchAction(
    action:
      | 'shoot'
      | 'finesse'
      | 'chip'
      | 'power_shot'
      | 'driven_shot'
      | 'fake_shot'
      | 'pass'
      | 'lob_pass'
      | 'driven_pass'
      | 'pass_and_go'
      | 'through'
      | 'lob_through'
      | 'trigger_run'
      | 'sprint_hold'
      | 'sprint_boost'
      | 'skill'
      | 'skill_rainbow'
      | 'skill_lane'
      | 'skill_left'
      | 'skill_right'
      | 'press_hold'
      | 'tackle'
      | 'second_def'
      | 'gk_rush',
    phase: 'start' | 'end',
  ): void {
    this.audio.unlock();
    if (this.mode === 'menu' || this.paused || this.fullTime) {
      if (phase === 'end') {
        if (action === 'sprint_hold') this.buttonSprinting = false;
        if (action === 'press_hold') this.pressMarkHeld = false;
        if (action === 'second_def') this.secondDefHeld = false;
        if (action === 'gk_rush') this.touchGkRushTimer = 0;
      }
      return;
    }

    if (action === 'sprint_hold') {
      this.buttonSprinting = phase === 'start';
      return;
    }
    if (action === 'sprint_boost') {
      if (phase === 'start' && this.sprintBoostCooldown <= 0) {
        this.sprintBoostTimer = 1.65;
        this.sprintBoostCooldown = 3.2;
        const activeBoostPlayer = this.getActiveUserPlayer();
        const boostDirX = Math.sin(activeBoostPlayer.yaw);
        const boostDirZ = Math.cos(activeBoostPlayer.yaw);
        activeBoostPlayer.vel.x += boostDirX * 2.2;
        activeBoostPlayer.vel.z += boostDirZ * 2.2;
        // Crisp knock-on touch ahead if dribbling with the ball
        if (activeBoostPlayer.pos.distanceTo(this.physics.ballPos) < 1.9 && !this.isOpponentControllingBall(activeBoostPlayer)) {
          this.physics.ballPos.x += boostDirX * 0.42;
          this.physics.ballPos.z += boostDirZ * 0.42;
          this.physics.ballVel.x = activeBoostPlayer.vel.x * 1.18;
          this.physics.ballVel.z = activeBoostPlayer.vel.z * 1.18;
        }
        this.shotCamKick = Math.max(this.shotCamKick, 0.42);
        this.camShakeTrauma = Math.max(this.camShakeTrauma, 0.14);
        this.spawnTurfBurst(activeBoostPlayer.pos.x, activeBoostPlayer.pos.z, 10, 4.0);
        this.audio.playSkillFlick();
        this.showTransientEvent('SPEED BOOST!', 'gold', 1.0);
      }
      return;
    }
    if (action === 'press_hold') {
      this.pressMarkHeld = phase === 'start';
      return;
    }
    if (action === 'second_def') {
      this.secondDefHeld = phase === 'start';
      return;
    }
    if (action === 'gk_rush') {
      this.touchGkRushTimer = phase === 'start' ? 2.2 : 0;
      return;
    }

    if (this.isFriendMatch) {
      this.sendFriendTouchOrKeyAction(action, phase);
      return;
    }
    if (this.setPiece) {
      if (phase === 'start' && this.setPiece.team === 'home') {
        if (action === 'pass' || action === 'lob_pass' || action === 'pass_and_go') {
          this.executeSetPieceRestart('pass');
        } else if (action === 'through' || action === 'lob_through') {
          this.executeSetPieceRestart('through');
        } else if (
          action === 'shoot' ||
          action === 'finesse' ||
          action === 'chip' ||
          action === 'power_shot' ||
          action === 'driven_shot'
        ) {
          this.executeSetPieceRestart('whip');
        }
      }
      return;
    }

    const holdingGk = this.getHomeGkHolding();
    if (holdingGk) {
      if (phase === 'start') {
        if (action === 'pass' || action === 'lob_pass' || action === 'pass_and_go') {
          this.executeGkDistribute(holdingGk, action === 'lob_pass');
        } else if (
          action === 'through' ||
          action === 'lob_through' ||
          action === 'shoot' ||
          action === 'finesse' ||
          action === 'chip' ||
          action === 'power_shot' ||
          action === 'driven_shot'
        ) {
          this.executeGkDistribute(holdingGk, true);
        }
      }
      return;
    }

    if (this.mode === 'practice') {
      if (this.practiceDrill === 'penalty' && (this.penaltyPhase === 'save_ready' || this.penaltyPhase === 'save_flight')) {
        if (phase === 'start') {
          const homeGk = this.goalkeepers.find((g) => g.side === 'home');
          if (homeGk) {
            const diveDir = action === 'pass' ? -0.9 : action === 'shoot' ? 0.9 : action === 'through' ? -0.45 : 0.45;
            homeGk.triggerManualDive(diveDir, 0.55);
          }
        }
        return;
      }
      if (this.isSkillBallLocked()) {
        if (phase === 'start' && (this.practiceDrill === 'freekick' || this.penaltyPhase === 'kick_ready')) {
          if (
            action === 'shoot' ||
            action === 'finesse' ||
            action === 'chip' ||
            action === 'power_shot' ||
            action === 'driven_shot'
          ) {
            this.chargingKind =
              action === 'finesse'
                ? 'finesse'
                : action === 'chip'
                ? 'chip'
                : action === 'power_shot'
                ? 'power'
                : action === 'driven_shot'
                ? 'driven'
                : 'normal';
            this.chargeLevel = 0.42;
          }
        } else if (
          phase === 'end' &&
          (action === 'shoot' ||
            action === 'finesse' ||
            action === 'chip' ||
            action === 'power_shot' ||
            action === 'driven_shot') &&
          this.chargingKind !== 'none'
        ) {
          this.fireKeyboardSetPieceShot(action === 'finesse' || this.chargingKind === 'finesse');
        } else if (phase === 'end' && action === 'fake_shot') {
          this.chargingKind = 'none';
          this.chargeLevel = 0;
        }
        return;
      }
    }

    const active = this.getActiveUserPlayer();
    const dist = active.pos.distanceTo(this.physics.ballPos);
    const oppHasBall = this.isOpponentControllingBall(active);
    const nearBall = dist < 2.45 && active.kickCooldown <= 0 && !oppHasBall;
    const teamCanOneTouch =
      !oppHasBall && (this.physics.lastTouchTeam === 'home' || this.incomingPassReceiverId === active.id);
    const oneTouchBufferRange = teamCanOneTouch ? 5.2 : 2.8;

    if (phase === 'start') {
      if (action === 'tackle') {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
        return;
      }
      if (
        action === 'shoot' ||
        action === 'finesse' ||
        action === 'chip' ||
        action === 'power_shot' ||
        action === 'driven_shot'
      ) {
        const mappedKind: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' =
          action === 'finesse'
            ? 'finesse'
            : action === 'chip'
            ? 'chip'
            : action === 'power_shot'
            ? 'power'
            : action === 'driven_shot'
            ? 'driven'
            : 'normal';
        if (oppHasBall) {
          if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
        } else if (nearBall && this.chargingKind === 'none') {
          this.chargingKind = mappedKind;
          this.chargeLevel = 0.34;
        } else if (dist < oneTouchBufferRange) {
          this.bufferedAction = action;
          this.bufferedShotPower = mappedKind === 'power' ? 0.88 : 0.56;
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        } else if (!nearBall && active.tackleTimer <= 0) {
          this.triggerTackleLunge(active);
        }
      } else if (
        action === 'pass' ||
        action === 'lob_pass' ||
        action === 'driven_pass' ||
        action === 'pass_and_go'
      ) {
        if (oppHasBall) {
          if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
        } else if (nearBall) {
          const variant =
            action === 'lob_pass'
              ? 'lob'
              : action === 'driven_pass'
              ? 'driven'
              : action === 'pass_and_go'
              ? 'pass_and_go'
              : 'normal';
          this.executePass(active, false, variant);
        } else if (dist < oneTouchBufferRange) {
          this.bufferedAction = action;
          this.bufferedPassTargetId = null;
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        } else if (active.tackleTimer <= 0) {
          this.triggerTackleLunge(active);
        }
      } else if (action === 'trigger_run') {
        this.executeTriggerRun(active);
      } else if (action === 'through' || action === 'lob_through') {
        if (oppHasBall) {
          if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
        } else if (nearBall) {
          this.executePass(active, true, action === 'lob_through' ? 'lob' : 'normal');
        } else if (dist < oneTouchBufferRange) {
          this.bufferedAction = action;
          this.bufferedPassTargetId = null;
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      } else if (action === 'skill_rainbow') {
        if (nearBall) {
          this.executeRainbowFlick(active);
        } else if (!oppHasBall && dist < 4.5) {
          this.bufferedAction = 'skill';
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      } else if (action === 'skill') {
        if (nearBall) {
          this.executeEquippedSkill(active);
        } else if (!oppHasBall && dist < 4.5) {
          this.bufferedAction = 'skill_lane';
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      } else if (action === 'skill_lane') {
        if (nearBall) {
          this.executeDirectionalCutSkill(active);
        } else if (!oppHasBall && dist < 4.5) {
          this.bufferedAction = 'skill_lane';
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      } else if (action === 'skill_left' || action === 'skill_right') {
        const dir = action === 'skill_left' ? 'left' : 'right';
        if (nearBall) {
          this.executeDirectionalCutSkill(active, dir);
        } else if (!oppHasBall && dist < 4.5) {
          this.bufferedAction = action;
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      }
    } else {
      if (action === 'fake_shot') {
        this.chargingKind = 'none';
        this.chargeLevel = 0;
        if (nearBall) {
          this.executeFakeShot(active);
        } else if (!oppHasBall && dist < 4.2) {
          this.bufferedAction = 'fake_shot';
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      } else if (
        action === 'shoot' ||
        action === 'finesse' ||
        action === 'chip' ||
        action === 'power_shot' ||
        action === 'driven_shot'
      ) {
        const releaseKind: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' =
          action === 'finesse'
            ? 'finesse'
            : action === 'chip'
            ? 'chip'
            : action === 'power_shot'
            ? 'power'
            : action === 'driven_shot'
            ? 'driven'
            : this.chargingKind === 'finesse'
            ? 'finesse'
            : this.chargingKind === 'chip'
            ? 'chip'
            : this.chargingKind === 'power'
            ? 'power'
            : this.chargingKind === 'driven'
            ? 'driven'
            : 'normal';

        if (this.chargingKind !== 'none') {
          this.releaseShot(active, releaseKind);
        } else if (nearBall && (action === 'power_shot' || action === 'driven_shot' || action === 'finesse' || action === 'chip')) {
          this.chargeLevel = releaseKind === 'power' ? 0.88 : 0.62;
          this.releaseShot(active, releaseKind);
        } else if (!oppHasBall && dist < oneTouchBufferRange && this.bufferedAction === 'none') {
          this.bufferedAction = action;
          this.bufferedShotPower = releaseKind === 'power' ? 0.88 : 0.58;
          this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
        }
      }
    }
  }

  private showTransientEvent(
    text: string,
    tone: PooledPopupTone = 'neutral',
    duration = 2.1,
  ): void {
    this.popupPool.spawn(text, '', tone, duration);
  }

  public setupPracticeDrill(drill: PracticeDrill): void {
    this.practiceDrill = drill;
    this.goalCelebrationTimer = 0;
    this.goalBanner = null;
    this.setPiece = null;
    this.pendingFoulRestart = null;
    this.resetReplayRing();
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;

    // Reset Skill Game scoring & timers
    this.skillScore = 0;
    this.skillCombo = 1;
    this.skillMaxCombo = 1;
    this.skillBannerText = null;
    this.skillBannerTimer = 0;
    this.skillFinished = false;
    this.skillStarsEarned = 0;
    this.swipeActive = false;
    this.swipePointerId = null;
    this.swipePoints.length = 0;
    this.swipePowerPct = 0;
    this.swipeCurveDeg = 0;
    this.swipeSpinDir = 0;
    this.skillArena.setActiveDrill(drill);
    this.skillArena.clearTrajectoryPreview();

    this.freeKickSpotIndex = 0;
    this.freeKickRound = 1;
    this.freeKickWaitingReset = false;
    this.freeKickResetTimer = 0;
    this.freeKickFlightTimer = 0;
    this.freeKickLastCurveDeg = 0;
    this.freeKickShotResultScored = false;

    this.penaltyPhase = 'kick_ready';
    this.penaltyRound = 1;
    this.penaltyHomeResults = [];
    this.penaltyAwayResults = [];
    this.penaltyWinner = null;
    this.penaltyPhaseTimer = 0;
    this.penaltyAiWindupTimer = 0;

    this.dribblingNextGate = 0;
    this.dribblingFinishReady = false;
    this.dribblingConeHits = 0;

    this.passingRequiredKind = 'ground';
    this.passingHits = 0;
    this.passingReloadTimer = 0;

    if (drill === 'freekick') {
      this.skillTimeLeftSec = null;
      this.skillAttemptsLeft = 10;
      this.setupFreeKickRound();
      this.showTransientEvent('FREE KICK TARGET CHALLENGE · SWIPE TO CURVE!');
    } else if (drill === 'penalty') {
      this.skillTimeLeftSec = null;
      this.skillAttemptsLeft = null;
      this.setupPenaltyPhase('kick_ready');
      this.showTransientEvent('PENALTY SHOOTOUT DUEL · SWIPE TO SHOOT & SAVE!');
    } else if (drill === 'dribbling') {
      this.skillTimeLeftSec = 55;
      this.skillAttemptsLeft = null;
      this.skillArena.resetDribblingCourse();
      this.setupDribblingRun();
      this.showTransientEvent('DRIBBLING OBSTACLE COURSE · WEAVE & FINISH!');
    } else if (drill === 'passing') {
      this.skillTimeLeftSec = 60;
      this.skillAttemptsLeft = null;
      this.skillArena.resetPassingCourse();
      this.setupPassingRound();
      this.showTransientEvent('PRECISION PASSING ZONES · J GROUND · K LOFTED');
    } else if (drill === 'power_shot' || drill === 'finesse' || drill === 'freeplay') {
      this.skillTimeLeftSec = null;
      this.skillAttemptsLeft = null;
      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.stamina = 100;
        fp.sentOff = false;
        if (fp.id === this.activeUserPlayerId) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(true);
          if (drill === 'finesse') {
            fp.pos.set(8.2, 0, -this.activePitch.HALF_LENGTH + 15.8);
            fp.yaw = Math.PI + 0.36;
          } else if (drill === 'power_shot') {
            fp.pos.set(0, 0, -this.activePitch.HALF_LENGTH + 20.5);
            fp.yaw = Math.PI;
          } else {
            fp.pos.set(0, 0, -14.0);
            fp.yaw = Math.PI;
          }
          fp.prevPos.copy(fp.pos);
          fp.prevYaw = fp.yaw;
          fp.rig.joints.root.position.copy(fp.pos);
          fp.rig.joints.root.rotation.y = fp.yaw;
        } else {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
        }
      });

      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.manualSaveOnly = false;
        gk.manualControl = gk.side === 'home' && drill === 'freeplay';
        gk.rig.joints.root.visible = gk.side === 'away';
      });

      const active = this.getActiveUserPlayer();
      this.physics.resetBall(
        active.pos.x + Math.sin(active.yaw) * 0.75,
        PITCH.BALL_RADIUS,
        active.pos.z - 0.75,
      );
      this.showTransientEvent(
        drill === 'finesse'
          ? 'FINESSE CURLER · HOLD E TOWARD FAR POST'
          : drill === 'power_shot'
          ? 'POWER SHOT LAB · HOLD SPACE 85%+ OR POWER SHOT'
          : 'FREE PLAY ARENA',
      );
    } else if (drill === 'skills') {
      this.skillTimeLeftSec = null;
      this.skillAttemptsLeft = null;
      const awayShown = [0, 1];
      let awayIdx = 0;
      const awaySpots: [number, number][] = [
        [0.4, -this.activePitch.HALF_LENGTH + 14.5],
        [-3.6, -this.activePitch.HALF_LENGTH + 10.5],
      ];
      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.stamina = 100;
        fp.sentOff = false;
        if (fp.id === this.activeUserPlayerId) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(true);
          fp.pos.set(0, 0, -this.activePitch.HALF_LENGTH + 21.5);
          fp.yaw = Math.PI;
        } else if (fp.team === 'away' && awayShown.includes(awayIdx) && awaySpots[awayIdx]) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(false);
          fp.pos.set(awaySpots[awayIdx][0], 0, awaySpots[awayIdx][1]);
          fp.yaw = 0;
          awayIdx++;
        } else {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
        }
        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      });
      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.manualSaveOnly = false;
        gk.manualControl = false;
        gk.rig.joints.root.visible = gk.side === 'away';
      });
      const active = this.getActiveUserPlayer();
      this.physics.resetBall(active.pos.x, PITCH.BALL_RADIUS, active.pos.z - 0.72);
      this.showTransientEvent('SKILL MOVES LAB · PRESS F FOR RAINBOW / ROULETTE / MORE');
    } else if (drill === 'counter') {
      this.skillTimeLeftSec = null;
      this.skillAttemptsLeft = null;
      let homeExtra = 0;
      let awayExtra = 0;
      const homeSlots: [number, number][] = [
        [-8.5, -2.5],
        [8.5, -1.8],
      ];
      const awaySlots: [number, number][] = [
        [-2.8, -this.activePitch.HALF_LENGTH + 18.0],
        [3.6, -this.activePitch.HALF_LENGTH + 14.5],
      ];
      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.stamina = 100;
        fp.sentOff = false;
        if (fp.id === this.activeUserPlayerId) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(true);
          fp.pos.set(0, 0, 1.5);
          fp.yaw = Math.PI;
        } else if (fp.team === 'home' && homeExtra < homeSlots.length) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(false);
          fp.pos.set(homeSlots[homeExtra][0], 0, homeSlots[homeExtra][1]);
          fp.yaw = Math.PI;
          homeExtra++;
        } else if (fp.team === 'away' && awayExtra < awaySlots.length) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(false);
          fp.pos.set(awaySlots[awayExtra][0], 0, awaySlots[awayExtra][1]);
          fp.yaw = 0;
          awayExtra++;
        } else {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
        }
        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      });
      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.manualSaveOnly = false;
        gk.manualControl = false;
        gk.rig.joints.root.visible = gk.side === 'away';
      });
      const active = this.getActiveUserPlayer();
      this.physics.resetBall(active.pos.x, PITCH.BALL_RADIUS, active.pos.z - 0.78);
      this.showTransientEvent('FAST COUNTER ATTACK · 3V2 BREAK — THROUGH PASS (L) & FINISH!');
    }

    this.snapSkillCameraImmediate();
  }

  private snapSkillCameraImmediate(): void {
    if (this.mode !== 'practice') return;
    this.updateCamera(10);
    this.camera.position.copy(this.camPosTarget);
    this.camLookCurrent.copy(this.camLookTarget);
    this.camera.lookAt(this.camLookCurrent);
  }

  private loadSkillHighScores(): void {
    try {
      const raw = localStorage.getItem('sl27_skill_highscores_v1');
      if (raw) this.skillHighScores = JSON.parse(raw) as Partial<Record<PracticeDrill, number>>;
    } catch {
      this.skillHighScores = {};
    }
  }

  private saveSkillHighScore(drill: PracticeDrill, score: number): void {
    const prev = this.skillHighScores[drill] ?? 0;
    if (score > prev) {
      this.skillHighScores[drill] = score;
      try {
        localStorage.setItem('sl27_skill_highscores_v1', JSON.stringify(this.skillHighScores));
      } catch {
        // ignore storage failure
      }
    }
  }

  private isSkillBallLocked(): boolean {
    return this.mode === 'practice' && (this.practiceDrill === 'freekick' || this.practiceDrill === 'penalty');
  }

  private setSkillBanner(text: string, tone: 'lime' | 'gold' | 'cyan' | 'rose', duration = 1.6): void {
    this.skillBannerText = text;
    this.skillBannerTone = tone;
    this.skillBannerTimer = duration;
  }

  private setupFreeKickRound(): void {
    const spots: [number, number][] = [
      [-5.6, -24.8],
      [5.6, -24.8],
      [-1.4, -23.8],
      [7.4, -23.2],
      [-7.4, -23.2],
    ];
    const [bx, bz] = spots[this.freeKickSpotIndex % spots.length];
    this.freeKickWaitingReset = false;
    this.freeKickResetTimer = 0;
    this.freeKickFlightTimer = 0;
    this.freeKickShotResultScored = false;
    this.physics.resetBall(bx, PITCH.BALL_RADIUS, bz);
    this.skillArena.resetFreeKickWall(bx, bz);
    if (this.skillArena.goalTargets.every((t) => t.hit)) {
      this.skillArena.resetGoalTargets();
    }

    const toGoalX = -bx;
    const toGoalZ = -PITCH.HALF_LENGTH - bz;
    const normLen = Math.max(1, Math.hypot(toGoalX, toGoalZ));
    const ux = toGoalX / normLen;
    const uz = toGoalZ / normLen;
    const kickYaw = Math.atan2(ux, uz);

    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.stamina = 100;
      fp.sentOff = false;
      if (fp.id === this.activeUserPlayerId) {
        fp.rig.joints.root.visible = true;
        fp.rig.setActiveIndicator(false);
        fp.pos.set(bx - ux * 1.15, 0, bz - uz * 1.15);
        fp.yaw = kickYaw;
        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      } else {
        fp.rig.joints.root.visible = false;
        fp.rig.setActiveIndicator(false);
      }
    });

    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.manualControl = false;
      gk.manualSaveOnly = false;
      gk.rig.joints.root.visible = gk.side === 'away';
    });
  }

  private setupPenaltyPhase(phase: 'kick_ready' | 'save_ready'): void {
    this.penaltyPhase = phase;
    this.penaltyPhaseTimer = 0;
    this.swipeActive = false;
    this.swipePoints.length = 0;
    this.skillArena.clearTrajectoryPreview();

    if (phase === 'kick_ready') {
      const spotZ = -PITCH.HALF_LENGTH + PITCH.PENALTY_SPOT_DIST;
      this.physics.resetBall(0, PITCH.BALL_RADIUS, spotZ);
      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.sentOff = false;
        if (fp.id === this.activeUserPlayerId) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(false);
          fp.pos.set(0, 0, spotZ + 1.45);
          fp.yaw = Math.PI;
          fp.prevPos.copy(fp.pos);
          fp.prevYaw = fp.yaw;
          fp.rig.joints.root.position.copy(fp.pos);
          fp.rig.joints.root.rotation.y = fp.yaw;
        } else {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
        }
      });
      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.manualControl = false;
        gk.manualSaveOnly = false;
        gk.rig.joints.root.visible = gk.side === 'away';
      });
      this.setSkillBanner(`ROUND ${this.penaltyRound} · YOUR KICK (SWIPE UP)`, 'lime', 1.7);
    } else {
      const spotZ = PITCH.HALF_LENGTH - PITCH.PENALTY_SPOT_DIST;
      this.physics.resetBall(0, PITCH.BALL_RADIUS, spotZ);
      this.penaltyAiWindupTimer = 1.05;
      const cornerChoices = [-3.25, -2.15, 0.0, 2.15, 3.25];
      this.penaltyAiTargetX = cornerChoices[Math.floor(Math.random() * cornerChoices.length)];
      this.penaltyAiTargetY = 0.45 + Math.random() * 1.65;

      const aiKicker = this.fieldPlayers.find((p) => p.team === 'away') || this.fieldPlayers[0];
      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.sentOff = false;
        if (fp.id === aiKicker.id) {
          fp.rig.joints.root.visible = true;
          fp.rig.setActiveIndicator(false);
          fp.pos.set(0, 0, spotZ - 1.55);
          fp.yaw = 0;
          fp.prevPos.copy(fp.pos);
          fp.prevYaw = fp.yaw;
          fp.rig.joints.root.position.copy(fp.pos);
          fp.rig.joints.root.rotation.y = fp.yaw;
        } else {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
        }
      });
      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.manualControl = false;
        gk.manualSaveOnly = gk.side === 'home';
        gk.rig.joints.root.visible = gk.side === 'home';
      });
      this.setSkillBanner(`ROUND ${this.penaltyRound} · SAVE PHASE (SWIPE TO DIVE!)`, 'cyan', 1.8);
    }
    this.snapSkillCameraImmediate();
  }

  private setupDribblingRun(): void {
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.stamina = 100;
      fp.sentOff = false;
      if (fp.id === this.activeUserPlayerId) {
        fp.rig.joints.root.visible = true;
        fp.rig.setActiveIndicator(true);
        fp.pos.set(0, 0, -4.5);
        fp.yaw = Math.PI;
        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      } else {
        fp.rig.joints.root.visible = false;
        fp.rig.setActiveIndicator(false);
      }
    });
    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.manualControl = false;
      gk.manualSaveOnly = false;
      gk.rig.joints.root.visible = gk.side === 'away';
    });
    this.physics.resetBall(0, PITCH.BALL_RADIUS, -5.25);
  }

  private setupPassingRound(): void {
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.stamina = 100;
      fp.sentOff = false;
      if (fp.id === this.activeUserPlayerId) {
        fp.rig.joints.root.visible = true;
        fp.rig.setActiveIndicator(true);
        fp.pos.set(0, 0, -9.5);
        fp.yaw = Math.PI;
        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      } else {
        fp.rig.joints.root.visible = false;
        fp.rig.setActiveIndicator(false);
      }
    });
    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.manualControl = false;
      gk.manualSaveOnly = false;
      gk.rig.joints.root.visible = false;
    });
    this.physics.resetBall(0, PITCH.BALL_RADIUS, -10.25);
  }

  private resetKickoffFormation(kickingTeam: TeamSide = this.lastKickoffTeam): void {
    const pitch = this.activePitch;
    this.lastKickoffTeam = kickingTeam;
    this.physics.resetBall(0, pitch.BALL_RADIUS, 0);
    this.physics.lastTouchTeam = kickingTeam;
    this.setPiece = null;
    this.pendingFoulRestart = null;
    this.foulCallCooldown = 0;
    this.incomingPassReceiverId = null;
    this.incomingPassTimer = 0;
    this.incomingPassIsThrough = false;
    this.resetReplayRing();
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;

    if (this.activeTeamSize === 11) {
      let homeIdx = 0;
      let awayIdx = 0;
      let kickoffHomeTaker: PlayerId | null = null;

      this.fieldPlayers.forEach((fp) => {
        fp.vel.set(0, 0, 0);
        fp.kickCooldown = 0;
        fp.tackleTimer = 0;
        fp.tackleCooldown = 0;
        if (fp.sentOff) {
          fp.rig.joints.root.visible = false;
          fp.rig.setActiveIndicator(false);
          return;
        }
        fp.rig.joints.root.visible = true;

        if (fp.team === 'home') {
          const slot = fp.formationSlot || this.homeFormationSlots[homeIdx % Math.max(1, this.homeFormationSlots.length)];
          const isTaker = homeIdx === 0 && kickingTeam === 'home';
          if (homeIdx === 0) kickoffHomeTaker = fp.id;
          homeIdx++;

          let kx = slot ? slot.kickoffXFrac * pitch.HALF_WIDTH : 0;
          let kz = slot ? slot.kickoffZFrac * pitch.HALF_LENGTH : 10;
          if (isTaker) {
            kx = 0;
            kz = 1.35;
          } else {
            // Keep non-kicking Home teammates cleanly outside center circle & in own half
            const distFromCenter = Math.hypot(kx, kz);
            const minEdge = pitch.CENTER_CIRCLE_RADIUS + 0.85;
            if (distFromCenter < minEdge || (kickingTeam === 'away' && kz < minEdge)) {
              kz = Math.max(kz, minEdge);
            }
          }
          fp.pos.set(
            THREE.MathUtils.clamp(kx, -pitch.HALF_WIDTH + 2.0, pitch.HALF_WIDTH - 2.0),
            0,
            THREE.MathUtils.clamp(kz, 1.25, pitch.HALF_LENGTH - 5.5),
          );
          fp.yaw = Math.PI;
        } else {
          const slot = fp.formationSlot || this.awayFormationSlots[awayIdx % Math.max(1, this.awayFormationSlots.length)];
          const isTaker = awayIdx === 0 && kickingTeam === 'away';
          awayIdx++;

          let kx = slot ? -slot.kickoffXFrac * pitch.HALF_WIDTH : 0;
          let kz = slot ? -slot.kickoffZFrac * pitch.HALF_LENGTH : -10;
          if (isTaker) {
            kx = 0;
            kz = -0.85;
          } else {
            const distFromCenter = Math.hypot(kx, kz);
            const minEdge = pitch.CENTER_CIRCLE_RADIUS + 1.05;
            if (distFromCenter < minEdge || (kickingTeam === 'home' && -kz < minEdge)) {
              kz = Math.min(kz, -minEdge);
            }
          }
          fp.pos.set(
            THREE.MathUtils.clamp(kx, -pitch.HALF_WIDTH + 2.0, pitch.HALF_WIDTH - 2.0),
            0,
            THREE.MathUtils.clamp(kz, -(pitch.HALF_LENGTH - 5.5), isTaker ? -0.75 : -1.25),
          );
          fp.yaw = 0;
        }

        fp.prevPos.copy(fp.pos);
        fp.prevYaw = fp.yaw;
        fp.rig.joints.root.position.copy(fp.pos);
        fp.rig.joints.root.rotation.y = fp.yaw;
      });

      if (kickoffHomeTaker && !this.careerContext?.lockedPlayerId) {
        this.activeUserPlayerId = kickoffHomeTaker;
      }
      this.fieldPlayers.forEach((fp) => {
        fp.rig.setActiveIndicator(
          fp.team === 'home' && !fp.sentOff && fp.id === this.activeUserPlayerId,
        );
      });

      this.goalkeepers.forEach((gk) => {
        gk.reset();
        gk.rig.joints.root.visible = true;
      });
      return;
    }

    const homeSpots: [number, number][] = this.careerContext
      ? [
          [0, 1.5],
          [-11.5, 8.0],
          [11.5, 8.0],
        ]
      : [
          [-11.5, 8.0],
          [0, 1.5],
          [11.5, 8.0],
        ];
    const awaySpotList: [number, number][] = [
      [-11.0, -8.2],
      [0, kickingTeam === 'away' ? -0.95 : -3.5],
      [11.0, -8.2],
    ];

    let homeIdx = 0;
    let awayIdx = 0;
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.kickCooldown = 0;
      fp.tackleTimer = 0;
      fp.tackleCooldown = 0;
      if (fp.sentOff) {
        fp.rig.joints.root.visible = false;
        fp.rig.setActiveIndicator(false);
        return;
      }
      fp.rig.joints.root.visible = true;
      if (fp.team === 'home') {
        const s = homeSpots[homeIdx % homeSpots.length];
        homeIdx++;
        fp.pos.set(s[0], 0, s[1]);
        fp.yaw = Math.PI;
      } else {
        const s = awaySpotList[awayIdx % awaySpotList.length];
        awayIdx++;
        fp.pos.set(s[0], 0, s[1]);
        fp.yaw = 0;
      }
      fp.prevPos.copy(fp.pos);
      fp.prevYaw = fp.yaw;
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
      fp.rig.setActiveIndicator(fp.id === this.activeUserPlayerId);
    });

    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.rig.joints.root.visible = true;
    });
  }

  private resetVsAttackState(): void {
    this.vsAttackPhase = 'idle';
    this.vsAttackFadeAlpha = 0;
    this.vsAttackPreFadeTimer = 0;
    this.vsAttackOutcomeText = null;
    this.vsAttackChanceNumber = 0;
    this.vsAttackScenarioTitle = '1V1 BREAKAWAY';
    this.vsAttackChanceQuality = 'GREAT CHANCE';
    this.vsAttackChanceElapsed = 0;
    this.vsAttackOppNextScoreAt = 999;
    this.vsAttackOppFlashTimer = 0;
    this.vsAttackSaveGraceTimer = 0;
  }

  private scheduleNextVsAttackOppScore(isInitial = false): void {
    const base =
      this.vsAttackOpponentInfo?.oppScoreIntervalSec ??
      (this.difficulty === 'beginner'
        ? 18.5
        : this.difficulty === 'amateur'
        ? 14.5
        : this.difficulty === 'worldclass'
        ? 8.2
        : 10.8);
    const jitter = (Math.random() - 0.35) * 4.2;
    this.vsAttackOppNextScoreAt = Math.max(4.5, (isInitial ? base * 0.72 : base) + jitter);
  }

  private triggerVsAttackReset(outcomeText: string, preFadeHold = 0.12): void {
    if (this.mode !== 'vs_attack' || this.fullTime) return;
    if (this.vsAttackPhase !== 'playing') return;
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.bufferedPassTargetId = null;
    this.manualPassTargetId = null;
    this.manualPassTargetTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;
    this.vsAttackSaveGraceTimer = 0;
    this.vsAttackOutcomeText = outcomeText;
    this.vsAttackPreFadeTimer = preFadeHold;
    this.vsAttackPhase = preFadeHold > 0 ? 'pre_fade' : 'fade_out';
  }

  private setupVsAttackScenario(scenarioIdx: number): void {
    const homePlayers = this.fieldPlayers.filter((p) => p.team === 'home');
    const awayPlayers = this.fieldPlayers.filter((p) => p.team === 'away');
    if (homePlayers.length === 0) return;

    this.vsAttackChanceNumber++;
    this.vsAttackChanceElapsed = 0;
    this.vsAttackSaveGraceTimer = 0;
    this.incomingPassReceiverId = null;
    this.incomingPassTimer = 0;
    this.incomingPassIsThrough = false;
    this.setPiece = null;
    this.goalBanner = null;
    this.goalCelebrationTimer = 0;
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.bufferedPassTargetId = null;
    this.manualPassTargetId = null;
    this.manualPassTargetTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;
    this.resetReplayRing();

    const kind = scenarioIdx % 6;
    const mirror = Math.random() < 0.5 ? 1 : -1;
    const gz = -PITCH.HALF_LENGTH; // Away goal line (-44)

    // Pick striker/attacker cleanly (always rotate or prefer striker on 1v1, winger on crosses)
    const striker = homePlayers[1] || homePlayers[0];
    const wingA = homePlayers[0] || striker;
    const wingB = homePlayers[2] || striker;

    // Reset all field players baseline
    this.fieldPlayers.forEach((fp) => {
      fp.vel.set(0, 0, 0);
      fp.kickCooldown = 0;
      fp.tackleTimer = 0;
      fp.tackleCooldown = 0;
      fp.sentOff = false;
      fp.rig.resetPoseForReplay();
      fp.rig.joints.root.visible = true;
    });

    this.goalkeepers.forEach((gk) => {
      gk.reset();
      gk.rig.resetPoseForReplay();
      gk.rig.joints.root.visible = gk.side === 'away';
    });

    if (kind === 0) {
      // 1v1 Breakaway straight on goal
      this.vsAttackScenarioTitle = '1V1 BREAKAWAY';
      this.vsAttackChanceQuality = 'GREAT CHANCE';
      this.activeUserPlayerId = striker.id;

      striker.pos.set(mirror * 1.4, 0, gz + 16.5);
      striker.vel.set(0, 0, -2.8);
      striker.yaw = Math.PI;

      wingA.pos.set(-mirror * 12.2, 0, gz + 13.8);
      wingA.vel.set(0, 0, -2.2);
      wingA.yaw = Math.PI;

      wingB.pos.set(mirror * 12.2, 0, gz + 13.2);
      wingB.vel.set(0, 0, -2.2);
      wingB.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(-mirror * 2.2, 0, gz + 20.5);
        awayPlayers[0].yaw = Math.PI;
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 11.5, 0, gz + 11.5);
        awayPlayers[1].yaw = 0;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].rig.joints.root.visible = false;
      }

      this.physics.resetBall(striker.pos.x, PITCH.BALL_RADIUS, striker.pos.z - 0.52);
      this.physics.ballVel.set(0, 0, -2.8);
      this.physics.lastTouchPlayerId = striker.id;
      this.physics.lastTouchTeam = 'home';
    } else if (kind === 1) {
      // Automatic Wing Cross into the crashing striker at the penalty spot!
      this.vsAttackScenarioTitle = 'WING CROSS';
      this.vsAttackChanceQuality = 'GREAT CHANCE';
      this.activeUserPlayerId = striker.id;

      wingA.pos.set(mirror * 18.5, 0, gz + 10.5);
      wingA.yaw = Math.atan2(-mirror, -0.22);
      wingA.rig.triggerPass();

      striker.pos.set(-mirror * 1.5, 0, gz + 14.8);
      striker.vel.set(0, 0, -3.5);
      striker.yaw = Math.PI;

      wingB.pos.set(-mirror * 8.6, 0, gz + 11.8);
      wingB.vel.set(0, 0, -2.4);
      wingB.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(mirror * 3.8, 0, gz + 9.2);
        awayPlayers[0].yaw = 0;
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 6.4, 0, gz + 17.5);
        awayPlayers[1].yaw = Math.PI;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].rig.joints.root.visible = false;
      }

      const ballStartX = wingA.pos.x - mirror * 0.45;
      const ballStartZ = wingA.pos.z - 0.2;
      this.physics.resetBall(ballStartX, PITCH.BALL_RADIUS, ballStartZ);
      const targetX = -mirror * 1.3;
      const targetZ = gz + 10.8;
      const dx = targetX - ballStartX;
      const dz = targetZ - ballStartZ;
      const dist = Math.hypot(dx, dz);
      const flightT = 0.96;
      this._v1.set(dx / flightT, 0.5 * PITCH.GRAVITY * flightT + 0.55, dz / flightT);
      this._shotSpin.set(0, mirror * 6.5, 0);
      this.physics.kickBall(this._v1, this._shotSpin, wingA.id, 'home', false);
      this.incomingPassReceiverId = striker.id;
      this.incomingPassIsThrough = true;
      this.incomingPassTimer = Math.max(1.3, dist / 12);
      this.audio.playKick(0.45);
    } else if (kind === 2) {
      // Quick Pass outside the D directly into striker's legs
      this.vsAttackScenarioTitle = 'QUICK PASS';
      this.vsAttackChanceQuality = 'GOOD CHANCE';
      this.activeUserPlayerId = striker.id;

      wingB.pos.set(mirror * 6.8, 0, gz + 19.6);
      wingB.yaw = Math.atan2(-mirror * 7.8, -4.4);
      wingB.rig.triggerPass();

      striker.pos.set(-mirror * 1.0, 0, gz + 15.2);
      striker.vel.set(-mirror * 0.3, 0, -2.2);
      striker.yaw = Math.PI;

      wingA.pos.set(-mirror * 10.4, 0, gz + 11.6);
      wingA.vel.set(0, 0, -2.0);
      wingA.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(mirror * 5.2, 0, gz + 11.4);
        awayPlayers[0].yaw = 0;
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 6.8, 0, gz + 14.5);
        awayPlayers[1].yaw = 0;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].pos.set(0, 0, gz + 21.0);
        awayPlayers[2].yaw = Math.PI;
      }

      const bx = wingB.pos.x - mirror * 0.4;
      const bz = wingB.pos.z - 0.3;
      this.physics.resetBall(bx, PITCH.BALL_RADIUS, bz);
      const targetX = striker.pos.x;
      const targetZ = striker.pos.z - 0.35;
      const dx = targetX - bx;
      const dz = targetZ - bz;
      const dist = Math.hypot(dx, dz);
      const speed = THREE.MathUtils.clamp(Math.sqrt(42 + 12.2 * dist), 11.2, 20.0);
      this._v1.set((dx / dist) * speed, 0, (dz / dist) * speed);
      this.physics.kickBall(this._v1, this._zeroVec, wingB.id, 'home', false);
      this.incomingPassReceiverId = striker.id;
      this.incomingPassIsThrough = false;
      this.incomingPassTimer = 1.15;
      this.audio.playKick(0.35);
    } else if (kind === 3) {
      // Box Cutback / Square Tap-In
      this.vsAttackScenarioTitle = 'BOX CUTBACK';
      this.vsAttackChanceQuality = 'GREAT CHANCE';
      this.activeUserPlayerId = wingA.id;

      wingA.pos.set(mirror * 11.5, 0, gz + 8.6);
      wingA.vel.set(-mirror * 1.5, 0, -0.8);
      wingA.yaw = Math.atan2(-mirror, -0.35);

      striker.pos.set(-mirror * 1.1, 0, gz + 11.6);
      striker.vel.set(0, 0, -2.6);
      striker.yaw = Math.PI;

      wingB.pos.set(-mirror * 7.8, 0, gz + 9.6);
      wingB.vel.set(0, 0, -1.8);
      wingB.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(mirror * 4.5, 0, gz + 7.4);
        awayPlayers[0].yaw = Math.atan2(mirror, 0.2);
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 6.5, 0, gz + 13.8);
        awayPlayers[1].yaw = 0;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].rig.joints.root.visible = false;
      }

      this.physics.resetBall(wingA.pos.x - mirror * 0.45, PITCH.BALL_RADIUS, wingA.pos.z - 0.18);
      this.physics.ballVel.set(-mirror * 1.5, 0, -0.8);
      this.physics.lastTouchPlayerId = wingA.id;
      this.physics.lastTouchTeam = 'home';
    } else if (kind === 4) {
      // Fast 2v1 Counter Attack
      this.vsAttackScenarioTitle = '2V1 COUNTER';
      this.vsAttackChanceQuality = 'COUNTER';
      this.activeUserPlayerId = striker.id;

      striker.pos.set(-mirror * 4.6, 0, gz + 20.8);
      striker.vel.set(0, 0, -3.2);
      striker.yaw = Math.PI;

      wingB.pos.set(mirror * 6.8, 0, gz + 19.2);
      wingB.vel.set(0, 0, -3.2);
      wingB.yaw = Math.PI;

      wingA.pos.set(-mirror * 13.5, 0, gz + 17.8);
      wingA.vel.set(0, 0, -2.5);
      wingA.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(mirror * 1.2, 0, gz + 14.0);
        awayPlayers[0].yaw = 0;
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 9.5, 0, gz + 24.5);
        awayPlayers[1].yaw = Math.PI;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].rig.joints.root.visible = false;
      }

      this.physics.resetBall(striker.pos.x, PITCH.BALL_RADIUS, striker.pos.z - 0.5);
      this.physics.ballVel.set(0, 0, -3.2);
      this.physics.lastTouchPlayerId = striker.id;
      this.physics.lastTouchTeam = 'home';
    } else {
      // Edge-of-Box Finesse Pocket
      this.vsAttackScenarioTitle = 'FINESSE POCKET';
      this.vsAttackChanceQuality = 'GOOD CHANCE';
      this.activeUserPlayerId = wingB.id;

      wingB.pos.set(mirror * 8.0, 0, gz + 14.8);
      wingB.vel.set(-mirror * 1.2, 0, -1.6);
      wingB.yaw = Math.atan2(-mirror * 0.55, -1);

      striker.pos.set(-mirror * 3.4, 0, gz + 11.4);
      striker.vel.set(0, 0, -2.0);
      striker.yaw = Math.PI;

      wingA.pos.set(-mirror * 12.2, 0, gz + 10.6);
      wingA.vel.set(0, 0, -2.0);
      wingA.yaw = Math.PI;

      if (awayPlayers[0]) {
        awayPlayers[0].pos.set(mirror * 2.8, 0, gz + 11.8);
        awayPlayers[0].yaw = 0;
      }
      if (awayPlayers[1]) {
        awayPlayers[1].pos.set(-mirror * 4.8, 0, gz + 9.2);
        awayPlayers[1].yaw = 0;
      }
      if (awayPlayers[2]) {
        awayPlayers[2].rig.joints.root.visible = false;
      }

      this.physics.resetBall(wingB.pos.x - mirror * 0.35, PITCH.BALL_RADIUS, wingB.pos.z - 0.42);
      this.physics.ballVel.set(-mirror * 1.2, 0, -1.6);
      this.physics.lastTouchPlayerId = wingB.id;
      this.physics.lastTouchTeam = 'home';
    }

    this.fieldPlayers.forEach((fp) => {
      fp.prevPos.copy(fp.pos);
      fp.prevYaw = fp.yaw;
      fp.rig.joints.root.position.copy(fp.pos);
      fp.rig.joints.root.rotation.y = fp.yaw;
      fp.rig.setActiveIndicator(fp.team === 'home' && fp.id === this.activeUserPlayerId);
    });
  }

  private snapCameraImmediate(): void {
    this.updateCamera(10);
    this.camera.position.copy(this.camPosTarget);
    this.camLookCurrent.copy(this.camLookTarget);
    this.camera.lookAt(this.camLookCurrent);
  }

  private getActiveUserPlayer(): FieldPlayer {
    if (this.isFriendMatch) {
      return this.fieldPlayers[this.friendActiveSlot] || this.fieldPlayers[0];
    }
    const found = this.fieldPlayers.find(
      (p) => p.team === 'home' && p.id === this.activeUserPlayerId && !p.sentOff,
    );
    if (found) return found;
    const fallback = this.fieldPlayers.find((p) => p.team === 'home' && !p.sentOff);
    if (fallback) {
      this.activeUserPlayerId = fallback.id;
      return fallback;
    }
    return this.fieldPlayers[0];
  }

  private switchActiveUserPlayer(): void {
    if (this.mode === 'practice') return;
    if (this.isFriendMatch) {
      this.mpClient?.sendAction('switch');
      return;
    }
    const homePlayers = this.fieldPlayers.filter((p) => p.team === 'home' && !p.sentOff);
    // Goal-side smart switching when defending; closest-to-ball when attacking/loose
    const others = homePlayers.filter((p) => p.id !== this.activeUserPlayerId);
    const defending = this.physics.lastTouchTeam === 'away';
    const ballPos = this.physics.ballPos;
    others.sort((a, b) => {
      const distA = a.pos.distanceTo(ballPos);
      const distB = b.pos.distanceTo(ballPos);
      if (!defending) return distA - distB;
      // Favor defenders already goal-side of the ball (higher Z toward home goal)
      const goalSideBonusA = a.pos.z >= ballPos.z - 0.5 ? -3.4 : 2.2;
      const goalSideBonusB = b.pos.z >= ballPos.z - 0.5 ? -3.4 : 2.2;
      return distA + goalSideBonusA - (distB + goalSideBonusB);
    });
    if (others[0]) {
      this.activeUserPlayerId = others[0].id;
      this.fieldPlayers.forEach((p) =>
        p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId),
      );
      this.showTransientEvent(this.getProfile(this.activeUserPlayerId).shirtName);
    }
  }

  private sendFriendTouchOrKeyAction(
    action: string,
    phase: 'start' | 'end',
  ): void {
    if (!this.mpClient) return;
    if (phase === 'start') {
      if (action === 'shoot' || action === 'chip' || action === 'power_shot' || action === 'driven_shot' || action === 'tackle') {
        this.mpClient.sendAction('shoot_start');
      } else if (action === 'finesse') this.mpClient.sendAction('finesse_start');
      else if (action === 'pass' || action === 'lob_pass' || action === 'pass_and_go') this.mpClient.sendAction('pass');
      else if (action === 'through' || action === 'lob_through') this.mpClient.sendAction('through');
      else if (
        action === 'skill' ||
        action === 'skill_rainbow' ||
        action === 'skill_lane' ||
        action === 'skill_left' ||
        action === 'skill_right'
      ) {
        this.mpClient.sendAction('skill');
      }
    } else {
      if (
        action === 'shoot' ||
        action === 'chip' ||
        action === 'power_shot' ||
        action === 'driven_shot' ||
        action === 'fake_shot'
      ) {
        this.mpClient.sendAction('shoot_release');
      } else if (action === 'finesse') this.mpClient.sendAction('finesse_release');
    }
  }

  private isOpponentControllingBall(active: FieldPlayer): boolean {
    if (this.physics.ballPos.y > 1.35) return false;
    const activeDist = active.pos.distanceTo(this.physics.ballPos);
    if (this.incomingPassReceiverId === active.id && activeDist < 1.05) return false;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== 'away' || opp.sentOff || !opp.rig.joints.root.visible) continue;
      const oppDist = opp.pos.distanceTo(this.physics.ballPos);
      if (oppDist < 1.48 && (this.physics.lastTouchTeam === 'away' || oppDist < activeDist + 0.14)) {
        return true;
      }
    }
    return false;
  }

  private computeFriendUserHasBall(active: FieldPlayer): boolean {
    const snap = this.mpSnapshot;
    if (!snap) return active.pos.distanceTo(this.physics.ballPos) < 1.35;
    if (snap.ball.y > 1.35) return false;
    const activeDist = active.pos.distanceTo(this.physics.ballPos);
    if (activeDist >= 1.35) return false;
    for (let i = 0; i < snap.actors.length; i++) {
      const a = snap.actors[i];
      const isOpp = this.friendSide === 'home' ? a.slot >= 3 && a.slot < 6 : a.slot < 3;
      if (!isOpp) continue;
      const oppDist = Math.hypot(a.x - snap.ball.x, a.z - snap.ball.z);
      if (oppDist < 1.48 && (snap.ball.lastTouchTeam !== this.friendSide || oppDist < activeDist + 0.14)) {
        return false;
      }
    }
    return true;
  }

  private computeFriendOpponentHasBall(active: FieldPlayer): boolean {
    const snap = this.mpSnapshot;
    if (!snap || snap.ball.y > 1.35) return false;
    const activeDist = active.pos.distanceTo(this.physics.ballPos);
    for (let i = 0; i < snap.actors.length; i++) {
      const a = snap.actors[i];
      const isOpp = this.friendSide === 'home' ? a.slot >= 3 && a.slot < 6 : a.slot < 3;
      if (!isOpp) continue;
      const oppDist = Math.hypot(a.x - snap.ball.x, a.z - snap.ball.z);
      if (oppDist < 1.48 && (snap.ball.lastTouchTeam !== this.friendSide || oppDist < activeDist + 0.14)) {
        return true;
      }
    }
    return false;
  }

  // ==================== INPUT HANDLING ====================

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code) &&
      this.mode !== 'menu'
    ) {
      e.preventDefault();
    }

    if (this.mode === 'menu') return;

    if (code === 'Escape') {
      this.togglePause();
      return;
    }

    if (this.replayActive && !this.paused && !this.fullTime) {
      if (code === 'Space' || code === 'Enter') {
        this.skipGoalReplay();
      } else if (code === 'KeyP') {
        this.toggleReplayPause();
      } else if (code === 'ArrowLeft' || code === 'KeyR') {
        this.rewindReplay(2.5);
      } else if (code === 'KeyC') {
        this.cycleReplayAngleMode();
      } else if (code === 'KeyS') {
        const nextSpeed: 0.25 | 0.5 | 1 =
          this.replaySpeed === 0.5 ? 0.25 : this.replaySpeed === 0.25 ? 1 : 0.5;
        this.setReplaySpeed(nextSpeed);
      }
      return;
    }

    if (code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (this.paused || this.fullTime) return;

    if (this.walkoutTimer > 0) {
      if (code === 'Space' || code === 'Enter') {
        this.skipWalkoutCutscene();
      }
      return;
    }

    if (code === 'KeyC') {
      this.cycleCameraMode();
      return;
    }
    if (code === 'KeyR' && this.mode === 'practice') {
      this.setupPracticeDrill(this.practiceDrill);
      return;
    }
    if (code === 'KeyQ' || code === 'Tab') {
      this.switchActiveUserPlayer();
      return;
    }
    if (this.mode === 'practice') {
      if (code === 'Digit1') this.setPracticeStar('messi');
      if (code === 'Digit2') this.setPracticeStar('ronaldo');
      if (code === 'Digit3') this.setPracticeStar('pele');
    }

    if (this.isFriendMatch) {
      this.keys.add(code);
      if (code === 'Space') this.mpClient?.sendAction('shoot_start');
      else if (code === 'KeyE') this.mpClient?.sendAction('finesse_start');
      else if (code === 'KeyJ' || code === 'KeyF') this.mpClient?.sendAction('pass');
      else if (code === 'KeyK' || code === 'KeyG') this.mpClient?.sendAction('through');
      else if (code === 'KeyV' || code === 'KeyI') this.mpClient?.sendAction('skill');
      return;
    }

    if (this.setPiece) {
      this.keys.add(code);
      if (
        this.setPiece.team === 'home' &&
        (code === 'Space' || code === 'KeyE' || code === 'KeyJ' || code === 'KeyF' || code === 'KeyK' || code === 'KeyG')
      ) {
        const mode = code === 'Space' || code === 'KeyE' ? 'whip' : code === 'KeyK' || code === 'KeyG' ? 'through' : 'pass';
        this.executeSetPieceRestart(mode);
      }
      return;
    }

    this.keys.add(code);

    const holdingGk = this.getHomeGkHolding();
    if (holdingGk) {
      if (code === 'KeyJ' || code === 'KeyF') {
        this.executeGkDistribute(holdingGk, false);
      } else if (code === 'KeyK' || code === 'KeyG' || code === 'Space' || code === 'KeyE') {
        this.executeGkDistribute(holdingGk, true);
      }
      return;
    }

    if (this.mode === 'practice' && this.practiceDrill === 'penalty') {
      if (this.penaltyPhase === 'save_ready' || this.penaltyPhase === 'save_flight') {
        const homeGk = this.goalkeepers.find((g) => g.side === 'home');
        if (homeGk) {
          if (code === 'KeyA' || code === 'ArrowLeft') homeGk.triggerManualDive(-0.92, 0.55);
          else if (code === 'KeyD' || code === 'ArrowRight') homeGk.triggerManualDive(0.92, 0.55);
          else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') homeGk.triggerManualDive(0, 0.85);
        }
        return;
      }
    }

    if (this.isSkillBallLocked()) {
      const canShootNow =
        !this.skillFinished &&
        ((this.practiceDrill === 'freekick' && !this.freeKickWaitingReset && this.freeKickFlightTimer <= 0.05 && this.physics.ballVel.lengthSq() < 0.25) ||
          (this.practiceDrill === 'penalty' && this.penaltyPhase === 'kick_ready'));
      if (code === 'Space' && canShootNow && this.chargingKind === 'none') {
        this.chargingKind = 'normal';
        this.chargeLevel = 0.38;
      } else if (code === 'KeyE' && canShootNow && this.chargingKind === 'none') {
        this.chargingKind = 'finesse';
        this.chargeLevel = 0.38;
      }
      return;
    }

    const active = this.getActiveUserPlayer();
    const dist = active.pos.distanceTo(this.physics.ballPos);
    const oppHasBall = this.isOpponentControllingBall(active);
    const nearBall = dist < 2.45 && active.kickCooldown <= 0 && !oppHasBall;
    const teamCanOneTouch =
      !oppHasBall && (this.physics.lastTouchTeam === 'home' || this.incomingPassReceiverId === active.id);

    if (code === 'Space') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall && this.chargingKind === 'none') {
        this.chargingKind = 'normal';
        this.chargeLevel = 0.34;
      } else if (dist < 4.0 && (teamCanOneTouch || dist < 2.6)) {
        this.bufferedAction = 'shoot';
        this.bufferedShotPower = 0.52;
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      } else if (!nearBall && active.tackleTimer <= 0) {
        this.triggerTackleLunge(active);
      }
    } else if (code === 'KeyE') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall && this.chargingKind === 'none') {
        this.chargingKind = 'finesse';
        this.chargeLevel = 0.34;
      } else if (dist < 4.0) {
        this.bufferedAction = 'finesse';
        this.bufferedShotPower = 0.54;
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      }
    } else if (code === 'KeyJ' || code === 'KeyF') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall) {
        this.executePass(active, false);
      } else if (dist < 4.0 && (teamCanOneTouch || dist < 2.5)) {
        this.bufferedAction = 'pass';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      } else if (active.tackleTimer <= 0) {
        this.triggerTackleLunge(active);
      }
    } else if (code === 'KeyK' || code === 'KeyG') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall) {
        this.executePass(active, true);
      } else if (dist < 4.0) {
        this.bufferedAction = 'through';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      }
    } else if (code === 'KeyV' || code === 'KeyI') {
      if (nearBall) {
        this.executeEquippedSkill(active);
      } else if (!oppHasBall && dist < 4.5) {
        this.bufferedAction = 'skill_lane';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.delete(code);

    if (this.mode === 'menu' || this.paused || this.fullTime) return;

    if (this.isFriendMatch) {
      if (code === 'Space') this.mpClient?.sendAction('shoot_release');
      else if (code === 'KeyE') this.mpClient?.sendAction('finesse_release');
      return;
    }

    if (this.isSkillBallLocked()) {
      if ((code === 'Space' && this.chargingKind === 'normal') || (code === 'KeyE' && this.chargingKind === 'finesse')) {
        this.fireKeyboardSetPieceShot(this.chargingKind === 'finesse');
      }
      return;
    }

    if (code === 'Space' && this.chargingKind === 'normal') {
      this.releaseShot(this.getActiveUserPlayer(), false);
    } else if (code === 'KeyE' && this.chargingKind === 'finesse') {
      this.releaseShot(this.getActiveUserPlayer(), true);
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.mode === 'menu' || this.paused || this.fullTime) return;
    if ((e.target as HTMLElement)?.tagName !== 'CANVAS') return;

    // Swipe-with-Spin & Dive mode for Free Kick Target Challenge & Penalty Shootout Duel
    if (this.isSkillBallLocked() && e.button === 0 && !this.skillFinished) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const ny = THREE.MathUtils.clamp((e.clientY - rect.top) / rect.height, 0, 1);
        const canKick =
          (this.practiceDrill === 'freekick' &&
            !this.freeKickWaitingReset &&
            this.freeKickFlightTimer <= 0.05 &&
            this.physics.ballVel.lengthSq() < 0.25) ||
          (this.practiceDrill === 'penalty' && this.penaltyPhase === 'kick_ready');
        const canDive =
          this.practiceDrill === 'penalty' &&
          (this.penaltyPhase === 'save_ready' || this.penaltyPhase === 'save_flight');

        if (canKick || canDive) {
          this.swipeActive = true;
          this.swipeMode = canDive ? 'dive' : 'shoot';
          this.swipePointerId = e.pointerId;
          this.swipeStartTime = performance.now();
          this.swipePoints.length = 0;
          this.swipePoints.push({ x: nx, y: ny });
          this.swipePowerPct = 0;
          this.swipeCurveDeg = 0;
          this.swipeSpinDir = 0;
          return;
        }
      }
    }

    this.canvasPointerId = e.pointerId;
    if (this.isFriendMatch) {
      if (e.button === 0) this.mpClient?.sendAction('shoot_start');
      else if (e.button === 2) this.mpClient?.sendAction('finesse_start');
      return;
    }

    const holdingGk = this.getHomeGkHolding();
    if (holdingGk) {
      if (e.button === 0) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          let tappedMate: FieldPlayer | null = null;
          let bestScreenDist = 58;
          for (let i = 0; i < this.fieldPlayers.length; i++) {
            const m = this.fieldPlayers[i];
            if (m.team !== 'home' || m.sentOff || !m.rig.joints.root.visible) continue;
            this._v1.set(m.pos.x, 0.9, m.pos.z).project(this.camera);
            if (this._v1.z < -1 || this._v1.z > 1) continue;
            const sx = rect.left + (this._v1.x * 0.5 + 0.5) * rect.width;
            const sy = rect.top + (-this._v1.y * 0.5 + 0.5) * rect.height;
            const d = Math.hypot(e.clientX - sx, e.clientY - sy);
            if (d < bestScreenDist) {
              bestScreenDist = d;
              tappedMate = m;
            }
          }
          if (tappedMate) {
            this.manualPassTargetId = tappedMate.id;
            this.manualPassTargetTimer = 1.65;
            for (let i = 0; i < this.fieldPlayers.length; i++) {
              const p = this.fieldPlayers[i];
              p.rig.setPassTargetIndicator(p.id === tappedMate.id, p.id === tappedMate.id);
            }
            const dist = holdingGk.pos.distanceTo(tappedMate.pos);
            this.executeGkDistribute(holdingGk, dist > 26, tappedMate);
            return;
          }
        }
      }
      if (e.button === 0 || e.button === 2) {
        this.executeGkDistribute(holdingGk, e.button === 0);
      }
      return;
    }

    if (this.isSkillBallLocked()) return;

    const active = this.getActiveUserPlayer();
    const oppHasBall = this.isOpponentControllingBall(active);

    // Tap/click a home teammate on the pitch to target-pass to him and display a crisp target circle underneath
    if (e.button === 0 && !this.setPiece && !oppHasBall && this.mode !== 'practice') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        let tappedMate: FieldPlayer | null = null;
        let bestScreenDist = 52;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const m = this.fieldPlayers[i];
          if (m.team !== 'home' || m.id === active.id || m.sentOff || !m.rig.joints.root.visible) continue;
          this._v1.set(m.pos.x, 0.9, m.pos.z).project(this.camera);
          if (this._v1.z < -1 || this._v1.z > 1) continue;
          const sx = rect.left + (this._v1.x * 0.5 + 0.5) * rect.width;
          const sy = rect.top + (-this._v1.y * 0.5 + 0.5) * rect.height;
          const d = Math.hypot(e.clientX - sx, e.clientY - sy);
          if (d < bestScreenDist) {
            bestScreenDist = d;
            tappedMate = m;
          }
        }
        if (tappedMate) {
          this.manualPassTargetId = tappedMate.id;
          this.manualPassTargetTimer = 1.65;
          for (let i = 0; i < this.fieldPlayers.length; i++) {
            const p = this.fieldPlayers[i];
            p.rig.setPassTargetIndicator(p.id === tappedMate.id, p.id === tappedMate.id);
          }
          const activeDist = active.pos.distanceTo(this.physics.ballPos);
          if (activeDist < 2.65 && active.kickCooldown <= 0) {
            this.executePass(active, false, 'normal', tappedMate);
          } else if (activeDist < 5.5 && (this.physics.lastTouchTeam === 'home' || this.incomingPassReceiverId === active.id)) {
            this.bufferedAction = 'pass';
            this.bufferedPassTargetId = tappedMate.id;
            this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
          }
          return;
        }
      }
    }

    const nearBall = active.pos.distanceTo(this.physics.ballPos) < 1.95 && !oppHasBall;

    if (e.button === 0) {
      if (nearBall) {
        this.chargingKind = 'normal';
        this.chargeLevel = 0.16;
      } else {
        this.triggerTackleLunge(active);
      }
    } else if (e.button === 2) {
      if (nearBall) {
        this.chargingKind = 'finesse';
        this.chargeLevel = 0.18;
      } else if (oppHasBall) {
        this.triggerTackleLunge(active);
      }
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (this.swipeActive && e.pointerId === this.swipePointerId) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const px = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const py = THREE.MathUtils.clamp((e.clientY - rect.top) / rect.height, 0, 1);
        const prev = this.swipePoints[this.swipePoints.length - 1];
        if (!prev || Math.hypot(px - prev.x, py - prev.y) > 0.002) {
          if (this.swipePoints.length < 48) {
            this.swipePoints.push({ x: px, y: py });
          } else {
            this.swipePoints[47] = { x: px, y: py };
          }
        }
      }
      const mode = this.swipeMode;
      this.swipeActive = false;
      this.swipePointerId = null;

      if (mode === 'dive') {
        this.executeSwipeDive();
      } else {
        this.executeSwipeShot();
      }
      this.swipePoints.length = 0;
      this.skillArena.clearTrajectoryPreview();
      return;
    }

    if (this.canvasPointerId === null || e.pointerId !== this.canvasPointerId) return;
    this.canvasPointerId = null;
    if (this.mode === 'menu' || this.paused || this.fullTime) return;
    if (this.isFriendMatch) {
      if (e.button === 0) this.mpClient?.sendAction('shoot_release');
      else if (e.button === 2) this.mpClient?.sendAction('finesse_release');
      return;
    }
    if (e.button === 0 && this.chargingKind === 'normal') {
      this.releaseShot(this.getActiveUserPlayer(), false);
    } else if (e.button === 2 && this.chargingKind === 'finesse') {
      this.releaseShot(this.getActiveUserPlayer(), true);
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseSteerX = THREE.MathUtils.clamp(nx, -1, 1);

      if (this.swipeActive && e.pointerId === this.swipePointerId && rect.height > 0) {
        const px = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const py = THREE.MathUtils.clamp((e.clientY - rect.top) / rect.height, 0, 1);
        const prev = this.swipePoints[this.swipePoints.length - 1];
        if (!prev || Math.hypot(px - prev.x, py - prev.y) > 0.005) {
          if (this.swipePoints.length < 48) {
            this.swipePoints.push({ x: px, y: py });
          } else {
            this.swipePoints[47] = { x: px, y: py };
          }
        }
        if (this.swipeMode === 'shoot') {
          this.computeSwipeShotParams(this._swipeVel, this._swipeSpin);
          if (this.swipePowerPct > 12) {
            this.skillArena.updateTrajectoryPreview(this.physics.ballPos, this._swipeVel, this._swipeSpin);
          } else {
            this.skillArena.clearTrajectoryPreview();
          }
        } else if (this.penaltyPhase === 'save_flight') {
          // Instant reactive dive as soon as user swipes clearly during ball flight
          const s0 = this.swipePoints[0];
          const dx = px - s0.x;
          const dy = s0.y - py;
          if (Math.hypot(dx, dy) > 0.075) {
            this.executeSwipeDive();
            this.swipeActive = false;
            this.swipePointerId = null;
            this.swipePoints.length = 0;
          }
        }
      }
    }
  };

  private computeSwipeShotParams(outVel: THREE.Vector3, outSpin: THREE.Vector3): boolean {
    if (this.swipePoints.length < 2) {
      this.swipePowerPct = 0;
      this.swipeCurveDeg = 0;
      this.swipeSpinDir = 0;
      return false;
    }
    const start = this.swipePoints[0];
    const end = this.swipePoints[this.swipePoints.length - 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y; // negative = swiped upward toward goal
    const chordLen = Math.hypot(dx, dy);
    if (-dy < 0.032 || chordLen < 0.042) {
      this.swipePowerPct = 0;
      this.swipeCurveDeg = 0;
      this.swipeSpinDir = 0;
      return false;
    }

    // Signed perpendicular deviation along swipe curve relative to start->end chord
    const ux = dx / chordLen;
    const uy = dy / chordLen;
    // For upward chord (ux~0, uy~-1), screen-right normal is (-uy, ux) = (+1, 0)
    const perpX = -uy;
    const perpY = ux;
    let peakDev = 0;
    for (let i = 1; i < this.swipePoints.length - 1; i++) {
      const p = this.swipePoints[i];
      const relX = p.x - start.x;
      const relY = p.y - start.y;
      const signedDist = relX * perpX + relY * perpY;
      if (Math.abs(signedDist) > Math.abs(peakDev)) {
        peakDev = signedDist;
      }
    }

    const elapsedSec = Math.max(0.08, (performance.now() - this.swipeStartTime) / 1000);
    const swipeSpeed = chordLen / elapsedSec;
    const rawPower = THREE.MathUtils.clamp(chordLen * 1.42 + swipeSpeed * 0.22, 0.34, 1.0);
    this.swipePowerPct = Math.round(rawPower * 100);

    // Exact 3D Ray-Plane Intersection from swipe endpoint through current camera onto goal plane (z = -PITCH.HALF_LENGTH)
    this.camera.updateMatrixWorld();
    this._swipeNdc.set(end.x * 2 - 1, -(end.y * 2 - 1));
    this._swipeRaycaster.setFromCamera(this._swipeNdc, this.camera);
    const rayHitOk = this._swipeRaycaster.ray.intersectPlane(this._goalPlane, this._rayHit) !== null;

    let goalTargetX: number;
    let goalTargetY: number;
    if (rayHitOk) {
      goalTargetX = THREE.MathUtils.clamp(
        this._rayHit.x,
        -PITCH.GOAL_HALF_WIDTH - 1.8,
        PITCH.GOAL_HALF_WIDTH + 1.8,
      );
      if (this._rayHit.y >= 0.3) {
        goalTargetY = THREE.MathUtils.clamp(this._rayHit.y, 0.32, PITCH.GOAL_HEIGHT + 1.4);
      } else {
        goalTargetY = THREE.MathUtils.clamp(0.34 + THREE.MathUtils.clamp(-dy * 3.8, 0, 1.6), 0.32, PITCH.GOAL_HEIGHT);
      }
    } else {
      const horizontalBias = THREE.MathUtils.clamp((end.x - 0.5) * 2.1 + dx * 1.25, -1.35, 1.35);
      goalTargetX = THREE.MathUtils.clamp(
        horizontalBias * (PITCH.GOAL_HALF_WIDTH * 1.05),
        -PITCH.GOAL_HALF_WIDTH - 1.5,
        PITCH.GOAL_HALF_WIDTH + 1.5,
      );
      const verticalClimb = THREE.MathUtils.clamp((-dy - 0.06) / 0.52, 0.08, 1.0);
      goalTargetY = THREE.MathUtils.clamp(
        0.42 + verticalClimb * (PITCH.GOAL_HEIGHT - 0.45),
        0.34,
        PITCH.GOAL_HEIGHT + 0.35,
      );
    }

    // Curvature ratio -> high-bend Magnus spin with deadzone so straight swipes stay laser-straight
    const absRatio = Math.abs(peakDev) / Math.max(0.06, chordLen * 0.35);
    const curveDeadzone = 0.09;
    const sensMult = this.swipeCurveSensitivity === 'high' ? 1.28 : 1.0;
    const effRatio = absRatio <= curveDeadzone ? 0 : (absRatio - curveDeadzone) * sensMult;
    const normCurve = (peakDev >= 0 ? 1 : -1) * THREE.MathUtils.clamp(effRatio, 0, 1.55);

    const prof = this.getProfile(this.getActiveUserPlayer().id);
    const curveStat = 0.92 + (prof.stats.curve / 100) * 0.34;
    // Swiping out RIGHT (peakDev > 0) -> spinY > 0 -> initial launch arcs around wall right, Magnus whips it back LEFT into target!
    const spinY = normCurve * 34 * curveStat;
    const curveFrac = Math.min(1, Math.abs(normCurve) / 1.35);
    const topspinX = -(2.8 + rawPower * 4.4 + curveFrac * 2.6);

    this.swipeCurveDeg = Math.round(Math.abs(spinY) * 1.12);
    this.swipeSpinDir = Math.abs(spinY) < 2.2 ? 0 : spinY > 0 ? -1 : 1;

    // Initial launch vector toward goal target, then solve 4 aerodynamic passes so the ball crosses z = -PITCH.HALF_LENGTH at exact (goalTargetX, goalTargetY)
    const dir = this._v1.set(
      goalTargetX - this.physics.ballPos.x,
      goalTargetY - this.physics.ballPos.y,
      -PITCH.HALF_LENGTH - this.physics.ballPos.z,
    );
    const dist = Math.max(3.5, dir.length());
    dir.normalize();

    const baseSpeed = (21.5 + rawPower * 14.5) * (0.94 + 0.07 * (prof.stats.shooting / 95));
    // Moderate speed slightly on heavy curve so Magnus curl produces unmistakable banana bend
    const speed = baseSpeed * (1 - curveFrac * 0.14);
    outVel.copy(dir).multiplyScalar(speed);
    outVel.x += normCurve * (dist * 0.19);
    outVel.y += 0.5 * PITCH.GRAVITY * (dist / speed) * 0.85;
    outSpin.set(topspinX, spinY, 0);

    // 4-pass zero-GC aerodynamic trajectory solver matching BallAerodynamics + SkillGameArena preview
    const simDt = 0.016;
    const goalZ = -PITCH.HALF_LENGTH;
    for (let iter = 0; iter < 4; iter++) {
      this._solPos.copy(this.physics.ballPos);
      this._solVel.copy(outVel);
      let t = 0;
      let hitX = this._solPos.x;
      let hitY = this._solPos.y;
      let crossed = false;

      for (let s = 0; s < 140; s++) {
        const prevX = this._solPos.x;
        const prevY = this._solPos.y;
        const prevZ = this._solPos.z;
        t += simDt;
        computeBallAirAccel(this._solVel, outSpin, this._solAcc, this._solCross, t, 0, false);
        this._solPos.addScaledVector(this._solVel, simDt);
        this._solVel.addScaledVector(this._solAcc, simDt);

        if (this._solPos.z <= goalZ) {
          const dzStep = prevZ - this._solPos.z;
          const frac = dzStep > 1e-5 ? THREE.MathUtils.clamp((prevZ - goalZ) / dzStep, 0, 1) : 1;
          hitX = THREE.MathUtils.lerp(prevX, this._solPos.x, frac);
          hitY = THREE.MathUtils.lerp(prevY, this._solPos.y, frac);
          t = Math.max(0.18, t - simDt * (1 - frac));
          crossed = true;
          break;
        }
        if (this._solPos.y < PITCH.BALL_RADIUS) {
          this._solPos.y = PITCH.BALL_RADIUS;
          this._solVel.y = Math.abs(this._solVel.y) * 0.45;
        }
      }

      if (!crossed) {
        hitX = this._solPos.x;
        hitY = this._solPos.y;
        t = Math.max(0.25, t);
      }

      const errX = goalTargetX - hitX;
      const errY = goalTargetY - hitY;
      if (Math.abs(errX) < 0.025 && Math.abs(errY) < 0.025) {
        break;
      }
      outVel.x += THREE.MathUtils.clamp((errX / t) * 0.9, -12, 12);
      outVel.y += THREE.MathUtils.clamp((errY / t) * 0.9, -10, 12);
    }

    return true;
  }

  private executeSwipeShot(): void {
    if (!this.computeSwipeShotParams(this._swipeVel, this._swipeSpin)) {
      this.setSkillBanner('SWIPE UPWARD TOWARD GOAL WITH A CURVE!', 'rose', 1.2);
      return;
    }
    this.launchDeadBallShot(this._swipeVel, this._swipeSpin);
  }

  private fireKeyboardSetPieceShot(finesse: boolean): void {
    const power = THREE.MathUtils.clamp(this.chargeLevel, 0.38, 1.0);
    this.chargingKind = 'none';
    this.chargeLevel = 0;

    const input = this.getInputMoveDir();
    const steer = Math.abs(input.x) > 0.1 ? input.x : this.mouseSteerX;
    const aimX = THREE.MathUtils.clamp(
      steer * PITCH.GOAL_HALF_WIDTH * 0.92,
      -PITCH.GOAL_HALF_WIDTH + 0.35,
      PITCH.GOAL_HALF_WIDTH - 0.35,
    );
    const aimY = THREE.MathUtils.clamp(0.45 + power * 2.1, 0.4, PITCH.GOAL_HEIGHT - 0.28);
    const rawDist = Math.hypot(aimX - this.physics.ballPos.x, -PITCH.HALF_LENGTH - this.physics.ballPos.z);
    const scattered = { x: aimX, y: aimY };
    applyShotDistanceDispersion(aimX, aimY, rawDist, power, 90, scattered, false);
    const goalTargetX = scattered.x;
    const goalTargetY = scattered.y;
    const target = this._v1.set(goalTargetX, goalTargetY, -PITCH.HALF_LENGTH);
    const dir = target.sub(this.physics.ballPos);
    const dist = Math.max(3.5, dir.length());
    dir.normalize();

    const speed = 22.0 + power * 14.0;
    this._swipeVel.copy(dir).multiplyScalar(speed);
    const bendSign = finesse ? (this.physics.ballPos.x >= 0 ? 1 : -1) : 0;
    if (finesse) {
      this._swipeVel.x += bendSign * 3.4;
    }
    this._swipeVel.y += 0.5 * PITCH.GRAVITY * (dist / speed) * 0.78;
    this._swipeSpin.set(-3.2 - power * 2.6, finesse ? bendSign * 19.5 : 0, 0);
    this.launchDeadBallShot(this._swipeVel, this._swipeSpin);
  }

  private launchDeadBallShot(vel: THREE.Vector3, spin: THREE.Vector3): void {
    const active = this.getActiveUserPlayer();
    const kickYaw = Math.atan2(vel.x, vel.z);
    active.yaw = kickYaw;
    active.rig.joints.root.rotation.y = kickYaw;
    active.rig.triggerKick(Math.abs(spin.y) > 7.5);
    active.kickCooldown = 0.45;

    this.physics.kickBall(vel, spin, active.id, 'home', true);
    this.audio.playKick(THREE.MathUtils.clamp(vel.length() / 34, 0.45, 1.0));
    this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, 9, 3.4);
    this.gamepad.rumble(0.45, 0.3, 120);

    this.stats.homeShots++;
    this.stats.practiceAttempts++;
    this.stats.lastShotKmh = this.physics.lastKickSpeedKmh;
    this.stats.lastShotCurveDeg = this.physics.lastShotCurveDeg;
    if (this.physics.lastKickSpeedKmh > this.stats.topShotKmh) {
      this.stats.topShotKmh = this.physics.lastKickSpeedKmh;
    }

    if (this.practiceDrill === 'freekick') {
      this.freeKickFlightTimer = 0.01;
      this.freeKickLastCurveDeg = this.physics.lastShotCurveDeg;
      this.skillArena.triggerWallJump();
      if (this.freeKickLastCurveDeg >= 12) {
        this.setSkillBanner(`${this.freeKickLastCurveDeg}° BEND!`, 'gold', 1.1);
      }
    } else if (this.practiceDrill === 'penalty') {
      this.penaltyPhase = 'kick_flight';
      this.penaltyPhaseTimer = 0;
    }
  }

  private executeSwipeDive(): void {
    if (this.swipePoints.length < 1) return;
    const start = this.swipePoints[0];
    const end = this.swipePoints[this.swipePoints.length - 1];
    const dx = end.x - start.x;
    const dy = start.y - end.y;
    const homeGk = this.goalkeepers.find((g) => g.side === 'home');
    if (!homeGk) return;

    if (Math.hypot(dx, dy) < 0.025) {
      // Quick tap left/center/right of goal dives in that direction
      const tapDir = THREE.MathUtils.clamp((end.x - 0.5) * 2.4, -1, 1);
      homeGk.triggerManualDive(Math.abs(tapDir) < 0.18 ? 0 : tapDir, 0.55);
    } else {
      const diveDirX = THREE.MathUtils.clamp(dx * 4.2, -1, 1);
      const liftY = THREE.MathUtils.clamp(0.35 + dy * 2.8, 0.15, 1.0);
      homeGk.triggerManualDive(Math.abs(diveDirX) < 0.15 ? 0 : diveDirX, liftY);
    }
  }

  private readonly onContextMenu = (e: MouseEvent): void => {
    if (this.mode !== 'menu') e.preventDefault();
  };

  public applyPerformanceProfile(
    profile: DevicePerformanceProfile,
    opts?: { skipGpuRealloc?: boolean },
  ): void {
    this.perfProfile = profile;
    const isMobile11 = profile.isMobile && this.activeTeamSize === 11;
    const nativeDpr = window.devicePixelRatio || 1;
    const targetDpr = profile.forcePixelRatio
      ? profile.maxPixelRatio
      : Math.min(nativeDpr, Math.max(1.35, profile.maxPixelRatio));
    if (
      !this.contextLost &&
      !opts?.skipGpuRealloc &&
      Math.abs(this.currentPixelRatio - targetDpr) > 0.01
    ) {
      this.currentPixelRatio = targetDpr;
      this.renderer.setPixelRatio(targetDpr);
    }

    const shadowsOn = !profile.isSoftwareGl && profile.shadowsEnabled && !isMobile11;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.keyLight.castShadow = shadowsOn;
    if (
      !this.contextLost &&
      !opts?.skipGpuRealloc &&
      shadowsOn &&
      this.keyLight.shadow.mapSize.x !== profile.shadowMapSize
    ) {
      this.keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }

    if (!profile.trailsEnabled) {
      this.clearBallTrail();
    }

    this.stadium.setPerformanceQuality({
      crowdDensity: isMobile11 ? Math.min(0.25, profile.crowdDensity) : profile.crowdDensity,
      grassBladesEnabled: isMobile11 ? false : profile.grassBladesEnabled,
      crowdUpdateHz: isMobile11 ? Math.min(8, profile.crowdUpdateHz) : profile.crowdUpdateHz,
    });
  }

  private readonly onWebglContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private readonly onWebglContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    try {
      this.scene.environment = this.assetLoader.getDefaultEnv();
      this.scene.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
          const sm = obj as THREE.SkinnedMesh;
          if (sm.skeleton) {
            if (sm.skeleton.boneTexture) {
              sm.skeleton.boneTexture.dispose();
              sm.skeleton.boneTexture = null;
            }
            sm.skeleton.computeBoneTexture();
            sm.skeleton.update();
          }
        }
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const anyMat = mat as THREE.Material & {
            map?: THREE.Texture;
            normalMap?: THREE.Texture;
            roughnessMap?: THREE.Texture;
            emissiveMap?: THREE.Texture;
          };
          if (anyMat.map) anyMat.map.needsUpdate = true;
          if (anyMat.normalMap) anyMat.normalMap.needsUpdate = true;
          if (anyMat.roughnessMap) anyMat.roughnessMap.needsUpdate = true;
          if (anyMat.emissiveMap) anyMat.emissiveMap.needsUpdate = true;
          mat.needsUpdate = true;
        });
      });

      const t = this.playerTemplate;
      const compact = this.perfProfile.isMobile || this.activeTeamSize === 11;
      if (t) {
        this.fieldPlayers.forEach((fp) => fp.rig.refreshHead(t.headTemplates, compact));
        this.goalkeepers.forEach((gk) => gk.rig.refreshHead(t.headTemplates, compact));
      }

      void this.applyAtmosphere(this.atmosphere);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.warn('WebGL context restore warning:', err);
    }
  };

  private readonly onResize = (): void => {
    if (this.disposed || this.contextLost) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const nativeDpr = window.devicePixelRatio || 1;
    const targetDpr = this.perfProfile.forcePixelRatio
      ? this.perfProfile.maxPixelRatio
      : Math.min(nativeDpr, Math.max(1.35, this.perfProfile.maxPixelRatio));
    if (Math.abs(this.currentPixelRatio - targetDpr) > 0.01) {
      this.currentPixelRatio = targetDpr;
      this.renderer.setPixelRatio(this.currentPixelRatio);
    }
    this.renderer.render(this.scene, this.camera);
  };

  private externalSuspended = false;

  public setSuspended(suspended: boolean): void {
    this.externalSuspended = suspended;
    if (suspended) {
      this.setAppHidden(true);
    } else if (typeof document === 'undefined' || !document.hidden) {
      this.setAppHidden(false);
    }
  }

  private onVisibilityChange = (): void => {
    const hidden = typeof document !== 'undefined' && document.hidden;
    this.setAppHidden(hidden || this.externalSuspended);
  };

  private onPageHide = (): void => {
    this.setAppHidden(true);
  };

  private onPageShow = (): void => {
    if (typeof document !== 'undefined' && !document.hidden && !this.externalSuspended) {
      this.setAppHidden(false);
    }
  };

  private setAppHidden(hidden: boolean): void {
    if (this.appHidden === hidden) return;
    this.appHidden = hidden;
    if (hidden) {
      // Stop animation loop, release stuck inputs, and suspend audio while screen is off / app is backgrounded
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
      this.keys.clear();
      this.touchJoyX = 0;
      this.touchJoyY = 0;
      this.touchSprinting = false;
      this.buttonSprinting = false;
      this.audio.suspend();
      this.commentary.suspend();
    } else if (!this.disposed) {
      this.lastTime = performance.now();
      this.smoothedDt = 1 / 60;
      this.simAccumulator = 0;
      this.audio.resume();
      this.commentary.resume();
      if (this.frameId === 0) {
        this.startLoop();
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebglContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebglContextRestored);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  // ==================== ACTIONS: SHOOT, PASS, TACKLE ====================

  private getInputMoveDir(): THREE.Vector2 {
    let ix = this.touchJoyX;
    let iz = this.touchJoyY;
    if (this.gamepad.state.connected) {
      ix += this.gamepad.state.moveX;
      iz += this.gamepad.state.moveY;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    // In Tele Broadcast ('broadcast') and High Broadcast ('stadium'), the camera sits on the
    // touchline looking sideways across the pitch:
    // screen Up (-iz) -> -X (far touchline), screen Right (+ix) -> -Z (away goal).
    if (this.cameraMode === 'broadcast' || this.cameraMode === 'stadium') {
      return this._inputDir.set(iz, -ix);
    }

    return this._inputDir.set(ix, iz);
  }

  private isOpponentContestingBall(): boolean {
    if (this.physics.lastTouchTeam === 'away') return true;
    const bp = this.physics.ballPos;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.team === 'away' && p.rig.joints.root.visible && p.pos.distanceToSquared(bp) < 5.3) {
        return true;
      }
    }
    return false;
  }

  private getHomeGkHolding(): GoalkeeperController | null {
    for (let i = 0; i < this.goalkeepers.length; i++) {
      const gk = this.goalkeepers[i];
      if (gk.side === 'home' && gk.manualControl && gk.state === 'HOLDING') {
        return gk;
      }
    }
    return null;
  }

  private pickBestGkDistributionTarget(
    gk: GoalkeeperController,
    isLongKick: boolean,
  ): FieldPlayer | null {
    const teammates = this._teammatesBuf;
    teammates.length = 0;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.team === 'home' && !p.sentOff && p.rig.joints.root.visible) {
        teammates.push(p);
      }
    }

    const input = this.getInputMoveDir();
    const hasAim = Math.hypot(input.x, input.y) > 0.14;
    const aimDir = this._v1.set(
      hasAim ? input.x : Math.sin(gk.facingYaw),
      0,
      hasAim ? input.y : Math.cos(gk.facingYaw),
    );
    if (aimDir.lengthSq() < 1e-4) aimDir.set(0, 0, -1);
    aimDir.normalize();

    let bestMate: FieldPlayer | null = null;
    let bestScore = -999;
    for (let i = 0; i < teammates.length; i++) {
      const m = teammates[i];
      const toMate = this._v2.subVectors(m.pos, gk.pos);
      const dist = toMate.length();
      if (dist < 1.0) continue;
      toMate.divideScalar(dist);
      const align = aimDir.dot(toMate);
      const distScore = isLongKick ? dist * 0.032 : -dist * 0.012;
      const score = align * 3.0 + distScore;
      if (score > bestScore) {
        bestScore = score;
        bestMate = m;
      }
    }
    return bestMate;
  }

  private executeGkDistribute(
    gk: GoalkeeperController,
    isLongKick: boolean,
    explicitTarget?: FieldPlayer | null,
  ): void {
    const input = this.getInputMoveDir();
    const hasAim = Math.hypot(input.x, input.y) > 0.14;
    const aimDir = this._v1.set(
      hasAim ? input.x : Math.sin(gk.facingYaw),
      0,
      hasAim ? input.y : Math.cos(gk.facingYaw),
    );
    if (aimDir.lengthSq() < 1e-4) aimDir.set(0, 0, -1);
    aimDir.normalize();

    const manualMate =
      !explicitTarget && this.manualPassTargetTimer > 0 && this.manualPassTargetId
        ? this.fieldPlayers.find(
            (p) => p.team === 'home' && !p.sentOff && p.id === this.manualPassTargetId,
          ) || null
        : null;
    const bestMate = explicitTarget || manualMate || this.pickBestGkDistributionTarget(gk, isLongKick);
    const targetPos = this._v3.copy(gk.pos).addScaledVector(aimDir, isLongKick ? 30 : 14);
    if (bestMate) {
      targetPos.copy(bestMate.pos).addScaledVector(bestMate.vel, isLongKick ? 0.34 : 0.16);
      if (isLongKick) {
        targetPos.z = Math.max(-this.activePitch.HALF_LENGTH + 6, targetPos.z - 2.6);
      }
      this.incomingPassReceiverId = bestMate.id;
      this.incomingPassIsThrough = isLongKick;
      this.incomingPassTimer = 1.75;
      if (this.mode !== 'practice') {
        this.activeUserPlayerId = bestMate.id;
      }
    }
    targetPos.x = THREE.MathUtils.clamp(targetPos.x, -this.activePitch.HALF_WIDTH + 2, this.activePitch.HALF_WIDTH - 2);
    targetPos.z = THREE.MathUtils.clamp(targetPos.z, -this.activePitch.HALF_LENGTH + 3, this.activePitch.HALF_LENGTH - 3);

    gk.triggerManualDistribute(targetPos, isLongKick);
    this.audio.playKick(isLongKick ? 0.65 : 0.35);
  }

  private triggerTackleLunge(fp: FieldPlayer): void {
    if (fp.tackleTimer > 0 || fp.tackleCooldown > 0) return;

    // Predictive FC Mobile ball-intercept lunge: lock onto where the ball will be in ~0.07s
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    const predBallX = this.physics.ballPos.x + this.physics.ballVel.x * 0.07;
    const predBallZ = this.physics.ballPos.z + this.physics.ballVel.z * 0.07;
    const toBallX = predBallX - fp.pos.x;
    const toBallZ = predBallZ - fp.pos.z;
    const ballDist = Math.hypot(toBallX, toBallZ);
    if (ballDist > 0.12 && ballDist < 5.6) {
      dirX = toBallX / ballDist;
      dirZ = toBallZ / ballDist;
      fp.yaw = Math.atan2(dirX, dirZ);
      fp.rig.joints.root.rotation.y = fp.yaw;
    }

    fp.tackleDirX = dirX;
    fp.tackleDirZ = dirZ;
    fp.tackleTimer = 0.32;
    fp.tackleCooldown = 0.44;
    fp.animState = 'tackle';
    fp.rig.triggerTackle();
    this.audio.playTackle();
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 8, 3.6);
    if (fp.id === this.activeUserPlayerId) {
      this.gamepad.rumble(0.25, 0.4, 90);
    }
  }

  private executeRainbowFlick(fp: FieldPlayer): void {
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let fwdX = Math.sin(fp.yaw);
    let fwdZ = Math.cos(fp.yaw);
    if (input && Math.hypot(input.x, input.y) > 0.12) {
      const len = Math.hypot(input.x, input.y);
      fwdX = input.x / len;
      fwdZ = input.y / len;
      fp.yaw = Math.atan2(fwdX, fwdZ);
      fp.rig.joints.root.rotation.y = fp.yaw;
    }

    const curSpeed = Math.hypot(fp.vel.x, fp.vel.z);
    const carrySpeed = THREE.MathUtils.clamp(curSpeed + 1.4, 5.6, 8.1);
    fp.vel.set(fwdX * carrySpeed, 0, fwdZ * carrySpeed);

    // Clear any legacy pending launch — activeSkillCarry handles cradle, overhead arc, auto-movement & soft re-trap
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'rainbow_flick',
      elapsed: 0,
      duration: 0.78,
      dirX: fwdX,
      dirZ: fwdZ,
      side: 1,
      baseSpeed: carrySpeed,
    };

    this.physics.ballPos.set(fp.pos.x - fwdX * 0.16, PITCH.BALL_RADIUS + 0.06, fp.pos.z - fwdZ * 0.16);
    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;

    // Give defenders close in front a brief stunned hesitation as the ball arcs over them
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.8 * 3.8) {
        opp.vel.multiplyScalar(0.30);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.76);
      }
    }

    fp.rig.triggerRainbowFlick();
    fp.kickCooldown = 0.24;
    this.audio.playSkillFlick();
    this.commentary.announceSkill(fp.id, 'rainbow');
    if (isUser) {
      this.gamepad.rumble(0.20, 0.32, 75);
      this.showTransientEvent('RAINBOW FLICK!', 'gold', 1.15);
    }
  }

  private updatePendingRainbowFlick(dt: number): void {
    // 1. Unified active skill-move ball tether & automatic player carry
    if (this.activeSkillCarry) {
      const sc = this.activeSkillCarry;
      const fp = this.fieldPlayers.find((p) => p.id === sc.playerId && !p.sentOff);
      if (!fp || this.goalkeepers.some((gk) => gk.state === 'HOLDING' || gk.state === 'THROWING')) {
        this.activeSkillCarry = null;
      } else {
        sc.elapsed += dt;
        const u = THREE.MathUtils.clamp(sc.elapsed / sc.duration, 0, 1);
        const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';

        // Allow subtle player steering nudge while still automatically moving with the ball even with zero input!
        if (isUser && sc.kind !== 'roulette_spin') {
          const inp = this.getInputMoveDir();
          const mag = Math.hypot(inp.x, inp.y);
          if (mag > 0.16) {
            const ix = inp.x / mag;
            const iz = inp.y / mag;
            const dot = sc.dirX * ix + sc.dirZ * iz;
            if (dot > 0.2) {
              sc.dirX = THREE.MathUtils.lerp(sc.dirX, ix, Math.min(1, dt * 3.2));
              sc.dirZ = THREE.MathUtils.lerp(sc.dirZ, iz, Math.min(1, dt * 3.2));
              const norm = Math.max(0.01, Math.hypot(sc.dirX, sc.dirZ));
              sc.dirX /= norm;
              sc.dirZ /= norm;
            }
          }
        }

        // Compute speed profile for each skill move (player moves smoothly WITH the ball!)
        let moveSpd = sc.baseSpeed;
        if (sc.kind === 'rainbow_flick') {
          // Coil slightly at start, accelerate underneath overhead arc, smooth stride catch
          moveSpd = u < 0.22 ? sc.baseSpeed * 0.80 : u < 0.84 ? sc.baseSpeed * 1.15 : sc.baseSpeed * 0.98;
        } else if (sc.kind === 'fake_shot') {
          // Dramatic wind-up brake then explosive diagonal cut
          moveSpd = u < 0.42 ? sc.baseSpeed * 0.46 : sc.baseSpeed * 1.18;
        } else if (sc.kind === 'roulette_spin') {
          moveSpd = sc.baseSpeed * (0.92 + 0.20 * Math.sin(u * Math.PI));
        } else {
          // Stepover / Elastico / Heel Chop / Lane Change: crisp surge accelerating out of move
          moveSpd = sc.baseSpeed * (0.88 + u * 0.28);
        }

        fp.vel.set(sc.dirX * moveSpd, 0, sc.dirZ * moveSpd);
        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayerToArena(fp);
        fp.yaw = this.dampAngle(fp.yaw, Math.atan2(sc.dirX, sc.dirZ), 20, dt);
        fp.animState = 'dribble';

        // Local right-hand lateral vector perpendicular to skill direction
        const latX = sc.dirZ;
        const latZ = -sc.dirX;

        let fwdOff = 0.36;
        let latOff = 0;
        let heightY = PITCH.BALL_RADIUS;

        if (sc.kind === 'rainbow_flick') {
          if (u < 0.22) {
            // Cradle behind heel while crouching
            const p = u / 0.22;
            fwdOff = THREE.MathUtils.lerp(-0.18, -0.10, p);
            heightY = PITCH.BALL_RADIUS + 0.06 + p * 0.16;
            if (p > 0.92 && Math.abs(sc.elapsed - 0.17) < dt * 1.2) {
              this.audio.playKick(0.28);
              this.gamepad.rumble(0.24, 0.38, 70);
            }
          } else if (u < 0.86) {
            // Overhead rainbow arc right over the moving player's head!
            const p = (u - 0.22) / 0.64;
            const arc = Math.sin(p * Math.PI);
            fwdOff = THREE.MathUtils.lerp(-0.10, 0.56, p);
            heightY = PITCH.BALL_RADIUS + 0.22 * (1 - p) + arc * 1.92;
            this.physics.ballSpin.set(sc.dirZ * 16, 0, -sc.dirX * 16);
          } else {
            // Soft magnetic re-trap back onto boots right ahead of player!
            const p = (u - 0.86) / 0.14;
            fwdOff = THREE.MathUtils.lerp(0.56, 0.34, p);
            heightY = THREE.MathUtils.lerp(PITCH.BALL_RADIUS + 0.16, PITCH.BALL_RADIUS, p);
          }
        } else if (sc.kind === 'roulette_spin') {
          // Ball stays glued inside pivot orbit (front -> side/back -> clean front exit) while body spins 360°
          const ang = sc.side * u * Math.PI * 2;
          const radius = 0.38 + Math.sin(u * Math.PI) * 0.05;
          fwdOff = Math.cos(ang) * radius * 0.72 + 0.14;
          latOff = Math.sin(ang) * radius * 0.82;
        } else if (sc.kind === 'stepover') {
          // Ball sits calm & tight right under the scissoring boot, then eases slightly forward on exit
          fwdOff = THREE.MathUtils.lerp(0.30, 0.40, u);
          latOff = sc.side * Math.sin(u * Math.PI) * 0.14;
        } else if (sc.kind === 'elastico_whip') {
          // Iconic outside whip -> snappy inside cut right on the toe
          if (u < 0.44) {
            const p = u / 0.44;
            latOff = -sc.side * Math.sin(p * Math.PI * 0.5) * 0.42;
            fwdOff = 0.34;
          } else {
            const p = (u - 0.44) / 0.56;
            latOff = THREE.MathUtils.lerp(-sc.side * 0.42, sc.side * 0.06, p * p * (3 - 2 * p));
            fwdOff = THREE.MathUtils.lerp(0.34, 0.40, p);
          }
        } else if (sc.kind === 'heel_chop') {
          // Tucks cleanly behind standing heel before snapping into cut lane
          if (u < 0.38) {
            const p = u / 0.38;
            fwdOff = THREE.MathUtils.lerp(0.24, -0.18, p);
            latOff = -sc.side * Math.sin(p * Math.PI) * 0.18;
          } else {
            const p = (u - 0.38) / 0.62;
            fwdOff = THREE.MathUtils.lerp(-0.18, 0.38, p * p * (3 - 2 * p));
            latOff = THREE.MathUtils.lerp(-sc.side * 0.10, 0, p);
          }
        } else if (sc.kind === 'lane_change') {
          // Smooth La Croqueta side-to-side sole shuffle
          const s = Math.sin(u * Math.PI);
          latOff = THREE.MathUtils.lerp(-sc.side * 0.24, sc.side * 0.26, u) * (0.45 + 0.55 * s);
          fwdOff = 0.35;
        } else if (sc.kind === 'fake_shot') {
          // Hold ball glued right beside standing foot on wind-up, then tuck cleanly into cut
          fwdOff = THREE.MathUtils.lerp(0.28, 0.38, u);
          latOff = sc.side * Math.sin(u * Math.PI) * 0.12;
        }

        const targetBallX = fp.pos.x + sc.dirX * fwdOff + latX * latOff;
        const targetBallZ = fp.pos.z + sc.dirZ * fwdOff + latZ * latOff;
        const prevBX = this.physics.ballPos.x;
        const prevBZ = this.physics.ballPos.z;
        const snap = u < 0.16 ? 0.62 : 0.88;
        this.physics.ballPos.set(
          THREE.MathUtils.lerp(prevBX, targetBallX, snap),
          heightY,
          THREE.MathUtils.lerp(prevBZ, targetBallZ, snap),
        );
        // Set ballVel <= fp.vel so physics.step advances the ball right WITH the player (zero roll-away!)
        this.physics.ballVel.set(fp.vel.x * 0.98, sc.kind === 'rainbow_flick' && u >= 0.22 && u < 0.86 ? 0 : Math.min(0, this.physics.ballVel.y), fp.vel.z * 0.98);
        this.physics.lastTouchPlayerId = fp.id;
        this.physics.lastTouchTeam = fp.team;
        this.physics.shotActive = false;

        // Keep rolling spin authentic on ground skills
        if (sc.kind !== 'rainbow_flick' || u < 0.22 || u >= 0.86) {
          this.physics.ballSpin.x = fp.vel.z / PITCH.BALL_RADIUS;
          this.physics.ballSpin.z = -fp.vel.x / PITCH.BALL_RADIUS;
          this.physics.ballSpin.y *= Math.max(0, 1 - 6 * dt);
        }

        if (u >= 1) {
          // Clean exit: ballVel matches player stride EXACTLY so it never rolls out ahead of legs!
          this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
          this.physics.ballPos.set(
            fp.pos.x + sc.dirX * 0.34,
            PITCH.BALL_RADIUS,
            fp.pos.z + sc.dirZ * 0.34,
          );
          this.activeSkillCarry = null;
        }
      }
      return;
    }

    if (!this.pendingRainbowPlayerId) return;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
  }

  private executeFakeShot(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let cutX = Math.sin(fp.yaw);
    let cutZ = Math.cos(fp.yaw);
    let cutSide: 1 | -1 = 1;

    if (input && Math.hypot(input.x, input.y) > 0.14) {
      const len = Math.hypot(input.x, input.y);
      cutX = input.x / len;
      cutZ = input.y / len;
      cutSide = cutX >= 0 ? 1 : -1;
    } else {
      let nearOppX = fp.pos.x;
      let nearDist = 99;
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const opp = this.fieldPlayers[i];
        if (opp.team === fp.team || opp.sentOff || !opp.rig.joints.root.visible) continue;
        const d = opp.pos.distanceTo(fp.pos);
        if (d < nearDist) {
          nearDist = d;
          nearOppX = opp.pos.x;
        }
      }
      const awaySign: 1 | -1 = nearOppX >= fp.pos.x ? -1 : 1;
      cutSide = awaySign;
      cutX = awaySign * 0.78;
      cutZ = fp.team === 'home' ? -0.62 : 0.62;
      const len = Math.max(0.01, Math.hypot(cutX, cutZ));
      cutX /= len;
      cutZ /= len;
    }

    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 0.8, 6.2, 8.2);
    fp.yaw = Math.atan2(cutX, cutZ);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(cutX * carrySpeed, 0, cutZ * carrySpeed);
    fp.rig.triggerFakeShot(cutSide);
    fp.kickCooldown = 0.24;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'fake_shot',
      elapsed: 0,
      duration: 0.52,
      dirX: cutX,
      dirZ: cutZ,
      side: cutSide,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.4 * 3.4) {
        opp.vel.multiplyScalar(0.16);
        opp.kickCooldown = Math.max(opp.kickCooldown, 0.48);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.62);
      }
    }

    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 7, 3.0);
    this.audio.playKick(0.22);
    if (isUser) {
      this.gamepad.rumble(0.16, 0.24, 55);
      this.showTransientEvent('FAKE SHOT', 'gold', 1.1);
    }
  }

  private executeLaneChangeSkill(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    if (input && Math.hypot(input.x, input.y) > 0.14) {
      const len = Math.hypot(input.x, input.y);
      dirX = input.x / len;
      dirZ = input.y / len;
    }

    let latSide: 1 | -1 = fp.pos.x >= 0 ? -1 : 1;
    let nearestOppDistSq = 3.6 * 3.6;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff) {
        const dSq = opp.pos.distanceToSquared(fp.pos);
        if (dSq < nearestOppDistSq) {
          nearestOppDistSq = dSq;
          latSide = opp.pos.x >= fp.pos.x ? -1 : 1;
          opp.vel.multiplyScalar(0.32);
          opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.58);
        }
      }
    }
    const latX = dirZ * latSide;
    const latZ = -dirX * latSide;
    const burstX = THREE.MathUtils.clamp(dirX * 0.80 + latX * 0.60, -1, 1);
    const burstZ = THREE.MathUtils.clamp(dirZ * 0.80 + latZ * 0.60, -1, 1);
    const norm = Math.max(0.01, Math.hypot(burstX, burstZ));
    const bx = burstX / norm;
    const bz = burstZ / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.2, 6.4, 8.8);

    fp.yaw = Math.atan2(bx, bz);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(bx * carrySpeed, 0, bz * carrySpeed);
    fp.rig.triggerLaneChange(latSide);
    fp.kickCooldown = 0.20;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'lane_change',
      elapsed: 0,
      duration: 0.44,
      dirX: bx,
      dirZ: bz,
      side: latSide,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;

    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 7, 3.0);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.16, 0.24, 55);
      this.showTransientEvent('LANE CHANGE', 'neutral', 1.0);
    }
  }

  private executeStepoverSkill(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    if (input && Math.hypot(input.x, input.y) > 0.14) {
      const len = Math.hypot(input.x, input.y);
      dirX = input.x / len;
      dirZ = input.y / len;
    }
    let exitSide: 1 | -1 = fp.pos.x >= 0 ? -1 : 1;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.8 * 3.8) {
        exitSide = opp.pos.x >= fp.pos.x ? -1 : 1;
        opp.vel.multiplyScalar(0.30);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.56);
      }
    }
    const latX = dirZ * exitSide;
    const latZ = -dirX * exitSide;
    const bx = dirX * 0.86 + latX * 0.51;
    const bz = dirZ * 0.86 + latZ * 0.51;
    const norm = Math.max(0.01, Math.hypot(bx, bz));
    const nx = bx / norm;
    const nz = bz / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.4, 6.6, 9.2);

    fp.yaw = Math.atan2(nx, nz);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(nx * carrySpeed, 0, nz * carrySpeed);
    fp.rig.triggerStepover(exitSide);
    fp.kickCooldown = 0.20;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'stepover',
      elapsed: 0,
      duration: 0.46,
      dirX: nx,
      dirZ: nz,
      side: exitSide,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 7, 3.0);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.16, 0.24, 55);
      this.showTransientEvent('STEPOVER!', 'neutral', 1.0);
    }
  }

  private executeDirectionalCutSkill(fp: FieldPlayer, explicitDir?: 'left' | 'right'): void {
    if (!explicitDir) {
      this.executeLaneChangeSkill(fp);
      return;
    }
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    if (input && Math.hypot(input.x, input.y) > 0.14) {
      const len = Math.hypot(input.x, input.y);
      dirX = input.x / len;
      dirZ = input.y / len;
    }
    const sideSign: 1 | -1 = explicitDir === 'left' ? -1 : 1;
    const bx = dirX * 0.55 + sideSign * 0.82;
    const bz = dirZ * 0.72;
    const norm = Math.max(0.01, Math.hypot(bx, bz));
    const nx = bx / norm;
    const nz = bz / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.2, 6.4, 8.8);

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.4 * 3.4) {
        opp.vel.multiplyScalar(0.32);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.54);
      }
    }

    fp.yaw = Math.atan2(nx, nz);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(nx * carrySpeed, 0, nz * carrySpeed);
    fp.rig.triggerLaneChange(sideSign);
    fp.kickCooldown = 0.20;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'lane_change',
      elapsed: 0,
      duration: 0.44,
      dirX: nx,
      dirZ: nz,
      side: sideSign,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 7, 2.8);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.16, 0.24, 55);
      this.showTransientEvent(explicitDir === 'left' ? 'CUT LEFT' : 'CUT RIGHT', 'neutral', 0.95);
    }
  }

  private executeRouletteSkill(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const input = isUser ? this.getInputMoveDir() : null;
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    if (input && Math.hypot(input.x, input.y) > 0.14) {
      const len = Math.hypot(input.x, input.y);
      dirX = input.x / len;
      dirZ = input.y / len;
    }
    let spinDir: -1 | 1 = fp.pos.x >= 0 ? -1 : 1;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.6 * 3.6) {
        spinDir = opp.pos.x >= fp.pos.x ? -1 : 1;
        opp.vel.multiplyScalar(0.22);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.72);
      }
    }
    const bx = THREE.MathUtils.clamp(dirX * 0.85 + spinDir * 0.42, -1, 1);
    const bz = THREE.MathUtils.clamp(dirZ * 0.88, -1, 1);
    const norm = Math.max(0.01, Math.hypot(bx, bz));
    const nx = bx / norm;
    const nz = bz / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.0, 5.8, 8.6);

    fp.yaw = Math.atan2(nx, nz);
    fp.vel.set(nx * carrySpeed, 0, nz * carrySpeed);
    fp.rig.triggerRouletteSpin(spinDir);
    fp.kickCooldown = 0.24;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'roulette_spin',
      elapsed: 0,
      duration: 0.68,
      dirX: nx,
      dirZ: nz,
      side: spinDir,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 9, 3.4);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.22, 0.34, 70);
      this.showTransientEvent('ROULETTE 360°!', 'gold', 1.15);
    }
  }

  private executeElasticoSkill(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    let whipSide: -1 | 1 = fp.pos.x >= 0 ? -1 : 1;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.8 * 3.8) {
        whipSide = opp.pos.x >= fp.pos.x ? -1 : 1;
        opp.vel.multiplyScalar(0.18);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.72);
      }
    }
    const dirX = Math.sin(fp.yaw);
    const dirZ = Math.cos(fp.yaw);
    const bx = dirX * 0.78 + whipSide * 0.62;
    const bz = dirZ * 0.82;
    const norm = Math.max(0.01, Math.hypot(bx, bz));
    const nx = bx / norm;
    const nz = bz / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.6, 6.8, 9.5);

    fp.yaw = Math.atan2(nx, nz);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(nx * carrySpeed, 0, nz * carrySpeed);
    fp.rig.triggerElastico(whipSide);
    fp.kickCooldown = 0.22;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'elastico_whip',
      elapsed: 0,
      duration: 0.48,
      dirX: nx,
      dirZ: nz,
      side: whipSide,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 9, 3.6);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.22, 0.34, 70);
      this.showTransientEvent('ELASTICO!', 'gold', 1.15);
    }
  }

  private executeHeelChopSkill(fp: FieldPlayer): void {
    if (fp.kickCooldown > 0) return;
    const isUser = fp.id === this.activeUserPlayerId && fp.team === 'home';
    const insideSide: -1 | 1 = fp.pos.x >= 0 ? -1 : 1;
    const dirZ = fp.team === 'home' ? -0.68 : 0.68;
    const bx = insideSide * 0.74;
    const bz = dirZ;
    const norm = Math.max(0.01, Math.hypot(bx, bz));
    const nx = bx / norm;
    const nz = bz / norm;
    const carrySpeed = THREE.MathUtils.clamp(Math.hypot(fp.vel.x, fp.vel.z) + 1.5, 6.6, 9.3);

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const opp = this.fieldPlayers[i];
      if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 3.6 * 3.6) {
        opp.vel.multiplyScalar(0.18);
        opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.72);
      }
    }

    fp.yaw = Math.atan2(nx, nz);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.set(nx * carrySpeed, 0, nz * carrySpeed);
    fp.rig.triggerHeelChop(insideSide);
    fp.kickCooldown = 0.22;

    this.activeSkillCarry = {
      playerId: fp.id,
      kind: 'heel_chop',
      elapsed: 0,
      duration: 0.46,
      dirX: nx,
      dirZ: nz,
      side: insideSide,
      baseSpeed: carrySpeed,
    };

    this.physics.ballVel.set(fp.vel.x, 0, fp.vel.z);
    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;
    this.spawnTurfBurst(fp.pos.x, fp.pos.z, 9, 3.5);
    this.audio.playSkillFlick();
    if (isUser) {
      this.gamepad.rumble(0.22, 0.34, 70);
      this.showTransientEvent('HEEL CHOP!', 'gold', 1.15);
    }
  }

  private executeEquippedSkill(fp: FieldPlayer): void {
    switch (this.equippedSkillMove) {
      case 'rainbow_flick':
        this.executeRainbowFlick(fp);
        break;
      case 'directional_cut':
        this.executeLaneChangeSkill(fp);
        break;
      case 'roulette_spin':
        this.executeRouletteSkill(fp);
        break;
      case 'elastico_whip':
        this.executeElasticoSkill(fp);
        break;
      case 'heel_chop':
        this.executeHeelChopSkill(fp);
        break;
      case 'stepover':
      default:
        this.executeStepoverSkill(fp);
        break;
    }
  }

  private releaseShot(
    fp: FieldPlayer,
    finesseOrMode: boolean | 'normal' | 'finesse' | 'chip' | 'power' | 'driven',
  ): void {
    const mode: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' =
      finesseOrMode === true ? 'finesse' : finesseOrMode === false ? 'normal' : finesseOrMode;
    const finesse = mode === 'finesse';
    const isChip = mode === 'chip';
    const isPower = mode === 'power';
    const isDriven = mode === 'driven';
    const basePower = THREE.MathUtils.clamp(this.chargeLevel, 0.32, 1.0);
    const power = isPower ? Math.max(basePower, 0.86) : basePower;
    this.chargingKind = 'none';
    this.chargeLevel = 0;

    if (fp.pos.distanceTo(this.physics.ballPos) > 2.95 || this.physics.ballPos.y > 2.35) return;
    if (this.activeSkillCarry?.playerId === fp.id) {
      this.activeSkillCarry = null;
    }

    const prof = this.getProfile(fp.id);
    const shootFactor = prof.stats.shooting / 95;
    const curveFactor = prof.stats.curve / 95;

    // Target Away Goal (-Z) with FC Mobile placement scaled to stick/mouse aim and distance
    const input = this.getInputMoveDir();
    const maxSteer = PITCH.GOAL_HALF_WIDTH * 0.92;
    const autoCorner = PITCH.GOAL_HALF_WIDTH * 0.5;
    const hasStickAim = Math.abs(input.x) > 0.08;
    const steerX = hasStickAim
      ? input.x * maxSteer
      : this.cameraMode === 'pro' && Math.abs(this.mouseSteerX) > 0.08
      ? this.mouseSteerX * maxSteer
      : fp.pos.x >= 0
      ? -autoCorner
      : autoCorner;

    const shotDist2D = Math.hypot(steerX - this.physics.ballPos.x, -this.activePitch.HALF_LENGTH - this.physics.ballPos.z);
    const longRange = THREE.MathUtils.clamp((shotDist2D - 22) / 30, 0, 1);

    const finesseCornerSign = hasStickAim ? Math.sign(input.x) : fp.pos.x > 0 ? -1 : 1;
    const rawTargetX = (steerX + (finesse ? finesseCornerSign * 0.78 : 0)) * (1 - longRange * 0.22);
    const aimTargetX = THREE.MathUtils.clamp(
      rawTargetX,
      -this.activePitch.GOAL_HALF_WIDTH + 0.28,
      this.activePitch.GOAL_HALF_WIDTH - 0.28,
    );
    const aimTargetY = isChip
      ? THREE.MathUtils.clamp(1.65 + power * 0.95, 1.45, this.activePitch.GOAL_HEIGHT - 0.32)
      : isDriven
      ? THREE.MathUtils.clamp(0.28 + power * 0.48, 0.26, 0.78)
      : isPower
      ? THREE.MathUtils.clamp(0.95 + power * 1.38, 0.65, this.activePitch.GOAL_HEIGHT - 0.26)
      : THREE.MathUtils.clamp(0.42 + power * 1.98, 0.34, this.activePitch.GOAL_HEIGHT - 0.28);

    const dispersedTarget = { x: aimTargetX, y: aimTargetY };
    applyShotDistanceDispersion(
      aimTargetX,
      aimTargetY,
      shotDist2D,
      power,
      prof.stats.shooting,
      dispersedTarget,
      isChip,
      prof.ovr,
    );
    const goalTargetX = dispersedTarget.x;
    const goalTargetY = dispersedTarget.y;

    const target = this._v1.set(goalTargetX, goalTargetY, -this.activePitch.HALF_LENGTH);
    const dir = target.sub(this.physics.ballPos);
    const dist = Math.max(3.2, dir.length());
    dir.normalize();

    // Snap body cleanly toward strike & seat ball at striking boot
    const kickYaw = Math.atan2(dir.x, dir.z);
    fp.yaw = this.dampAngle(fp.yaw, kickYaw, 42, 0.08);
    fp.rig.joints.root.rotation.y = fp.yaw;
    fp.vel.multiplyScalar(0.88);
    this.physics.ballPos.set(
      THREE.MathUtils.lerp(this.physics.ballPos.x, fp.pos.x + dir.x * 0.30, 0.72),
      Math.max(PITCH.BALL_RADIUS, this.physics.ballPos.y),
      THREE.MathUtils.lerp(this.physics.ballPos.z, fp.pos.z + dir.z * 0.30, 0.72),
    );

    // Body-orientation finishing bonus: striking cleanly facing goal adds punch & crispness
    const faceDirX = Math.sin(fp.yaw);
    const faceDirZ = Math.cos(fp.yaw);
    const bodyAlign = THREE.MathUtils.clamp(faceDirX * dir.x + faceDirZ * dir.z, -1, 1);
    const bodyBonus = bodyAlign > 0.45 ? 1.06 : bodyAlign < -0.25 ? 0.94 : 1.0;

    const ovrFactor = THREE.MathUtils.clamp((prof.ovr - 75) / 45, -0.35, 1.0);
    // Punchy FC Mobile shot velocity (power shot = thunderbolt, driven = low bullet, finesse = bending curler, chip = lofted arc)
    const speedMult = isPower ? 1.30 : isDriven ? 1.21 : finesse ? 0.99 : 1.11;
    const speed = isChip
      ? THREE.MathUtils.clamp(14.5 + power * 5.2 + longRange * 4.5, 14.5, 22.5)
      : (24.5 + power * 15.8) *
        speedMult *
        bodyBonus *
        (0.92 + 0.09 * shootFactor + ovrFactor * 0.065) *
        (1 - longRange * 0.10);
    const vel = dir.multiplyScalar(speed);

    // Ballistic elevation compensation calibrated for true corner carry or GK-lobbing chip arc
    const flightTime = dist / speed;
    if (isChip) {
      vel.y += 0.5 * PITCH.GRAVITY * flightTime * 0.94 + 2.35;
    } else if (isDriven) {
      vel.y += 0.5 * PITCH.GRAVITY * flightTime * 0.42;
    } else if (finesse) {
      vel.y += 0.5 * PITCH.GRAVITY * flightTime * 0.79;
    } else {
      vel.y += 0.5 * PITCH.GRAVITY * flightTime * 0.74;
    }

    // Spin vector (rad/s) — clear FC Mobile separation between Finesse curler & Power rocket
    const spin = this._shotSpin;
    if (isChip) {
      spin.set(-10.5, 0, 0);
    } else if (finesse) {
      // Whip unmistakable curve around the keeper toward the far post
      const bendSign = goalTargetX <= 0 ? 1 : -1;
      vel.x -= bendSign * 3.85 * curveFactor;
      spin.set(vel.z * 0.35, bendSign * (25.0 + power * 11.5) * curveFactor, -vel.x * 0.25);
    } else if (isPower) {
      spin.set(-0.65, 0, 0);
    } else if (isDriven) {
      spin.set(-5.1, 0, 0);
    } else if (power > 0.86) {
      spin.set(-0.9, 0, 0);
    } else {
      spin.set(-3.4 - power * 3.0, 0, 0);
    }

    fp.rig.triggerKick(finesse || isChip);
    fp.kickCooldown = 0.20;
    this.physics.kickBall(vel, spin, fp.id, fp.team, true);
    this.ballTrailKind = isPower
      ? 'power'
      : finesse
      ? 'finesse'
      : isDriven
      ? 'driven'
      : isChip
      ? 'chip'
      : 'pass';
    this.shotCamKick = Math.max(this.shotCamKick, isPower ? 1.82 : isDriven ? 1.02 : 0.42 + power * 1.0);
    this.camShakeTrauma = Math.max(
      this.camShakeTrauma,
      isPower ? 0.74 : isDriven ? 0.36 : power > 0.78 ? 0.28 : 0.14,
    );
    if (isPower) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.060);
      this.audio.playKick(1.0);
      this.audio.playPowerShotBoom();
    } else {
      this.audio.playKick(isChip ? 0.48 : isDriven ? 0.84 : power);
    }
    this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, isPower ? 16 : isDriven ? 11 : 8, isPower ? 4.8 : 3.4);
    this.gamepad.rumble(0.35 + power * 0.45, 0.2 + power * 0.3, isPower ? 160 : 110);

    // Stats tracking
    this.stats.homeShots++;
    if (this.mode === 'practice') this.stats.practiceAttempts++;
    if (Math.abs(goalTargetX) < PITCH.GOAL_HALF_WIDTH) this.stats.homeOnTarget++;
    this.stats.lastShotKmh = this.physics.lastKickSpeedKmh;
    this.stats.lastShotCurveDeg = this.physics.lastShotCurveDeg;
    if (this.physics.lastKickSpeedKmh > this.stats.topShotKmh) {
      this.stats.topShotKmh = this.physics.lastKickSpeedKmh;
    }

    if (isChip) {
      this.showTransientEvent('CHIP SHOT', 'neutral', 1.1);
    } else if (isPower) {
      this.showTransientEvent('POWER SHOT!', 'gold', 1.25);
      this.stadium.triggerCrowdExcitement(0.65);
      this.commentary.announceShot(fp.id);
    } else if (isDriven) {
      this.showTransientEvent('DRIVEN SHOT!', 'neutral', 1.15);
    } else if (finesse) {
      this.showTransientEvent('FINESSE SHOT', 'gold', 1.1);
    } else if (power > 0.75) {
      this.stadium.triggerCrowdExcitement(0.5);
      this.commentary.announceShot(fp.id);
    }
  }

  private executePass(
    fp: FieldPlayer,
    isThrough: boolean,
    variant: 'normal' | 'lob' | 'driven' | 'pass_and_go' = 'normal',
    explicitTarget?: FieldPlayer | null,
  ): void {
    if (this.activeSkillCarry?.playerId === fp.id) {
      this.activeSkillCarry = null;
    }
    const isLob = variant === 'lob';
    const isDrivenPass = variant === 'driven';
    // Precision Passing Zones Skill Game: fire crisp aimed ground or lofted passes directly toward targets
    if (this.mode === 'practice' && this.practiceDrill === 'passing') {
      const passInput = this.getInputMoveDir();
      const hasAim = Math.hypot(passInput.x, passInput.y) > 0.12;
      const aimX = hasAim ? passInput.x : THREE.MathUtils.clamp(this.mouseSteerX * 0.72, -0.78, 0.78);
      const aimZ = hasAim && passInput.y < -0.1 ? passInput.y : -1.0;
      const passDir = this._v1.set(aimX, 0, aimZ).normalize();
      const passYaw = Math.atan2(passDir.x, passDir.z);
      fp.yaw = passYaw;
      fp.rig.joints.root.rotation.y = fp.yaw;
      this.physics.ballPos.set(
        THREE.MathUtils.lerp(this.physics.ballPos.x, fp.pos.x + passDir.x * 0.28, 0.75),
        Math.max(PITCH.BALL_RADIUS, this.physics.ballPos.y),
        THREE.MathUtils.lerp(this.physics.ballPos.z, fp.pos.z + passDir.z * 0.28, 0.75),
      );
      const passSpeed = isThrough ? 14.8 : 16.4;
      const passVel = passDir.multiplyScalar(passSpeed);
      if (isThrough) {
        passVel.y = 3.85;
      }
      const passSpin = this._shotSpin.set(
        passVel.z / PITCH.BALL_RADIUS,
        0,
        -passVel.x / PITCH.BALL_RADIUS,
      );
      fp.rig.triggerPass();
      fp.kickCooldown = 0.24;
      this.physics.kickBall(passVel, passSpin, fp.id, fp.team, false);
      this.audio.playKick(isThrough ? 0.50 : 0.36);
      this.stats.homePasses++;
      this.stats.practiceAttempts++;
      this.passingReloadTimer = 1.65;
      return;
    }

    const teammates = this._teammatesBuf;
    teammates.length = 0;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.team === fp.team && p.id !== fp.id && !p.sentOff && p.rig.joints.root.visible) {
        teammates.push(p);
      }
    }

    const isUserPass = fp.id === this.activeUserPlayerId;
    const attackDirZ = fp.team === 'home' ? -1 : 1;
    // Aim using live stick/keyboard direction for user; AI scans progressive open space toward opponent goal
    const input = isUserPass ? this.getInputMoveDir() : null;
    const hasInputAim = input !== null && Math.hypot(input.x, input.y) > 0.14;
    const aimDir = this._v1.set(
      hasInputAim ? input!.x : isUserPass ? Math.sin(fp.yaw) : 0,
      0,
      hasInputAim ? input!.y : isUserPass ? Math.cos(fp.yaw) : attackDirZ,
    );
    if (aimDir.lengthSq() > 1e-4) aimDir.normalize();

    const aiDiff = fp.team === 'away' ? DIFFICULTY_AI_PROFILES[this.difficulty] : null;
    let bestMate: FieldPlayer | null = null;
    if (explicitTarget && explicitTarget.team === fp.team && explicitTarget.id !== fp.id && !explicitTarget.sentOff && explicitTarget.rig.joints.root.visible) {
      bestMate = explicitTarget;
    } else {
      let bestScore = -999;

      for (let i = 0; i < teammates.length; i++) {
        const m = teammates[i];
        const toMate = this._v2.subVectors(m.pos, fp.pos);
        const dist = toMate.length();
        if (dist < 0.8 || dist > 80) continue;
        toMate.divideScalar(dist);
        const align = aimDir.dot(toMate);

        // Lane safety check & receiver openness vs nearest defender
        let lanePenalty = 0;
        let nearestOppDist = 14.0;
        for (let k = 0; k < this.fieldPlayers.length; k++) {
          const opp = this.fieldPlayers[k];
          if (opp.team === fp.team || opp.sentOff || !opp.rig.joints.root.visible) continue;
          const oppToMateDist = Math.hypot(opp.pos.x - m.pos.x, opp.pos.z - m.pos.z);
          if (oppToMateDist < nearestOppDist) nearestOppDist = oppToMateDist;
          if (!isThrough) {
            const relX = opp.pos.x - fp.pos.x;
            const relZ = opp.pos.z - fp.pos.z;
            const proj = relX * toMate.x + relZ * toMate.z;
            if (proj > 0.6 && proj < dist - 0.6) {
              const perp = Math.abs(relX * toMate.z - relZ * toMate.x);
              if (perp < 1.55) {
                lanePenalty += isUserPass
                  ? 0.45
                  : this.difficulty === 'worldclass'
                  ? 2.6
                  : this.difficulty === 'pro'
                  ? 1.8
                  : this.difficulty === 'amateur'
                  ? 0.6
                  : 0.25;
              }
            }
          }
        }

        let score: number;
        if (isUserPass) {
          const inConeBonus = align > 0.45 ? 0.65 : 0;
          score = align * 3.4 + inConeBonus - dist * 0.012 - lanePenalty;
        } else {
          // AI tactical scoring: progressive yardage + open receiver space + clear passing lane + final third threat
          const forwardGain = (m.pos.z - fp.pos.z) * attackDirZ;
          const spaceBonus = Math.min(nearestOppDist, 8.5) * 0.42;
          const dangerZoneBonus = m.pos.z * attackDirZ > 14 ? 1.4 : 0;
          const distPenalty = dist > 28 ? (dist - 28) * 0.08 : dist < 3.2 ? 1.2 : 0;
          score = forwardGain * 0.34 + spaceBonus + dangerZoneBonus - lanePenalty - distPenalty;
        }

        if (score > bestScore) {
          bestScore = score;
          bestMate = m;
        }
      }
    }

    const targetPos = this._v3.copy(fp.pos).addScaledVector(aimDir, isThrough ? 18 : 13);
    if (bestMate) {
      const mate = bestMate;
      const rawDist = mate.pos.distanceTo(this.physics.ballPos);
      if (isThrough) {
        // Dynamic Through Balls: adapt intercept lead to runner velocity vector, pace, and free space ahead of defenders
        const mateSpeed = Math.hypot(mate.vel.x, mate.vel.z);
        let runDirX = mateSpeed > 0.8 ? mate.vel.x / mateSpeed : 0;
        let runDirZ = mateSpeed > 0.8 ? mate.vel.z / mateSpeed : attackDirZ;
        if (runDirZ * attackDirZ < 0.15) {
          runDirX = THREE.MathUtils.lerp(runDirX, 0, 0.5);
          runDirZ = attackDirZ * 0.85;
          const rn = Math.max(0.01, Math.hypot(runDirX, runDirZ));
          runDirX /= rn;
          runDirZ /= rn;
        }
        const matePaceBonus = THREE.MathUtils.clamp(this.getProfile(mate.id).stats.pace / 95, 0.85, 1.15);
        let estSpeed = isLob
          ? THREE.MathUtils.clamp(Math.sqrt(84 + 14.0 * rawDist), 12.0, 21.8)
          : THREE.MathUtils.clamp(Math.sqrt(92 + 14.5 * rawDist), 11.5, 22.5);
        let estTime = THREE.MathUtils.clamp(rawDist / Math.max(8, estSpeed * 0.86), 0.14, 1.35);
        // Check nearest defender ahead along runner's lane to stretch or tighten the pocket
        let defBlockFactor = 1.0;
        for (let k = 0; k < this.fieldPlayers.length; k++) {
          const opp = this.fieldPlayers[k];
          if (opp.team === fp.team || opp.sentOff || !opp.rig.joints.root.visible) continue;
          const aheadZ = (opp.pos.z - mate.pos.z) * attackDirZ;
          if (aheadZ > 0.4 && aheadZ < 11.0 && Math.abs(opp.pos.x - mate.pos.x) < 4.0) {
            defBlockFactor = 1.12;
            break;
          }
        }
        for (let it = 0; it < 2; it++) {
          const leadTime = THREE.MathUtils.clamp(estTime * 0.88 * matePaceBonus, 0.22, 1.15);
          const dynamicBurst = (1.9 + mateSpeed * 0.36) * leadTime * defBlockFactor;
          targetPos.set(
            mate.pos.x + mate.vel.x * leadTime * 0.52 + runDirX * dynamicBurst,
            0,
            mate.pos.z + mate.vel.z * leadTime * 0.52 + runDirZ * dynamicBurst,
          );
          const iterDist = targetPos.distanceTo(this.physics.ballPos);
          estSpeed = isLob
            ? THREE.MathUtils.clamp(Math.sqrt(84 + 14.0 * iterDist), 12.0, 21.8)
            : THREE.MathUtils.clamp(Math.sqrt(92 + 14.5 * iterDist), 11.5, 22.5);
          estTime = THREE.MathUtils.clamp(iterDist / Math.max(8, estSpeed * 0.86), 0.14, 1.35);
        }
      } else {
        // Crisp FC Mobile ground pass that predicts receiver stride cleanly using true rolling speed
        const estSpeed = isDrivenPass
          ? THREE.MathUtils.clamp(Math.sqrt(155 + 22.0 * rawDist), 15.5, 28.5)
          : THREE.MathUtils.clamp(Math.sqrt(84 + 13.5 * rawDist), 10.8, 21.5);
        const estTime = THREE.MathUtils.clamp(rawDist / Math.max(7.5, estSpeed * 0.85), 0.08, 1.15);
        const strideLead = Math.min(0.68, estTime * 0.72);
        targetPos.copy(mate.pos).addScaledVector(mate.vel, strideLead);
      }
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -this.activePitch.HALF_WIDTH + 1.5, this.activePitch.HALF_WIDTH - 1.5);
      targetPos.z = THREE.MathUtils.clamp(targetPos.z, -this.activePitch.HALF_LENGTH + 2.0, this.activePitch.HALF_LENGTH - 2.0);
    }

    const dir = targetPos.sub(this.physics.ballPos);
    dir.y = 0;
    const dist = Math.max(1.5, dir.length());
    dir.normalize();

    // Subtle inside-of-the-foot curve when bending a pass around a nearby defender in the lane
    let passCurlY = 0;
    if (!isLob && bestMate) {
      for (let k = 0; k < this.fieldPlayers.length; k++) {
        const opp = this.fieldPlayers[k];
        if (opp.team === fp.team || opp.sentOff || !opp.rig.joints.root.visible) continue;
        const relX = opp.pos.x - this.physics.ballPos.x;
        const relZ = opp.pos.z - this.physics.ballPos.z;
        const proj = relX * dir.x + relZ * dir.z;
        if (proj > 1.2 && proj < dist - 1.2) {
          const signedPerp = relX * dir.z - relZ * dir.x;
          if (Math.abs(signedPerp) < 1.8) {
            passCurlY = signedPerp >= 0 ? 3.8 : -3.8;
            break;
          }
        }
      }
    }

    const passYaw = Math.atan2(dir.x, dir.z);
    fp.yaw = this.dampAngle(fp.yaw, passYaw, 38, 0.08);
    fp.rig.joints.root.rotation.y = fp.yaw;
    this.physics.ballPos.set(
      THREE.MathUtils.lerp(this.physics.ballPos.x, fp.pos.x + dir.x * 0.30, 0.42),
      Math.max(PITCH.BALL_RADIUS, this.physics.ballPos.y),
      THREE.MathUtils.lerp(this.physics.ballPos.z, fp.pos.z + dir.z * 0.30, 0.42),
    );

    const passProf = this.getProfile(fp.id);
    const passOvrNorm = THREE.MathUtils.clamp((passProf.ovr - 75) / 45, -0.35, 1.0);
    const passStatFactor = THREE.MathUtils.clamp(passProf.stats.passing / 92, 0.72, 1.14);
    const baseSpeed = isLob
      ? THREE.MathUtils.clamp(Math.sqrt(84 + 14.0 * dist), 11.8, 21.8)
      : isThrough
      ? THREE.MathUtils.clamp(Math.sqrt(92 + 14.5 * dist), 11.5, 22.5)
      : isDrivenPass
      ? THREE.MathUtils.clamp(Math.sqrt(155 + 22.0 * dist), 15.5, 28.5)
      : THREE.MathUtils.clamp(Math.sqrt(84 + 13.5 * dist), 10.8, 21.5);
    const speed =
      baseSpeed *
      (aiDiff ? aiDiff.passSpeedScale : 1.0) *
      (0.94 + 0.05 * passStatFactor + passOvrNorm * 0.035);
    const vel = dir.multiplyScalar(speed);
    if (isLob && isThrough) {
      // Soft lofted through ball over the defensive line
      vel.y = THREE.MathUtils.clamp(3.2 + dist * 0.095, 3.4, 6.8);
    } else if (isLob) {
      // Crisp floating lobbed pass / switch
      vel.y = THREE.MathUtils.clamp(3.6 + dist * 0.11, 3.8, 7.6);
    } else if (isDrivenPass) {
      // Razor-flat bullet ground pass
      vel.y = 0.08;
    } else {
      // Ground pass & ground through ball stay smoothly glued to the turf (no awkward pop!)
      vel.y = 0;
    }

    // Authentic natural rolling spin on turf passes (omega = v / R) + gentle bend around defenders
    const passSpin = this._shotSpin.set(
      isLob ? -2.8 : vel.z / PITCH.BALL_RADIUS,
      passCurlY,
      isLob ? 0 : -vel.x / PITCH.BALL_RADIUS,
    );

    fp.rig.triggerPass();
    fp.kickCooldown = 0.14;
    this.ballTrailKind = isDrivenPass ? 'driven' : isLob ? 'chip' : 'pass';
    this.physics.kickBall(vel, passSpin, fp.id, fp.team, false);
    this.audio.playKick(isDrivenPass ? 0.62 : isLob ? 0.44 : 0.34);
    if (isDrivenPass) {
      this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, 5, 2.2);
      this.showTransientEvent('DRIVEN PASS', 'neutral', 0.9);
    }
    this.commentary.announcePass(fp.id, isThrough);

    if (variant === 'pass_and_go' && fp.team === 'home') {
      this.passAndGoRunnerId = fp.id;
      this.passAndGoTimer = 3.0;
      this.audio.playTriggerRunCue();
      this.showTransientEvent('PASS & GO', 'neutral', 1.0);
    }

    if (fp.team === 'home') this.stats.homePasses++;
    else this.stats.awayPasses++;

    if (bestMate) {
      this.incomingPassReceiverId = bestMate.id;
      this.incomingPassIsThrough = isThrough;
      this.incomingPassTimer = THREE.MathUtils.clamp(dist / speed + 0.45, 0.78, 1.9);
      if (fp.team === 'home' && this.mode !== 'practice') {
        this.activeUserPlayerId = bestMate.id;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const p = this.fieldPlayers[i];
          p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId);
        }
      }
    }
  }

  private executeTriggerRun(active: FieldPlayer): void {
    let bestRunner: FieldPlayer | null = null;
    let bestScore = -999;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const m = this.fieldPlayers[i];
      if (m.team !== 'home' || m.id === active.id || m.sentOff || !m.rig.joints.root.visible) continue;
      const dist = m.pos.distanceTo(active.pos);
      if (dist > 34 || dist < 2.2) continue;
      const aheadScore = (active.pos.z - m.pos.z) * 0.45; // prefer teammates ahead toward -Z goal
      const centerBonus = -Math.abs(m.pos.x - active.pos.x) * 0.14;
      const score = aheadScore + centerBonus - dist * 0.08;
      if (score > bestScore) {
        bestScore = score;
        bestRunner = m;
      }
    }
    if (!bestRunner) return;
    this.passAndGoRunnerId = bestRunner.id;
    this.passAndGoTimer = 3.2;
    this.spawnTurfBurst(bestRunner.pos.x, bestRunner.pos.z, 6, 2.5);
    this.audio.playTriggerRunCue();
    this.showTransientEvent(`${this.getProfile(bestRunner.id).shirtName} RUN!`, 'gold', 1.0);
  }

  // ==================== MAIN GAME LOOP ====================

  private startLoop(): void {
    let lastLoopErrAt = 0;
    const tick = () => {
      if (this.disposed || this.appHidden) {
        this.frameId = 0;
        return;
      }

      const now = performance.now();
      const rawDtRaw = (now - this.lastTime) / 1000;
      const rawDt = Number.isFinite(rawDtRaw) ? rawDtRaw : 1 / 60;
      this.lastTime = now;
      const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.045);
      // Smooth minor frame-interval jitter so camera pans and dribble motion feel fluid
      this.smoothedDt =
        rawDt > 0.09
          ? clampedDt
          : THREE.MathUtils.lerp(this.smoothedDt, clampedDt, 0.35);
      const dt = Number.isFinite(this.smoothedDt) ? this.smoothedDt : 1 / 60;
      this.elapsed += dt;

      if (rawDt > 0.001) {
        const instFps = 1 / rawDt;
        this.fpsAvg = this.fpsAvg * 0.9 + instFps * 0.1;
        if (!this.isSoftwareGl && !this.contextLost) {
          if (this.fpsAvg < 20) {
            this.lowFpsTimer += dt;
            if (this.lowFpsTimer > 8.0) {
              this.lowFpsTimer = 0;
              const stepped = getDowngradedProfile(this.perfProfile);
              if (stepped) {
                this.applyPerformanceProfile(stepped, { skipGpuRealloc: true });
              }
            }
          } else if (this.fpsAvg > 45) {
            this.lowFpsTimer = Math.max(0, this.lowFpsTimer - dt * 0.5);
          }
        }
      }

      try {
        if (!this.paused || this.isFriendMatch) {
          if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
          } else {
            this.update(dt);
          }
        }

        if (!this.contextLost) {
          this.renderer.render(this.scene, this.camera);
        }
      } catch (err) {
        if (now - lastLoopErrAt > 2000) {
          lastLoopErrAt = now;
          console.warn('Recovered from transient engine frame error:', err);
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (
      !gl ||
      this.contextLost ||
      (typeof gl.isContextLost === 'function' && gl.isContextLost()) ||
      typeof gl.fenceSync !== 'function'
    ) {
      this.frameId = window.setTimeout(cb, 22);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync && !gl.isContextLost?.()) gl.deleteSync(sync);
        return;
      }
      if (this.contextLost || gl.isContextLost?.()) {
        this.frameId = window.setTimeout(cb, 22);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 4);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 22);
      }
    };
    this.frameId = window.setTimeout(poll, 4);
  }

  private pollGamepadMatch(): void {
    const gp = this.gamepad.poll();
    if (gp.connected && !this.wasGamepadConnected) {
      this.wasGamepadConnected = true;
      this.showTransientEvent(`CONTROLLER: ${gp.name.toUpperCase()}`);
    } else if (!gp.connected && this.wasGamepadConnected) {
      this.wasGamepadConnected = false;
      this.gpSprinting = false;
    }

    if (!gp.connected || this.mode === 'menu' || this.paused || this.fullTime) return;

    if (
      Math.abs(gp.moveX) > 0.08 ||
      Math.abs(gp.moveY) > 0.08 ||
      gp.shootJustPressed ||
      gp.passJustPressed ||
      gp.finesseJustPressed ||
      gp.throughJustPressed ||
      gp.skillJustPressed ||
      gp.pauseJustPressed
    ) {
      this.audio.unlock();
    }

    if (this.walkoutTimer > 0) {
      if (gp.skipReplayJustPressed) {
        this.skipWalkoutCutscene();
      }
      return;
    }

    if (this.replayActive) {
      if (gp.skipReplayJustPressed) {
        this.skipGoalReplay();
      }
      return;
    }

    if (gp.pauseJustPressed) {
      this.togglePause();
      return;
    }

    if (gp.cameraJustPressed) {
      this.cycleCameraMode();
    }

    if (gp.switchJustPressed) {
      if (this.mode === 'practice') {
        const idx = LEGEND_IDS.indexOf(this.selectedStar as LegendId);
        this.setPracticeStar(LEGEND_IDS[(idx + 1) % LEGEND_IDS.length]);
      } else {
        this.switchActiveUserPlayer();
      }
    }

    if (gp.resetDrillJustPressed && this.mode === 'practice') {
      this.setupPracticeDrill(this.practiceDrill);
      return;
    }

    this.gpSprinting = gp.sprint;
    if (Math.abs(gp.aimX) > 0.01) {
      this.mouseSteerX = THREE.MathUtils.clamp(gp.aimX, -1, 1);
    }

    if (this.goalCelebrationTimer > 0) return;

    if (this.setPiece) {
      if (this.setPiece.team === 'home') {
        if (gp.shootJustPressed || gp.finesseJustPressed) {
          this.executeSetPieceRestart('whip');
        } else if (gp.passJustPressed) {
          this.executeSetPieceRestart('pass');
        } else if (gp.throughJustPressed) {
          this.executeSetPieceRestart('through');
        }
      }
      return;
    }

    if (this.isFriendMatch) {
      if (gp.shootJustPressed) {
        this.mpClient?.sendAction(gp.finesseMod ? 'finesse_start' : 'shoot_start');
      } else if (gp.shootJustReleased) {
        this.mpClient?.sendAction(gp.finesseMod ? 'finesse_release' : 'shoot_release');
      }
      if (gp.skillJustPressed) this.mpClient?.sendAction('skill');
      if (gp.passJustPressed) this.mpClient?.sendAction('pass');
      if (gp.throughJustPressed) this.mpClient?.sendAction('through');
      return;
    }

    const holdingGk = this.getHomeGkHolding();
    if (holdingGk) {
      if (gp.passJustPressed) {
        this.executeGkDistribute(holdingGk, false);
      } else if (gp.throughJustPressed || gp.shootJustPressed || gp.finesseJustPressed) {
        this.executeGkDistribute(holdingGk, true);
      }
      return;
    }

    const active = this.getActiveUserPlayer();
    const dist = active.pos.distanceTo(this.physics.ballPos);
    const oppHasBall = this.isOpponentControllingBall(active);
    const nearBall = dist < 2.45 && active.kickCooldown <= 0 && !oppHasBall;
    const teamCanOneTouch =
      !oppHasBall && (this.physics.lastTouchTeam === 'home' || this.incomingPassReceiverId === active.id);

    // A (Switch) / Power Shoot (hold ZR to sprint; hold R/ZL + Shoot for Finesse Curve)
    if (gp.shootJustPressed) {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall && this.chargingKind === 'none') {
        this.chargingKind = gp.finesseMod ? 'finesse' : 'normal';
        this.chargeLevel = 0.34;
      } else if (dist < 4.0 && (teamCanOneTouch || dist < 2.6)) {
        this.bufferedAction = gp.finesseMod ? 'finesse' : 'shoot';
        this.bufferedShotPower = 0.52;
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      } else if (!nearBall && active.tackleTimer <= 0) {
        this.triggerTackleLunge(active);
      }
    } else if (gp.shootJustReleased && this.chargingKind !== 'none') {
      this.releaseShot(active, this.chargingKind);
    }

    // Y / R3 (Switch): Rainbow Flick SKILL Move
    if (gp.skillJustPressed) {
      if (nearBall) {
        this.executeRainbowFlick(active);
      } else if (!oppHasBall && dist < 4.0) {
        this.bufferedAction = 'skill';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      }
    }

    // B (Switch): Ground Pass (or Tackle off-ball when opponent contests)
    if (gp.passJustPressed) {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall) {
        this.executePass(active, false);
      } else if (dist < 4.0 && (teamCanOneTouch || dist < 2.5)) {
        this.bufferedAction = 'pass';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      } else if (active.tackleTimer <= 0) {
        this.triggerTackleLunge(active);
      }
    }

    // X (Switch): Through Ball / Lob Pass
    if (gp.throughJustPressed) {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackleLunge(active);
      } else if (nearBall) {
        this.executePass(active, true);
      } else if (dist < 4.0) {
        this.bufferedAction = 'through';
        this.bufferedActionTimer = SoccerEngine.INPUT_BUFFER_WINDOW;
      }
    }
  }

  private update(dt: number): void {
    this.popupPool.tick(dt);
    if (this.foulCallCooldown > 0) {
      this.foulCallCooldown = Math.max(0, this.foulCallCooldown - dt);
    }

    this.pollGamepadMatch();

    if (this.mode === 'menu') {
      this.updateMenuShowcase(dt);
      this.syncStadiumGrassFocus();
      this.stadium.update(dt, this.elapsed);
      this.syncBallVisuals();
      this.emitHud(dt);
      return;
    }

    if (this.isFriendMatch) {
      this.updateFriendMatch(dt);
      return;
    }

    if (this.walkoutTimer > 0) {
      this.updateWalkoutCutscene(dt);
      this.syncStadiumGrassFocus();
      this.stadium.update(dt, this.elapsed);
      this.syncBallVisuals();
      this.emitHud(dt);
      return;
    }

    // Instant Goal / VAR Foul Replay playback (with SL 27 logo wipe intro)
    if (this.replayActive) {
      this.updateGoalReplay(dt);
      const effScale = this.replayPaused ? 0 : this.replaySpeed;
      this.updateTurfParticles(dt * effScale);
      this.updateBallTrail(dt * effScale, false);
      this.syncStadiumGrassFocus();
      this.stadium.update(dt * Math.max(0.15, effScale), this.elapsed);
      this.syncBallVisuals();
      this.emitHud(dt);
      return;
    }

    if (this.passAndGoTimer > 0) {
      this.passAndGoTimer = Math.max(0, this.passAndGoTimer - dt);
      if (this.passAndGoTimer <= 0) this.passAndGoRunnerId = null;
    }
    if (this.touchGkRushTimer > 0) {
      this.touchGkRushTimer = Math.max(0, this.touchGkRushTimer - dt);
    }
    if (this.sprintBoostTimer > 0) {
      this.sprintBoostTimer = Math.max(0, this.sprintBoostTimer - dt);
    }
    if (this.sprintBoostCooldown > 0) {
      this.sprintBoostCooldown = Math.max(0, this.sprintBoostCooldown - dt);
    }
    if (this.manualPassTargetTimer > 0) {
      this.manualPassTargetTimer = Math.max(0, this.manualPassTargetTimer - dt);
      if (this.manualPassTargetTimer <= 0) this.manualPassTargetId = null;
    }

    // Charge shot meter (controlled FC Mobile ramp + auto-release on full bar)
    if (this.chargingKind !== 'none') {
      this.chargeLevel = Math.min(1, this.chargeLevel + dt * 1.80);
      if (this.chargeLevel >= 1) {
        if (this.isSkillBallLocked()) {
          this.fireKeyboardSetPieceShot(this.chargingKind === 'finesse');
        } else {
          this.releaseShot(this.getActiveUserPlayer(), this.chargingKind);
        }
      }
    }

    // Goal celebration state (captures final net bulge frames, then launches Instant Replay)
    if (this.goalCelebrationTimer > 0) {
      let celDt = dt;
      if (this.goalImpactSlowMoTimer > 0) {
        this.goalImpactSlowMoTimer = Math.max(0, this.goalImpactSlowMoTimer - dt);
        celDt = dt * 0.45;
      }
      this.goalCelebrationTimer -= celDt;
      this.updateCelebration(celDt);
      this.physics.step(celDt, this.goalkeepers, this.getPhysicsCallbacks());
      this.updateGoalkeepers(celDt);
      this.goalkeepers.forEach((gk) => gk.syncVisual(1, celDt));
      if (this.replayTailFramesLeft > 0) {
        this.replayTailFramesLeft--;
        this.recordReplayFrame(celDt, true);
      }
      this.updateTurfParticles(dt);
      this.updateBallTrail(dt, false);
      this.syncStadiumGrassFocus();
      this.stadium.update(dt, this.elapsed);
      this.syncBallVisuals();
      this.updateCamera(dt);

      if (this.goalCelebrationTimer <= 0) {
        this.startGoalReplay();
      }
      this.emitHud(dt);
      return;
    }

    // VS Attack Mode: live 90s clock, opponent score ticker & instant fade-to-black reset loop
    if (this.mode === 'vs_attack' && !this.fullTime) {
      this.clockSeconds = Math.max(0, this.clockSeconds - dt);
      if (this.vsAttackOppFlashTimer > 0) {
        this.vsAttackOppFlashTimer = Math.max(0, this.vsAttackOppFlashTimer - dt);
      }
      this.vsAttackOppNextScoreAt -= dt;
      if (this.vsAttackOppNextScoreAt <= 0 && this.clockSeconds > 1.2) {
        this.awayScore++;
        this.vsAttackOppFlashTimer = 1.65;
        this.scheduleNextVsAttackOppScore(false);
      }

      if (this.clockSeconds <= 0) {
        this.vsAttackFadeAlpha = 0;
        this.vsAttackPhase = 'idle';
        this.triggerFullTime();
        this.emitHud(dt);
        return;
      }

      if (this.vsAttackPhase === 'pre_fade') {
        this.vsAttackPreFadeTimer -= dt;
        this.physics.step(dt, this.goalkeepers, this.getPhysicsCallbacks());
        this.updateGoalkeepers(dt);
        this.goalkeepers.forEach((gk) => gk.syncVisual(1, dt));
        this.updateTurfParticles(dt);
        this.updateBallTrail(dt, true);
        this.syncStadiumGrassFocus();
        this.stadium.update(dt, this.elapsed);
        this.syncBallVisuals();
        this.updateCamera(dt);
        if (this.vsAttackPreFadeTimer <= 0) {
          this.vsAttackPhase = 'fade_out';
        }
        this.emitHud(dt);
        return;
      }

      if (this.vsAttackPhase === 'fade_out') {
        this.vsAttackFadeAlpha = Math.min(1, this.vsAttackFadeAlpha + dt / 0.16);
        this.stadium.update(dt, this.elapsed);
        if (this.vsAttackFadeAlpha >= 1) {
          this.setupVsAttackScenario(this.vsAttackChanceNumber);
          this.snapCameraImmediate();
          this.vsAttackPhase = 'fade_in';
        }
        this.emitHud(dt);
        return;
      }

      if (this.vsAttackPhase === 'fade_in') {
        this.vsAttackFadeAlpha = Math.max(0, this.vsAttackFadeAlpha - dt / 0.16);
        if (this.vsAttackFadeAlpha <= 0) {
          this.vsAttackPhase = 'playing';
          this.vsAttackOutcomeText = null;
        }
      }
    }

    // Match Clock (pauses briefly while waiting on set pieces or celebration)
    if (this.mode !== 'practice' && this.mode !== 'vs_attack' && !this.fullTime) {
      if (!this.isGoldenGoal && !this.setPiece) {
        this.clockSeconds = Math.max(0, this.clockSeconds - dt);
        if (this.clockSeconds <= 0) {
          if (this.homeScore === this.awayScore) {
            this.isGoldenGoal = true;
            this.showTransientEvent('GOLDEN GOAL OVERTIME', 'gold');
            this.audio.playWhistle('double');
          } else {
            this.triggerFullTime();
          }
        }
      }
    }

    if (!this.fullTime) {
      if (this.setPiece) {
        this.updateSetPiece(dt);
      } else {
        if (this.incomingPassTimer > 0) {
          this.incomingPassTimer = Math.max(0, this.incomingPassTimer - dt);
          if (this.incomingPassTimer <= 0) {
            this.incomingPassReceiverId = null;
            this.incomingPassIsThrough = false;
          } else if (
            this.incomingPassReceiverId &&
            !this.incomingPassIsThrough &&
            !this.physics.shotActive &&
            this.physics.ballPos.y < 0.75
          ) {
            // Very subtle late assist only when ball is already arriving close (no fake heat-seeking curve)
            const recv = this.fieldPlayers.find((p) => p.id === this.incomingPassReceiverId && !p.sentOff);
            if (recv && recv.team === this.physics.lastTouchTeam) {
              const bSpd = Math.hypot(this.physics.ballVel.x, this.physics.ballVel.z);
              const toRx = recv.pos.x - this.physics.ballPos.x;
              const toRz = recv.pos.z - this.physics.ballPos.z;
              const distR = Math.hypot(toRx, toRz);
              if (bSpd > 2.2 && distR > 0.6 && distR < 5.5) {
                const desiredVx = (toRx / distR) * bSpd;
                const desiredVz = (toRz / distR) * bSpd;
                const steer = Math.min(1, dt * 1.1);
                this.physics.ballVel.x = THREE.MathUtils.lerp(this.physics.ballVel.x, desiredVx, steer);
                this.physics.ballVel.z = THREE.MathUtils.lerp(this.physics.ballVel.z, desiredVz, steer);
              }
            }
          }
        }

        // Fixed-timestep simulation decoupled from display refresh rate (capped against spiral-of-death)
        const safeStepDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.05) : 1 / 60;
        this.simAccumulator += safeStepDt;
        let simSteps = 0;
        while (this.simAccumulator >= SoccerEngine.FIXED_SIM_DT && simSteps < 8) {
          this.simAccumulator -= SoccerEngine.FIXED_SIM_DT;
          simSteps++;
          for (let i = 0; i < this.fieldPlayers.length; i++) {
            const fp = this.fieldPlayers[i];
            fp.prevPos.copy(fp.pos);
            fp.prevYaw = fp.yaw;
          }
          for (let i = 0; i < this.goalkeepers.length; i++) {
            this.goalkeepers[i].snapshotPrev();
          }
          this.updatePlayers(SoccerEngine.FIXED_SIM_DT);
          this.updatePendingRainbowFlick(SoccerEngine.FIXED_SIM_DT);
          this.updateGoalkeepers(SoccerEngine.FIXED_SIM_DT);
          this.checkTackleFouls();
        }
        if (simSteps >= 8) {
          this.simAccumulator = 0;
        }
        this.recordReplayFrame(dt);

        const renderAlpha = THREE.MathUtils.clamp(
          this.simAccumulator / SoccerEngine.FIXED_SIM_DT,
          0,
          1,
        );
        this.syncActorsVisual(renderAlpha, dt);

        this.physics.step(dt, this.goalkeepers, this.getPhysicsCallbacks());

        if (this.mode === 'practice') {
          this.updateSkillGames(dt);
        }

        if (this.mode === 'vs_attack' && this.vsAttackPhase === 'playing') {
          this.vsAttackChanceElapsed += dt;
          const awayGk = this.goalkeepers.find((g) => g.side === 'away');
          if (awayGk && (awayGk.state === 'HOLDING' || awayGk.state === 'THROWING')) {
            this.triggerVsAttackReset('SAVED!', 0.14);
          } else if (this.vsAttackSaveGraceTimer > 0) {
            this.vsAttackSaveGraceTimer -= dt;
            if (this.vsAttackSaveGraceTimer <= 0) {
              this.triggerVsAttackReset('SAVED!', 0.08);
            }
          } else if (
            this.physics.lastTouchTeam === 'away' &&
            (this.physics.ballPos.z > -PITCH.HALF_LENGTH + 23.0 ||
              (this.physics.ballVel.z > 5.5 && this.physics.ballPos.z > -PITCH.HALF_LENGTH + 12.0))
          ) {
            this.triggerVsAttackReset('CLEARED!', 0.10);
          } else if (this.vsAttackChanceElapsed > 13.5) {
            this.triggerVsAttackReset('TIME UP', 0.08);
          }
        }
      }
    }

    this.updateTurfParticles(dt);
    this.updateBallTrail(dt, !this.fullTime && !this.setPiece);
    this.syncStadiumGrassFocus();
    this.stadium.update(dt, this.elapsed);
    this.syncBallVisuals();
    this.updateCamera(dt);
    this.emitHud(dt);
  }

  private syncActorsVisual(alpha: number, dt: number): void {
    this.animFrameParity = (this.animFrameParity + 1) & 1;
    const is11 = this.activeTeamSize === 11;
    const bp = this.physics.ballPos;
    const activeId = this.activeUserPlayerId;

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const fp = this.fieldPlayers[i];
      if (fp.sentOff || !fp.rig.joints.root.visible) continue;
      this._interpPos.lerpVectors(fp.prevPos, fp.pos, alpha);
      fp.rig.joints.root.position.copy(this._interpPos);

      let diff = fp.yaw - fp.prevYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      fp.rig.joints.root.rotation.y = fp.prevYaw + diff * alpha;

      // In 11v11, distant off-ball players alternate animation matrix evaluation every 2nd frame
      // while accumulating exact delta time so framerate remains >=30 FPS on all devices
      if (is11 && fp.id !== activeId && fp.pos.distanceToSquared(bp) > 484) {
        fp.animAccumDt = (fp.animAccumDt ?? 0) + dt;
        if ((i & 1) !== this.animFrameParity) continue;
        const stepDt = fp.animAccumDt;
        fp.animAccumDt = 0;
        fp.rig.updateAnimation(stepDt, Math.hypot(fp.vel.x, fp.vel.z), fp.animState);
      } else {
        const extra = fp.animAccumDt ?? 0;
        fp.animAccumDt = 0;
        fp.rig.updateAnimation(dt + extra, Math.hypot(fp.vel.x, fp.vel.z), fp.animState);
      }
    }

    for (let i = 0; i < this.goalkeepers.length; i++) {
      const gk = this.goalkeepers[i];
      if (!gk.rig.joints.root.visible) continue;
      gk.syncVisual(alpha, dt);
    }
  }

  private clearBallTrail(): void {
    this.trailActive.fill(0);
    this.trailHasActive = false;
    this.trailEmitAccum = 0;
    this._tpDummy.scale.setScalar(0);
    this._tpDummy.updateMatrix();
    for (let i = 0; i < SoccerEngine.MAX_TRAIL_PARTICLES; i++) {
      this.ballTrailMesh.setMatrixAt(i, this._tpDummy.matrix);
    }
    this.ballTrailMesh.instanceMatrix.needsUpdate = true;
  }

  private updateBallTrail(dt: number, emit: boolean): void {
    if (this.isSoftwareGl || !this.perfProfile.trailsEnabled) return;
    const isPower = this.ballTrailKind === 'power' && this.physics.shotActive;
    const isFinesse = this.ballTrailKind === 'finesse' && this.physics.shotActive;
    const isDriven = this.ballTrailKind === 'driven' && this.physics.ballVel.lengthSq() > 260;
    const isChip = this.ballTrailKind === 'chip' && this.physics.shotActive;
    // Keep normal ground passes clean & photorealistic (no distracting lime dot trail)
    const shouldEmit = emit && (this.physics.shotActive || isDriven);
    if (shouldEmit) {
      const mat = this.ballTrailMesh.material as THREE.MeshBasicMaterial;
      if (isPower) {
        mat.color.setHex(0xff6a1a);
        mat.opacity = 0.62;
      } else if (isFinesse) {
        mat.color.setHex(0x38bdf8);
        mat.opacity = 0.56;
      } else if (isDriven) {
        mat.color.setHex(0xf8fafc);
        mat.opacity = 0.24;
      } else if (isChip) {
        mat.color.setHex(0xe0f2fe);
        mat.opacity = 0.36;
      } else {
        mat.color.setHex(0xf8fafc);
        mat.opacity = 0.28;
      }

      this.trailEmitAccum += dt;
      const emitStep = isPower ? 0.013 : 0.017;
      while (this.trailEmitAccum >= emitStep) {
        this.trailEmitAccum -= emitStep;
        const idx = this.trailCursor;
        this.trailCursor = (this.trailCursor + 1) % SoccerEngine.MAX_TRAIL_PARTICLES;
        const i3 = idx * 3;
        this.trailActive[idx] = 1;
        this.trailPos[i3] = this.physics.visualBallPos.x;
        this.trailPos[i3 + 1] = this.physics.visualBallPos.y;
        this.trailPos[i3 + 2] = this.physics.visualBallPos.z;
        const maxL = isPower ? 0.34 : isFinesse ? 0.31 : isDriven ? 0.24 : this.physics.shotActive ? 0.28 : 0.18;
        this.trailLife[idx] = maxL;
        this.trailMaxLife[idx] = maxL;
        this.trailScale[idx] = isPower
          ? 1.28
          : isFinesse || Math.abs(this.physics.ballSpin.y) > 8
          ? 1.15
          : isDriven
          ? 1.0
          : this.physics.shotActive
          ? 0.92
          : 0.64;
        this.trailHasActive = true;
      }
    }

    if (!this.trailHasActive) return;
    let anyActive = false;
    for (let i = 0; i < SoccerEngine.MAX_TRAIL_PARTICLES; i++) {
      if (!this.trailActive[i]) continue;
      this.trailLife[i] -= dt;
      if (this.trailLife[i] <= 0) {
        this.trailActive[i] = 0;
        this._tpDummy.scale.setScalar(0);
        this._tpDummy.updateMatrix();
        this.ballTrailMesh.setMatrixAt(i, this._tpDummy.matrix);
        continue;
      }
      anyActive = true;
      const i3 = i * 3;
      const t = this.trailLife[i] / this.trailMaxLife[i];
      this._tpDummy.position.set(this.trailPos[i3], this.trailPos[i3 + 1], this.trailPos[i3 + 2]);
      this._tpDummy.rotation.set(0, 0, 0);
      this._tpDummy.scale.setScalar(this.trailScale[i] * t);
      this._tpDummy.updateMatrix();
      this.ballTrailMesh.setMatrixAt(i, this._tpDummy.matrix);
    }
    this.ballTrailMesh.instanceMatrix.needsUpdate = true;
    this.trailHasActive = anyActive;
  }

  private rebalanceFormationAfterRedCard(team: TeamSide): void {
    const active = this.fieldPlayers.filter((p) => p.team === team && !p.sentOff);
    if (active.length === 2) {
      active[0].laneX = -7.5;
      active[1].laneX = 7.5;
    } else if (active.length === 1) {
      active[0].laneX = 0;
    }
  }

  private checkTackleFouls(): void {
    if (
      this.foulCallCooldown > 0 ||
      this.mode === 'practice' ||
      this.mode === 'menu' ||
      this.mode === 'vs_attack' ||
      this.fullTime ||
      this.setPiece ||
      this.replayActive ||
      this.goalCelebrationTimer > 0
    ) {
      return;
    }

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const tackler = this.fieldPlayers[i];
      if (
        tackler.sentOff ||
        !tackler.rig.joints.root.visible ||
        tackler.tackleTimer <= 0.10 ||
        tackler.tackleWonBallTimer > 0
      ) {
        continue;
      }

      for (let j = 0; j < this.fieldPlayers.length; j++) {
        const victim = this.fieldPlayers[j];
        if (victim.team === tackler.team || victim.sentOff || !victim.rig.joints.root.visible) {
          continue;
        }

        const victimGoalZ = victim.team === 'home' ? -this.activePitch.HALF_LENGTH : this.activePitch.HALF_LENGTH;
        let defendersAheadCount = 0;
        for (let k = 0; k < this.fieldPlayers.length; k++) {
          const d = this.fieldPlayers[k];
          if (d.team === tackler.team && d.id !== tackler.id && !d.sentOff && d.rig.joints.root.visible) {
            if (Math.abs(victimGoalZ - d.pos.z) < Math.abs(victimGoalZ - victim.pos.z)) {
              defendersAheadCount++;
            }
          }
        }

        const decision = this.referee.evaluateTackleCollision({
          tacklerId: tackler.id,
          tacklerTeam: tackler.team,
          tacklerPos: tackler.pos,
          tacklerVel: tackler.vel,
          tacklerYaw: tackler.yaw,
          victimId: victim.id,
          victimTeam: victim.team,
          victimPos: victim.pos,
          victimYaw: victim.yaw,
          ballPos: this.physics.ballPos,
          ballLastTouchTeam: this.physics.lastTouchTeam,
          defendersAheadCount,
        });

        if (!decision) continue;

        this.foulCallCooldown = 1.9;
        tackler.tackleTimer = 0;
        tackler.vel.set(0, 0, 0);
        victim.vel.set(0, 0, 0);
        this.chargingKind = 'none';
        this.chargeLevel = 0;
        this.bufferedAction = 'none';
        this.bufferedActionTimer = 0;
        this.physics.resetBall(decision.spotX, PITCH.BALL_RADIUS, decision.spotZ);

        const tacklerProf = this.getProfile(tackler.id);
        const tacklerName = tacklerProf.name.toUpperCase();

        if (decision.sentOff) {
          tackler.sentOff = true;
          tackler.rig.joints.root.visible = false;
          tackler.rig.setActiveIndicator(false);
          if (tackler.id === this.activeUserPlayerId) {
            const fallback = this.fieldPlayers.find((p) => p.team === 'home' && !p.sentOff);
            if (fallback) {
              this.activeUserPlayerId = fallback.id;
              this.fieldPlayers.forEach((p) =>
                p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId),
              );
            }
          }
          this.rebalanceFormationAfterRedCard(tackler.team);
        }

        if (decision.card !== 'none') {
          this.audio.playCardWhistle(decision.card === 'red' || decision.card === 'second_yellow_red');
        } else {
          this.audio.playWhistle('short');
        }
        this.gamepad.rumble(0.65, 0.55, 220);

        if (decision.card === 'red') {
          this.showTransientEvent(
            `RED CARD! ${tacklerProf.shirtName} SENT OFF${decision.inPenaltyBox ? ' · PENALTY!' : ''}`,
            'red',
            3.2,
          );
        } else if (decision.card === 'second_yellow_red') {
          this.showTransientEvent(
            `2ND YELLOW → RED! ${tacklerProf.shirtName} OFF`,
            'red',
            3.2,
          );
        } else if (decision.card === 'yellow') {
          this.showTransientEvent(
            `YELLOW CARD · ${tacklerProf.shirtName}${decision.inPenaltyBox ? ' · PENALTY!' : ''}`,
            'yellow',
            2.8,
          );
        } else if (decision.restartKind === 'penalty') {
          this.showTransientEvent('PENALTY KICK AWARDED!', 'gold', 2.8);
        } else {
          this.showTransientEvent('FOUL · FREE KICK', 'neutral', 2.2);
        }

        if (decision.card !== 'none' || decision.restartKind === 'penalty') {
          this.startFoulReplay(decision, tacklerName);
        } else {
          this.startSetPiece('free_kick', decision.awardingTeam, decision.spotX, decision.spotZ);
        }
        return;
      }
    }
  }

  private startSetPiece(kind: SetPieceKind, team: TeamSide, spotX: number, spotZ: number): void {
    if (this.mode === 'practice' || this.fullTime || this.replayActive || this.goalCelebrationTimer > 0 || this.setPiece) {
      return;
    }
    this.chargingKind = 'none';
    this.chargeLevel = 0;
    this.bufferedAction = 'none';
    this.bufferedActionTimer = 0;
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.activeSkillCarry = null;

    const isGoalKick = kind === 'goal_kick';
    const gkTaker = isGoalKick ? this.goalkeepers.find((g) => g.side === team) : undefined;

    // Pick closest active outfield player on awarded team as set-piece taker (except Goal Kick -> GK)
    const teamPlayers = this.fieldPlayers.filter((p) => p.team === team && !p.sentOff);
    teamPlayers.sort(
      (a, b) =>
        Math.hypot(a.pos.x - spotX, a.pos.z - spotZ) -
        Math.hypot(b.pos.x - spotX, b.pos.z - spotZ),
    );
    const outfieldTaker = !gkTaker ? teamPlayers[0] : undefined;
    if (!gkTaker && !outfieldTaker) return;
    const takerId = gkTaker ? `gk_${gkTaker.side}` : outfieldTaker!.id;

    if (team === 'home') {
      const focusOutfield = outfieldTaker ?? teamPlayers[0];
      if (focusOutfield) {
        this.activeUserPlayerId = focusOutfield.id;
      }
      this.fieldPlayers.forEach((p) =>
        p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId),
      );
    }

    const pitch = this.activePitch;
    const ballY = kind === 'throw_in' ? 1.55 : pitch.BALL_RADIUS;
    this.physics.resetBall(spotX, ballY, spotZ);
    this.physics.lastTouchPlayerId = takerId;
    this.physics.lastTouchTeam = team;

    const targetGoalZ = team === 'home' ? -pitch.HALF_LENGTH : pitch.HALF_LENGTH;
    const inwardX =
      kind === 'throw_in'
        ? -Math.sign(spotX)
        : kind === 'penalty' || kind === 'free_kick'
        ? -spotX * 0.6
        : -spotX;
    const inwardZ =
      kind === 'throw_in'
        ? team === 'home'
          ? -0.35
          : 0.35
        : kind === 'corner'
        ? -spotZ
        : kind === 'penalty'
        ? targetGoalZ - spotZ
        : team === 'home'
        ? -1
        : 1;
    const baseYaw = Math.atan2(inwardX, inwardZ);

    if (outfieldTaker) {
      outfieldTaker.vel.set(0, 0, 0);
      outfieldTaker.tackleTimer = 0;
      outfieldTaker.kickCooldown = 0;
      outfieldTaker.rig.joints.root.visible = true;
      if (kind === 'throw_in') {
        outfieldTaker.pos.set(spotX + Math.sign(spotX) * 0.45, 0, spotZ);
      } else if (kind === 'corner') {
        outfieldTaker.pos.set(spotX + Math.sign(spotX) * 0.45, 0, spotZ + Math.sign(spotZ) * 0.45);
      } else if (kind === 'penalty') {
        outfieldTaker.pos.set(spotX, 0, spotZ + (team === 'home' ? 1.35 : -1.35));
      } else {
        outfieldTaker.pos.set(spotX, 0, spotZ + (team === 'home' ? 0.85 : -0.85));
      }
      outfieldTaker.yaw = baseYaw;
      outfieldTaker.prevPos.copy(outfieldTaker.pos);
      outfieldTaker.prevYaw = outfieldTaker.yaw;
      outfieldTaker.rig.joints.root.position.copy(outfieldTaker.pos);
      outfieldTaker.rig.joints.root.rotation.y = outfieldTaker.yaw;
    }

    // Position teammates & defenders according to set-piece rules
    let mateIdx = 0;
    let penOtherIdx = 0;
    const penBoxEdgeZ =
      team === 'home'
        ? -pitch.HALF_LENGTH + pitch.PENALTY_AREA_DEPTH + 2.6
        : pitch.HALF_LENGTH - pitch.PENALTY_AREA_DEPTH - 2.6;
    const penLaneSpots = [-14.0, -9.5, -5.0, 5.0, 9.5, 14.0, -18.0, 18.0, 0];

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.sentOff) {
        p.rig.joints.root.visible = false;
        continue;
      }
      if (!p.rig.joints.root.visible || (outfieldTaker && p.id === outfieldTaker.id)) continue;
      p.vel.set(0, 0, 0);
      p.tackleTimer = 0;
      p.kickCooldown = 0;

      if (kind === 'penalty') {
        const backRow = Math.floor(penOtherIdx / penLaneSpots.length) * (team === 'home' ? 5.5 : -5.5);
        p.pos.set(penLaneSpots[penOtherIdx % penLaneSpots.length], 0, penBoxEdgeZ + backRow);
        p.yaw = Math.atan2(spotX - p.pos.x, spotZ - p.pos.z);
        penOtherIdx++;
      } else if (p.team === team) {
        if (this.activeTeamSize === 11 && mateIdx >= 3 && p.formationSlot) {
          const teamSign = p.team === 'home' ? 1 : -1;
          const anchorX = (p.team === 'home' ? 1 : -1) * p.formationSlot.anchorXFrac * pitch.HALF_WIDTH;
          const anchorZ = THREE.MathUtils.clamp(
            teamSign * p.formationSlot.anchorZFrac * pitch.HALF_LENGTH + (spotZ - teamSign * 14) * 0.35,
            -pitch.HALF_LENGTH + 6.5,
            pitch.HALF_LENGTH - 6.5,
          );
          p.pos.set(THREE.MathUtils.clamp(anchorX, -pitch.HALF_WIDTH + 2, pitch.HALF_WIDTH - 2), 0, anchorZ);
        } else if (kind === 'corner') {
          const attackZ = spotZ < 0 ? -pitch.HALF_LENGTH + 6.2 : pitch.HALF_LENGTH - 6.2;
          const cornerOffsets = [-2.4, 2.6, 0.2];
          const offsetX = cornerOffsets[mateIdx % cornerOffsets.length];
          p.pos.set(offsetX, 0, attackZ + (mateIdx === 0 ? 0 : spotZ < 0 ? 2.2 + mateIdx * 1.4 : -2.2 - mateIdx * 1.4));
        } else if (kind === 'throw_in') {
          const sideSign = spotX >= 0 ? -1 : 1;
          const fwdZ = team === 'home' ? -4.5 : 4.5;
          p.pos.set(
            THREE.MathUtils.clamp(spotX + sideSign * (5.2 + (mateIdx % 3) * 5.0), -pitch.HALF_WIDTH + 2, pitch.HALF_WIDTH - 2),
            0,
            THREE.MathUtils.clamp(spotZ + (mateIdx === 0 ? fwdZ : -fwdZ * 0.6), -pitch.HALF_LENGTH + 4, pitch.HALF_LENGTH - 4),
          );
        } else if (kind === 'free_kick') {
          const fwdZ = THREE.MathUtils.clamp(
            spotZ + (team === 'home' ? -11.5 : 11.5),
            -pitch.HALF_LENGTH + 5.5,
            pitch.HALF_LENGTH - 5.5,
          );
          const fkOffsets = [-9.0, 9.0, -3.5];
          p.pos.set(fkOffsets[mateIdx % fkOffsets.length], 0, fwdZ);
        } else {
          // Goal kick: send all outfield teammates upfield into receiving lanes
          const fwdZ = THREE.MathUtils.clamp(
            spotZ + (team === 'home' ? -15.5 - Math.floor(mateIdx / 3) * 6.0 : 15.5 + Math.floor(mateIdx / 3) * 6.0),
            -pitch.HALF_LENGTH + 8,
            pitch.HALF_LENGTH - 8,
          );
          const gkOffsets = [-11.0, 11.0, 0];
          p.pos.set(gkOffsets[mateIdx % gkOffsets.length], 0, fwdZ);
        }
        p.yaw = Math.atan2(spotX - p.pos.x, spotZ - p.pos.z);
        mateIdx++;
      } else {
        const minWallDist = kind === 'free_kick' ? 8.2 : isGoalKick ? 11.5 : 5.8;
        const dx = p.pos.x - spotX;
        const dz = p.pos.z - spotZ;
        const d = Math.hypot(dx, dz);
        if (d < minWallDist) {
          const pushX = d > 0.05 ? dx / d : -Math.sign(spotX || 1);
          const pushZ = d > 0.05 ? dz / d : team === 'home' ? -1 : 1;
          p.pos.x = THREE.MathUtils.clamp(spotX + pushX * minWallDist, -pitch.HALF_WIDTH + 1.5, pitch.HALF_WIDTH - 1.5);
          p.pos.z = THREE.MathUtils.clamp(spotZ + pushZ * minWallDist, -pitch.HALF_LENGTH + 2.5, pitch.HALF_LENGTH - 2.5);
        }
        p.yaw = Math.atan2(spotX - p.pos.x, spotZ - p.pos.z);
      }
      p.prevPos.copy(p.pos);
      p.prevYaw = p.yaw;
      p.rig.joints.root.position.copy(p.pos);
      p.rig.joints.root.rotation.y = p.yaw;
    }

    // Reset keepers; on Penalty place defending GK on goal line; on Goal Kick place kicking GK behind the ball
    this.goalkeepers.forEach((gk) => {
      gk.reset();
      if (gkTaker && gk.side === gkTaker.side) {
        gk.pos.set(spotX, 0, spotZ + (team === 'home' ? 0.95 : -0.95));
        gk.prevPos.copy(gk.pos);
        gk.facingYaw = baseYaw;
        gk.prevFacingYaw = baseYaw;
        gk.rig.joints.root.position.copy(gk.pos);
        gk.rig.joints.root.rotation.y = baseYaw;
      } else if (kind === 'penalty' && gk.side !== team) {
        const lineZ = gk.side === 'away' ? -pitch.HALF_LENGTH + 0.35 : pitch.HALF_LENGTH - 0.35;
        gk.pos.set(0, 0, lineZ);
        gk.prevPos.copy(gk.pos);
        gk.facingYaw = gk.side === 'away' ? 0 : Math.PI;
        gk.prevFacingYaw = gk.facingYaw;
        gk.rig.joints.root.position.copy(gk.pos);
        gk.rig.joints.root.rotation.y = gk.facingYaw;
      }
    });

    this.setPiece = {
      kind,
      team,
      takerId,
      spotX,
      spotZ,
      aiTimer: team === 'away' ? 0.92 : 6.5,
      elapsed: 0,
    };

    this.audio.playWhistle('short');
    this.commentary.announceSetPiece(kind);
    const kindLabel =
      kind === 'penalty'
        ? 'PENALTY KICK'
        : kind === 'free_kick'
        ? 'FREE KICK'
        : kind === 'corner'
        ? 'CORNER KICK'
        : kind === 'throw_in'
        ? 'THROW-IN'
        : 'GOAL KICK';
    const sideLabel = team === 'home' ? 'LEGENDS XI' : 'WORLD XI';
    this.showTransientEvent(
      team === 'home'
        ? kind === 'penalty'
          ? 'PENALTY · AIM & PRESS SHOOT!'
          : `${kindLabel} · PRESS PASS OR SHOOT`
        : `${kindLabel} · ${sideLabel}`,
      kind === 'penalty' ? 'gold' : 'neutral',
    );
  }

  private updateSetPiece(dt: number): void {
    const sp = this.setPiece;
    if (!sp) return;
    sp.elapsed += dt;
    sp.aiTimer -= dt;

    const isGkTaker = sp.takerId.startsWith('gk_');
    const gkTaker = isGkTaker
      ? this.goalkeepers.find((g) => `gk_${g.side}` === sp.takerId)
      : undefined;
    const outfieldTaker = !isGkTaker
      ? this.fieldPlayers.find((p) => p.id === sp.takerId && !p.sentOff)
      : undefined;
    if (!gkTaker && !outfieldTaker) {
      this.setPiece = null;
      return;
    }

    // Allow user to steer restart aim gently left/right
    if (sp.team === 'home') {
      const input = this.getInputMoveDir();
      if (Math.hypot(input.x, input.y) > 0.14) {
        const aimYaw = Math.atan2(input.x, input.y);
        if (gkTaker) {
          gkTaker.facingYaw = this.dampAngle(gkTaker.facingYaw, aimYaw, 10, dt);
        } else if (outfieldTaker) {
          outfieldTaker.yaw = this.dampAngle(outfieldTaker.yaw, aimYaw, 10, dt);
        }
      }
    }

    const ballY = sp.kind === 'throw_in' ? 1.55 : PITCH.BALL_RADIUS;
    this.physics.ballPos.set(sp.spotX, ballY, sp.spotZ);
    this.physics.visualBallPos.set(sp.spotX, ballY, sp.spotZ);
    this.physics.ballVel.set(0, 0, 0);

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.sentOff || !p.rig.joints.root.visible) continue;
      p.prevPos.copy(p.pos);
      p.prevYaw = p.yaw;
      p.rig.joints.root.position.copy(p.pos);
      p.rig.joints.root.rotation.y = p.yaw;
      const anim: PlayerAnimState =
        p.id === sp.takerId && sp.kind === 'throw_in' ? 'gk_catch' : 'idle';
      p.rig.updateAnimation(dt, 0, anim);
    }
    this.goalkeepers.forEach((gk) => {
      gk.snapshotPrev();
      if (gkTaker && gk === gkTaker) {
        gk.rig.joints.root.position.copy(gk.pos);
        gk.rig.joints.root.rotation.y = gk.facingYaw;
        gk.rig.updateAnimation(dt, 0, 'idle');
      } else {
        gk.syncVisual(1, dt);
      }
    });

    if (sp.aiTimer <= 0) {
      this.executeSetPieceRestart(
        sp.kind === 'corner' || sp.kind === 'penalty' ? 'whip' : 'pass',
      );
    }
  }

  private executeSetPieceRestart(mode: 'pass' | 'through' | 'whip'): void {
    const sp = this.setPiece;
    if (!sp) return;
    this.setPiece = null;

    const isGkTaker = sp.takerId.startsWith('gk_');
    const gkTaker = isGkTaker
      ? this.goalkeepers.find((g) => `gk_${g.side}` === sp.takerId)
      : undefined;
    const outfieldTaker = !isGkTaker
      ? this.fieldPlayers.find((p) => p.id === sp.takerId && !p.sentOff)
      : undefined;
    if (!gkTaker && !outfieldTaker) return;

    const targetGoalZ = sp.team === 'home' ? -this.activePitch.HALF_LENGTH : this.activePitch.HALF_LENGTH;
    const distToGoal = Math.hypot(-sp.spotX, targetGoalZ - sp.spotZ);

    // Direct shot on goal for Penalties & attacking-third Whipped Free Kicks
    if (outfieldTaker && (sp.kind === 'penalty' || (sp.kind === 'free_kick' && mode === 'whip' && distToGoal < 30))) {
      const input = sp.team === 'home' ? this.getInputMoveDir() : null;
      const aimX =
        input && Math.abs(input.x) > 0.12
          ? THREE.MathUtils.clamp(input.x * this.activePitch.GOAL_HALF_WIDTH * 0.85, -this.activePitch.GOAL_HALF_WIDTH + 0.4, this.activePitch.GOAL_HALF_WIDTH - 0.4)
          : (sp.spotX >= 0 ? -1 : 1) * this.activePitch.GOAL_HALF_WIDTH * 0.68;
      const aimY = sp.kind === 'penalty' ? (mode === 'whip' ? 1.45 : 0.72) : 1.75;
      const shotDir = this._v1.set(aimX - sp.spotX, aimY - this.activePitch.BALL_RADIUS, targetGoalZ - sp.spotZ);
      const dGoal = Math.max(4.0, shotDir.length());
      shotDir.normalize();

      outfieldTaker.yaw = Math.atan2(shotDir.x, shotDir.z);
      outfieldTaker.prevYaw = outfieldTaker.yaw;
      outfieldTaker.rig.joints.root.rotation.y = outfieldTaker.yaw;
      outfieldTaker.kickCooldown = 0.45;
      outfieldTaker.rig.triggerKick(true);

      const speed = sp.kind === 'penalty' ? (mode === 'whip' ? 28.0 : 24.5) : 25.0;
      const vel = shotDir.multiplyScalar(speed);
      vel.y += 0.5 * this.activePitch.GRAVITY * (dGoal / speed) * 0.72;
      const curlSign = sp.spotX >= 0 ? -1 : 1;
      const spin = this._shotSpin.set(vel.z * 0.2, sp.kind === 'free_kick' ? curlSign * 14.5 : curlSign * 3.5, -vel.x * 0.2);

      this.physics.ballPos.set(sp.spotX, this.activePitch.BALL_RADIUS, sp.spotZ);
      this.physics.kickBall(vel, spin, outfieldTaker.id, sp.team, true);
      this.audio.playKick(0.85);
      if (sp.team === 'home') {
        this.stats.homeShots++;
        this.stats.homeOnTarget++;
      } else {
        this.stats.awayShots++;
        this.stats.awayOnTarget++;
      }
      return;
    }

    const takerPos = gkTaker ? gkTaker.pos : outfieldTaker!.pos;
    const takerYaw = gkTaker ? gkTaker.facingYaw : outfieldTaker!.yaw;
    const mates = this.fieldPlayers.filter(
      (p) => p.team === sp.team && (!outfieldTaker || p.id !== outfieldTaker.id) && !p.sentOff && p.rig.joints.root.visible,
    );
    const fwdX = Math.sin(takerYaw);
    const fwdZ = Math.cos(takerYaw);

    // Choose best aimed teammate
    let targetMate = mates[0] || null;
    let bestScore = -999;
    for (const m of mates) {
      const toM = this._v2.subVectors(m.pos, takerPos);
      const d = Math.max(0.5, toM.length());
      toM.divideScalar(d);
      const score = fwdX * toM.x + fwdZ * toM.z - d * 0.02;
      if (score > bestScore) {
        bestScore = score;
        targetMate = m;
      }
    }

    const targetPos = this._v3.set(
      sp.spotX + fwdX * 10,
      0,
      sp.spotZ + fwdZ * 10,
    );
    if (targetMate) {
      targetPos.copy(targetMate.pos);
    }

    const dir = targetPos.sub(this.physics.ballPos);
    dir.y = 0;
    const dist = Math.max(2.5, dir.length());
    dir.normalize();

    const restartYaw = Math.atan2(dir.x, dir.z);
    if (gkTaker) {
      gkTaker.facingYaw = restartYaw;
      gkTaker.prevFacingYaw = restartYaw;
      gkTaker.rig.joints.root.rotation.y = restartYaw;
      gkTaker.saveCooldown = 0.45;
    } else if (outfieldTaker) {
      outfieldTaker.yaw = restartYaw;
      outfieldTaker.prevYaw = restartYaw;
      outfieldTaker.rig.joints.root.rotation.y = restartYaw;
      outfieldTaker.kickCooldown = 0.45;
    }

    let speed = THREE.MathUtils.clamp(dist * 0.95, 9.5, 16.5);
    let vy = 1.6;
    const spin = this._shotSpin.set(0, 0, 0);

    if (sp.kind === 'throw_in' && outfieldTaker) {
      outfieldTaker.rig.triggerThrow();
      speed = THREE.MathUtils.clamp(dist * 0.92, 8.8, 13.5);
      vy = 3.5;
      this.physics.ballPos.set(sp.spotX, 1.65, sp.spotZ);
      this.audio.playKick(0.28);
    } else if (sp.kind === 'corner' && outfieldTaker) {
      outfieldTaker.rig.triggerKick(mode === 'whip');
      speed = mode === 'whip' ? 15.8 : 13.8;
      vy = mode === 'through' || mode === 'whip' ? 5.6 : 3.2;
      const curlSign = sp.spotX >= 0 ? -1 : 1;
      spin.set(dir.z * 2.5, curlSign * 11.5, -dir.x * 2.5);
      this.physics.ballPos.set(sp.spotX, PITCH.BALL_RADIUS, sp.spotZ);
      this.audio.playKick(0.68);
    } else if (sp.kind === 'free_kick' && outfieldTaker) {
      outfieldTaker.rig.triggerKick(false);
      speed = THREE.MathUtils.clamp(Math.sqrt(42 + 12.2 * dist), 11.5, 22.0);
      vy = mode === 'through' ? 3.2 : 0.4;
      this.physics.ballPos.set(sp.spotX, PITCH.BALL_RADIUS, sp.spotZ);
      this.audio.playKick(0.45);
    } else {
      // Goal kick taken by the Goalkeeper
      if (gkTaker) {
        gkTaker.rig.triggerKick(mode === 'whip' || mode === 'through');
      } else {
        outfieldTaker?.rig.triggerKick(false);
      }
      speed = THREE.MathUtils.clamp(dist * (mode === 'whip' ? 0.95 : 0.85), 14.0, 22.0);
      vy = mode === 'whip' || mode === 'through' ? 5.8 : 4.5;
      this.physics.ballPos.set(sp.spotX, PITCH.BALL_RADIUS, sp.spotZ);
      this.audio.playKick(0.66);
    }

    const vel = dir.multiplyScalar(speed);
    vel.y = vy;
    this.physics.kickBall(vel, spin, sp.takerId, sp.team, false);

    if (sp.team === 'home' && targetMate) {
      this.activeUserPlayerId = targetMate.id;
      this.fieldPlayers.forEach((p) =>
        p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId),
      );
    }
  }

  private findRigByActorId(id: string): PlayerRig | undefined {
    if (id.startsWith('gk_')) {
      for (let i = 0; i < this.goalkeepers.length; i++) {
        if (`gk_${this.goalkeepers[i].side}` === id) return this.goalkeepers[i].rig;
      }
      return undefined;
    }
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      if (this.fieldPlayers[i].id === id) return this.fieldPlayers[i].rig;
    }
    return undefined;
  }

  private recordReplayFrame(dt: number, forceImmediate = false): void {
    this.replayBuffer.stepCapture(
      dt,
      (frame: ReplaySnapshot) => {
        let actorIdx = 0;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const fp = this.fieldPlayers[i];
          if (actorIdx >= frame.actors.length) break;
          const sample = frame.actors[actorIdx++];
          sample.id = fp.id;
          sample.x = fp.pos.x;
          sample.y = fp.pos.y;
          sample.z = fp.pos.z;
          sample.vx = fp.vel.x;
          sample.vz = fp.vel.z;
          sample.yaw = fp.yaw;
          sample.speed = Math.hypot(fp.vel.x, fp.vel.z);
          sample.anim = fp.animState;
          sample.visible = fp.rig.joints.root.visible && !fp.sentOff;
          sample.oneShotSeq = fp.rig.oneShotSeq;
          sample.oneShotKind = fp.rig.lastOneShotKind;
        }

        for (let i = 0; i < this.goalkeepers.length; i++) {
          const gk = this.goalkeepers[i];
          if (actorIdx >= frame.actors.length) break;
          const sample = frame.actors[actorIdx++];
          sample.id = `gk_${gk.side}`;
          sample.x = gk.pos.x;
          sample.y = gk.pos.y;
          sample.z = gk.pos.z;
          sample.vx = gk.vel.x;
          sample.vz = gk.vel.z;
          sample.yaw = gk.facingYaw;
          sample.speed = Math.hypot(gk.vel.x, gk.vel.z);
          sample.anim = gk.rig.animState;
          sample.visible = gk.rig.joints.root.visible;
          sample.oneShotSeq = gk.rig.oneShotSeq;
          sample.oneShotKind = gk.rig.lastOneShotKind;
        }

        frame.actorCount = actorIdx;
        frame.ballX = this.physics.ballPos.x;
        frame.ballY = this.physics.ballPos.y;
        frame.ballZ = this.physics.ballPos.z;
        frame.ballVx = this.physics.ballVel.x;
        frame.ballVy = this.physics.ballVel.y;
        frame.ballVz = this.physics.ballVel.z;
        frame.ballQx = this.physics.ballQuat.x;
        frame.ballQy = this.physics.ballQuat.y;
        frame.ballQz = this.physics.ballQuat.z;
        frame.ballQw = this.physics.ballQuat.w;
      },
      forceImmediate,
    );
  }

  private startGoalReplay(): void {
    const f0 = this.replayBuffer.freezeWindow(7.2);
    if (!f0 || this.replayBuffer.playbackDuration < 0.25) {
      this.finishGoalReplay();
      return;
    }

    this.replayTriggerKind = 'goal';
    this.replayCardEvent = null;
    this.pendingFoulRestart = null;
    this.replayTotalDuration = this.replayBuffer.playbackDuration;
    this.replayActive = true;
    this.replayIntroTimer = SoccerEngine.REPLAY_INTRO_DURATION;
    this.replayPaused = false;
    this.replaySpeed = 0.5;
    this.replayManualSpeedOverride = false;
    this.replayAngleMode = 'auto';
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.replayTimeCursor = 0;
    this.replayAngleCutApplied = false;
    this.replayLastAutoCut = -1;
    this.replayLastNetIdx = -1;
    this.replayLastOneShotSeq.clear();
    this.replayHeadline = `${this.replayScorerName} · ${this.replayShotKmh} KM/H`;
    this.replaySubline = this.replayScoringTeam === 'home' ? `${this.homeTeamShort} GOAL` : `${this.awayTeamShort} GOAL`;

    for (let i = 0; i < f0.actorCount; i++) {
      this.replayLastOneShotSeq.set(f0.actors[i].id, f0.actors[i].oneShotSeq);
    }
    this.fieldPlayers.forEach((fp) => {
      fp.rig.resetPoseForReplay();
      fp.rig.setActiveIndicator(false);
    });
    this.goalkeepers.forEach((gk) => gk.rig.resetPoseForReplay());

    const defDir = this.replayScoringTeam === 'home' ? 1 : -1;
    this.camera.position.set(
      THREE.MathUtils.clamp(f0.ballX * 0.7 + 4.4, -22, 22),
      2.2,
      THREE.MathUtils.clamp(f0.ballZ + defDir * 7.4, -this.activePitch.HALF_LENGTH - 4, this.activePitch.HALF_LENGTH + 4),
    );
    this.camLookCurrent.set(f0.ballX, Math.max(0.5, f0.ballY), f0.ballZ);
    if (Math.abs(this.camera.fov - 42) > 0.02) {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.camLookCurrent);
  }

  private startFoulReplay(decision: FoulDecision, tacklerName: string): void {
    this.pendingFoulRestart = {
      kind: decision.restartKind,
      team: decision.awardingTeam,
      spotX: decision.spotX,
      spotZ: decision.spotZ,
    };

    const f0 = this.replayBuffer.freezeWindow(4.6);
    if (!f0 || this.replayBuffer.playbackDuration < 0.25) {
      this.finishGoalReplay();
      return;
    }

    this.replayTriggerKind = 'foul';
    this.replayTotalDuration = this.replayBuffer.playbackDuration;
    this.replayActive = true;
    this.replayIntroTimer = SoccerEngine.REPLAY_INTRO_DURATION;
    this.replayPaused = false;
    this.replaySpeed = 0.5;
    this.replayManualSpeedOverride = false;
    this.replayAngleMode = 'auto';
    this.pendingRainbowPlayerId = null;
    this.pendingRainbowTimer = 0;
    this.replayTimeCursor = 0;
    this.replayAngleCutApplied = false;
    this.replayLastAutoCut = -1;
    this.replayLastNetIdx = -1;
    this.replayLastOneShotSeq.clear();
    this.replayScorerName = tacklerName;
    this.replayShotKmh = Math.round(decision.impactSpeed * 3.6);
    this.replayScoringTeam = decision.awardingTeam;

    if (decision.card !== 'none') {
      this.replayCardEvent = {
        card: decision.card,
        playerName: tacklerName,
        team: decision.awardingTeam === 'home' ? 'away' : 'home',
        penaltyKick: decision.restartKind === 'penalty',
      };
    } else {
      this.replayCardEvent = null;
    }

    this.replayHeadline =
      decision.card === 'red'
        ? `DIRECT RED CARD · ${tacklerName}`
        : decision.card === 'second_yellow_red'
        ? `2ND YELLOW → RED · ${tacklerName}`
        : decision.card === 'yellow'
        ? `YELLOW CARD · ${tacklerName}`
        : `PENALTY FOUL · ${tacklerName}`;
    this.replaySubline = decision.inPenaltyBox ? 'PENALTY BOX INCIDENT' : 'VAR TACKLE REVIEW';

    for (let i = 0; i < f0.actorCount; i++) {
      this.replayLastOneShotSeq.set(f0.actors[i].id, f0.actors[i].oneShotSeq);
    }
    this.fieldPlayers.forEach((fp) => {
      fp.rig.resetPoseForReplay();
      fp.rig.setActiveIndicator(false);
    });
    this.goalkeepers.forEach((gk) => gk.rig.resetPoseForReplay());

    this.camera.position.set(
      THREE.MathUtils.clamp(decision.spotX + 4.8, -24, 24),
      2.3,
      THREE.MathUtils.clamp(decision.spotZ + 5.6, -this.activePitch.HALF_LENGTH - 3, this.activePitch.HALF_LENGTH + 3),
    );
    this.camLookCurrent.set(decision.spotX, 0.85, decision.spotZ);
    if (Math.abs(this.camera.fov - 36) > 0.02) {
      this.camera.fov = 36;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.camLookCurrent);
  }

  private updateGoalReplay(dt: number): void {
    const rawProgress = THREE.MathUtils.clamp(this.replayTimeCursor / Math.max(0.01, this.replayTotalDuration), 0, 1);
    const autoGoalSpeed =
      this.replayTriggerKind === 'goal' && this.replayAngleMode === 'auto' && !this.replayManualSpeedOverride
        ? rawProgress < 0.30
          ? 0.72
          : rawProgress < 0.58
          ? 0.34
          : rawProgress < 0.82
          ? 0.48
          : 0.78
        : this.replaySpeed;

    if (this.replayIntroTimer > 0) {
      this.replayIntroTimer = Math.max(0, this.replayIntroTimer - dt);
    } else if (!this.replayPaused) {
      this.replayTimeCursor += dt * autoGoalSpeed;
    }

    if (this.replayTimeCursor >= this.replayTotalDuration) {
      this.finishGoalReplay();
      return;
    }

    const sample = this.replayBuffer.sampleAtTime(this.replayTimeCursor);
    if (!sample) {
      this.finishGoalReplay();
      return;
    }

    this.physics.ballPos.copy(sample.ballPos);
    this.physics.ballQuat.copy(sample.ballQuat);

    if (sample.netSide && sample.frameIndexA > this.replayLastNetIdx) {
      this.replayLastNetIdx = sample.frameIndexA;
      this.stadium.triggerNetRipple(sample.netSide, this.physics.ballPos, sample.netStrength);
    }

    const animStepDt = this.replayPaused ? 0 : dt * this.replaySpeed;
    for (let i = 0; i < sample.actorCount; i++) {
      const a = sample.actors[i];
      const rig = this.findRigByActorId(a.id);
      if (!rig) continue;

      rig.joints.root.visible = a.visible;
      if (!a.visible) continue;

      rig.joints.root.position.set(a.x, a.y, a.z);
      rig.joints.root.rotation.y = a.yaw;

      const prevSeq = this.replayLastOneShotSeq.get(a.id) ?? a.oneShotSeq;
      if (a.oneShotSeq !== prevSeq) {
        this.replayLastOneShotSeq.set(a.id, a.oneShotSeq);
        if (a.oneShotKind) {
          rig.triggerReplayOneShot(a.oneShotKind);
        }
      }

      rig.updateAnimation(animStepDt, a.speed, a.anim);
    }

    const progress = THREE.MathUtils.clamp(this.replayTimeCursor / Math.max(0.01, this.replayTotalDuration), 0, 1);
    const defGoalZ = this.replayScoringTeam === 'home' ? -this.activePitch.HALF_LENGTH : this.activePitch.HALF_LENGTH;
    const defDir = this.replayScoringTeam === 'home' ? 1 : -1;
    const bp = this.physics.ballPos;

    if (this.replayAngleMode === 'orbit') {
      const ang = this.replayTimeCursor * 0.78 + 0.6;
      const radius = 6.2;
      this.camPosTarget.set(bp.x + Math.sin(ang) * radius, 2.75, bp.z + Math.cos(ang) * radius);
      this.camLookTarget.set(bp.x, Math.max(0.65, bp.y + 0.2), bp.z);
      this.setCameraFovSmooth(40, 7, dt);
      this.dampCamera(dt, 9);
    } else if (this.replayAngleMode === 'zoom') {
      this.camPosTarget.set(
        THREE.MathUtils.clamp(bp.x * 0.8 + 3.6, -24, 24),
        1.95,
        THREE.MathUtils.clamp(bp.z + defDir * 8.2, -this.activePitch.HALF_LENGTH - 5, this.activePitch.HALF_LENGTH + 5),
      );
      this.camLookTarget.set(bp.x, Math.max(0.65, bp.y + 0.25), bp.z);
      this.setCameraFovSmooth(30, 8, dt);
      this.dampCamera(dt, 9.5);
    } else if (this.replayAngleMode === 'ball') {
      const vx = sample.ballVel.x;
      const vz = sample.ballVel.z;
      const vLen = Math.hypot(vx, vz);
      const backX = vLen > 1.2 ? -vx / vLen : 0;
      const backZ = vLen > 1.2 ? -vz / vLen : defDir;
      this.camPosTarget.set(bp.x + backX * 4.2 + 1.2, Math.max(1.35, bp.y + 1.15), bp.z + backZ * 4.2);
      this.camLookTarget.set(bp.x - backX * 3.0, Math.max(0.5, bp.y), bp.z - backZ * 3.0);
      this.setCameraFovSmooth(46, 8, dt);
      this.dampCamera(dt, 10.5);
    } else if (this.replayTriggerKind === 'foul') {
      if (progress < 0.55) {
        this.camPosTarget.set(bp.x + 4.4, 2.1, bp.z + 5.2);
        this.camLookTarget.set(bp.x, 0.78, bp.z);
        this.setCameraFovSmooth(36, 7, dt);
        this.dampCamera(dt, 9);
      } else {
        this.camPosTarget.set(bp.x - 4.8, 2.5, bp.z - 4.8);
        this.camLookTarget.set(bp.x, 0.78, bp.z);
        if (!this.replayAngleCutApplied) {
          this.replayAngleCutApplied = true;
          this.camera.position.copy(this.camPosTarget);
          this.camLookCurrent.copy(this.camLookTarget);
          this.camera.fov = 34;
          this.camera.updateProjectionMatrix();
          this.camera.lookAt(this.camLookCurrent);
        } else {
          this.dampCamera(dt, 8);
        }
      }
    } else {
      // FC Mobile 4-cut cinematic post-goal broadcast replay sequence
      const cutIdx = progress < 0.32 ? 0 : progress < 0.60 ? 1 : progress < 0.83 ? 2 : 3;
      const isNewCut = cutIdx !== this.replayLastAutoCut;
      if (isNewCut) {
        this.replayLastAutoCut = cutIdx;
        this.replayAngleCutApplied = true;
      }

      const vx = sample.ballVel.x;
      const vz = sample.ballVel.z;
      const vLen = Math.hypot(vx, vz);
      const backX = vLen > 1.2 ? -vx / vLen : 0;
      const backZ = vLen > 1.2 ? -vz / vLen : defDir;
      const scorerActor = this.celebrationScorerId
        ? (() => {
            for (let i = 0; i < sample.actorCount; i++) {
              if (sample.actors[i].id === this.celebrationScorerId) return sample.actors[i];
            }
            return null;
          })()
        : null;

      let targetFov = 38;
      if (cutIdx === 0) {
        // Cut 1: Low behind-the-striker hero action cam tracking wind-up & shot curl
        const tx = THREE.MathUtils.clamp(bp.x + backX * 4.6 + (bp.x >= 0 ? -1.4 : 1.4), -24, 24);
        const tz = THREE.MathUtils.clamp(bp.z + backZ * 5.2, -this.activePitch.HALF_LENGTH - 3, this.activePitch.HALF_LENGTH + 3);
        this.camPosTarget.set(tx, Math.max(1.25, bp.y + 0.95), tz);
        this.camLookTarget.set(bp.x * 0.6, Math.max(0.65, bp.y + 0.2), THREE.MathUtils.lerp(bp.z, defGoalZ, 0.38));
        targetFov = 39;
      } else if (cutIdx === 1) {
        // Cut 2: Sideline telephoto broadcast sweep tracking ball past diving keeper
        const sideSign = bp.x >= 0 ? -1 : 1;
        this.camPosTarget.set(
          THREE.MathUtils.clamp(bp.x * 0.3 + sideSign * 11.2, -26, 26),
          2.25,
          THREE.MathUtils.clamp(THREE.MathUtils.lerp(bp.z, defGoalZ, 0.35) + defDir * 4.8, -this.activePitch.HALF_LENGTH - 4, this.activePitch.HALF_LENGTH + 4),
        );
        this.camLookTarget.set(bp.x * 0.72, Math.max(0.75, bp.y + 0.15), THREE.MathUtils.lerp(bp.z, defGoalZ, 0.45));
        targetFov = 30;
      } else if (cutIdx === 2) {
        // Cut 3: Signature FC Mobile inside-the-goal reverse net cam looking past billowing mesh
        const insideDir = -defDir; // Goal extends toward insideDir relative to goal line
        const netCamX = THREE.MathUtils.clamp(
          (bp.x >= 0 ? -1 : 1) * (this.activePitch.GOAL_HALF_WIDTH - 0.55),
          -this.activePitch.GOAL_HALF_WIDTH + 0.45,
          this.activePitch.GOAL_HALF_WIDTH - 0.45,
        );
        const netCamZ = defGoalZ + insideDir * (this.activePitch.GOAL_DEPTH - 0.42);
        this.camPosTarget.set(netCamX, 1.38, netCamZ);
        this.camLookTarget.set(bp.x * 0.55, Math.max(0.72, bp.y + 0.12), defGoalZ + defDir * 4.5);
        targetFov = 48;
      } else {
        // Cut 4: Low hero scorer close-up orbit
        const fx = scorerActor ? scorerActor.x : bp.x;
        const fz = scorerActor ? scorerActor.z : bp.z;
        const orbitT = (progress - 0.83) / 0.17;
        const ang = orbitT * 1.1 + 0.35;
        this.camPosTarget.set(fx + Math.sin(ang) * 4.8, 1.72, fz + Math.cos(ang) * 4.8);
        this.camLookTarget.set(fx, 1.05, fz);
        targetFov = 35;
      }

      if (isNewCut) {
        this.camera.position.copy(this.camPosTarget);
        this.camLookCurrent.copy(this.camLookTarget);
        if (Math.abs(this.camera.fov - targetFov) > 0.02) {
          this.camera.fov = targetFov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.lookAt(this.camLookCurrent);
      } else {
        this.setCameraFovSmooth(targetFov, 7, dt);
        this.dampCamera(dt, cutIdx === 2 ? 10 : 8.5);
      }
    }
  }

  private finishGoalReplay(): void {
    const foulRestart = this.pendingFoulRestart;
    const kickingRestartTeam: TeamSide = this.replayScoringTeam === 'home' ? 'away' : 'home';
    this.pendingFoulRestart = null;
    this.resetReplayRing();
    this.goalBanner = null;
    this.celebrationScorerId = null;
    this.mpCelebrationScorerSlot = null;

    this.fieldPlayers.forEach((fp) => {
      fp.rig.resetPoseForReplay();
      if (fp.sentOff) {
        fp.rig.joints.root.visible = false;
        fp.rig.setActiveIndicator(false);
      } else if (this.mode !== 'practice') {
        fp.rig.joints.root.visible = true;
        fp.rig.setActiveIndicator(fp.team === 'home' && fp.id === this.activeUserPlayerId);
      }
    });
    this.goalkeepers.forEach((gk) => gk.rig.resetPoseForReplay());

    if (this.isFriendMatch) {
      this.mpClient?.sendGoalReplayDone();
      return;
    }

    if (foulRestart) {
      this.startSetPiece(foulRestart.kind, foulRestart.team, foulRestart.spotX, foulRestart.spotZ);
      return;
    }

    if (this.isGoldenGoal && this.homeScore !== this.awayScore) {
      this.triggerFullTime();
    } else if (this.mode === 'practice') {
      this.setupPracticeDrill(this.practiceDrill);
    } else {
      const canOfferSub =
        this.replayScoringTeam === 'home' &&
        this.homeScore > 0 &&
        this.homeScore % 3 === 0 &&
        this.homeBenchIds.length > 0 &&
        this.homeSubsUsed < this.maxHomeSubs;
      this.resetKickoffFormation(kickingRestartTeam);
      if (canOfferSub) {
        this.postGoalSubPromptActive = true;
        this.paused = true;
        this.resetTransientInputs();
        this.gamepad.clearEdges();
        this.emitHud(1);
      } else {
        this.audio.playWhistle('short');
      }
    }
  }

  private applyFriendSnapshot(snap: MpMatchSnapshot): void {
    this.mpSnapshot = snap;
    this.homeScore = snap.homeScore;
    this.awayScore = snap.awayScore;
    this.clockSeconds = snap.clockSeconds;
    this.isGoldenGoal = snap.isGoldenGoal;

    this.friendActiveSlot =
      this.friendSide === 'home' ? snap.homeActiveSlot : snap.awayActiveSlot;
    const activeFp = this.fieldPlayers[this.friendActiveSlot];
    if (activeFp) {
      this.activeUserPlayerId = activeFp.id;
    }

    if (this.friendSide === 'home') {
      this.chargeLevel = snap.homeCharge;
      this.chargingKind = snap.homeChargeKind;
    } else {
      this.chargeLevel = snap.awayCharge;
      this.chargingKind = snap.awayChargeKind;
    }

    this.stats.homeShots = snap.stats.homeShots;
    this.stats.awayShots = snap.stats.awayShots;
    this.stats.homeOnTarget = snap.stats.homeOnTarget;
    this.stats.awayOnTarget = snap.stats.awayOnTarget;
    this.stats.homeSaves = snap.stats.homeSaves;
    this.stats.awaySaves = snap.stats.awaySaves;
    this.stats.homePasses = snap.stats.homePasses;
    this.stats.awayPasses = snap.stats.awayPasses;
    this.stats.homePossessionFrames = snap.stats.homePossessionFrames;
    this.stats.awayPossessionFrames = snap.stats.awayPossessionFrames;
    this.stats.topShotKmh = snap.stats.topShotKmh;
    this.stats.lastShotKmh = snap.stats.lastShotKmh;
    this.stats.lastShotCurveDeg = snap.stats.lastShotCurveDeg;

    this.physics.lastTouchTeam = snap.ball.lastTouchTeam;
    const touchFp = this.fieldPlayers[snap.ball.lastTouchSlot];
    if (touchFp) this.physics.lastTouchPlayerId = touchFp.id;

    if (snap.setPiece) {
      const takerFp = this.fieldPlayers[this.friendActiveSlot];
      this.setPiece = {
        kind: snap.setPiece.kind,
        team: snap.setPiece.team,
        takerId: takerFp?.id || 'messi',
        spotX: snap.setPiece.spotX,
        spotZ: snap.setPiece.spotZ,
        aiTimer: 6.5,
        elapsed: 0,
      };
    } else {
      this.setPiece = null;
    }

    if (!this.replayActive) {
      this.fieldPlayers.forEach((fp, idx) => {
        fp.rig.setActiveIndicator(idx === this.friendActiveSlot);
      });
    }
  }

  private handleFriendEvent(ev: MpMatchEvent): void {
    switch (ev.type) {
      case 'kick': {
        this.audio.playKick(ev.power);
        if (ev.power > 0.35) {
          this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, 7, 2.8);
        }
        if (ev.slot < 6) {
          const fp = this.fieldPlayers[ev.slot];
          if (fp) {
            if (ev.kind === 'throw') fp.rig.triggerThrow();
            else if (ev.kind === 'pass' || ev.kind === 'through') fp.rig.triggerPass();
            else fp.rig.triggerKick(ev.kind === 'finesse');
          }
        } else {
          const gk = this.goalkeepers.find((g) => g.side === (ev.slot === 6 ? 'home' : 'away'));
          if (ev.kind === 'throw') gk?.rig.triggerThrow();
          else gk?.rig.triggerKick(true);
        }
        break;
      }
      case 'skill': {
        const fp = this.fieldPlayers[ev.slot];
        fp?.rig.triggerRainbowFlick();
        this.audio.playSkillFlick();
        this.showTransientEvent('RAINBOW FLICK!');
        break;
      }
      case 'tackle': {
        const fp = this.fieldPlayers[ev.slot];
        fp?.rig.triggerTackle();
        this.audio.playTackle();
        if (fp) this.spawnTurfBurst(fp.pos.x, fp.pos.z, 10, 3.8);
        break;
      }
      case 'gk_dive': {
        const gk = this.goalkeepers.find((g) => g.side === ev.side);
        gk?.rig.triggerDive(ev.dir === 'left');
        break;
      }
      case 'gk_catch': {
        const gk = this.goalkeepers.find((g) => g.side === ev.side);
        gk?.rig.triggerCatch();
        break;
      }
      case 'save': {
        this.audio.playSave();
        this.audio.triggerCrowdRoar(0.65);
        this.stadium.triggerCrowdExcitement(0.65);
        const gk = this.goalkeepers.find((g) => g.side === ev.gkSide);
        this.commentary.announceSave(gk?.rig.profile.id, ev.kind);
        this.showTransientEvent(
          ev.kind === 'caught' ? `CLEAN CATCH (${ev.shotKmh} KM/H)` : `DIVING SAVE (${ev.shotKmh} KM/H)`,
        );
        break;
      }
      case 'post': {
        this.audio.playPostClang();
        this.audio.triggerCrowdRoar(0.5);
        this.commentary.announcePostHit();
        this.showTransientEvent('OFF THE WOODWORK!');
        break;
      }
      case 'net': {
        this.replayBuffer.markNetImpact(ev.defendingSide, ev.speed);
        this.stadium.triggerNetRipple(ev.defendingSide, this._v1.set(ev.x, ev.y, ev.z), ev.speed);
        break;
      }
      case 'goal': {
        const scorerFp = this.fieldPlayers[ev.scorerSlot];
        const scorerProfile = scorerFp ? this.getProfile(scorerFp.id) : PLAYERS.messi;
        this.mpCelebrationScorerSlot = ev.scorerSlot;
        this.celebrationScorerId = scorerProfile.id;
        this.goalCelebrationTimer = 2.65;
        this.replayTailFramesLeft = 24;
        this.replayScoringTeam = ev.scoringTeam;
        this.replayScorerName = scorerProfile.name.toUpperCase();
        this.replayShotKmh = ev.shotKmh;

        this.goalBanner = {
          active: true,
          team: ev.scoringTeam,
          scorerId: scorerProfile.id,
          scorerProfile,
          scorerName: scorerProfile.name.toUpperCase(),
          scorerNumber: scorerProfile.number,
          shotKmh: ev.shotKmh,
          isTopBins: ev.isTopBins,
          minuteText: ev.minuteText,
        };

        this.goalImpactSlowMoTimer = 0.22;
        this.shotCamKick = Math.max(this.shotCamKick, 1.55);
        this.audio.playNetSwish();
        this.audio.playGoalFanfare();
        this.audio.triggerCrowdRoar(1.35);
        this.stadium.triggerCrowdExcitement(1.65);
        this.stadium.triggerGoalLightPulse(1.4);
        this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, 18, 4.8);
        this.commentary.announceGoal(
          ev.isTopBins,
          this.isGoldenGoal,
          scorerProfile.id,
          scorerProfile.celebration,
        );
        this.gamepad.rumble(0.85, 0.65, 320);
        scorerFp?.rig.triggerCelebration(scorerProfile.celebration);
        break;
      }
      case 'kickoff': {
        if (this.replayActive) this.resetReplayRing();
        this.goalBanner = null;
        this.goalCelebrationTimer = 0;
        this.celebrationScorerId = null;
        this.mpCelebrationScorerSlot = null;
        this.fieldPlayers.forEach((fp) => fp.rig.resetPoseForReplay());
        this.goalkeepers.forEach((gk) => gk.rig.resetPoseForReplay());
        this.audio.playWhistle('short');
        this.commentary.announceKickoff();
        this.showTransientEvent('KICK OFF');
        break;
      }
      case 'setpiece': {
        this.audio.playWhistle('short');
        const label =
          ev.kind === 'corner'
            ? 'CORNER KICK'
            : ev.kind === 'goal_kick'
            ? 'GOAL KICK'
            : 'THROW IN';
        const teamName =
          ev.team === 'home'
            ? (this.friendRoom?.home.name || 'HOME').toUpperCase()
            : (this.friendRoom?.away?.name || 'AWAY').toUpperCase();
        this.showTransientEvent(`${label} · ${teamName}`);
        this.commentary.announceSetPiece(ev.kind);
        break;
      }
      case 'golden_goal': {
        this.audio.playWhistle('double');
        this.showTransientEvent('GOLDEN GOAL OVERTIME');
        break;
      }
      case 'fulltime': {
        this.homeScore = ev.homeScore;
        this.awayScore = ev.awayScore;
        this.fullTime = true;
        this.goalBanner = null;
        this.resetTransientInputs();
        this.audio.playWhistle('fulltime');
        this.showTransientEvent('FULL TIME');
        this.commentary.announceFullTime();
        if (!this.rewardClaimedThisMatch) {
          this.rewardClaimedThisMatch = true;
          const myWon =
            this.friendSide === 'home'
              ? ev.homeScore > ev.awayScore
              : ev.awayScore > ev.homeScore;
          this.onMatchComplete?.({
            won: myWon,
            draw: ev.homeScore === ev.awayScore,
            homeScore: ev.homeScore,
            awayScore: ev.awayScore,
            eventType: 'standard',
          });
        }
        break;
      }
      case 'transient': {
        this.showTransientEvent(ev.text);
        break;
      }
    }
  }

  private updateFriendMatch(dt: number): void {
    // 1. Send local player input at ~30Hz or immediately when movement/sprint changes
    if (!this.paused && !this.fullTime && !this.replayActive && this.goalCelebrationTimer <= 0) {
      const raw = this.getInputMoveDir();
      // Every camera view orients to the local player's own attacking POV (zSign = -1 for away),
      // so Away screen-space directions always negate into world space.
      const flipInput = this.friendSide === 'away';
      const moveX = flipInput ? -raw.x : raw.x;
      const moveZ = flipInput ? -raw.y : raw.y;
      const sprint =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchSprinting ||
        this.gpSprinting;

      const now = performance.now();
      const movedChanged =
        Math.abs(moveX - this.mpLastSentMoveX) > 0.04 ||
        Math.abs(moveZ - this.mpLastSentMoveZ) > 0.04 ||
        sprint !== this.mpLastSentSprint;
      if (movedChanged || now - this.mpLastInputSentAt >= 32) {
        this.mpLastInputSentAt = now;
        this.mpLastSentMoveX = moveX;
        this.mpLastSentMoveZ = moveZ;
        this.mpLastSentSprint = sprint;
        this.mpClient?.sendInput({
          moveX,
          moveZ,
          sprint,
          aimX: flipInput ? -this.mouseSteerX : this.mouseSteerX,
        });
      }
    }

    // 2. Playback Goal Replay if active
    if (this.replayActive) {
      this.updateGoalReplay(dt);
      this.syncStadiumGrassFocus();
      this.stadium.update(dt * 0.55, this.elapsed);
      this.syncBallVisuals();
      this.emitHud(dt);
      return;
    }

    // 3. Interpolate actors & ball cleanly at 60fps from latest server snapshot
    const snap = this.mpSnapshot;
    if (snap) {
      const blendActor = Math.min(1, dt * 22);
      for (const a of snap.actors) {
        if (a.slot < 6) {
          const fp = this.fieldPlayers[a.slot];
          if (!fp) continue;
          // Dead-reckon slightly by velocity + damp toward server position
          fp.pos.x = THREE.MathUtils.lerp(fp.pos.x + a.vx * dt * 0.45, a.x, blendActor);
          fp.pos.z = THREE.MathUtils.lerp(fp.pos.z + a.vz * dt * 0.45, a.z, blendActor);
          fp.pos.y = THREE.MathUtils.lerp(fp.pos.y, a.y, blendActor);
          fp.vel.set(a.vx, 0, a.vz);
          fp.yaw = this.dampAngle(fp.yaw, a.yaw, 24, dt);
          fp.stamina = a.stamina;
          fp.animState = (a.anim as PlayerAnimState) || 'idle';
          fp.rig.joints.root.position.copy(fp.pos);
          fp.rig.joints.root.rotation.y = fp.yaw;
          fp.rig.updateAnimation(dt, Math.hypot(a.vx, a.vz), fp.animState);
        } else {
          const gk = this.goalkeepers.find((g) => g.side === (a.slot === 6 ? 'home' : 'away'));
          if (!gk) continue;
          gk.pos.x = THREE.MathUtils.lerp(gk.pos.x, a.x, blendActor);
          gk.pos.y = THREE.MathUtils.lerp(gk.pos.y, a.y, blendActor);
          gk.pos.z = THREE.MathUtils.lerp(gk.pos.z, a.z, blendActor);
          gk.vel.set(a.vx, 0, a.vz);
          gk.facingYaw = this.dampAngle(gk.facingYaw, a.yaw, 22, dt);
          gk.rig.joints.root.position.copy(gk.pos);
          gk.rig.joints.root.rotation.y = gk.facingYaw;
          gk.rig.updateAnimation(dt, Math.hypot(a.vx, a.vz), (a.anim as PlayerAnimState) || 'gk_crouch');
        }
      }

      // Smooth 60fps ball interpolation
      const blendBall = Math.min(1, dt * 26);
      this.physics.ballPos.set(
        THREE.MathUtils.lerp(this.physics.ballPos.x + snap.ball.vx * dt * 0.5, snap.ball.x, blendBall),
        THREE.MathUtils.lerp(this.physics.ballPos.y + snap.ball.vy * dt * 0.5, snap.ball.y, blendBall),
        THREE.MathUtils.lerp(this.physics.ballPos.z + snap.ball.vz * dt * 0.5, snap.ball.z, blendBall),
      );
      this.physics.visualBallPos.copy(this.physics.ballPos);
      this._qA.set(snap.ball.qx, snap.ball.qy, snap.ball.qz, snap.ball.qw);
      this.physics.ballQuat.slerp(this._qA, Math.min(1, dt * 28));
      this.physics.visualBallQuat.copy(this.physics.ballQuat);
    }

    // 4. Celebration countdown -> Replay
    if (this.goalCelebrationTimer > 0) {
      this.goalCelebrationTimer -= dt;
      if (this.replayTailFramesLeft > 0) {
        this.replayTailFramesLeft--;
        this.recordReplayFrame(dt);
      }
      this.syncStadiumGrassFocus();
      this.stadium.update(dt, this.elapsed);
      this.syncBallVisuals();
      this.updateCamera(dt);
      if (this.goalCelebrationTimer <= 0) {
        this.startGoalReplay();
      }
      this.emitHud(dt);
      return;
    }

    if (!this.fullTime) {
      this.recordReplayFrame(dt);
    }

    this.updateTurfParticles(dt);
    this.syncStadiumGrassFocus();
    this.stadium.update(dt, this.elapsed);
    this.syncBallVisuals();
    this.updateCamera(dt);
    this.emitHud(dt);
  }

  private updateMenuShowcase(dt: number): void {
    // Gentle hero orbit around Messi, Ronaldo, Pelé
    const angle = this.elapsed * 0.22;
    const focusX = this.selectedStar === 'messi' ? -1.4 : this.selectedStar === 'pele' ? 1.4 : 0;
    this.camPosTarget.set(
      focusX + Math.sin(angle) * 4.5,
      2.35,
      6.4 + Math.cos(angle) * 1.4,
    );
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camPosTarget.x, 3.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camPosTarget.y, 3.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camPosTarget.z, 3.5, dt);

    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, focusX * 0.65, 4, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, 1.15, 4, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, 0.8, 4, dt);
    this.camera.lookAt(this.camLookCurrent);

    this.fieldPlayers.forEach((fp) => {
      if (fp.team === 'home') {
        const isSel = fp.id === this.selectedStar;
        fp.rig.setActiveIndicator(isSel);
        fp.rig.updateAnimation(dt, 0, isSel ? 'idle' : 'idle');
      }
    });
    this.goalkeepers.forEach((gk) => gk.rig.updateAnimation(dt, 0, 'gk_crouch'));
  }

  private updateCelebration(dt: number): void {
    const celElapsed = Math.max(0, 2.65 - this.goalCelebrationTimer);
    this.fieldPlayers.forEach((fp) => {
      if (fp.id === this.celebrationScorerId) {
        if (celElapsed < 0.42) {
          const runSpd = this.getProfile(fp.id).celebration === 'sky_point' ? 2.4 : 4.2;
          fp.pos.x += Math.sin(fp.yaw) * runSpd * dt;
          fp.pos.z += Math.cos(fp.yaw) * runSpd * dt;
          this.clampPlayerToArena(fp);
          fp.rig.joints.root.position.copy(fp.pos);
        }
        const cel = this.getProfile(fp.id).celebration;
        const anim: PlayerAnimState =
          cel === 'siuuu'
            ? 'celebrate_siuuu'
            : cel === 'sky_point'
            ? 'celebrate_sky'
            : 'celebrate_fist';
        fp.rig.updateAnimation(dt, celElapsed < 0.42 ? 3.5 : 0, anim);
      } else {
        fp.rig.updateAnimation(dt, 0, 'idle');
      }
    });
  }

  private triggerFullTime(): void {
    this.fullTime = true;
    this.resetTransientInputs();
    this.audio.playWhistle('fulltime');
    this.showTransientEvent('FULL TIME');
    if (this.mode !== 'practice') {
      this.commentary.announceFullTime();
    }
    if (!this.rewardClaimedThisMatch && this.mode !== 'practice') {
      this.rewardClaimedThisMatch = true;
      this.onMatchComplete?.({
        won: this.homeScore > this.awayScore,
        draw: this.homeScore === this.awayScore,
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        eventType: this.eventType,
        homeGoalsByPlayer: { ...this.homeGoalsByPlayer },
        homeAssistsByPlayer: { ...this.homeAssistsByPlayer },
        careerContext: this.careerContext,
      });
    }
  }

  private updatePlayers(dt: number): void {
    const activeUser = this.getActiveUserPlayer();
    const ballPos = this.physics.ballPos;
    const isBallHeldByGK = this.goalkeepers.some(
      (gk) => gk.state === 'HOLDING' || gk.state === 'THROWING',
    );

    // Track possession stats
    if (this.physics.lastTouchTeam === 'home') this.stats.homePossessionFrames++;
    else this.stats.awayPossessionFrames++;

    // Identify closest away AI chaser & whether an away player is actually controlling the ball
    let awayPresserId: PlayerId | undefined;
    let minAwayDistSq = Infinity;
    let awayHasCarrier = false;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const p = this.fieldPlayers[i];
      if (p.team === 'away' && !p.sentOff && p.rig.joints.root.visible) {
        const dSq = p.pos.distanceToSquared(ballPos);
        if (dSq < 1.48 * 1.48) awayHasCarrier = true;
        if (dSq < minAwayDistSq) {
          minAwayDistSq = dSq;
          awayPresserId = p.id;
        }
      }
    }

    const gkHoldingUser = this.getHomeGkHolding() !== null;

    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const fp = this.fieldPlayers[i];
      if (fp.sentOff || !fp.rig.joints.root.visible) continue;
      if (fp.kickCooldown > 0) fp.kickCooldown = Math.max(0, fp.kickCooldown - dt);
      if (fp.tackleCooldown > 0) fp.tackleCooldown = Math.max(0, fp.tackleCooldown - dt);
      if (fp.tackleWonBallTimer > 0) fp.tackleWonBallTimer = Math.max(0, fp.tackleWonBallTimer - dt);
      if (fp.aiThinkTimer > 0) fp.aiThinkTimer = Math.max(0, fp.aiThinkTimer - dt);
      if (fp.aiActionCooldown > 0) fp.aiActionCooldown = Math.max(0, fp.aiActionCooldown - dt);

      const prof = this.getProfile(fp.id);
      const paceNorm = THREE.MathUtils.clamp((prof.stats.pace - 50) / 49, 0, 1);
      const ovrNorm = THREE.MathUtils.clamp((prof.ovr - 75) / 45, -0.35, 1.0);
      const walkPaceScale = 0.80 + paceNorm * 0.30;
      const sprintPaceScale = 0.76 + paceNorm * 0.42 + Math.max(0, ovrNorm) * 0.03;
      const maxWalkSpeed = 6.6 * walkPaceScale;
      const maxSprintSpeed = 9.5 * sprintPaceScale;

      if (this.activeSkillCarry?.playerId === fp.id) {
        // Skill-carry tether drives player velocity, heading, and ball choreography smoothly this step
        fp.animState = 'dribble';
        continue;
      }

      if (fp.tackleTimer > 0) {
        fp.tackleTimer = Math.max(0, fp.tackleTimer - dt);
        const targetSpd = fp.tackleTimer > 0.14 ? 9.6 : 2.6;
        fp.vel.x = THREE.MathUtils.damp(fp.vel.x, fp.tackleDirX * targetSpd, 20, dt);
        fp.vel.z = THREE.MathUtils.damp(fp.vel.z, fp.tackleDirZ * targetSpd, 20, dt);
        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayerToArena(fp);
        this.checkPlayerBallDribbleOrSteal(fp, dt, isBallHeldByGK, true);
        fp.animState = 'tackle';
        continue;
      }

      if (fp.id === activeUser.id && !gkHoldingUser) {
        // FREE KICK & PENALTY BALL-LOCK: Player cannot walk around or nudge the dead ball!
        if (this.isSkillBallLocked()) {
          fp.vel.set(0, 0, 0);
          fp.animState = 'idle';
          continue;
        }
        // USER-CONTROLLED PLAYER: snappier FC Mobile acceleration, Press Mark assist, tight analog cuts & immediate response
        const input = this.getInputMoveDir();
        const oppHasBallNow = this.isOpponentControllingBall(fp);
        if (!oppHasBallNow && this.physics.lastTouchTeam === 'home') {
          this.pressMarkHeld = false;
          this.secondDefHeld = false;
        }
        const sprinting =
          (this.keys.has('ShiftLeft') ||
            this.keys.has('ShiftRight') ||
            this.touchSprinting ||
            this.buttonSprinting ||
            this.pressMarkHeld ||
            this.gpSprinting) &&
          fp.stamina > 6;
        let moveMag = Math.hypot(input.x, input.y);
        let dirInputX = moveMag > 0.04 ? input.x / moveMag : 0;
        let dirInputY = moveMag > 0.04 ? input.y / moveMag : 0;

        // FC Mobile Press Mark / Jockey Contain: stays goal-side inside shooting lane instead of lunging past
        if (this.pressMarkHeld && oppHasBallNow && moveMag < 0.14) {
          const distToBall = Math.hypot(ballPos.x - fp.pos.x, ballPos.z - fp.pos.z);
          const goalContainZ = distToBall < 3.6 ? ballPos.z + 0.85 : ballPos.z + 0.42;
          const goalContainX = distToBall < 3.6 ? ballPos.x * 0.92 : ballPos.x;
          const toBallX = goalContainX - fp.pos.x;
          const toBallZ = goalContainZ - fp.pos.z;
          const distB = Math.hypot(toBallX, toBallZ);
          if (distB > 0.2) {
            dirInputX = toBallX / distB;
            dirInputY = toBallZ / distB;
            moveMag = distToBall < 1.85 ? 0.72 : 1.0;
          }
        }

        if (moveMag > 0.04) {
          const boostActive = sprinting && this.sprintBoostTimer > 0;
          if (sprinting && !boostActive) fp.stamina = Math.max(0, fp.stamina - 14.5 * dt);
          else if (!sprinting) fp.stamina = Math.min(100, fp.stamina + 11 * dt);

          const analogScale = THREE.MathUtils.clamp(moveMag, 0.35, 1.0);
          const targetSpeed = (sprinting ? maxSprintSpeed * (boostActive ? 1.26 : 1.0) : maxWalkSpeed) * analogScale;
          const inputDirX = dirInputX;
          const inputDirZ = dirInputY;
          const targetVx = inputDirX * targetSpeed;
          const targetVz = inputDirZ * targetSpeed;
          const curHoriz = Math.hypot(fp.vel.x, fp.vel.z);
          const alignDot =
            curHoriz > 0.5 ? (fp.vel.x * inputDirX + fp.vel.z * inputDirZ) / curHoriz : 1;
          // Crisp FC Mobile stop-and-turn dribbling when not sprinting; weighty sprint momentum when turboing
          const dribBonus = THREE.MathUtils.clamp((prof.stats.dribbling - 70) / 30, 0, 1);
          const speedProgress = THREE.MathUtils.clamp(curHoriz / Math.max(1, maxSprintSpeed), 0, 1);
          const baseAccel = boostActive
            ? 28.5
            : sprinting
            ? 13.4 + speedProgress * 6.8
            : 21.0 + dribBonus * 5.5 + speedProgress * 3.5;
          const accelRate =
            curHoriz > 2.4 && alignDot < 0.45
              ? sprinting
                ? Math.max(12.0, baseAccel * (0.78 + Math.max(0, alignDot) * 0.35))
                : Math.max(19.0, baseAccel * 0.94)
              : baseAccel;
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, targetVx, accelRate, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, targetVz, accelRate, dt);
          if (sprinting && curHoriz > 5.0 && alignDot < 0.35 && Math.random() < 0.42) {
            this.spawnTurfBurst(fp.pos.x, fp.pos.z, 2, 2.0);
          }

          const targetYaw = Math.atan2(fp.vel.x, fp.vel.z);
          fp.yaw = this.dampAngle(fp.yaw, targetYaw, sprinting ? 27 : 36 + dribBonus * 6, dt);
        } else if (
          this.incomingPassReceiverId === fp.id &&
          this.incomingPassTimer > 0 &&
          this.physics.lastTouchTeam === fp.team
        ) {
          fp.stamina = Math.min(100, fp.stamina + 16 * dt);
          const meetX = ballPos.x + this.physics.ballVel.x * 0.10;
          const meetZ = ballPos.z + this.physics.ballVel.z * 0.10;
          const mdx = meetX - fp.pos.x;
          const mdz = meetZ - fp.pos.z;
          const mDist = Math.hypot(mdx, mdz);
          if (mDist > 0.12 && mDist < 10.5) {
            const stepSpd = Math.min(maxWalkSpeed * 1.02, mDist * 5.2);
            fp.vel.x = THREE.MathUtils.damp(fp.vel.x, (mdx / mDist) * stepSpd, 16, dt);
            fp.vel.z = THREE.MathUtils.damp(fp.vel.z, (mdz / mDist) * stepSpd, 16, dt);
            fp.yaw = this.dampAngle(fp.yaw, Math.atan2(mdx, mdz), 20, dt);
          } else {
            fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, 14, dt);
            fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, 14, dt);
          }
        } else {
          fp.stamina = Math.min(100, fp.stamina + 18 * dt);
          // Realistic deceleration coast instead of instant velocity snap
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, 13.5, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, 13.5, dt);
        }

        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayerToArena(fp);

        // Flush queued one-touch / pre-arrival action cleanly on arrival without forcing extra trap
        if (this.bufferedAction !== 'none') {
          this.bufferedActionTimer = Math.max(0, this.bufferedActionTimer - dt);
          const oneTouchReady =
            fp.kickCooldown <= 0 || (this.incomingPassReceiverId === fp.id && fp.kickCooldown <= 0.14);
          if (this.bufferedActionTimer <= 0) {
            this.bufferedAction = 'none';
            this.bufferedPassTargetId = null;
          } else if (oneTouchReady && fp.pos.distanceTo(ballPos) < 2.65) {
            const act = this.bufferedAction;
            const targetId = this.bufferedPassTargetId;
            this.bufferedAction = 'none';
            this.bufferedActionTimer = 0;
            this.bufferedPassTargetId = null;
            const explicitTarget = targetId ? this.fieldPlayers.find((m) => m.id === targetId) ?? null : null;
            if (act === 'pass') {
              this.executePass(fp, false, 'normal', explicitTarget);
            } else if (act === 'lob_pass') {
              this.executePass(fp, false, 'lob', explicitTarget);
            } else if (act === 'driven_pass') {
              this.executePass(fp, false, 'driven', explicitTarget);
            } else if (act === 'pass_and_go') {
              this.executePass(fp, false, 'pass_and_go', explicitTarget);
            } else if (act === 'through') {
              this.executePass(fp, true, 'normal', explicitTarget);
            } else if (act === 'lob_through') {
              this.executePass(fp, true, 'lob', explicitTarget);
            } else if (act === 'skill') {
              this.executeRainbowFlick(fp);
            } else if (act === 'skill_lane') {
              this.executeEquippedSkill(fp);
            } else if (act === 'skill_left' || act === 'skill_right') {
              this.executeDirectionalCutSkill(fp, act === 'skill_left' ? 'left' : 'right');
            } else if (act === 'fake_shot') {
              this.executeFakeShot(fp);
            } else if (
              act === 'shoot' ||
              act === 'finesse' ||
              act === 'chip' ||
              act === 'power_shot' ||
              act === 'driven_shot'
            ) {
              const shotKind: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' =
                act === 'shoot'
                  ? 'normal'
                  : act === 'power_shot'
                  ? 'power'
                  : act === 'driven_shot'
                  ? 'driven'
                  : act;
              if (this.gamepad.state.shootHeld) {
                this.chargingKind = shotKind;
                this.chargeLevel = 0.34;
              } else {
                this.chargeLevel = this.bufferedShotPower;
                this.releaseShot(fp, shotKind);
              }
            }
          }
        }

        const speed = Math.hypot(fp.vel.x, fp.vel.z);
        const hasBall = this.checkPlayerBallDribbleOrSteal(fp, dt, isBallHeldByGK, false);
        const carriesBall =
          hasBall ||
          (this.physics.lastTouchPlayerId === fp.id &&
            !this.physics.shotActive &&
            this.physics.ballPos.y < 0.72 &&
            fp.pos.distanceToSquared(this.physics.ballPos) < 2.25);
        fp.animState = speed < 0.35 ? 'idle' : carriesBall ? 'dribble' : sprinting ? 'sprint' : 'run';
      } else if (fp.team === 'home') {
        this.updateHomeTeammateAI(fp, dt, activeUser, maxWalkSpeed, maxSprintSpeed, isBallHeldByGK);
      } else if (this.mode === 'practice' && this.practiceDrill === 'penalty') {
        // AI Penalty Striker wind-up stance when user is defending in Save Phase
        fp.vel.set(0, 0, 0);
        fp.animState = this.penaltyPhase === 'save_ready' && this.penaltyAiWindupTimer < 0.45 ? 'run' : 'idle';
        if (this.penaltyPhase === 'save_ready' && this.penaltyAiWindupTimer < 0.45) {
          fp.pos.z = Math.min(PITCH.HALF_LENGTH - PITCH.PENALTY_SPOT_DIST - 0.55, fp.pos.z + 2.1 * dt);
        }
      } else {
        this.updateOpponentAI(fp, dt, fp.id === awayPresserId, maxWalkSpeed, maxSprintSpeed, isBallHeldByGK);
      }
    }

    // Tight shoulder-to-shoulder contact without magnetic repulsion or shoving opponents out of the way
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const a = this.fieldPlayers[i];
      if (a.sentOff || !a.rig.joints.root.visible) continue;
      const physA = Math.max(40, this.getProfile(a.id).stats.physical);
      for (let j = i + 1; j < this.fieldPlayers.length; j++) {
        const b = this.fieldPlayers[j];
        if (b.sentOff || !b.rig.joints.root.visible) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        const minD = 0.66;
        if (dSq > 1e-5 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const overlap = minD - d;
          const nx = dx / d;
          const nz = dz / d;
          const physB = Math.max(40, this.getProfile(b.id).stats.physical);
          const invTotal = 1 / (physA + physB);
          const shareA = physB * invTotal;
          const shareB = physA * invTotal;

          // Soft positional resolution so touching bodies graze shoulders smoothly without bouncing apart
          const posSep = overlap * 0.42;
          a.pos.x -= nx * posSep * shareA;
          a.pos.z -= nz * posSep * shareA;
          b.pos.x += nx * posSep * shareB;
          b.pos.z += nz * posSep * shareB;

          // Cancel only each player's own inward closing velocity (zero outward rebound impulse onto the other)
          const inA = a.vel.x * nx + a.vel.z * nz;
          if (inA > 0) {
            const dampA = inA * 0.82;
            a.vel.x -= nx * dampA;
            a.vel.z -= nz * dampA;
          }
          const inB = -(b.vel.x * nx + b.vel.z * nz);
          if (inB > 0) {
            const dampB = inB * 0.82;
            b.vel.x += nx * dampB;
            b.vel.z += nz * dampB;
          }
        }
      }
    }
  }

  private updateHomeTeammateAI(
    fp: FieldPlayer,
    dt: number,
    activeUser: FieldPlayer,
    walkSpeed: number,
    sprintSpeed: number,
    isBallHeldByGK: boolean,
  ): void {
    const pitch = this.activePitch;
    const ballPos = this.physics.ballPos;
    const ballVel = this.physics.ballVel;
    const teamHasBall = this.physics.lastTouchTeam === 'home';

    // Check if 2nd Defender double-team press is active — prefer midfielders/wingers over pulling CBs out of line
    let isSecondDefPresser = false;
    if (this.secondDefHeld && !teamHasBall) {
      const fpPenalty = fp.formationSlot?.roleTier === 'def' ? 5.5 : 0;
      const fpScore = fp.pos.distanceTo(ballPos) + fpPenalty;
      isSecondDefPresser = true;
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const m = this.fieldPlayers[i];
        if (m.team !== 'home' || m.id === activeUser.id || m.id === fp.id || m.sentOff || !m.rig.joints.root.visible) continue;
        const mPenalty = m.formationSlot?.roleTier === 'def' ? 5.5 : 0;
        if (m.pos.distanceTo(ballPos) + mPenalty < fpScore) {
          isSecondDefPresser = false;
          break;
        }
      }
    }

    if (isSecondDefPresser) {
      const pressZ = Math.min(pitch.HALF_LENGTH - 2.0, ballPos.z + 0.35);
      this.steerPlayerToward(fp, ballPos.x, pressZ, walkSpeed * 1.04, sprintSpeed * 1.06, dt, 18.0);
      if (fp.pos.distanceTo(ballPos) < 1.95 && fp.tackleCooldown <= 0 && Math.random() < 7.5 * dt) {
        this.triggerTackleLunge(fp);
      }
      const hasBall = this.checkPlayerBallDribbleOrSteal(fp, dt, isBallHeldByGK, false);
      if (hasBall && fp.pos.distanceTo(activeUser.pos) > 3.0) {
        this.activeUserPlayerId = fp.id;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const p = this.fieldPlayers[i];
          p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId);
        }
      }
      const speed = Math.hypot(fp.vel.x, fp.vel.z);
      fp.animState = hasBall ? 'dribble' : speed > walkSpeed * 0.92 ? 'sprint' : speed > 0.4 ? 'run' : 'idle';
      return;
    }

    const isPassAndGo = this.passAndGoRunnerId === fp.id && this.passAndGoTimer > 0 && teamHasBall;
    let targetX: number;
    let targetZ: number;
    let isMakingSmartRun = false;
    let isRecoveringShape = false;

    if (this.activeTeamSize === 11 && fp.formationSlot) {
      const slot = fp.formationSlot;
      const ballFracZ = THREE.MathUtils.clamp(ballPos.z / pitch.HALF_LENGTH, -1, 1);
      const ballFracX = THREE.MathUtils.clamp(ballPos.x / pitch.HALF_WIDTH, -1, 1);
      const latShift = slot.roleTier === 'def' ? 4.2 : 3.2;

      targetX = THREE.MathUtils.clamp(
        slot.anchorXFrac * pitch.HALF_WIDTH + ballFracX * latShift,
        -pitch.HALF_WIDTH + 2.2,
        pitch.HALF_WIDTH - 2.2,
      );

      if (teamHasBall) {
        // Keep wingers & opposite flank wide if active ball carrier is drifting into the same lane
        if (Math.abs(targetX - activeUser.pos.x) < 4.8 && slot.roleTier !== 'def') {
          targetX = THREE.MathUtils.clamp(
            activeUser.pos.x + (slot.anchorXFrac >= 0 ? 8.5 : -8.5),
            -pitch.HALF_WIDTH + 2.2,
            pitch.HALF_WIDTH - 2.2,
          );
        }

        // Overlapping Fullbacks: ball-side LB/RB/LWB/RWB surge down the touchline past midfield/wing when in possession
        const isFullback =
          slot.position === 'LB' || slot.position === 'RB' || slot.position === 'LWB' || slot.position === 'RWB';
        const isBallSideFullback =
          isFullback &&
          ((slot.anchorXFrac < 0 && ballPos.x < 4.0) || (slot.anchorXFrac > 0 && ballPos.x > -4.0)) &&
          ballPos.z < 14.0;

        if (isBallSideFullback) {
          isMakingSmartRun = true;
          targetX = (slot.anchorXFrac >= 0 ? 1 : -1) * (pitch.HALF_WIDTH * 0.86);
          targetZ = THREE.MathUtils.clamp(ballPos.z - 16.5, -pitch.HALF_LENGTH + 7.5, pitch.HALF_LENGTH - 12.0);
        } else {
          // Smart Teammate Runs: attackers/midfielders scan open pocket away from nearest defender and dart into space
          let nearestDefDist = 18;
          let nearestDefX = 0;
          for (let k = 0; k < this.fieldPlayers.length; k++) {
            const opp = this.fieldPlayers[k];
            if (opp.team === 'away' && !opp.sentOff && opp.rig.joints.root.visible) {
              const d = Math.hypot(opp.pos.x - fp.pos.x, opp.pos.z - fp.pos.z);
              if (d < nearestDefDist) {
                nearestDefDist = d;
                nearestDefX = opp.pos.x;
              }
            }
          }
          if ((slot.roleTier === 'att' || slot.roleTier === 'mid') && nearestDefDist > 3.2 && fp.pos.distanceTo(activeUser.pos) > 5.5) {
            isMakingSmartRun = true;
            const channelDir = nearestDefX >= fp.pos.x ? -1 : 1;
            targetX = THREE.MathUtils.clamp(
              targetX + channelDir * 3.8,
              -pitch.HALF_WIDTH + 2.5,
              pitch.HALF_WIDTH - 2.5,
            );
          }

          const pushBoost =
            slot.roleTier === 'att'
              ? isMakingSmartRun ? -15.5 : -11.5
              : slot.roleTier === 'mid'
              ? isMakingSmartRun ? -9.5 : -5.5
              : isFullback
              ? -7.5
              : -2.0;
          const baseZ = slot.anchorZFrac * pitch.HALF_LENGTH + ballFracZ * (pitch.HALF_LENGTH * 0.34) + pushBoost;
          targetZ = isPassAndGo
            ? THREE.MathUtils.clamp(fp.pos.z - 19.0, -pitch.HALF_LENGTH + 4.5, pitch.HALF_LENGTH - 8.5)
            : THREE.MathUtils.clamp(baseZ, -pitch.HALF_LENGTH + 5.5, pitch.HALF_LENGTH - 10.5);
        }
      } else {
        // Automatic Formation Recovery + Pass Interceptions when out of possession
        const defDrop = slot.roleTier === 'att' ? 2.5 : slot.roleTier === 'mid' ? 5.5 : 4.5;
        const baseZ = slot.anchorZFrac * pitch.HALF_LENGTH + ballFracZ * (pitch.HALF_LENGTH * 0.36) + defDrop;
        targetZ = THREE.MathUtils.clamp(baseZ, -pitch.HALF_LENGTH + 11.0, pitch.HALF_LENGTH - 7.5);
        if (fp.pos.z < targetZ - 4.0) isRecoveringShape = true;
      }
    } else {
      targetX = THREE.MathUtils.clamp(
        fp.laneX * 1.15 + ballPos.x * 0.25,
        -pitch.HALF_WIDTH + 2.2,
        pitch.HALF_WIDTH - 2.2,
      );
      if (teamHasBall && Math.abs(targetX - activeUser.pos.x) < 4.5) {
        targetX = THREE.MathUtils.clamp(
          activeUser.pos.x + (fp.laneX >= 0 ? 7.5 : -7.5),
          -pitch.HALF_WIDTH + 2.2,
          pitch.HALF_WIDTH - 2.2,
        );
      }
      if (teamHasBall && fp.pos.distanceTo(activeUser.pos) > 5.0) {
        isMakingSmartRun = true;
      }
      targetZ = isPassAndGo
        ? THREE.MathUtils.clamp(fp.pos.z - 18.0, -pitch.HALF_LENGTH + 4.0, pitch.HALF_LENGTH - 8.5)
        : teamHasBall
        ? THREE.MathUtils.clamp(ballPos.z - (isMakingSmartRun ? 17.5 : 15.5), -pitch.HALF_LENGTH + 4.5, pitch.HALF_LENGTH - 8.5)
        : THREE.MathUtils.clamp(ballPos.z + 8.5, -pitch.HALF_LENGTH + 9.0, pitch.HALF_LENGTH - 6.5);
      if (!teamHasBall && fp.pos.z < targetZ - 4.0) isRecoveringShape = true;
    }

    // Pass Interceptions for defending off-ball home teammates near an active passing lane
    const bSpeed = Math.hypot(ballVel.x, ballVel.z);
    if (!teamHasBall && bSpeed > 5.5 && fp.pos.distanceTo(ballPos) < 11.5) {
      const bx = ballVel.x / bSpeed;
      const bz = ballVel.z / bSpeed;
      const rx = fp.pos.x - ballPos.x;
      const rz = fp.pos.z - ballPos.z;
      const proj = rx * bx + rz * bz;
      if (proj > 0.5 && proj < 10.5) {
        const perp = Math.abs(rx * bz - rz * bx);
        if (perp < 3.6) {
          targetX = THREE.MathUtils.clamp(ballPos.x + bx * Math.min(proj + 0.6, 8.5), -pitch.HALF_WIDTH + 1.5, pitch.HALF_WIDTH - 1.5);
          targetZ = THREE.MathUtils.clamp(ballPos.z + bz * Math.min(proj + 0.6, 8.5), -pitch.HALF_LENGTH + 2.0, pitch.HALF_LENGTH - 2.0);
          isRecoveringShape = true;
        }
      }
    }

    if (this.incomingPassReceiverId === fp.id && this.incomingPassTimer > 0) {
      targetX = THREE.MathUtils.clamp(ballPos.x + ballVel.x * 0.14, -pitch.HALF_WIDTH + 1.5, pitch.HALF_WIDTH - 1.5);
      targetZ = THREE.MathUtils.clamp(ballPos.z + ballVel.z * 0.14, -pitch.HALF_LENGTH + 2.0, pitch.HALF_LENGTH - 2.0);
    }

    const paceScale = isPassAndGo ? 1.09 : isMakingSmartRun || isRecoveringShape ? 1.05 : teamHasBall ? 1.02 : 0.98;
    const accelLambda = isPassAndGo ? 16.5 : isRecoveringShape ? 15.2 : isMakingSmartRun ? 13.8 : 11.5;
    this.steerPlayerToward(fp, targetX, targetZ, walkSpeed * paceScale, sprintSpeed * paceScale, dt, accelLambda);

    const hasBall = this.checkPlayerBallDribbleOrSteal(fp, dt, isBallHeldByGK, false);
    if (hasBall && fp.pos.distanceTo(activeUser.pos) > 3.0) {
      this.activeUserPlayerId = fp.id;
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const p = this.fieldPlayers[i];
        p.rig.setActiveIndicator(p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId);
      }
    }

    const speed = Math.hypot(fp.vel.x, fp.vel.z);
    fp.animState = hasBall ? 'dribble' : speed > walkSpeed * 0.92 ? 'sprint' : speed > 0.4 ? 'run' : 'idle';
  }

  private updateOpponentAI(
    fp: FieldPlayer,
    dt: number,
    isPresser: boolean,
    walkSpeed: number,
    sprintSpeed: number,
    isBallHeldByGK: boolean,
  ): void {
    const pitch = this.activePitch;
    const ballPos = this.physics.ballPos;
    const cardProf = this.getProfile(fp.id);
    const ovrNorm = THREE.MathUtils.clamp((cardProf.ovr - 75) / 45, -0.35, 1.0);
    const ovrBoost = 0.94 + ovrNorm * 0.12;
    const prof = DIFFICULTY_AI_PROFILES[this.difficulty];
    const aiWalk = walkSpeed * prof.speedMult * ovrBoost;
    const aiSprint = sprintSpeed * prof.sprintMult * ovrBoost;

    let awayHasCarrier = false;
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const m = this.fieldPlayers[i];
      if (m.team === 'away' && !m.sentOff && m.rig.joints.root.visible && m.pos.distanceToSquared(ballPos) < 1.48 * 1.48) {
        awayHasCarrier = true;
        break;
      }
    }

    const awayTeamHasBall = this.physics.lastTouchTeam === 'away';
    const fpDistSqToBall = fp.pos.distanceToSquared(ballPos);
    const awayHasBall = awayTeamHasBall && fpDistSqToBall < 1.48 * 1.48;

    if (awayHasBall && !isBallHeldByGK && fp.kickCooldown <= 0) {
      if (this.mode === 'vs_attack') {
        const clearDirX = fp.pos.x >= 0 ? 0.55 : -0.55;
        const clearVel = this._v1.set(clearDirX * 14, 3.8, 16.5);
        fp.yaw = Math.atan2(clearVel.x, clearVel.z);
        fp.rig.triggerKick(false);
        fp.kickCooldown = 0.6;
        this.physics.kickBall(clearVel, this._zeroVec, fp.id, 'away', false);
        this.audio.playKick(0.55);
        this.triggerVsAttackReset('CLEARED!', 0.14);
        return;
      }

      // Scan Home defenders cleanly (zero allocations)
      let closestDef: FieldPlayer | null = null;
      let closestDefDist = 99;
      let frontBlocked = false;
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const h = this.fieldPlayers[i];
        if (h.team !== 'home' || h.sentOff || !h.rig.joints.root.visible) continue;
        const hd = Math.hypot(h.pos.x - fp.pos.x, h.pos.z - fp.pos.z);
        if (hd < closestDefDist) {
          closestDefDist = hd;
          closestDef = h;
        }
        if (h.pos.z > fp.pos.z + 0.4 && h.pos.z < fp.pos.z + 5.8 && Math.abs(h.pos.x - fp.pos.x) < 2.2) {
          frontBlocked = true;
        }
      }

      // 1) Smart Finishing: look at Home GK position, pick the open corner, add finesse on Pro/World Class
      const distToHomeGoal = pitch.HALF_LENGTH - fp.pos.z;
      const shootLateralLimit = this.difficulty === 'worldclass' ? 18.0 : this.difficulty === 'pro' ? 16.8 : 14.5;
      const canGetShotOff = !frontBlocked || closestDefDist > 2.2 || distToHomeGoal < 14.5;
      if (distToHomeGoal < prof.shootRange && Math.abs(fp.pos.x) < shootLateralLimit && canGetShotOff) {
        let homeGkX = 0;
        for (let g = 0; g < this.goalkeepers.length; g++) {
          if (this.goalkeepers[g].side === 'home') {
            homeGkX = this.goalkeepers[g].pos.x;
            break;
          }
        }
        const effectivePrecision = THREE.MathUtils.clamp(prof.shotPrecision + ovrNorm * 0.14, 0.12, 0.99);
        const openCornerSign = homeGkX >= 0.12 ? -1 : homeGkX <= -0.12 ? 1 : fp.pos.x >= 0 ? -1 : 1;
        const idealCornerX = openCornerSign * (pitch.GOAL_HALF_WIDTH - 0.56);
        const scatterX = (Math.random() - 0.5) * (1.0 - effectivePrecision) * 4.4;
        const randomCenterBias = Math.random() > effectivePrecision ? (Math.random() - 0.5) * 2.2 : idealCornerX;
        const aimX = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(randomCenterBias, idealCornerX, effectivePrecision) + scatterX,
          -pitch.GOAL_HALF_WIDTH + 0.32,
          pitch.GOAL_HALF_WIDTH - 0.32,
        );
        const topOrLow = this.difficulty === 'worldclass' && distToHomeGoal > 14 ? 1.55 : 0.72 + Math.random() * 0.92;
        const aimY = THREE.MathUtils.clamp(
          topOrLow + (Math.random() - 0.5) * (1.0 - effectivePrecision) * 0.9,
          0.35,
          pitch.GOAL_HEIGHT - 0.34,
        );

        const dir = this._v1.set(aimX - ballPos.x, aimY - ballPos.y, pitch.HALF_LENGTH - ballPos.z);
        const dist = dir.length();
        dir.normalize();
        const shotSpeed = (prof.shotSpeedMin + Math.random() * (prof.shotSpeedMax - prof.shotSpeedMin)) * (0.94 + ovrNorm * 0.08);
        const vel = dir.multiplyScalar(shotSpeed);
        const flightTime = dist / shotSpeed;
        vel.y += 0.5 * pitch.GRAVITY * flightTime * 0.56;

        const useFinesse = Math.random() < prof.finesseChance;
        const curveSign = useFinesse ? (aimX > ballPos.x ? 1 : -1) : 0;
        const spinY = useFinesse ? -curveSign * (5.5 + effectivePrecision * 4.2) : (Math.random() - 0.5) * 2.5;
        if (useFinesse) {
          vel.x -= curveSign * Math.min(2.6, dist * 0.085);
        }

        const aiYaw = Math.atan2(vel.x, vel.z);
        fp.yaw = this.dampAngle(fp.yaw, aiYaw, 35, 0.08);
        fp.rig.triggerKick(true);
        fp.kickCooldown = 0.65;
        this._aiSpin.set(useFinesse ? -1.8 : 0, spinY, 0);
        this.physics.kickBall(vel, this._aiSpin, fp.id, 'away', true);
        this.audio.playKick(0.75);
        this.stats.awayShots++;
        if (Math.abs(aimX) < pitch.GOAL_HALF_WIDTH) this.stats.awayOnTarget++;
        return;
      }

      // 2) Smart Build-Up Passing & Through Balls (tiki-taka triangles & splitting runs)
      if (fp.aiActionCooldown <= 0) {
        let bestRunnerOpenAhead = false;
        let hasCleanResetOption = false;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const m = this.fieldPlayers[i];
          if (m.team !== 'away' || m.id === fp.id || m.sentOff || !m.rig.joints.root.visible) continue;
          let minHomeDist = 99;
          for (let hIdx = 0; hIdx < this.fieldPlayers.length; hIdx++) {
            const h = this.fieldPlayers[hIdx];
            if (h.team !== 'home' || h.sentOff || !h.rig.joints.root.visible) continue;
            const hd = Math.hypot(h.pos.x - m.pos.x, h.pos.z - m.pos.z);
            if (hd < minHomeDist) minHomeDist = hd;
          }
          if (m.pos.z > fp.pos.z + 4.8 && minHomeDist > 3.6) {
            bestRunnerOpenAhead = true;
          } else if (minHomeDist > 4.2) {
            hasCleanResetOption = true;
          }
        }

        const underPressure = closestDefDist < prof.pressUnderPressureDist || frontBlocked;
        const shouldPass =
          (underPressure && (hasCleanResetOption || bestRunnerOpenAhead) && Math.random() < prof.passTendency) ||
          (bestRunnerOpenAhead && Math.random() < prof.passTendency * 0.45);

        if (shouldPass) {
          const sendThrough = bestRunnerOpenAhead && Math.random() < prof.throughChance;
          fp.aiActionCooldown = prof.passThinkCooldown;
          this.executePass(fp, sendThrough);
          return;
        }
      }

      // 3) Smart Dribbling & Defender Evasion (cut inside or glide around pressing defender)
      if (fp.aiThinkTimer <= 0) {
        fp.aiThinkTimer = this.difficulty === 'worldclass' ? 0.28 : 0.48;
        if (closestDef && closestDefDist < 6.0) {
          if (fp.pos.x > pitch.HALF_WIDTH - 5.5) fp.aiDribbleSide = -1;
          else if (fp.pos.x < -pitch.HALF_WIDTH + 5.5) fp.aiDribbleSide = 1;
          else fp.aiDribbleSide = closestDef.pos.x >= fp.pos.x ? -1 : 1;
        } else {
          fp.aiDribbleSide = fp.pos.x >= 0 ? -1 : 1;
        }
      }

      if (
        prof.skillRate > 0 &&
        closestDef &&
        closestDefDist < 2.85 &&
        fp.pos.z > -8 &&
        fp.aiActionCooldown <= 0 &&
        Math.random() < prof.skillRate * dt
      ) {
        fp.aiActionCooldown = 1.6;
        fp.yaw = this.dampAngle(fp.yaw, Math.atan2(fp.aiDribbleSide * 0.55, 1), 40, 0.08);
        this.executeRainbowFlick(fp);
        return;
      }

      let targetX = THREE.MathUtils.clamp(fp.laneX * 0.45, -10.0, 10.0);
      if (fp.pos.z > pitch.HALF_LENGTH - 24) {
        targetX = THREE.MathUtils.clamp(fp.pos.x * 0.45, -7.5, 7.5);
      }
      if (closestDef && closestDefDist < 5.6) {
        targetX = THREE.MathUtils.clamp(
          fp.pos.x + fp.aiDribbleSide * 4.6,
          -pitch.HALF_WIDTH + 2.5,
          pitch.HALF_WIDTH - 2.5,
        );
      }
      const targetZ = Math.min(pitch.HALF_LENGTH - 8.5, fp.pos.z + 11.5);
      const dribbleMax = closestDefDist > 4.2 ? aiSprint : aiWalk * 1.06;
      this.steerPlayerToward(fp, targetX, targetZ, aiWalk, dribbleMax, dt, prof.turnAccel);
    } else if (
      awayTeamHasBall &&
      this.mode !== 'vs_attack' &&
      (awayHasCarrier || !isPresser || (this.incomingPassReceiverId === fp.id && this.incomingPassTimer > 0))
    ) {
      // 4) Off-ball Away Teammates When Away Has Possession (presser still runs onto uncollected kickoffs/loose balls!)
      if (this.incomingPassReceiverId === fp.id && this.incomingPassTimer > 0) {
        const meetX = THREE.MathUtils.clamp(ballPos.x + this.physics.ballVel.x * 0.14, -pitch.HALF_WIDTH + 1.5, pitch.HALF_WIDTH - 1.5);
        const meetZ = THREE.MathUtils.clamp(ballPos.z + this.physics.ballVel.z * 0.14, -pitch.HALF_LENGTH + 2.0, pitch.HALF_LENGTH - 2.0);
        this.steerPlayerToward(fp, meetX, meetZ, aiWalk, aiSprint, dt, prof.turnAccel);
      } else if (this.activeTeamSize === 11 && fp.formationSlot) {
        const slot = fp.formationSlot;
        const ballFracZ = THREE.MathUtils.clamp(ballPos.z / pitch.HALF_LENGTH, -1, 1);
        const ballFracX = THREE.MathUtils.clamp(ballPos.x / pitch.HALF_WIDTH, -1, 1);
        const isAwayFullback =
          slot.position === 'LB' || slot.position === 'RB' || slot.position === 'LWB' || slot.position === 'RWB';
        const isBallSideOverlap =
          isAwayFullback &&
          ((slot.anchorXFrac < 0 && ballPos.x > -4.0) || (slot.anchorXFrac > 0 && ballPos.x < 4.0)) &&
          ballPos.z > -14.0;
        const supportX = isBallSideOverlap
          ? (-slot.anchorXFrac >= 0 ? 1 : -1) * (pitch.HALF_WIDTH * 0.85)
          : THREE.MathUtils.clamp(
              -slot.anchorXFrac * pitch.HALF_WIDTH + ballFracX * 3.6,
              -pitch.HALF_WIDTH + 2.4,
              pitch.HALF_WIDTH - 2.4,
            );
        const atkShift = isBallSideOverlap
          ? 14.5
          : slot.roleTier === 'att'
          ? 12.5
          : slot.roleTier === 'mid'
          ? 5.5
          : 2.0;
        const supportZ = isBallSideOverlap
          ? THREE.MathUtils.clamp(ballPos.z + 15.0, -pitch.HALF_LENGTH + 12.0, pitch.HALF_LENGTH - 7.5)
          : THREE.MathUtils.clamp(
              -slot.anchorZFrac * pitch.HALF_LENGTH + ballFracZ * (pitch.HALF_LENGTH * 0.32) + atkShift,
              -pitch.HALF_LENGTH + 10.0,
              pitch.HALF_LENGTH - 6.0,
            );
        this.steerPlayerToward(fp, supportX, supportZ, aiWalk, aiSprint, dt, prof.turnAccel);
      } else {
        let carrierPos = ballPos;
        let isLeadRunner = true;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const m = this.fieldPlayers[i];
          if (m.team !== 'away' || m.sentOff || !m.rig.joints.root.visible) continue;
          if (m.pos.distanceToSquared(ballPos) < 2.2) {
            carrierPos = m.pos;
          } else if (m.id !== fp.id && m.pos.z > fp.pos.z + 0.5) {
            isLeadRunner = false;
          }
        }
        const spreadDir = fp.laneX === 0 ? (carrierPos.x >= 0 ? -1 : 1) : fp.laneX > 0 ? 1 : -1;
        let supportX = THREE.MathUtils.clamp(fp.laneX * 1.12, -pitch.HALF_WIDTH + 2.4, pitch.HALF_WIDTH - 2.4);
        if (Math.abs(supportX - carrierPos.x) < 6.8) {
          supportX = THREE.MathUtils.clamp(carrierPos.x + spreadDir * 9.5, -pitch.HALF_WIDTH + 2.4, pitch.HALF_WIDTH - 2.4);
        }
        const aheadPush =
          this.difficulty === 'beginner' || this.difficulty === 'amateur'
            ? 5.5
            : isLeadRunner
            ? 14.5
            : 3.5;
        const supportZ = THREE.MathUtils.clamp(
          carrierPos.z + aheadPush,
          -pitch.HALF_LENGTH + 7.5,
          pitch.HALF_LENGTH - 6.0,
        );
        this.steerPlayerToward(fp, supportX, supportZ, aiWalk, aiSprint, dt, prof.turnAccel);
      }
    } else if (isPresser) {
      // 5) Primary Defender Pressing & Tackling directly along Ball-to-Goal line
      const distToBall = Math.sqrt(fpDistSqToBall);
      const userHasBall = this.physics.lastTouchTeam === 'home';

      if (
        userHasBall &&
        this.incomingPassTimer > 0 &&
        prof.interceptSense > 0.25 &&
        distToBall < 11.0
      ) {
        const predX = THREE.MathUtils.clamp(ballPos.x + this.physics.ballVel.x * 0.24 * prof.interceptSense, -pitch.HALF_WIDTH + 1.2, pitch.HALF_WIDTH - 1.2);
        const predZ = THREE.MathUtils.clamp(ballPos.z + this.physics.ballVel.z * 0.24 * prof.interceptSense, -pitch.HALF_LENGTH + 1.5, pitch.HALF_LENGTH - 1.5);
        this.steerPlayerToward(fp, predX, predZ, aiWalk, aiSprint, dt, prof.turnAccel);
      } else if (userHasBall && distToBall < 4.5) {
        // Defensive Pressure: aggressively close down carrier along ball-to-goal line
        const gx = -ballPos.x;
        const gz = -pitch.HALF_LENGTH - ballPos.z;
        const gLen = Math.max(1, Math.hypot(gx, gz));
        const shade = distToBall > 1.35 ? 0.30 : 0.06;
        const closeX = ballPos.x + (gx / gLen) * shade;
        const closeZ = ballPos.z + (gz / gLen) * shade;
        this.steerPlayerToward(fp, closeX, closeZ, aiWalk, aiSprint, dt, prof.turnAccel * 1.12);
        fp.yaw = this.dampAngle(fp.yaw, Math.atan2(ballPos.x - fp.pos.x, ballPos.z - fp.pos.z), prof.turnAccel, dt);

        if (
          distToBall < prof.tackleRange &&
          fp.tackleCooldown <= 0 &&
          Math.random() < Math.min(0.85, prof.tackleRate * dt)
        ) {
          this.triggerTackleLunge(fp);
          fp.tackleCooldown = 0.44 * prof.tackleCooldownMult;
        }
      } else {
        this.steerPlayerToward(fp, ballPos.x, ballPos.z, aiWalk, aiSprint, dt, prof.turnAccel);
      }
    } else if (this.activeTeamSize === 11 && fp.formationSlot) {
      // 6A) 11v11 Zonal Out-of-Possession Block + Passing-Lane Interceptions + Automatic Formation Recovery
      const slot = fp.formationSlot;
      const ballFracZ = THREE.MathUtils.clamp(ballPos.z / pitch.HALF_LENGTH, -1, 1);
      const ballFracX = THREE.MathUtils.clamp(ballPos.x / pitch.HALF_WIDTH, -1, 1);
      let guardX = THREE.MathUtils.clamp(
        -slot.anchorXFrac * pitch.HALF_WIDTH + ballFracX * (slot.roleTier === 'def' ? 4.4 : 3.2),
        -pitch.HALF_WIDTH + 2.5,
        pitch.HALF_WIDTH - 2.5,
      );
      const dropBias = slot.roleTier === 'att' ? -2.5 : slot.roleTier === 'mid' ? -5.0 : -4.2;
      let guardZ = THREE.MathUtils.clamp(
        -slot.anchorZFrac * pitch.HALF_LENGTH + ballFracZ * (pitch.HALF_LENGTH * 0.36) + dropBias,
        -pitch.HALF_LENGTH + 7.5,
        pitch.HALF_LENGTH - 11.0,
      );
      const bVel = this.physics.ballVel;
      const bSpd = Math.hypot(bVel.x, bVel.z);
      if (this.physics.lastTouchTeam === 'home' && bSpd > 5.5 && prof.interceptSense > 0.25 && fp.pos.distanceTo(ballPos) < 12.0) {
        const bx = bVel.x / bSpd;
        const bz = bVel.z / bSpd;
        const proj = (fp.pos.x - ballPos.x) * bx + (fp.pos.z - ballPos.z) * bz;
        if (proj > 0.5 && proj < 10.5) {
          const perp = Math.abs((fp.pos.x - ballPos.x) * bz - (fp.pos.z - ballPos.z) * bx);
          if (perp < 3.4) {
            guardX = THREE.MathUtils.clamp(ballPos.x + bx * Math.min(proj + 0.5, 8.5), -pitch.HALF_WIDTH + 1.5, pitch.HALF_WIDTH - 1.5);
            guardZ = THREE.MathUtils.clamp(ballPos.z + bz * Math.min(proj + 0.5, 8.5), -pitch.HALF_LENGTH + 2.0, pitch.HALF_LENGTH - 2.0);
          }
        }
      }
      const recovering = fp.pos.z > guardZ + 4.5;
      this.steerPlayerToward(
        fp,
        guardX,
        guardZ,
        recovering ? aiWalk * 1.04 : aiWalk * 0.94,
        recovering ? aiSprint * 1.02 : aiSprint * 0.96,
        dt,
        recovering ? prof.turnAccel * 1.25 : prof.turnAccel,
      );
    } else {
      // 6B) 3v3 Compact Passing-Lane Shadow & Sweeper Cover
      let bestThreat: FieldPlayer | null = null;
      let mostDangerousHomeZ = ballPos.z;
      const activeUser = this.getActiveUserPlayer();
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const h = this.fieldPlayers[i];
        if (h.team !== 'home' || h.sentOff || !h.rig.joints.root.visible) continue;
        if (h.pos.z < mostDangerousHomeZ) mostDangerousHomeZ = h.pos.z;
        if (h.id !== activeUser.id) {
          if (!bestThreat || h.pos.z < bestThreat.pos.z) {
            bestThreat = h;
          }
        }
      }

      let hasDeeperMate = false;
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const m = this.fieldPlayers[i];
        if (m.team !== 'away' || m.id === fp.id || m.sentOff || !m.rig.joints.root.visible) continue;
        if (m.pos.distanceToSquared(ballPos) > fpDistSqToBall && m.pos.z < fp.pos.z - 1.0) {
          hasDeeperMate = true;
        }
      }

      let guardX: number;
      let guardZ: number;
      if (!hasDeeperMate || this.difficulty === 'beginner' || this.difficulty === 'amateur' || !bestThreat) {
        guardX = THREE.MathUtils.clamp(fp.laneX * 0.55 + ballPos.x * 0.45, -pitch.HALF_WIDTH + 2.5, pitch.HALF_WIDTH - 2.5);
        const depthOffset = this.difficulty === 'beginner' ? 11.0 : this.difficulty === 'amateur' ? 9.5 : 8.2;
        guardZ = THREE.MathUtils.clamp(
          Math.min(ballPos.z - depthOffset, mostDangerousHomeZ - 2.4),
          -pitch.HALF_LENGTH + 5.0,
          pitch.HALF_LENGTH - 9.5,
        );
      } else {
        const laneBlend = 0.45 + 0.35 * prof.markTightness;
        guardX = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(ballPos.x, bestThreat.pos.x, laneBlend),
          -pitch.HALF_WIDTH + 2.5,
          pitch.HALF_WIDTH - 2.5,
        );
        guardZ = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(ballPos.z, bestThreat.pos.z, laneBlend) - 1.6,
          -pitch.HALF_LENGTH + 5.5,
          pitch.HALF_LENGTH - 8.5,
        );
      }
      this.steerPlayerToward(fp, guardX, guardZ, aiWalk * 0.94, aiSprint * 0.96, dt, prof.turnAccel);
    }

    const hasBall = this.checkPlayerBallDribbleOrSteal(fp, dt, isBallHeldByGK, false);
    const speed = Math.hypot(fp.vel.x, fp.vel.z);
    fp.animState = hasBall ? 'dribble' : speed > walkSpeed * 0.92 ? 'sprint' : speed > 0.4 ? 'run' : 'idle';
  }

  private steerPlayerToward(
    fp: FieldPlayer,
    tx: number,
    tz: number,
    walkSpeed: number,
    sprintSpeed: number,
    dt: number,
    accelLambda = 10.5,
  ): void {
    const dx = tx - fp.pos.x;
    const dz = tz - fp.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.28) {
      const spd = dist > 4.2 ? sprintSpeed : Math.min(walkSpeed, dist * 3.8);
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const curSpd = Math.hypot(fp.vel.x, fp.vel.z);
      const alignDot = curSpd > 0.5 ? (fp.vel.x * dirX + fp.vel.z * dirZ) / curSpd : 1;
      const smoothLambda =
        curSpd > 2.4 && alignDot < 0.45
          ? Math.max(7.2, accelLambda * 0.78)
          : accelLambda * (0.85 + 0.2 * THREE.MathUtils.clamp(curSpd / Math.max(1, sprintSpeed), 0, 1));
      fp.vel.x = THREE.MathUtils.damp(fp.vel.x, dirX * spd, smoothLambda, dt);
      fp.vel.z = THREE.MathUtils.damp(fp.vel.z, dirZ * spd, smoothLambda, dt);
      const targetYaw = Math.atan2(fp.vel.x, fp.vel.z);
      fp.yaw = this.dampAngle(fp.yaw, targetYaw, Math.max(11, accelLambda * 1.1), dt);
    } else {
      fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, Math.max(9.5, accelLambda * 0.95), dt);
      fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, Math.max(9.5, accelLambda * 0.95), dt);
    }
    fp.pos.addScaledVector(fp.vel, dt);
    this.clampPlayerToArena(fp);
  }

  private checkPlayerBallDribbleOrSteal(
    fp: FieldPlayer,
    dt: number,
    isBallHeldByGK: boolean,
    isTackling: boolean,
  ): boolean {
    if (isBallHeldByGK || fp.kickCooldown > 0) return false;
    if (this.activeSkillCarry && this.activeSkillCarry.playerId !== fp.id && !isTackling) {
      return false;
    }
    if (this.physics.ballPos.y > 1.35) return false;

    const dx = this.physics.ballPos.x - fp.pos.x;
    const dz = this.physics.ballPos.z - fp.pos.z;
    const dist = Math.hypot(dx, dz);
    const isPassTarget = this.incomingPassReceiverId === fp.id;
    const controlRadius = isTackling ? 1.62 : isPassTarget ? 1.32 : 1.04;

    if (dist > controlRadius) return false;

    const fwdX = Math.sin(fp.yaw);
    const fwdZ = Math.cos(fp.yaw);
    const prevTouchTeam = this.physics.lastTouchTeam;
    const incomingBallSpeed = this.physics.ballVel.length();

    if (isTackling) {
      // FC Mobile clean ball-win: immediately take possession at tackler's stride with zero self-cooldown pause
      fp.tackleWonBallTimer = 0.40;
      fp.tackleTimer = 0;
      this.physics.ballPos.set(
        THREE.MathUtils.lerp(this.physics.ballPos.x, fp.pos.x + fwdX * 0.40, 0.80),
        PITCH.BALL_RADIUS,
        THREE.MathUtils.lerp(this.physics.ballPos.z, fp.pos.z + fwdZ * 0.40, 0.80),
      );
      this._tackleVel.set(fwdX * 3.1, 0, fwdZ * 3.1);
      this.physics.kickBall(
        this._tackleVel,
        this._zeroVec,
        fp.id,
        fp.team,
        false,
      );
      fp.kickCooldown = 0.08;
      this.incomingPassReceiverId = null;
      this.incomingPassTimer = 0;
      this.incomingPassIsThrough = false;
      this.audio.playKick(0.28);

      // Briefly unbalance beaten opponent so clean tackles launch immediate counter-attacks
      for (let k = 0; k < this.fieldPlayers.length; k++) {
        const opp = this.fieldPlayers[k];
        if (opp.team !== fp.team && !opp.sentOff && opp.pos.distanceToSquared(fp.pos) < 2.35) {
          opp.kickCooldown = Math.max(opp.kickCooldown, 0.58);
          opp.vel.multiplyScalar(0.22);
        }
      }

      if (prevTouchTeam !== fp.team) {
        this.commentary.announceTackle(fp.id, false);
        if (this.mode === 'vs_attack' && fp.team === 'away') {
          this.triggerVsAttackReset('CLEARED!', 0.14);
        }
      }
      return true;
    }

    if (this.mode === 'vs_attack' && fp.team === 'away' && prevTouchTeam === 'home') {
      const clearVel = this._tackleVel.set((fp.pos.x >= 0 ? 0.45 : -0.45) * 12, 3.2, 15.5);
      this.physics.kickBall(clearVel, this._zeroVec, fp.id, 'away', false);
      fp.kickCooldown = 0.55;
      fp.rig.triggerKick(false);
      this.audio.playKick(0.45);
      this.triggerVsAttackReset('CLEARED!', 0.14);
      return true;
    }

    const moveSpeed = Math.hypot(fp.vel.x, fp.vel.z);
    if (prevTouchTeam !== fp.team && incomingBallSpeed > 4.2) {
      this.commentary.announceTackle(fp.id, true);
    } else if (
      (prevTouchTeam === fp.team || this.incomingPassReceiverId === fp.id) &&
      moveSpeed < 2.2 &&
      incomingBallSpeed > 8.0
    ) {
      // Only play subtle trap animation when nearly stationary so receiving on the run stays 100% fluid
      fp.rig.triggerReceive();
    }
    if (this.incomingPassReceiverId === fp.id) {
      this.incomingPassReceiverId = null;
      this.incomingPassTimer = 0;
      this.incomingPassIsThrough = false;
    }

    // Better First Touch: adapt cushioning & directional stride carry to player movement speed, alignment, and dribbling rating
    const fpProf = this.getProfile(fp.id);
    const fpOvrNorm = THREE.MathUtils.clamp((fpProf.ovr - 75) / 45, -0.35, 1.0);
    const dribRating = THREE.MathUtils.clamp(fpProf.stats.dribbling / 100 + fpOvrNorm * 0.08, 0.45, 1.06);
    const moveAlignDot =
      moveSpeed > 0.4 && incomingBallSpeed > 1.2
        ? (fp.vel.x * this.physics.ballVel.x + fp.vel.z * this.physics.ballVel.z) / (moveSpeed * incomingBallSpeed)
        : 0.5;

    // Immediately cushion fast incoming passes on first touch based on velocity alignment & touch skill
    const relVx = this.physics.ballVel.x - fp.vel.x;
    const relVz = this.physics.ballVel.z - fp.vel.z;
    const relSpeed = Math.hypot(relVx, relVz);
    if (relSpeed > 1.8) {
      const alignedTouchFactor = THREE.MathUtils.clamp(0.85 - moveAlignDot * 0.35, 0.45, 1.15);
      const trapRetain = THREE.MathUtils.clamp((1.05 - dribRating) * 0.12 * alignedTouchFactor, 0.01, 0.18);
      this.physics.ballVel.x = fp.vel.x + relVx * trapRetain;
      this.physics.ballVel.z = fp.vel.z + relVz * trapRetain;
      this.physics.ballVel.y = Math.min(this.physics.ballVel.y * 0.12, 0);
    }

    const strideAmp = 0.042 - dribRating * 0.014;
    if (moveSpeed > 0.4 && fp.id === this.activeUserPlayerId) {
      this.dribbleStridePhase += dt * (4.2 + moveSpeed * 1.48);
    }
    const strideTap = moveSpeed > 0.45 ? Math.sin(this.dribbleStridePhase) * strideAmp : 0;
    const isTurningTight = moveSpeed > 1.2 && moveAlignDot < 0.45;
    const sprintKnockExtra = moveSpeed > 6.2 && moveAlignDot > 0.3 ? (this.sprintBoostTimer > 0 ? 0.19 : 0.12) : 0;
    const idealDist = (isTurningTight ? 0.19 : 0.23) + Math.min(0.11, moveSpeed * 0.011) + sprintKnockExtra + strideTap;
    const targetX = fp.pos.x + fwdX * idealDist;
    const targetZ = fp.pos.z + fwdZ * idealDist;

    const posBlend = Math.min(1, dt * (isTurningTight ? 36 + dribRating * 14 : 28 + dribRating * 14));
    this.physics.ballPos.x = THREE.MathUtils.lerp(this.physics.ballPos.x, targetX, posBlend);
    this.physics.ballPos.z = THREE.MathUtils.lerp(this.physics.ballPos.z, targetZ, posBlend);
    this.physics.ballPos.y = THREE.MathUtils.lerp(this.physics.ballPos.y, PITCH.BALL_RADIUS, Math.min(1, dt * 22));

    // Gently align ball velocity to player's stride (capped correction <= 2.4 m/s so it never slingshots)
    const errX = targetX - this.physics.ballPos.x;
    const errZ = targetZ - this.physics.ballPos.z;
    const errDist = Math.hypot(errX, errZ);
    const pullMag = errDist > 1e-4 ? Math.min(errDist * 8.5, 2.4) : 0;
    const pullVx = errDist > 1e-4 ? (errX / errDist) * pullMag : 0;
    const pullVz = errDist > 1e-4 ? (errZ / errDist) * pullMag : 0;

    this.physics.ballVel.x = THREE.MathUtils.lerp(this.physics.ballVel.x, fp.vel.x * 1.02 + pullVx, Math.min(1, dt * 26));
    this.physics.ballVel.z = THREE.MathUtils.lerp(this.physics.ballVel.z, fp.vel.z * 1.02 + pullVz, Math.min(1, dt * 26));
    this.physics.ballVel.y = Math.min(this.physics.ballVel.y, 0);

    // Match rolling angular momentum to turf velocity (omega = v / R)
    const spinAlpha = Math.min(1, dt * 18);
    const rollSpinX = this.physics.ballVel.z / PITCH.BALL_RADIUS;
    const rollSpinZ = -this.physics.ballVel.x / PITCH.BALL_RADIUS;
    this.physics.ballSpin.x = THREE.MathUtils.lerp(this.physics.ballSpin.x, rollSpinX, spinAlpha);
    this.physics.ballSpin.z = THREE.MathUtils.lerp(this.physics.ballSpin.z, rollSpinZ, spinAlpha);
    this.physics.ballSpin.y *= Math.max(0, 1 - 9 * dt);

    this.physics.lastTouchPlayerId = fp.id;
    this.physics.lastTouchTeam = fp.team;
    this.physics.shotActive = false;

    if (fp.team === 'home') {
      if (this.lastHomeTouchId && this.lastHomeTouchId !== fp.id) {
        this.prevHomeTouchId = this.lastHomeTouchId;
      }
      this.lastHomeTouchId = fp.id;
    }

    return true;
  }

  private clampPlayerToArena(fp: FieldPlayer): void {
    fp.pos.x = THREE.MathUtils.clamp(fp.pos.x, -this.activePitch.HALF_WIDTH - 1.8, this.activePitch.HALF_WIDTH + 1.8);
    fp.pos.z = THREE.MathUtils.clamp(fp.pos.z, -this.activePitch.HALF_LENGTH - 1.5, this.activePitch.HALF_LENGTH + 1.5);
  }

  private updateGoalkeepers(dt: number): void {
    const ballSnap = this._ballSnap;
    ballSnap.shotActive = this.physics.shotActive;
    let controlledByDribbler = false;
    if (!this.physics.shotActive && this.physics.ballPos.y < 0.55) {
      for (let j = 0; j < this.fieldPlayers.length; j++) {
        const p = this.fieldPlayers[j];
        if (p.rig.joints.root.visible && p.pos.distanceToSquared(this.physics.ballPos) < 1.32) {
          controlledByDribbler = true;
          break;
        }
      }
    }
    ballSnap.isControlledByDribbler = controlledByDribbler;

    const userInput = this.getInputMoveDir();
    const userRushingGk =
      (this.keys.has('KeyZ') || this.touchGkRushTimer > 0) &&
      !this.paused &&
      !this.fullTime &&
      this.mode !== 'practice';
    let homeGkHoldingRef: GoalkeeperController | null = null;

    for (let i = 0; i < this.goalkeepers.length; i++) {
      const gk = this.goalkeepers[i];
      if (!gk.rig.joints.root.visible) continue;

      if (gk.side === 'home' && gk.manualControl) {
        gk.setManualRush(userRushingGk);
        if (gk.state === 'HOLDING') {
          homeGkHoldingRef = gk;
          gk.setManualMove(userInput.x, userInput.y);
          gk.rig.setActiveIndicator(true, 0x38bdf8);
        } else {
          gk.rig.setActiveIndicator(userRushingGk && gk.state === 'GUARD', 0x38bdf8);
        }
      } else {
        gk.rig.setActiveIndicator(false);
      }

      let closestMate: FieldPlayer | null = null;
      let minDistSq = Infinity;
      for (let j = 0; j < this.fieldPlayers.length; j++) {
        const p = this.fieldPlayers[j];
        if (p.team === gk.side && !p.sentOff && p.rig.joints.root.visible) {
          const dSq = p.pos.distanceToSquared(gk.pos);
          if (dSq < minDistSq) {
            minDistSq = dSq;
            closestMate = p;
          }
        }
      }

      if (closestMate) {
        this._gkDistTarget.copy(closestMate.pos);
      } else {
        this._gkDistTarget.set(0, 0, 0);
      }

      // Smart Goalkeeper Reactions: pass nearest threatening attacker position & velocity relative to this GK's goal
      const oppSide: TeamSide = gk.side === 'home' ? 'away' : 'home';
      const defendGoalZ = gk.side === 'home' ? this.activePitch.HALF_LENGTH : -this.activePitch.HALF_LENGTH;
      let nearestAttacker: FieldPlayer | null = null;
      let bestThreatDistSq = Infinity;
      for (let j = 0; j < this.fieldPlayers.length; j++) {
        const att = this.fieldPlayers[j];
        if (att.team !== oppSide || att.sentOff || !att.rig.joints.root.visible) continue;
        const dGoalSq = att.pos.x * att.pos.x + (att.pos.z - defendGoalZ) * (att.pos.z - defendGoalZ);
        if (dGoalSq < bestThreatDistSq) {
          bestThreatDistSq = dGoalSq;
          nearestAttacker = att;
        }
      }
      if (nearestAttacker) {
        this._gkAttackerPos.copy(nearestAttacker.pos);
        this._gkAttackerVel.copy(nearestAttacker.vel);
        ballSnap.attackerPos = this._gkAttackerPos;
        ballSnap.attackerVel = this._gkAttackerVel;
      } else {
        ballSnap.attackerPos = undefined;
        ballSnap.attackerVel = undefined;
      }

      gk.update(
        dt,
        ballSnap,
        (side, dir, power, loftY) => {
          const vel = dir.multiplyScalar(power);
          vel.y = loftY;
          this.physics.kickBall(vel, this._zeroVec, side === 'home' ? 'gk_home' : 'gk_away', side, false);
          this.audio.playKick(power > 22 ? 0.65 : 0.42);
        },
        this._gkDistTarget,
      );
    }

    if (homeGkHoldingRef) {
      const explicitTargetValid =
        this.manualPassTargetTimer > 0 && this.manualPassTargetId !== null;
      const distTarget = explicitTargetValid
        ? this.fieldPlayers.find(
            (p) => p.team === 'home' && !p.sentOff && p.id === this.manualPassTargetId,
          ) || this.pickBestGkDistributionTarget(homeGkHoldingRef, false)
        : this.pickBestGkDistributionTarget(homeGkHoldingRef, false);
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const p = this.fieldPlayers[i];
        const isTarget = distTarget !== null && p.id === distTarget.id;
        p.rig.setActiveIndicator(isTarget, 0x00e072);
        p.rig.setPassTargetIndicator(
          isTarget,
          explicitTargetValid && p.id === this.manualPassTargetId,
        );
      }
    } else if (this.mode !== 'menu') {
      const activeUser = this.getActiveUserPlayer();
      const userControlsBall =
        this.mode !== 'practice' &&
        !this.isSkillBallLocked() &&
        activeUser.pos.distanceToSquared(this.physics.ballPos) < 2.25 &&
        !this.isOpponentControllingBall(activeUser);
      const explicitTargetValid =
        this.manualPassTargetTimer > 0 &&
        this.manualPassTargetId !== null &&
        this.manualPassTargetId !== activeUser.id;
      let passTargetId: string | null = explicitTargetValid ? this.manualPassTargetId : null;
      if (!passTargetId && userControlsBall) {
        const input = this.getInputMoveDir();
        const hasAim = Math.hypot(input.x, input.y) > 0.14;
        const aimX = hasAim ? input.x : Math.sin(activeUser.yaw);
        const aimZ = hasAim ? input.y : Math.cos(activeUser.yaw);
        const norm = Math.max(0.001, Math.hypot(aimX, aimZ));
        const ux = aimX / norm;
        const uz = aimZ / norm;
        let bestScore = -999;
        for (let i = 0; i < this.fieldPlayers.length; i++) {
          const m = this.fieldPlayers[i];
          if (m.team !== 'home' || m.id === activeUser.id || m.sentOff || !m.rig.joints.root.visible) continue;
          const dx = m.pos.x - activeUser.pos.x;
          const dz = m.pos.z - activeUser.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.8 || dist > 80) continue;
          const align = (dx / dist) * ux + (dz / dist) * uz;
          const score = align * 3.4 + (align > 0.45 ? 0.65 : 0) - dist * 0.012;
          if (score > bestScore) {
            bestScore = score;
            passTargetId = m.id;
          }
        }
      }
      for (let i = 0; i < this.fieldPlayers.length; i++) {
        const p = this.fieldPlayers[i];
        const isActive = p.team === 'home' && !p.sentOff && p.id === this.activeUserPlayerId;
        p.rig.setActiveIndicator(isActive);
        p.rig.setPassTargetIndicator(
          passTargetId !== null && p.id === passTargetId,
          explicitTargetValid && p.id === this.manualPassTargetId,
        );
      }
    }
  }

  private getPhysicsCallbacks() {
    return {
      enableSetPieces:
        this.mode !== 'practice' &&
        this.mode !== 'menu' &&
        !this.fullTime &&
        !this.replayActive &&
        this.goalCelebrationTimer <= 0,
      onGoalScored: (scoringTeam: TeamSide, shotKmh: number, isTopBins: boolean) => {
        if (this.goalCelebrationTimer > 0) return;

        if (this.mode === 'vs_attack') {
          if (scoringTeam !== 'home') return;
          this.homeScore++;
          const scorerProfile = this.getProfile(this.physics.lastTouchPlayerId);
          this.homeGoalsByPlayer[scorerProfile.id] =
            (this.homeGoalsByPlayer[scorerProfile.id] || 0) + 1;
          if (this.prevHomeTouchId && this.prevHomeTouchId !== scorerProfile.id) {
            this.homeAssistsByPlayer[this.prevHomeTouchId] =
              (this.homeAssistsByPlayer[this.prevHomeTouchId] || 0) + 1;
          }
          this.lastHomeTouchId = null;
          this.prevHomeTouchId = null;
          this.stats.streakSaves = 0;

          this.audio.playNetSwish();
          this.audio.playGoalFanfare();
          this.audio.triggerCrowdRoar(1.1);
          this.stadium.triggerCrowdExcitement(1.3);
          this.gamepad.rumble(0.75, 0.55, 220);
          const scorerFp = this.fieldPlayers.find((p) => p.id === scorerProfile.id);
          scorerFp?.rig.triggerCelebration(scorerProfile.celebration);
          this.triggerVsAttackReset(isTopBins ? 'TOP BINS GOAL!' : 'GOAL!', 0.28);
          return;
        }

        if (this.mode === 'practice') {
          if (this.practiceDrill === 'freekick') {
            this.freeKickShotResultScored = true;
            this.stats.practiceGoals++;
            this.homeScore++;
            const curveBonus = this.freeKickLastCurveDeg >= 10 ? 150 : 0;
            this.skillScore += 150 + curveBonus;
            this.audio.playNetSwish();
            this.audio.playGoalFanfare();
            this.audio.triggerCrowdRoar(0.85);
            this.stadium.triggerCrowdExcitement(0.95);
            if (!this.freeKickWaitingReset) {
              this.freeKickWaitingReset = true;
              this.freeKickResetTimer = 1.05;
            }
            if (curveBonus > 0) {
              this.setSkillBanner(`CURLED GOAL! +${150 + curveBonus}`, 'lime', 1.2);
            } else {
              this.setSkillBanner('GOAL! +150', 'lime', 1.1);
            }
            return;
          }
          if (this.practiceDrill === 'penalty') {
            if (scoringTeam === 'home' && this.penaltyPhase === 'kick_flight') {
              this.homeScore++;
              this.stats.practiceGoals++;
              this.skillCombo = Math.min(5, this.skillCombo + 1);
              this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
              this.skillScore += 300 * this.skillCombo;
              this.penaltyHomeResults.push('goal');
              this.audio.playNetSwish();
              this.audio.playGoalFanfare();
              this.audio.triggerCrowdRoar(0.9);
              this.setSkillBanner(isTopBins ? 'TOP BINS PENALTY!' : 'PENALTY SCORED!', 'lime', 1.2);
              this.penaltyPhase = 'round_result';
              this.penaltyPhaseTimer = 1.15;
            } else if (scoringTeam === 'away' && this.penaltyPhase === 'save_flight') {
              this.awayScore++;
              this.skillCombo = 1;
              this.penaltyAwayResults.push('goal');
              this.audio.playNetSwish();
              this.setSkillBanner('CPU SCORED!', 'rose', 1.2);
              this.penaltyPhase = 'round_result';
              this.penaltyPhaseTimer = 1.15;
            }
            return;
          }
          if (this.practiceDrill === 'dribbling' && scoringTeam === 'home') {
            if (this.dribblingFinishReady && !this.skillFinished) {
              this.homeScore++;
              this.stats.practiceGoals++;
              const timeBonus = Math.round((this.skillTimeLeftSec ?? 0) * 120);
              this.skillScore += 600 + timeBonus;
              this.completeSkillCourse(this.skillScore >= 2400 ? 3 : this.skillScore >= 1600 ? 2 : 1, `COURSE COMPLETE! +${600 + timeBonus}`);
              this.audio.playNetSwish();
              this.audio.playGoalFanfare();
              this.audio.triggerCrowdRoar(1.0);
              return;
            }
          }
          if (
            scoringTeam === 'home' &&
            (this.practiceDrill === 'finesse' ||
              this.practiceDrill === 'power_shot' ||
              this.practiceDrill === 'skills' ||
              this.practiceDrill === 'counter')
          ) {
            const pts = 300 + (isTopBins ? 150 : 0) + (shotKmh >= 98 ? 150 : 0);
            this.skillScore += pts;
            const stars: 0 | 1 | 2 | 3 =
              this.skillScore >= 1200 ? 3 : this.skillScore >= 700 ? 2 : 1;
            this.skillStarsEarned = stars;
            this.saveSkillHighScore(this.practiceDrill, this.skillScore);
            recordAcademyResult(this.practiceDrill, this.skillScore, stars);
            const label =
              this.practiceDrill === 'finesse'
                ? isTopBins
                  ? `FINESSE TOP BINS! +${pts}`
                  : `FINESSE GOAL! +${pts}`
                : this.practiceDrill === 'power_shot'
                ? `POWER ROCKET ${shotKmh} KM/H! +${pts}`
                : this.practiceDrill === 'skills'
                ? `SKILL MOVE GOAL! +${pts}`
                : `COUNTER ATTACK GOAL! +${pts}`;
            this.setSkillBanner(label, 'gold', 2.0);
          }
        }

        if (scoringTeam === 'home') {
          this.homeScore++;
          if (this.mode === 'practice') this.stats.practiceGoals++;
        } else {
          this.awayScore++;
        }

        const scorerProfile = this.getProfile(this.physics.lastTouchPlayerId);
        if (scoringTeam === 'home') {
          this.homeGoalsByPlayer[scorerProfile.id] =
            (this.homeGoalsByPlayer[scorerProfile.id] || 0) + 1;
          if (this.prevHomeTouchId && this.prevHomeTouchId !== scorerProfile.id) {
            this.homeAssistsByPlayer[this.prevHomeTouchId] =
              (this.homeAssistsByPlayer[this.prevHomeTouchId] || 0) + 1;
          }
          this.lastHomeTouchId = null;
          this.prevHomeTouchId = null;
        }
        this.celebrationScorerId = scorerProfile.id;
        this.goalCelebrationTimer = 2.65;
        this.goalImpactSlowMoTimer = 0.22;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        this.camShakeTrauma = Math.max(this.camShakeTrauma, 0.68);
        this.shotCamKick = Math.max(this.shotCamKick, 1.55);
        this.replayTailFramesLeft = 24;
        this.replayScoringTeam = scoringTeam;
        this.replayScorerName = scorerProfile.name.toUpperCase();
        this.replayShotKmh = shotKmh;
        this.stats.streakSaves = 0;

        const elapsedMatchSec = Math.max(1, this.totalDurationSeconds - this.clockSeconds);
        const matchMin = Math.min(90, Math.max(1, Math.round((elapsedMatchSec / this.totalDurationSeconds) * 90)));

        this.goalBanner = {
          active: true,
          team: scoringTeam,
          scorerId: scorerProfile.id,
          scorerProfile,
          scorerName: scorerProfile.name.toUpperCase(),
          scorerNumber: scorerProfile.number,
          shotKmh,
          isTopBins,
          minuteText: `${matchMin}'`,
        };

        this.audio.playNetSwish();
        this.audio.playGoalFanfare();
        this.audio.triggerCrowdRoar(1.35);
        this.stadium.triggerCrowdExcitement(1.65);
        this.stadium.triggerGoalLightPulse(1.4);
        this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, 18, 4.8);
        this.commentary.announceGoal(
          isTopBins,
          this.isGoldenGoal,
          scorerProfile.id,
          scorerProfile.celebration,
        );
        this.gamepad.rumble(0.92, 0.72, 360);

        const scorerFp = this.fieldPlayers.find((p) => p.id === scorerProfile.id);
        scorerFp?.rig.triggerCelebration(scorerProfile.celebration);
      },
      onPostHit: () => {
        this.audio.playPostClang();
        this.audio.triggerCrowdRoar(0.5);
        this.commentary.announcePostHit();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
        this.camShakeTrauma = Math.max(this.camShakeTrauma, 0.56);
        this.gamepad.rumble(0.65, 0.4, 180);
        this.showTransientEvent('OFF THE WOODWORK!');
      },
      onNetImpact: (defendingSide: TeamSide, pos: THREE.Vector3, speed: number) => {
        const boosted = THREE.MathUtils.clamp(speed * 1.18, 0.55, 1.58);
        this.replayBuffer.markNetImpact(defendingSide, boosted);
        this.stadium.triggerNetRipple(defendingSide, pos, boosted);
      },
      onGoalkeeperSave: (gkSide: TeamSide, kind: 'caught' | 'parried', shotKmh: number) => {
        if (gkSide === 'home') this.stats.homeSaves++;
        else this.stats.awaySaves++;
        if (this.mode === 'practice') this.stats.streakSaves++;
        this.audio.playSave();
        this.audio.triggerCrowdRoar(0.65);
        this.stadium.triggerCrowdExcitement(0.65);
        if (shotKmh > 68 || kind === 'parried') {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
          this.camShakeTrauma = Math.max(this.camShakeTrauma, kind === 'parried' ? 0.34 : 0.22);
        }
        const gk = this.goalkeepers.find((g) => g.side === gkSide);
        this.commentary.announceSave(gk?.rig.profile.id, kind);
        this.showTransientEvent(
          kind === 'caught' ? `CLEAN CATCH (${shotKmh} KM/H)` : `DIVING SAVE (${shotKmh} KM/H)`,
        );
        if (this.mode === 'practice' && this.practiceDrill === 'penalty') {
          if (gkSide === 'away' && this.penaltyPhase === 'kick_flight') {
            this.skillCombo = 1;
            this.penaltyHomeResults.push('save');
            this.setSkillBanner('SAVED BY KEEPER!', 'rose', 1.2);
            this.penaltyPhase = 'round_result';
            this.penaltyPhaseTimer = 1.15;
          } else if (gkSide === 'home' && this.penaltyPhase === 'save_flight') {
            this.skillCombo = Math.min(5, this.skillCombo + 1);
            this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
            this.skillScore += 400 * this.skillCombo;
            this.penaltyAwayResults.push('save');
            this.audio.playRewardChime();
            this.setSkillBanner(`WHAT A SAVE! +${400 * this.skillCombo}`, 'cyan', 1.25);
            this.penaltyPhase = 'round_result';
            this.penaltyPhaseTimer = 1.15;
          }
        }
        if (this.mode === 'vs_attack' && gkSide === 'away') {
          if (kind === 'caught' || this.physics.ballVel.z > 3.5) {
            this.triggerVsAttackReset('SAVED!', 0.14);
          } else {
            this.vsAttackSaveGraceTimer = 0.34;
          }
        }
      },
      onNearMiss: (_shootingTeam: TeamSide, _shotKmh: number, overBar: boolean) => {
        this.commentary.announceNearMiss(this.physics.lastTouchPlayerId, overBar);
      },
      onOutOfBounds: (kind: SetPieceKind, awardingTeam: TeamSide, spotX: number, spotZ: number) => {
        if (this.mode === 'vs_attack') {
          this.triggerVsAttackReset(kind === 'throw_in' ? 'OUT OF PLAY!' : 'OFF TARGET!', 0.10);
          return;
        }
        this.startSetPiece(kind, awardingTeam, spotX, spotZ);
      },
      onBounce: (speed: number) => {
        if (speed > 2.6) {
          this.audio.playBounce(Math.min(1, speed / 12));
        }
        if (speed > 4.2) {
          const burst = speed > 10.5 ? 7 : 4;
          this.spawnTurfBurst(this.physics.ballPos.x, this.physics.ballPos.z, burst, 1.9 + Math.min(1.4, speed * 0.08));
        }
      },
    };
  }

  private syncStadiumGrassFocus(): void {
    const bp = this.replayActive ? this.physics.ballPos : this.physics.visualBallPos;
    let focusX = bp.x;
    let focusZ = bp.z;
    if (this.mode === 'menu') {
      focusX = this.selectedStar === 'messi' ? -1.4 : this.selectedStar === 'pele' ? 1.4 : 0;
      focusZ = 0;
    } else if (this.walkoutTimer > 0) {
      focusX = this.camera.position.x * 0.35;
      focusZ = this.camera.position.z * 0.35;
    }

    const dSq = this._grassTrampleDistSq;
    const tr = this._grassTrampleScratch;
    dSq[0] = 1e9;
    dSq[1] = 1e9;
    dSq[2] = 1e9;
    dSq[3] = 1e9;
    tr[0].x = 0; tr[0].z = -100;
    tr[1].x = 0; tr[1].z = -100;
    tr[2].x = 0; tr[2].z = -100;
    tr[3].x = 0; tr[3].z = -100;

    // Zero-GC insertion of the 4 closest visible actors to the focus/ball
    for (let i = 0; i < this.fieldPlayers.length; i++) {
      const fp = this.fieldPlayers[i];
      if (fp.sentOff || !fp.rig.joints.root.visible) continue;
      const dx = fp.pos.x - focusX;
      const dz = fp.pos.z - focusZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= dSq[3]) continue;
      let ins = 3;
      while (ins > 0 && distSq < dSq[ins - 1]) {
        dSq[ins] = dSq[ins - 1];
        tr[ins].x = tr[ins - 1].x;
        tr[ins].z = tr[ins - 1].z;
        ins--;
      }
      dSq[ins] = distSq;
      tr[ins].x = fp.pos.x;
      tr[ins].z = fp.pos.z;
    }
    for (let i = 0; i < this.goalkeepers.length; i++) {
      const gk = this.goalkeepers[i];
      if (!gk.rig.joints.root.visible) continue;
      const dx = gk.pos.x - focusX;
      const dz = gk.pos.z - focusZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= dSq[3]) continue;
      let ins = 3;
      while (ins > 0 && distSq < dSq[ins - 1]) {
        dSq[ins] = dSq[ins - 1];
        tr[ins].x = tr[ins - 1].x;
        tr[ins].z = tr[ins - 1].z;
        ins--;
      }
      dSq[ins] = distSq;
      tr[ins].x = gk.pos.x;
      tr[ins].z = gk.pos.z;
    }

    this.stadium.updateGrassFocus(focusX, focusZ, bp.x, bp.z, bp.y, tr);
  }

  private spawnTurfBurst(x: number, z: number, count: number, spreadSpeed: number): void {
    if (this.isSoftwareGl) return;
    for (let i = 0; i < count; i++) {
      const idx = this.tpCursor;
      this.tpCursor = (this.tpCursor + 1) % SoccerEngine.MAX_TURF_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * spreadSpeed;
      const i3 = idx * 3;
      this.tpActive[idx] = 1;
      this.tpPos[i3] = x + (Math.random() - 0.5) * 0.28;
      this.tpPos[i3 + 1] = 0.04 + Math.random() * 0.06;
      this.tpPos[i3 + 2] = z + (Math.random() - 0.5) * 0.28;
      this.tpVel[i3] = Math.cos(angle) * spd;
      this.tpVel[i3 + 1] = 1.65 + Math.random() * 2.55;
      this.tpVel[i3 + 2] = Math.sin(angle) * spd;
      const maxL = 0.36 + Math.random() * 0.26;
      this.tpLife[idx] = maxL;
      this.tpMaxLife[idx] = maxL;
      this.tpScale[idx] = 0.8 + Math.random() * 0.7;
    }
    this.tpHasActive = true;
  }

  private updateTurfParticles(dt: number): void {
    if (!this.tpHasActive) return;
    let stillActive = false;
    for (let i = 0; i < SoccerEngine.MAX_TURF_PARTICLES; i++) {
      if (!this.tpActive[i]) continue;
      this.tpLife[i] -= dt;
      if (this.tpLife[i] <= 0) {
        this.tpActive[i] = 0;
        this._tpDummy.scale.setScalar(0);
        this._tpDummy.updateMatrix();
        this.turfParticlesMesh.setMatrixAt(i, this._tpDummy.matrix);
        continue;
      }
      stillActive = true;
      const i3 = i * 3;
      this.tpVel[i3 + 1] -= 9.5 * dt;
      this.tpPos[i3] += this.tpVel[i3] * dt;
      this.tpPos[i3 + 1] = Math.max(0.02, this.tpPos[i3 + 1] + this.tpVel[i3 + 1] * dt);
      this.tpPos[i3 + 2] += this.tpVel[i3 + 2] * dt;

      const t = this.tpLife[i] / this.tpMaxLife[i];
      this._tpDummy.position.set(this.tpPos[i3], this.tpPos[i3 + 1], this.tpPos[i3 + 2]);
      this._tpDummy.rotation.set(t * 8.2 + i, t * 5.4 + i * 0.7, t * 4.3);
      this._tpDummy.scale.setScalar(this.tpScale[i] * Math.min(1, t * 1.4));
      this._tpDummy.updateMatrix();
      this.turfParticlesMesh.setMatrixAt(i, this._tpDummy.matrix);
    }
    this.turfParticlesMesh.instanceMatrix.needsUpdate = true;
    this.tpHasActive = stillActive;
  }

  private syncBallVisuals(): void {
    const bPos = this.replayActive ? this.physics.ballPos : this.physics.visualBallPos;
    const bQuat = this.replayActive ? this.physics.ballQuat : this.physics.visualBallQuat;

    this.ballRoot.position.copy(bPos);
    this.ballRoot.quaternion.copy(bQuat);

    // Contact shadow shrinks softly with altitude
    const alt = Math.max(0, bPos.y - PITCH.BALL_RADIUS);
    const shadowScale = THREE.MathUtils.clamp(1 - alt * 0.14, 0.35, 1.0);
    this.ballShadowDisc.position.set(bPos.x, 0.018, bPos.z);
    this.ballShadowDisc.scale.setScalar(shadowScale);
    (this.ballShadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.48 * shadowScale;

    // Ground aim chevron when user controls ball in Pro Camera or Practice
    const active = this.getActiveUserPlayer();
    const showAim =
      this.mode !== 'menu' &&
      !this.paused &&
      !this.replayActive &&
      (this.cameraMode === 'pro' || this.mode === 'practice') &&
      active.pos.distanceTo(bPos) < 2.1;

    this.aimChevron.visible = showAim;
    if (showAim) {
      this.aimChevron.position.set(
        bPos.x + Math.sin(active.yaw) * 1.15,
        0.028,
        bPos.z + Math.cos(active.yaw) * 1.15,
      );
      this.aimChevron.rotation.z = active.yaw;
    }
  }

  private setCameraFovSmooth(targetFov: number, lambda: number, dt: number): void {
    const prevFov = this.camera.fov;
    const nextFov = THREE.MathUtils.damp(prevFov, targetFov, lambda, dt);
    if (Math.abs(nextFov - prevFov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateCamera(dt: number): void {
    if (this.goalCelebrationTimer > 0 && (this.celebrationScorerId || this.mpCelebrationScorerSlot !== null)) {
      const scorer =
        this.isFriendMatch && this.mpCelebrationScorerSlot !== null
          ? this.fieldPlayers[this.mpCelebrationScorerSlot]
          : this.fieldPlayers.find((p) => p.id === this.celebrationScorerId);
      if (scorer) {
        const celType = this.getProfile(scorer.id).celebration || 'fist_pump';
        const celElapsed = Math.max(0, 2.65 - this.goalCelebrationTimer);
        // Track Ronaldo's 180-degree spin cleanly so his Siuuu landing faces straight into the camera
        const orbitAngle =
          celType === 'siuuu'
            ? 0.38 + THREE.MathUtils.clamp((celElapsed - 0.35) / 0.72, 0, 1) * 2.38
            : 0.44;
        const camDist = celType === 'sky_point' ? 3.45 : 3.75;
        this.camPosTarget.set(
          scorer.pos.x + Math.sin(scorer.yaw + orbitAngle) * camDist,
          celType === 'siuuu' ? 1.56 : 1.66,
          scorer.pos.z + Math.cos(scorer.yaw + orbitAngle) * camDist,
        );
        this.camLookTarget.set(scorer.pos.x, 1.24, scorer.pos.z);
        this.setCameraFovSmooth(40, 7, dt);
        this.dampCamera(dt, 7.5);
        return;
      }
    }

    const ball = this.physics.visualBallPos;
    const active = this.getActiveUserPlayer();
    const zSign = this.isFriendMatch && this.friendSide === 'away' ? -1 : 1;

    // Dedicated crisp cameras for the 4 Skill Game Modes
    if (this.mode === 'practice') {
      if (this.practiceDrill === 'freekick') {
        const bx = this.physics.ballPos.x;
        const bz = this.physics.ballPos.z;
        const dx = -bx;
        const dz = -PITCH.HALF_LENGTH - bz;
        const len = Math.max(1, Math.hypot(dx, dz));
        const ux = dx / len;
        const uz = dz / len;
        this.camPosTarget.set(bx - ux * 5.6, 2.22, bz - uz * 5.6);
        this.camLookTarget.set(
          THREE.MathUtils.lerp(0, ball.x, 0.22),
          1.32,
          -PITCH.HALF_LENGTH + 0.5,
        );
        this.setCameraFovSmooth(49, 7, dt);
        this.dampCamera(dt, 7.5);
        return;
      }
      if (this.practiceDrill === 'penalty') {
        if (this.penaltyPhase === 'save_ready' || this.penaltyPhase === 'save_flight') {
          // Behind Home Goal looking out at AI Penalty Taker
          this.camPosTarget.set(0, 2.65, PITCH.HALF_LENGTH + 3.9);
          this.camLookTarget.set(ball.x * 0.35, 1.15, PITCH.HALF_LENGTH - PITCH.PENALTY_SPOT_DIST - 1.5);
          this.setCameraFovSmooth(50, 8, dt);
          this.dampCamera(dt, 8.5);
        } else {
          // Behind Penalty Spot looking into Away Goal
          this.camPosTarget.set(0, 2.35, -PITCH.HALF_LENGTH + PITCH.PENALTY_SPOT_DIST + 6.4);
          this.camLookTarget.set(ball.x * 0.35, 1.35, -PITCH.HALF_LENGTH);
          this.setCameraFovSmooth(47, 8, dt);
          this.dampCamera(dt, 8.5);
        }
        return;
      }
      if (this.practiceDrill === 'dribbling') {
        this.camPosTarget.set(active.pos.x * 0.72, 6.8, active.pos.z + 9.2);
        this.camLookTarget.set(active.pos.x * 0.85, 0.7, active.pos.z - 8.5);
        this.setCameraFovSmooth(48, 7, dt);
        this.dampCamera(dt, 8.0);
        return;
      }
      if (this.practiceDrill === 'passing') {
        this.camPosTarget.set(active.pos.x * 0.5, 12.2, -1.5);
        this.camLookTarget.set(ball.x * 0.35, 0.6, -24.0);
        this.setCameraFovSmooth(46, 7, dt);
        this.dampCamera(dt, 7.0);
        return;
      }
    }

    if (this.cameraMode === 'pro') {
      // EA FC Pro Camera: behind active player looking toward opponent goal (-Z for home, +Z for away)
      const followTarget =
        this.mode === 'practice'
          ? this._v1.copy(active.pos)
          : this._v1.copy(active.pos).lerp(ball, 0.35);
      this.camPosTarget.set(
        followTarget.x * 0.92,
        3.15,
        followTarget.z + 6.9 * zSign,
      );
      this.camLookTarget.set(
        followTarget.x * 0.65 + this.mouseSteerX * 2.2 * zSign,
        1.15,
        followTarget.z - 12.5 * zSign,
      );
      const sprinting =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchSprinting ||
        this.gpSprinting;
      this.setCameraFovSmooth(sprinting ? 64 : 56, 7, dt);
      this.dampCamera(dt, 9);
    } else if (this.cameraMode === 'stadium') {
      // High-Angle Stadium Broadcast Camera: keeps both goals AND the near/bottom touchline + corners cleanly visible
      const pitch = this.activePitch;
      const scale11 = this.activeTeamSize === 11 ? 1.15 : 1.0;
      const aspect = Math.max(1.15, this.camera.aspect || 1.778);
      const fovDeg = THREE.MathUtils.clamp(29.5 + Math.max(0, 1.72 - aspect) * 10.5, 29.5, 36.5);
      const nearHalfSpanZ = 48.0 * scale11 * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * aspect;
      const goalEdgeZ = pitch.HALF_LENGTH + pitch.GOAL_DEPTH + 1.5;
      const goalTrackZ = Math.max(12.0, goalEdgeZ - nearHalfSpanZ * 0.90);

      const midZ = ball.z * 0.88;
      const goalBlend = THREE.MathUtils.smoothstep(Math.abs(ball.z), 5.0, pitch.HALF_LENGTH * 0.48);
      const endTargetZ = Math.sign(ball.z || -1) * goalTrackZ;
      const rawTrackZ = THREE.MathUtils.lerp(midZ, endTargetZ, goalBlend);
      const trackZ = THREE.MathUtils.clamp(
        THREE.MathUtils.clamp(rawTrackZ, -goalTrackZ, goalTrackZ),
        ball.z - (nearHalfSpanZ - 4.8),
        ball.z + (nearHalfSpanZ - 4.8),
      );
      const nearDot = ball.x * zSign;
      const lookXMag =
        nearDot >= 0
          ? THREE.MathUtils.clamp(2.8 * scale11 + nearDot * 0.56, 2.8 * scale11, 18.8 * scale11)
          : THREE.MathUtils.clamp(2.8 * scale11 + nearDot * 0.44, -10.5 * scale11, 2.8 * scale11);
      const trackX = lookXMag * zSign;
      this.camPosTarget.set(45.0 * scale11 * zSign + trackX, 35.0 * scale11, trackZ);
      this.camLookTarget.set(trackX, 0.45, trackZ);
      this.setCameraFovSmooth(fovDeg, 6, dt);
      this.dampCamera(dt, 5.5);
    } else if (this.cameraMode === 'dynamic') {
      // Dynamic End-to-End Stadium Camera (tight FC Mobile behind-play framing)
      const scale11 = this.activeTeamSize === 11 ? 1.12 : 1.0;
      this.camPosTarget.set(ball.x * 0.58, 9.6 * scale11, ball.z + 14.5 * scale11 * zSign);
      this.camLookTarget.set(ball.x * 0.70, 1.0, ball.z - 6.5 * zSign);
      this.setCameraFovSmooth(42, 6, dt);
      this.dampCamera(dt, 6.5);
    } else {
      // Tele Broadcast Camera: Closer, punchier EA SPORTS FC Mobile 26 touchline framing (proportionally zoomed for 11v11)
      const pitch = this.activePitch;
      const scale11 = this.activeTeamSize === 11 ? 1.16 : 1.0;
      this.shotCamKick = THREE.MathUtils.damp(this.shotCamKick, 0, 8.2, dt);
      // Power Shot Wind-Up Zoom: subtle cinematic FOV tighten while charging power shots
      const wantPowerZoom =
        this.chargingKind === 'power'
          ? 1.0
          : this.chargingKind !== 'none' && this.chargeLevel > 0.65
          ? 0.55
          : 0.0;
      this.powerZoomAmount = THREE.MathUtils.damp(this.powerZoomAmount, wantPowerZoom, 8.5, dt);

      const aspect = Math.max(1.15, this.camera.aspect || 1.778);
      const fovDeg =
        THREE.MathUtils.clamp(36.0 + Math.max(0, 1.72 - aspect) * 9.0, 36.0, 42.0) +
        this.shotCamKick * 1.45 -
        this.powerZoomAmount * 5.6;
      const nearDot = ball.x * zSign;
      const camXMag =
        THREE.MathUtils.clamp(27.5 * scale11 + nearDot * 0.44, 22.0 * scale11, 35.0 * scale11) -
        this.powerZoomAmount * 2.8;
      const lookXMag = THREE.MathUtils.clamp(nearDot * 0.46, -9.0 * scale11, 9.0 * scale11);
      const maxTrackZ = pitch.HALF_LENGTH - 9.5;
      const ballLeadZ = ball.z + THREE.MathUtils.clamp(this.physics.ballVel.z * 0.14, -4.5, 4.5);
      const trackZ = THREE.MathUtils.clamp(ballLeadZ * 0.90, -maxTrackZ, maxTrackZ);

      this.camPosTarget.set(
        camXMag * zSign,
        14.5 * (this.activeTeamSize === 11 ? 1.14 : 1.0) - this.shotCamKick * 0.35 - this.powerZoomAmount * 1.25,
        trackZ + 1.3 * zSign,
      );
      this.camLookTarget.set(lookXMag * zSign, 0.72, trackZ - 1.2 * zSign);
      this.setCameraFovSmooth(fovDeg, 8.2, dt);
      this.dampCamera(dt, 7.8);
    }
  }

  private completeSkillCourse(stars: 0 | 1 | 2 | 3, headline: string): void {
    this.skillFinished = true;
    this.skillStarsEarned = stars;
    this.saveSkillHighScore(this.practiceDrill, this.skillScore);
    recordAcademyResult(this.practiceDrill, this.skillScore, stars);
    this.setSkillBanner(headline, 'gold', 4.0);
    this.audio.playRewardChime();
    this.onSkillGameComplete?.({
      drill: this.practiceDrill,
      score: this.skillScore,
      starsEarned: stars,
    });
    this.emitHud(1);
  }

  private updateSkillGames(dt: number): void {
    if (this.skillBannerTimer > 0) {
      this.skillBannerTimer = Math.max(0, this.skillBannerTimer - dt);
      if (this.skillBannerTimer <= 0 && !this.skillFinished) {
        this.skillBannerText = null;
      }
    }

    this.skillArena.update(
      dt,
      this.elapsed,
      this.practiceDrill,
      this.dribblingNextGate,
      this.dribblingFinishReady,
      this.passingRequiredKind,
    );

    if (this.skillFinished) return;

    const ballPos = this.physics.ballPos;
    const ballVel = this.physics.ballVel;

    if (this.practiceDrill === 'freekick') {
      // Check wall mannequin collision & goal targets
      if (this.freeKickFlightTimer > 0) {
        this.freeKickFlightTimer += dt;
        if (this.skillArena.checkWallCollision(ballPos, ballVel)) {
          this.audio.playPostClang();
          this.skillCombo = 1;
          this.setSkillBanner('BLOCKED BY WALL!', 'rose', 1.2);
          if (!this.freeKickWaitingReset) {
            this.freeKickWaitingReset = true;
            this.freeKickResetTimer = 0.95;
          }
        }
        const hitTarget = this.skillArena.checkGoalTargetsHit(ballPos);
        if (hitTarget) {
          const curveMult = this.freeKickLastCurveDeg >= 10 ? 2 : 1;
          this.skillCombo = Math.min(5, this.skillCombo + 1);
          this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
          const pts = hitTarget.points * curveMult;
          this.skillScore += pts;
          this.audio.playRewardChime();
          this.audio.triggerCrowdRoar(0.8);
          this.setSkillBanner(
            `${hitTarget.isBonus ? 'BONUS TARGET!' : 'TARGET HIT!'} +${pts}${curveMult > 1 ? ' (2× CURVE)' : ''}`,
            hitTarget.isBonus ? 'gold' : 'lime',
            1.4,
          );
          if (this.skillArena.goalTargets.every((t) => t.hit)) {
            this.skillScore += 1000;
            this.setSkillBanner('ALL TARGETS CLEARED! +1000 WAVE BONUS', 'gold', 1.7);
          }
        }
        const stopped = ballVel.lengthSq() < 0.75 && this.freeKickFlightTimer > 0.65;
        const pastGoal = ballPos.z < -PITCH.HALF_LENGTH - 0.5 && this.freeKickFlightTimer > 0.5;
        if (!this.freeKickWaitingReset && (stopped || pastGoal || this.freeKickFlightTimer > 2.9)) {
          this.freeKickWaitingReset = true;
          this.freeKickResetTimer = 0.95;
          if (!this.freeKickShotResultScored && !hitTarget) {
            this.skillCombo = 1;
          }
        }
      }

      if (this.freeKickWaitingReset) {
        this.freeKickResetTimer -= dt;
        if (this.freeKickResetTimer <= 0) {
          this.freeKickWaitingReset = false;
          if (this.skillAttemptsLeft !== null) {
            this.skillAttemptsLeft = Math.max(0, this.skillAttemptsLeft - 1);
            if (this.skillAttemptsLeft <= 0) {
              const stars: 0 | 1 | 2 | 3 =
                this.skillScore >= 2400 ? 3 : this.skillScore >= 1300 ? 2 : this.skillScore >= 500 ? 1 : 0;
              this.completeSkillCourse(stars, `CHALLENGE COMPLETE · ${this.skillScore} PTS`);
              return;
            }
          }
          this.freeKickRound++;
          this.freeKickSpotIndex++;
          this.setupFreeKickRound();
        }
      }
      return;
    }

    if (this.practiceDrill === 'penalty') {
      if (this.penaltyPhase === 'kick_flight') {
        this.penaltyPhaseTimer += dt;
        const pastLine = ballPos.z < -PITCH.HALF_LENGTH - 0.1;
        const slow = ballVel.lengthSq() < 1.2 && this.penaltyPhaseTimer > 0.5;
        if (this.penaltyPhaseTimer > 2.4 || (pastLine && Math.abs(ballPos.x) > PITCH.GOAL_HALF_WIDTH) || slow) {
          this.skillCombo = 1;
          this.penaltyHomeResults.push('miss');
          this.setSkillBanner('OFF TARGET!', 'rose', 1.15);
          this.penaltyPhase = 'round_result';
          this.penaltyPhaseTimer = 1.1;
        }
      } else if (this.penaltyPhase === 'save_ready') {
        this.penaltyAiWindupTimer -= dt;
        if (this.penaltyAiWindupTimer <= 0) {
          const aiKicker = this.fieldPlayers.find((p) => p.team === 'away') || this.fieldPlayers[0];
          const spotZ = PITCH.HALF_LENGTH - PITCH.PENALTY_SPOT_DIST;
          const target = this._v1.set(this.penaltyAiTargetX, this.penaltyAiTargetY, PITCH.HALF_LENGTH);
          const dir = target.sub(this.physics.ballPos);
          const dist = Math.max(3.5, dir.length());
          dir.normalize();
          const spd = 23.0 + Math.random() * 6.5;
          this._swipeVel.copy(dir).multiplyScalar(spd);
          this._swipeVel.y += 0.5 * PITCH.GRAVITY * (dist / spd) * 0.72;
          this._swipeSpin.set(-2.5, (Math.random() - 0.5) * 8.5, 0);
          aiKicker.pos.set(0, 0, spotZ - 0.75);
          aiKicker.rig.triggerKick(false);
          this.physics.kickBall(this._swipeVel, this._swipeSpin, aiKicker.id, 'away', true);
          this.audio.playKick(0.75);
          this.penaltyPhase = 'save_flight';
          this.penaltyPhaseTimer = 0;
        }
      } else if (this.penaltyPhase === 'save_flight') {
        this.penaltyPhaseTimer += dt;
        const pastLine = ballPos.z > PITCH.HALF_LENGTH + 0.15;
        const slow = ballVel.lengthSq() < 1.2 && this.penaltyPhaseTimer > 0.5;
        if (this.penaltyPhaseTimer > 2.4 || (pastLine && Math.abs(ballPos.x) > PITCH.GOAL_HALF_WIDTH) || slow) {
          this.penaltyAwayResults.push('miss');
          this.setSkillBanner('CPU MISSED WIDE!', 'cyan', 1.1);
          this.penaltyPhase = 'round_result';
          this.penaltyPhaseTimer = 1.1;
        }
      } else if (this.penaltyPhase === 'round_result') {
        this.penaltyPhaseTimer -= dt;
        if (this.penaltyPhaseTimer <= 0) {
          const hGoals = this.penaltyHomeResults.filter((r) => r === 'goal').length;
          const aGoals = this.penaltyAwayResults.filter((r) => r === 'goal').length;

          if (this.penaltyHomeResults.length > this.penaltyAwayResults.length) {
            this.setupPenaltyPhase('save_ready');
          } else {
            const roundsPlayed = this.penaltyHomeResults.length;
            const remaining = Math.max(0, this.penaltyMaxRounds - roundsPlayed);
            const insurmountable =
              roundsPlayed < this.penaltyMaxRounds &&
              (hGoals > aGoals + remaining || aGoals > hGoals + remaining);
            const finishedRegulation = roundsPlayed >= this.penaltyMaxRounds && hGoals !== aGoals;

            if (insurmountable || finishedRegulation) {
              const won = hGoals > aGoals;
              this.penaltyPhase = 'duel_over';
              this.penaltyWinner = won ? 'home' : 'away';
              if (won) this.skillScore += 800;
              const stars: 0 | 1 | 2 | 3 = won ? (this.skillScore >= 1800 ? 3 : 2) : 1;
              this.completeSkillCourse(
                stars,
                won ? `DUEL WON ${hGoals}-${aGoals}! +800 BONUS` : `CPU WINS DUEL ${aGoals}-${hGoals}`,
              );
            } else {
              this.penaltyRound++;
              this.setupPenaltyPhase('kick_ready');
            }
          }
        }
      }
      return;
    }

    if (this.practiceDrill === 'dribbling') {
      if (this.skillTimeLeftSec !== null) {
        this.skillTimeLeftSec = Math.max(0, this.skillTimeLeftSec - dt);
        if (this.skillTimeLeftSec <= 0) {
          const stars: 0 | 1 | 2 | 3 = this.skillScore >= 1200 ? 2 : this.skillScore >= 600 ? 1 : 0;
          this.completeSkillCourse(stars, 'TIME EXPIRED!');
          return;
        }
      }

      const active = this.getActiveUserPlayer();

      // Check cones
      for (let i = 0; i < this.skillArena.cones.length; i++) {
        const c = this.skillArena.cones[i];
        if (c.hitCooldown > 0) continue;
        const dPlayer = Math.hypot(active.pos.x - c.x, active.pos.z - c.z);
        const dBall = Math.hypot(ballPos.x - c.x, ballPos.z - c.z);
        if (dPlayer < 0.46 || dBall < 0.36) {
          c.hitCooldown = 0.9;
          c.tiltX = (active.vel.z >= 0 ? 1 : -1) * 0.72;
          c.tiltZ = (active.vel.x >= 0 ? -1 : 1) * 0.72;
          this.dribblingConeHits++;
          this.skillCombo = 1;
          if (this.skillTimeLeftSec !== null) {
            this.skillTimeLeftSec = Math.max(0.2, this.skillTimeLeftSec - 1.5);
          }
          this.audio.playTackle();
          this.setSkillBanner('CONE CLIPPED! -1.5s', 'rose', 0.95);
        }
      }

      // Check moving defenders
      for (let i = 0; i < this.skillArena.defenders.length; i++) {
        const d = this.skillArena.defenders[i];
        if (d.hitCooldown > 0) continue;
        if (Math.abs(active.pos.x - d.x) < 0.62 && Math.abs(active.pos.z - d.z) < 0.52) {
          d.hitCooldown = 0.95;
          active.pos.z += 0.95;
          active.vel.multiplyScalar(-0.35);
          ballPos.z += 0.95;
          ballVel.multiplyScalar(0.2);
          this.skillCombo = 1;
          this.audio.playTackle();
          this.gamepad.rumble(0.5, 0.35, 140);
          this.setSkillBanner('DEFENDER BLOCK!', 'rose', 1.0);
        }
      }

      // Check active slalom gate
      if (!this.dribblingFinishReady && this.dribblingNextGate < this.skillArena.gates.length) {
        const gate = this.skillArena.gates[this.dribblingNextGate];
        if (
          !gate.cleared &&
          Math.abs(active.pos.z - gate.z) < 0.85 &&
          Math.abs(active.pos.x - gate.x) < gate.width * 0.56 &&
          active.pos.distanceTo(ballPos) < 2.2
        ) {
          gate.cleared = true;
          this.dribblingNextGate++;
          this.skillCombo = Math.min(5, this.skillCombo + 1);
          this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
          this.skillScore += 200 * this.skillCombo;
          this.audio.playRewardChime();
          if (this.dribblingNextGate >= this.skillArena.gates.length) {
            this.dribblingFinishReady = true;
            this.setSkillBanner('ALL GATES CLEARED! FINISH ON GOAL!', 'gold', 2.2);
          } else {
            this.setSkillBanner(`GATE ${this.dribblingNextGate}/6 · +${200 * this.skillCombo}`, 'lime', 0.9);
          }
        }
      }
      return;
    }

    if (this.practiceDrill === 'passing') {
      if (this.skillTimeLeftSec !== null) {
        this.skillTimeLeftSec = Math.max(0, this.skillTimeLeftSec - dt);
        if (this.skillTimeLeftSec <= 0) {
          const stars: 0 | 1 | 2 | 3 =
            this.skillScore >= 3200 ? 3 : this.skillScore >= 1800 ? 2 : this.skillScore >= 700 ? 1 : 0;
          this.completeSkillCourse(stars, `PASSING MASTER · ${this.skillScore} PTS`);
          return;
        }
      }

      // Reload fresh ball neatly to passer's feet between rapid passes
      if (this.passingReloadTimer > 0) {
        this.passingReloadTimer -= dt;
        const pastFarLine = ballPos.z < -PITCH.HALF_LENGTH + 2.0 || Math.abs(ballPos.x) > PITCH.HALF_WIDTH - 1.0;
        if (this.passingReloadTimer <= 0 || pastFarLine) {
          this.passingReloadTimer = 0;
          const active = this.getActiveUserPlayer();
          this.physics.resetBall(active.pos.x, PITCH.BALL_RADIUS, active.pos.z - 0.75);
        }
      }

      // Check moving ground passing zones
      const hitZone = this.skillArena.checkPassingZoneHit(ballPos, ballVel);
      if (hitZone) {
        this.passingHits++;
        const bonus = this.passingRequiredKind === 'ground' ? 1.5 : 1.0;
        this.skillCombo = Math.min(5, this.skillCombo + 1);
        this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
        const pts = Math.round(200 * this.skillCombo * bonus);
        this.skillScore += pts;
        this.audio.playRewardChime();
        this.setSkillBanner(
          `ZONE HIT! +${pts}${bonus > 1 ? ' (GROUND BONUS)' : ''}`,
          'cyan',
          1.05,
        );
        this.passingRequiredKind = this.passingHits % 2 === 1 ? 'lofted' : 'ground';
        this.passingReloadTimer = 0.42;
      }

      // Check spring-hinged cardboard cutouts
      const hitCutout = this.skillArena.checkCutoutHit(ballPos, ballVel);
      if (hitCutout) {
        this.passingHits++;
        const wasLofted = ballPos.y > 0.55 || Math.abs(ballVel.y) > 0.8;
        const bonus = this.passingRequiredKind === 'lofted' && wasLofted ? 1.5 : 1.0;
        this.skillCombo = Math.min(5, this.skillCombo + 1);
        this.skillMaxCombo = Math.max(this.skillMaxCombo, this.skillCombo);
        const pts = Math.round(hitCutout.points * this.skillCombo * bonus);
        this.skillScore += pts;
        this.audio.playPostClang();
        this.audio.playRewardChime();
        this.setSkillBanner(
          `CUTOUT SMASHED! +${pts}${bonus > 1 ? ' (LOFT BONUS)' : ''}`,
          'gold',
          1.15,
        );
        this.passingRequiredKind = this.passingHits % 2 === 1 ? 'lofted' : 'ground';
        this.passingReloadTimer = 0.45;
      }
    }
  }

  private dampCamera(dt: number, lambda: number): void {
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camPosTarget.x, lambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camPosTarget.y, lambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camPosTarget.z, lambda, dt);

    if (this.camShakeTrauma > 0.005) {
      const shake = this.camShakeTrauma * this.camShakeTrauma * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * 2 * shake;
      this.camera.position.y += (Math.random() - 0.5) * 1.4 * shake;
      this.camera.position.z += (Math.random() - 0.5) * 1.6 * shake;
      this.camShakeTrauma = Math.max(0, this.camShakeTrauma - dt * 2.8);
    } else {
      this.camShakeTrauma = 0;
    }

    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, this.camLookTarget.x, lambda * 1.2, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, this.camLookTarget.y, lambda * 1.2, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, this.camLookTarget.z, lambda * 1.2, dt);

    this.camera.lookAt(this.camLookCurrent);
  }

  private dampAngle(current: number, target: number, lambda: number, dt: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  private emitHud(dt: number): void {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum < 0.066) return; // ~15 Hz React HUD updates, zero 60fps overhead!
    this.hudEmitAccum = 0;

    const active = this.getActiveUserPlayer();
    const prof = this.getProfile(active.id);

    const pitch = this.activePitch;
    const radarSign = this.isFriendMatch && this.friendSide === 'away' ? -1 : 1;
    const radar: RadarDot[] = [];
    this.fieldPlayers.forEach((fp) => {
      if (fp.sentOff || !fp.rig.joints.root.visible) return;
      radar.push({
        id: `${fp.team}_${fp.slotIndex}_${fp.id}`,
        x: THREE.MathUtils.clamp((fp.pos.x / pitch.HALF_WIDTH) * radarSign, -1, 1),
        z: THREE.MathUtils.clamp((fp.pos.z / pitch.HALF_LENGTH) * radarSign, -1, 1),
        team: fp.team,
        isUser: fp.team === 'home' && fp.id === active.id,
      });
    });
    this.goalkeepers.forEach((gk) => {
      if (!gk.rig.joints.root.visible) return;
      radar.push({
        id: gk.side + '_gk',
        x: THREE.MathUtils.clamp((gk.pos.x / pitch.HALF_WIDTH) * radarSign, -1, 1),
        z: THREE.MathUtils.clamp((gk.pos.z / pitch.HALF_LENGTH) * radarSign, -1, 1),
        team: gk.side,
        isUser: false,
      });
    });
    radar.push({
      id: 'ball',
      x: THREE.MathUtils.clamp((this.physics.ballPos.x / pitch.HALF_WIDTH) * radarSign, -1, 1),
      z: THREE.MathUtils.clamp((this.physics.ballPos.z / pitch.HALF_LENGTH) * radarSign, -1, 1),
      team: 'ball',
      isUser: false,
    });

    const walkoutProgress = THREE.MathUtils.clamp(
      1 - this.walkoutTimer / this.walkoutDuration,
      0,
      1,
    );
    const walkoutPhase: 'drone' | 'pitch' = walkoutProgress < 0.36 ? 'drone' : 'pitch';
    const walkoutTitle =
      walkoutProgress < 0.36
        ? 'STADIUM DRONE AERIAL CAM'
        : walkoutProgress < 0.7
        ? 'TUNNEL WALKOUT · ENTERING THE PITCH'
        : 'STAR LINEUPS · READY FOR KICKOFF';

    const activePopup = this.popupPool.getLatestActive();
    const homeDisc = this.referee.getTeamCounts('home');
    const awayDisc = this.referee.getTeamCounts('away');
    const replayProgress = THREE.MathUtils.clamp(
      this.replayTimeCursor / Math.max(0.01, this.replayTotalDuration),
      0,
      1,
    );
    const replayAngleLabel =
      this.replayAngleMode === 'orbit'
        ? 'ORBIT CAM'
        : this.replayAngleMode === 'zoom'
        ? 'TELE ZOOM'
        : this.replayAngleMode === 'ball'
        ? 'BALL CAM'
        : this.replayTriggerKind === 'foul'
        ? replayProgress < 0.55
          ? 'INCIDENT CAM'
          : 'VAR ANGLE'
        : replayProgress < 0.32
        ? 'STRIKER CAM'
        : replayProgress < 0.60
        ? 'TELE SWEEP'
        : replayProgress < 0.83
        ? 'INSIDE NET CAM'
        : 'HERO CAM';

    this.onHudUpdate({
      mode: this.mode,
      eventType: this.eventType,
      paused: this.paused,
      fullTime: this.fullTime,
      isGoldenGoal: this.isGoldenGoal,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      clockSeconds: this.clockSeconds,
      totalDurationSeconds: this.totalDurationSeconds,
      cameraMode: this.cameraMode,
      atmosphere: this.atmosphere,
      practiceDrill: this.practiceDrill,
      equippedSkillMove: this.equippedSkillMove,
      sprintBoostActive: this.sprintBoostTimer > 0,
      activePlayer: {
        id: active.id,
        name: prof.name,
        number: prof.number,
        ovr: prof.ovr,
        stamina: Math.round(active.stamina),
        hasBall:
          this.isFriendMatch && this.mpSnapshot
            ? this.computeFriendUserHasBall(active)
            : active.pos.distanceTo(this.physics.ballPos) < 1.35 && !this.isOpponentControllingBall(active),
      },
      shotCharge: this.chargeLevel,
      shotType:
        this.chargingKind === 'finesse'
          ? 'finesse'
          : this.chargingKind === 'chip'
          ? 'chip'
          : this.chargingKind === 'power'
          ? 'power'
          : this.chargingKind === 'driven'
          ? 'driven'
          : 'normal',
      isDefending:
        this.mode !== 'practice' &&
        !this.isSkillBallLocked() &&
        (this.isFriendMatch && this.mpSnapshot
          ? this.computeFriendOpponentHasBall(active)
          : this.isOpponentControllingBall(active)),
      secondDefActive: this.secondDefHeld,
      gkRushActive: this.keys.has('KeyZ') || this.touchGkRushTimer > 0,
      fps: Math.round(this.fpsAvg),
      webAssetsStatus: {
        skyLoaded: this.skyLoaded,
        ballModelLoaded: this.ballModelLoaded,
      },
      goalBanner: this.replayActive ? null : this.goalBanner,
      lastEventText: activePopup ? activePopup.text : null,
      lastEventTone: activePopup ? activePopup.tone : undefined,
      discipline: {
        homeYellows: homeDisc.yellows,
        homeReds: homeDisc.reds,
        awayYellows: awayDisc.yellows,
        awayReds: awayDisc.reds,
      },
      gkHolding: this.getHomeGkHolding() !== null,
      replay: this.replayActive
        ? {
            active: true,
            triggerKind: this.replayTriggerKind,
            introProgress: THREE.MathUtils.clamp(
              1 - this.replayIntroTimer / SoccerEngine.REPLAY_INTRO_DURATION,
              0,
              1,
            ),
            angleMode: this.replayAngleMode,
            angleLabel: replayAngleLabel,
            speed: this.replaySpeed,
            paused: this.replayPaused,
            progress: replayProgress,
            durationSec: this.replayTotalDuration,
            headline: this.replayHeadline || `${this.replayScorerName} · ${this.replayShotKmh} KM/H`,
            subline: this.replaySubline,
            scorerName: this.replayScorerName,
            shotKmh: this.replayShotKmh,
            cardEvent: this.replayCardEvent,
          }
        : null,
      walkoutCutscene:
        this.walkoutTimer > 0
          ? {
              active: true,
              phase: walkoutPhase,
              title: walkoutTitle,
              subtitle: this.careerContext
                ? `${this.careerContext.leagueName} · Season ${this.careerContext.season ?? 1} · Matchday ${this.careerContext.matchday}`
                : 'SL 27 Matchday Broadcast',
              homeClub: this.careerContext?.clubName || 'Legends XI',
              awayClub: this.careerContext?.opponentClubName || 'World XI',
            }
          : null,
      homeTeamShort: this.homeTeamShort,
      awayTeamShort: this.awayTeamShort,
      gamepadName: this.gamepad.state.connected ? this.gamepad.state.name : null,
      gamepadFamily: this.gamepad.state.connected ? this.gamepad.state.family : null,
      radar,
      stats: { ...this.stats },
      substitution:
        !this.isFriendMatch &&
        this.mode !== 'menu' &&
        this.mode !== 'practice' &&
        this.mode !== 'vs_attack'
          ? {
              postGoalPromptActive: this.postGoalSubPromptActive,
              subsUsed: this.homeSubsUsed,
              maxSubs: this.maxHomeSubs,
              activeOutfield: this.fieldPlayers
                .filter((fp) => fp.team === 'home' && !fp.sentOff)
                .map((fp): LiveSubPlayerInfo => {
                  const base = this.getProfile(fp.id);
                  const slotPos = fp.formationSlot?.position;
                  const penalty = slotPos
                    ? getPositionOvrPenalty(base.position, slotPos)
                    : 0;
                  return {
                    id: base.id,
                    name: base.name,
                    shirtName: base.shirtName,
                    number: base.number,
                    position: base.position,
                    slotPosition: slotPos || base.position,
                    ovr: base.ovr,
                    effectiveOvr: getEffectiveSlotOvr(
                      base.ovr,
                      base.position,
                      slotPos || base.position,
                    ),
                    ovrPenalty: penalty,
                    stamina: Math.round(fp.stamina),
                    tier: base.tier,
                    isActiveUser: fp.id === this.activeUserPlayerId,
                  };
                }),
              activeGk: (() => {
                const homeGk = this.goalkeepers.find((g) => g.side === 'home');
                if (!homeGk) return null;
                const baseGk = this.getProfile(homeGk.rig.profile.id);
                const gkPenalty = getPositionOvrPenalty(baseGk.position, 'GK');
                return {
                  id: baseGk.id,
                  name: baseGk.name,
                  shirtName: baseGk.shirtName,
                  number: baseGk.number,
                  position: baseGk.position,
                  slotPosition: 'GK',
                  ovr: baseGk.ovr,
                  effectiveOvr: getEffectiveSlotOvr(baseGk.ovr, baseGk.position, 'GK'),
                  ovrPenalty: gkPenalty,
                  stamina: 100,
                  tier: baseGk.tier,
                  isActiveUser: false,
                } satisfies LiveSubPlayerInfo;
              })(),
              bench: this.homeBenchIds.map((bid): LiveSubPlayerInfo => {
                const b = this.getProfile(bid);
                return {
                  id: b.id,
                  name: b.name,
                  shirtName: b.shirtName,
                  number: b.number,
                  position: b.position,
                  ovr: b.ovr,
                  effectiveOvr: b.ovr,
                  ovrPenalty: 0,
                  stamina: 100,
                  tier: b.tier,
                };
              }),
            }
          : null,
      isFriendMatch: this.isFriendMatch,
      friendSide: this.isFriendMatch ? this.friendSide : null,
      friendHomeName: this.friendRoom?.home.name,
      friendAwayName: this.friendRoom?.away?.name,
      friendRoomCode: this.friendRoom?.code,
      friendPeerLeftMsg: this.friendPeerLeftMsg,
      vsAttack:
        this.mode === 'vs_attack'
          ? {
              active: true,
              chanceNumber: this.vsAttackChanceNumber,
              scenarioTitle: this.vsAttackScenarioTitle,
              chanceQuality: this.vsAttackChanceQuality,
              fadeAlpha: this.vsAttackFadeAlpha,
              outcomeText: this.vsAttackOutcomeText,
              opponentJustScored: this.vsAttackOppFlashTimer > 0,
              isRanked: this.vsAttackIsRanked,
              opponentName: this.vsAttackOpponentInfo?.name,
              opponentDivision: this.vsAttackOpponentInfo?.divisionName,
              opponentOvr: this.vsAttackOpponentInfo?.ovr,
            }
          : null,
      skillGame:
        this.mode === 'practice'
          ? {
              drill: this.practiceDrill,
              title:
                this.practiceDrill === 'freekick'
                  ? 'FREE KICK TARGET CHALLENGE'
                  : this.practiceDrill === 'penalty'
                  ? 'PENALTY SHOOTOUT DUEL'
                  : this.practiceDrill === 'dribbling'
                  ? 'DRIBBLING OBSTACLE COURSE'
                  : this.practiceDrill === 'passing'
                  ? 'PRECISION PASSING ZONES'
                  : this.practiceDrill === 'finesse'
                  ? 'TOP-BINS FINESSE LAB'
                  : this.practiceDrill === 'power_shot'
                  ? 'POWER SHOT ROCKET LAB'
                  : this.practiceDrill === 'skills'
                  ? 'SKILL MOVES LAB'
                  : this.practiceDrill === 'counter'
                  ? 'FAST COUNTER ATTACK (3V2)'
                  : 'FREE PLAY ARENA',
              instruction:
                this.practiceDrill === 'freekick'
                  ? 'Ball locked · Swipe upward with a curve to bend around the wall into goal targets!'
                  : this.practiceDrill === 'penalty'
                  ? this.penaltyPhase === 'save_ready' || this.penaltyPhase === 'save_flight'
                    ? 'GK Save Phase · Swipe Left, Right, or Up (or A/D) to dive and save!'
                    : 'Ball locked · Swipe upward with spin to beat the diving goalkeeper!'
                  : this.practiceDrill === 'dribbling'
                  ? 'Sprint & weave through all 6 slalom gates (avoid cones & defenders), then finish on goal!'
                  : this.practiceDrill === 'passing'
                  ? this.passingRequiredKind === 'ground'
                    ? 'Aim & press J/F (Ground Pass) into moving target zones to stack combos!'
                    : 'Aim & press K/G (Lofted Pass) to smash cardboard cutouts for bonus combo!'
                  : this.practiceDrill === 'finesse'
                  ? 'Cut inside & hold E / Finesse button to bend shots into the far top corner!'
                  : this.practiceDrill === 'power_shot'
                  ? 'Set your body facing goal & unleash Power Shot (O / Space 85%+) to blast rockets!'
                  : this.practiceDrill === 'skills'
                  ? 'Press Skill (F / Shift+R) to beat defenders with Rainbow Flick, Roulette, Elastico & more!'
                  : this.practiceDrill === 'counter'
                  ? 'Sprint into space & slide a Through Pass (L) to the open runner before defenders recover!'
                  : 'Dribble freely and practice finishing on goal.',
              score: this.skillScore,
              highScore: Math.max(this.skillScore, this.skillHighScores[this.practiceDrill] ?? 0),
              combo: this.skillCombo,
              maxCombo: this.skillMaxCombo,
              timeLeftSec: this.skillTimeLeftSec,
              attemptsLeft: this.skillAttemptsLeft,
              ballLocked: this.isSkillBallLocked(),
              bannerText: this.skillBannerText,
              bannerTone: this.skillBannerTone,
              finished: this.skillFinished,
              starsEarned: this.skillStarsEarned,
              freeKickTargetsHit: this.skillArena.goalTargets.filter((t) => t.hit).length,
              freeKickTargetsTotal: this.skillArena.goalTargets.length,
              freeKickRound: this.freeKickRound,
              freeKickLastCurveDeg: this.freeKickLastCurveDeg,
              penaltyPhase: this.penaltyPhase,
              penaltyRound: this.penaltyRound,
              penaltyMaxRounds: this.penaltyMaxRounds,
              penaltyHomeResults: [...this.penaltyHomeResults],
              penaltyAwayResults: [...this.penaltyAwayResults],
              penaltyWinner: this.penaltyWinner,
              dribblingGatesCleared: this.dribblingNextGate,
              dribblingTotalGates: this.skillArena.gates.length,
              dribblingFinishReady: this.dribblingFinishReady,
              dribblingConeHits: this.dribblingConeHits,
              passingRequiredKind: this.passingRequiredKind,
              passingHits: this.passingHits,
              passingTargetsActive: this.skillArena.passingZones.length + this.skillArena.cutouts.length,
              swipe: this.swipeActive
                ? {
                    active: true,
                    points: this.swipePoints.map((p) => ({ x: p.x, y: p.y })),
                    powerPct: this.swipePowerPct,
                    curveDeg: this.swipeCurveDeg,
                    spinDir: this.swipeSpinDir,
                    mode: this.swipeMode,
                  }
                : null,
            }
          : null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebglContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebglContextRestored);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.fieldPlayers.forEach((fp) => fp.rig.dispose());
    this.goalkeepers.forEach((gk) => gk.rig.dispose());
    if (this.proceduralSkyTex) {
      this.proceduralSkyTex.dispose();
      this.proceduralSkyTex = null;
    }
    this.turfParticlesMesh.geometry.dispose();
    (this.turfParticlesMesh.material as THREE.Material).dispose();
    this.ballTrailMesh.geometry.dispose();
    (this.ballTrailMesh.material as THREE.Material).dispose();
    this.skillArena.dispose();
    this.stadium.dispose();
    this.audio.dispose();
    this.commentary.dispose();
    this.assetLoader.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
