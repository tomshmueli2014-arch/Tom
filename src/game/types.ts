export type LegendId = 'messi' | 'ronaldo' | 'pele';
export type CardTier = 'icon' | 'hero' | 'gold';
export type PlayerId = string;

export type GameMode = 'menu' | 'kickoff' | 'practice' | 'procam' | 'vs_attack';
export type CameraMode = 'broadcast' | 'stadium' | 'pro' | 'dynamic';
export type StadiumAtmosphere = 'midday' | 'sunset' | 'night';
export type AIDifficulty = 'beginner' | 'amateur' | 'pro' | 'worldclass';
export type PracticeDrill =
  | 'freekick'
  | 'penalty'
  | 'dribbling'
  | 'passing'
  | 'freeplay'
  | 'finesse'
  | 'power_shot'
  | 'skills'
  | 'counter';
export type SquadSource = 'legends' | 'club';

export type TeamSide = 'home' | 'away';

export type PlayerPosition =
  | 'GK'
  | 'CB'
  | 'LB'
  | 'RB'
  | 'LWB'
  | 'RWB'
  | 'CDM'
  | 'CM'
  | 'CAM'
  | 'LM'
  | 'RM'
  | 'LW'
  | 'RW'
  | 'CF'
  | 'ST';

export type Formation11Id =
  | '4-3-3-attack'
  | '4-3-3-holding'
  | '4-4-2'
  | '4-2-3-1'
  | '3-5-2';

export type TeamKitId =
  | 'royal_white'
  | 'club_cobalt'
  | 'crimson_red'
  | 'neon_volt'
  | 'midnight_black'
  | 'emerald_green'
  | 'blaugrana_navy'
  | 'solar_orange';

export interface TeamKitPreset {
  id: TeamKitId;
  name: string;
  shortLabel: string;
  style: 'solid' | 'stripes' | 'sash' | 'hoops';
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyAccent: string;
  shortsHex: string;
  socksHex: string;
  gkPrimary: string;
  gkSecondary: string;
  gkAccent: string;
}

export interface PlayerProfile {
  id: PlayerId;
  basePlayerId?: PlayerId;
  cardVariant?: 'default' | 'ballondor' | 'laliga' | 'legends';
  promoLabel?: string;
  name: string;
  shirtName: string;
  number: number;
  nationality: string;
  clubTag: string;
  clubName: string;
  position: PlayerPosition;
  ovr: number;
  tier: CardTier;
  photoUrl: string;
  heightMeters: number;
  dominantFoot: 'left' | 'right' | 'both';
  stats: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    curve: number;
    physical: number;
  };
  appearance: {
    skinHex: string;
    hairHex: string;
    headVariant?:
      | 'head_messi'
      | 'head_ronaldo'
      | 'head_pele'
      | 'head_maradona'
      | 'head_cruyff'
      | 'head_zidane'
      | 'head_ronaldinho'
      | 'head_mbappe'
      | 'head_haaland'
      | 'head_henry'
      | 'head_maldini'
      | 'head_bellingham'
      | 'head_vinicius'
      | 'head_rodri'
      | 'head_neymar'
      | 'head_salah'
      | 'head_debruyne'
      | 'head_kane'
      | 'head_alisson'
      | 'head_courtois'
      | 'head_buffon'
      | 'head_yashin'
      | 'head_martinez'
      | 'head_vandijk'
      | 'head_lewandowski'
      | 'head_beckham'
      | 'head_yamal'
      | 'head_saka'
      | 'head_modric'
      | 'head_pedri'
      | 'head_palmer'
      | 'head_valverde'
      | 'head_raphinha'
      | 'head_alvarez'
      | 'head_griezmann'
      | 'head_rodrygo'
      | 'head_custom'
      | 'head_latino_1'
      | 'head_latino_2'
      | 'head_euro_1'
      | 'head_euro_2'
      | 'head_euro_3'
      | 'head_afro_1'
      | 'head_afro_2'
      | 'head_afro_3'
      | 'head_mena_1'
      | 'head_youth_1'
      | 'head_youth_2';
    hairVariant?:
      | 'default'
      | 'embedded'
      | 'hair_1'
      | 'hair_2'
      | 'hair_3'
      | 'hair_5'
      | 'hair_ronaldo'
      | 'hair_buzz'
      | 'hair_curly'
      | 'hair_dreads'
      | 'hair_ponytail'
      | 'hair_spiky'
      | 'hair_crop'
      | 'hair_quiff'
      | 'hair_wavy'
      | 'hair_bun'
      | 'hair_side_part'
      | 'buzz'
      | 'bald'
      | 'curly_fade'
      | 'ponytail'
      | 'dreads'
      | 'spiky_fade';
    hairStyle?: string;
    eyeHex?: string;
    hasBeard: boolean;
    jerseyPrimary: string;
    jerseySecondary: string;
    jerseyAccent: string;
    kitPattern?: 'solid' | 'stripes' | 'sash' | 'hoops';
    shortsHex: string;
    socksHex: string;
    bootsHex: string;
    glovesHex?: string;
  };
  celebration: 'sky_point' | 'siuuu' | 'fist_pump';
  tagline: string;
}

export interface LaLigaEventState {
  dateKey: string;
  freeClaimedToday: boolean;
  completedChallengeIds: string[];
  claimedMilestoneIds: string[];
  totalChallengesCleared: number;
}

export interface BoxEventState {
  pullsCount: number;
  claimedRewardIds: string[];
  lastRewardId?: string;
}

export type SkillMoveId =
  | 'stepover'
  | 'rainbow_flick'
  | 'directional_cut'
  | 'roulette_spin'
  | 'elastico_whip'
  | 'heel_chop';

export interface ClubState {
  gems: number;
  shards: number;
  draftVouchers?: number;
  rankUpPoints: number;
  playerRanks: Record<PlayerId, number>;
  poolBPity: number;
  poolAPity: number;
  ownedIds: PlayerId[];
  duplicatesConverted: number;
  packsOpened: number;
  matchesWon: number;
  claimedLoginDays: number[];
  claimedLoginDateKeys?: string[];
  laLigaEvent?: LaLigaEventState;
  boxState?: BoxEventState;
  preferredTeamSize?: 3 | 11;
  formation11?: Formation11Id;
  activeLineup11?: Record<string, PlayerId>;
  subs11?: PlayerId[];
  teamKitId?: TeamKitId;
  ownedSkillMoves?: SkillMoveId[];
  equippedSkillMove?: SkillMoveId;
  activeLineup: {
    forward: PlayerId;
    winger: PlayerId;
    midfielder: PlayerId;
    goalkeeper: PlayerId;
  };
}

export interface PackedCardResult {
  player: PlayerProfile;
  isNew: boolean;
  duplicateGems: number;
  tier: CardTier;
  draftBadge?: string;
}

export interface CareerMatchContext {
  clubId: string;
  clubName: string;
  clubShort: string;
  opponentClubId: string;
  opponentClubName: string;
  opponentShort: string;
  leagueName: string;
  matchday: number;
  season?: number;
  objectiveTitle?: string;
  teamTalkTone?: string;
  lockedPlayerId: PlayerId;
}

export interface MatchConfig {
  mode: Exclude<GameMode, 'menu'>;
  cameraMode: CameraMode;
  atmosphere: StadiumAtmosphere;
  difficulty: AIDifficulty;
  matchDurationSec: number;
  selectedStar: PlayerId;
  practiceDrill: PracticeDrill;
  teamSize?: 3 | 11;
  homeFormation?: Formation11Id;
  awayFormation?: Formation11Id;
  homeKitId?: TeamKitId;
  equippedSkillMove?: SkillMoveId;
  squadSource?: SquadSource;
  clubOutfieldIds?: PlayerId[];
  clubGkId?: PlayerId;
  clubBenchIds?: PlayerId[];
  awayOutfieldIds?: PlayerId[];
  awayGkId?: PlayerId;
  customProfiles?: Record<PlayerId, PlayerProfile>;
  careerContext?: CareerMatchContext;
  skipWalkout?: boolean;
  eventType?: 'standard' | 'ballondor' | 'laliga';
  vsAttackRanked?: boolean;
  vsAttackOpponent?: {
    name: string;
    divisionName: string;
    ovr: number;
    oppScoreIntervalSec: number;
  };
}

export interface RadarDot {
  id: string;
  x: number; // normalized -1..1 across pitch width
  z: number; // normalized -1..1 across pitch length
  team: TeamSide | 'ball';
  isUser: boolean;
}

export interface MatchStats {
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homeSaves: number;
  awaySaves: number;
  homePasses: number;
  awayPasses: number;
  homePossessionFrames: number;
  awayPossessionFrames: number;
  topShotKmh: number;
  lastShotKmh: number;
  lastShotCurveDeg: number;
  streakSaves: number;
  practiceGoals: number;
  practiceAttempts: number;
}

export interface GoalBannerState {
  active: boolean;
  team: TeamSide;
  scorerId?: PlayerId;
  scorerProfile?: PlayerProfile;
  scorerName: string;
  scorerNumber: number;
  shotKmh: number;
  isTopBins: boolean;
  minuteText: string;
}

export interface HUDState {
  mode: GameMode;
  eventType: 'standard' | 'ballondor' | 'laliga';
  paused: boolean;
  fullTime: boolean;
  isGoldenGoal: boolean;
  homeScore: number;
  awayScore: number;
  clockSeconds: number;
  totalDurationSeconds: number;
  cameraMode: CameraMode;
  atmosphere: StadiumAtmosphere;
  practiceDrill: PracticeDrill;
  equippedSkillMove?: SkillMoveId;
  sprintBoostActive?: boolean;
  activePlayer: {
    id: PlayerId;
    name: string;
    number: number;
    ovr: number;
    stamina: number; // 0..100
    hasBall: boolean;
  };
  shotCharge: number; // 0..1
  shotType: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' | 'pass' | 'through' | 'lob';
  isDefending?: boolean;
  secondDefActive?: boolean;
  gkRushActive?: boolean;
  fps: number;
  webAssetsStatus: {
    skyLoaded: boolean;
    ballModelLoaded: boolean;
  };
  goalBanner: GoalBannerState | null;
  lastEventText: string | null;
  lastEventTone?: 'neutral' | 'gold' | 'yellow' | 'red' | 'save';
  discipline?: {
    homeYellows: number;
    homeReds: number;
    awayYellows: number;
    awayReds: number;
  };
  gkHolding?: boolean;
  replay: {
    active: boolean;
    triggerKind: 'goal' | 'foul';
    introProgress: number; // 0..1 SL 27 broadcast logo wipe animation
    angleMode: 'auto' | 'orbit' | 'zoom' | 'ball';
    angleLabel: string;
    speed: 0.25 | 0.5 | 1;
    paused: boolean;
    progress: number;
    durationSec: number;
    headline: string;
    subline: string;
    scorerName: string;
    shotKmh: number;
    cardEvent?: {
      card: 'yellow' | 'second_yellow_red' | 'red';
      playerName: string;
      team: TeamSide;
      penaltyKick: boolean;
    } | null;
  } | null;
  walkoutCutscene: {
    active: boolean;
    phase: 'drone' | 'pitch';
    title: string;
    subtitle: string;
    homeClub: string;
    awayClub: string;
  } | null;
  gamepadName: string | null;
  gamepadFamily: 'xbox' | 'playstation' | 'nintendo' | 'generic' | null;
  radar: RadarDot[];
  stats: MatchStats;
  homeTeamShort?: string;
  awayTeamShort?: string;
  isFriendMatch?: boolean;
  friendSide?: TeamSide | null;
  friendHomeName?: string;
  friendAwayName?: string;
  friendRoomCode?: string;
  friendPeerLeftMsg?: string | null;
  vsAttack?: {
    active: boolean;
    chanceNumber: number;
    scenarioTitle: string;
    chanceQuality: 'GREAT CHANCE' | 'GOOD CHANCE' | 'COUNTER';
    fadeAlpha: number;
    outcomeText: string | null;
    opponentJustScored: boolean;
    isRanked?: boolean;
    opponentName?: string;
    opponentDivision?: string;
    opponentOvr?: number;
  } | null;
  skillGame?: SkillGameHudState | null;
  substitution?: MatchSubstitutionState | null;
}

export interface SkillSwipePoint {
  x: number; // normalized 0..1 of canvas
  y: number; // normalized 0..1 of canvas
}

export interface LiveSubPlayerInfo {
  id: PlayerId;
  name: string;
  shirtName: string;
  number: number;
  position: PlayerPosition;
  slotPosition?: PlayerPosition;
  ovr: number;
  effectiveOvr: number;
  ovrPenalty: number;
  stamina: number;
  tier: CardTier;
  isActiveUser?: boolean;
}

export interface MatchSubstitutionState {
  postGoalPromptActive: boolean;
  scoringTeam?: TeamSide;
  subsUsed: number;
  maxSubs: number;
  activeOutfield: LiveSubPlayerInfo[];
  activeGk: LiveSubPlayerInfo | null;
  bench: LiveSubPlayerInfo[];
}

export interface SkillGameHudState {
  drill: PracticeDrill;
  title: string;
  instruction: string;
  score: number;
  highScore: number;
  combo: number;
  maxCombo: number;
  timeLeftSec: number | null;
  attemptsLeft: number | null;
  ballLocked: boolean;
  bannerText: string | null;
  bannerTone: 'lime' | 'gold' | 'cyan' | 'rose';
  finished: boolean;
  starsEarned: 0 | 1 | 2 | 3;
  freeKickTargetsHit: number;
  freeKickTargetsTotal: number;
  freeKickRound: number;
  freeKickLastCurveDeg: number;
  penaltyPhase: 'kick_ready' | 'kick_flight' | 'save_ready' | 'save_flight' | 'round_result' | 'duel_over';
  penaltyRound: number;
  penaltyMaxRounds: number;
  penaltyHomeResults: ('goal' | 'miss' | 'save')[];
  penaltyAwayResults: ('goal' | 'miss' | 'save')[];
  penaltyWinner: 'home' | 'away' | null;
  dribblingGatesCleared: number;
  dribblingTotalGates: number;
  dribblingFinishReady: boolean;
  dribblingConeHits: number;
  passingRequiredKind: 'ground' | 'lofted';
  passingHits: number;
  passingTargetsActive: number;
  swipe: {
    active: boolean;
    points: SkillSwipePoint[];
    powerPct: number;
    curveDeg: number;
    spinDir: -1 | 0 | 1;
    mode: 'shoot' | 'dive';
  } | null;
}

export interface PitchDimensions {
  LENGTH: number;
  HALF_LENGTH: number;
  WIDTH: number;
  HALF_WIDTH: number;
  GOAL_WIDTH: number;
  GOAL_HALF_WIDTH: number;
  GOAL_HEIGHT: number;
  GOAL_DEPTH: number;
  POST_RADIUS: number;
  PENALTY_AREA_DEPTH: number;
  PENALTY_AREA_WIDTH: number;
  GOAL_AREA_DEPTH: number;
  GOAL_AREA_WIDTH: number;
  PENALTY_SPOT_DIST: number;
  CENTER_CIRCLE_RADIUS: number;
  BALL_RADIUS: number;
  BALL_MASS: number;
  GRAVITY: number;
}

/**
 * Physical dimensions (meters) calibrated to FC Mobile stadium proportions (105:68 ratio -> 88m x 57m)
 * with 1.3x enlarged goals for crisp arcade scoring.
 * Goals sit at Z = -HALF_LENGTH (Away defends, User attacks -Z) and Z = +HALF_LENGTH (Home defends, Away attacks +Z).
 */
export const PITCH: PitchDimensions = {
  LENGTH: 88,
  HALF_LENGTH: 44,
  WIDTH: 57,
  HALF_WIDTH: 28.5,
  GOAL_WIDTH: 8.32,
  GOAL_HALF_WIDTH: 4.16,
  GOAL_HEIGHT: 3.10,
  GOAL_DEPTH: 2.86,
  POST_RADIUS: 0.075,
  PENALTY_AREA_DEPTH: 13.8,
  PENALTY_AREA_WIDTH: 33.8,
  GOAL_AREA_DEPTH: 4.8,
  GOAL_AREA_WIDTH: 15.6,
  PENALTY_SPOT_DIST: 9.4,
  CENTER_CIRCLE_RADIUS: 7.6,
  BALL_RADIUS: 0.145,
  BALL_MASS: 0.43,
  GRAVITY: 9.81,
};

/**
 * Full 11v11 proportional FC Mobile stadium dimensions (112m x 72.5m preserving 105:68 FIFA ratio)
 * so 22 players have realistic wing & midfield spacing without crowding.
 */
export const PITCH_11V11: PitchDimensions = {
  LENGTH: 112,
  HALF_LENGTH: 56,
  WIDTH: 72.5,
  HALF_WIDTH: 36.25,
  GOAL_WIDTH: 8.8,
  GOAL_HALF_WIDTH: 4.4,
  GOAL_HEIGHT: 3.15,
  GOAL_DEPTH: 2.95,
  POST_RADIUS: 0.08,
  PENALTY_AREA_DEPTH: 16.5,
  PENALTY_AREA_WIDTH: 40.3,
  GOAL_AREA_DEPTH: 5.5,
  GOAL_AREA_WIDTH: 18.3,
  PENALTY_SPOT_DIST: 11.0,
  CENTER_CIRCLE_RADIUS: 9.15,
  BALL_RADIUS: 0.145,
  BALL_MASS: 0.43,
  GRAVITY: 9.81,
};

