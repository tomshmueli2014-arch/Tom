import { ClubState, PlayerProfile } from './types';
import { calculateSquadOvr } from './clubStore';
import { PLAYERS } from './legends';

export const DIVISION_STORAGE_KEY = 'sl_27_division_rivals_v1';

export const WEEKLY_CYCLE_MS = 7 * 24 * 60 * 60 * 1000;
export const SEASON_CYCLE_MS = 28 * 24 * 60 * 60 * 1000;
export const WEEKLY_BASE_WINS = 3;
export const WEEKLY_UPGRADED_WINS = 7;
export const SEASON_SOFT_RESET_DROP = 2;

export interface DivisionTierDef {
  id: string;
  index: number; // 0 = Amateur III ... 12 = SL Champion
  name: string;
  short: string;
  badgeNumber: string;
  tierGroup: 'Amateur' | 'Pro' | 'World Class' | 'Legendary' | 'SL Champion';
  starsRequired: number | null; // null for SL Champion (uncapped stars)
  checkpoints: number[]; // star counts where losses cannot drop below
  targetOvr: number;
  oppScoreIntervalSec: number; // baseline seconds between opponent VS Attack goals
  accentHex: string;
  crestBgFrom: string;
  crestBgTo: string;
  weeklyBaseGems: number;
  weeklyBaseShards: number;
  weeklyUpgradedGems: number;
  weeklyUpgradedShards: number;
  promotionBonusGems: number;
}

export const DIVISION_LADDER: readonly DivisionTierDef[] = [
  {
    id: 'amateur_3',
    index: 0,
    name: 'Amateur III',
    short: 'AM III',
    badgeNumber: 'III',
    tierGroup: 'Amateur',
    starsRequired: 3,
    checkpoints: [0],
    targetOvr: 112,
    oppScoreIntervalSec: 15.5,
    accentHex: '#94a3b8',
    crestBgFrom: '#334155',
    crestBgTo: '#0f172a',
    weeklyBaseGems: 3500,
    weeklyBaseShards: 200,
    weeklyUpgradedGems: 7500,
    weeklyUpgradedShards: 500,
    promotionBonusGems: 0,
  },
  {
    id: 'amateur_2',
    index: 1,
    name: 'Amateur II',
    short: 'AM II',
    badgeNumber: 'II',
    tierGroup: 'Amateur',
    starsRequired: 3,
    checkpoints: [0],
    targetOvr: 113,
    oppScoreIntervalSec: 14.8,
    accentHex: '#a3e635',
    crestBgFrom: '#3f6212',
    crestBgTo: '#1a2e05',
    weeklyBaseGems: 4200,
    weeklyBaseShards: 260,
    weeklyUpgradedGems: 8500,
    weeklyUpgradedShards: 600,
    promotionBonusGems: 2000,
  },
  {
    id: 'amateur_1',
    index: 2,
    name: 'Amateur I',
    short: 'AM I',
    badgeNumber: 'I',
    tierGroup: 'Amateur',
    starsRequired: 3,
    checkpoints: [0, 1],
    targetOvr: 114,
    oppScoreIntervalSec: 14.0,
    accentHex: '#34d399',
    crestBgFrom: '#047857',
    crestBgTo: '#064e3b',
    weeklyBaseGems: 5000,
    weeklyBaseShards: 340,
    weeklyUpgradedGems: 10000,
    weeklyUpgradedShards: 750,
    promotionBonusGems: 3000,
  },
  {
    id: 'pro_3',
    index: 3,
    name: 'Pro III',
    short: 'PRO III',
    badgeNumber: 'III',
    tierGroup: 'Pro',
    starsRequired: 4,
    checkpoints: [0, 2],
    targetOvr: 115,
    oppScoreIntervalSec: 13.2,
    accentHex: '#2dd4bf',
    crestBgFrom: '#0f766e',
    crestBgTo: '#134e4a',
    weeklyBaseGems: 6200,
    weeklyBaseShards: 450,
    weeklyUpgradedGems: 12500,
    weeklyUpgradedShards: 950,
    promotionBonusGems: 4200,
  },
  {
    id: 'pro_2',
    index: 4,
    name: 'Pro II',
    short: 'PRO II',
    badgeNumber: 'II',
    tierGroup: 'Pro',
    starsRequired: 4,
    checkpoints: [0, 2],
    targetOvr: 116,
    oppScoreIntervalSec: 12.5,
    accentHex: '#38bdf8',
    crestBgFrom: '#0369a1',
    crestBgTo: '#0c4a6e',
    weeklyBaseGems: 7500,
    weeklyBaseShards: 600,
    weeklyUpgradedGems: 15000,
    weeklyUpgradedShards: 1200,
    promotionBonusGems: 5500,
  },
  {
    id: 'pro_1',
    index: 5,
    name: 'Pro I',
    short: 'PRO I',
    badgeNumber: 'I',
    tierGroup: 'Pro',
    starsRequired: 5,
    checkpoints: [0, 2],
    targetOvr: 117,
    oppScoreIntervalSec: 11.8,
    accentHex: '#60a5fa',
    crestBgFrom: '#1d4ed8',
    crestBgTo: '#1e3a8a',
    weeklyBaseGems: 9000,
    weeklyBaseShards: 750,
    weeklyUpgradedGems: 18500,
    weeklyUpgradedShards: 1550,
    promotionBonusGems: 7000,
  },
  {
    id: 'wc_3',
    index: 6,
    name: 'World Class III',
    short: 'WC III',
    badgeNumber: 'III',
    tierGroup: 'World Class',
    starsRequired: 5,
    checkpoints: [0, 3],
    targetOvr: 118,
    oppScoreIntervalSec: 11.1,
    accentHex: '#818cf8',
    crestBgFrom: '#4338ca',
    crestBgTo: '#312e81',
    weeklyBaseGems: 10800,
    weeklyBaseShards: 900,
    weeklyUpgradedGems: 21500,
    weeklyUpgradedShards: 1950,
    promotionBonusGems: 8800,
  },
  {
    id: 'wc_2',
    index: 7,
    name: 'World Class II',
    short: 'WC II',
    badgeNumber: 'II',
    tierGroup: 'World Class',
    starsRequired: 5,
    checkpoints: [0, 3],
    targetOvr: 119,
    oppScoreIntervalSec: 10.5,
    accentHex: '#a78bfa',
    crestBgFrom: '#6d28d9',
    crestBgTo: '#4c1d95',
    weeklyBaseGems: 12500,
    weeklyBaseShards: 1100,
    weeklyUpgradedGems: 25000,
    weeklyUpgradedShards: 2350,
    promotionBonusGems: 11000,
  },
  {
    id: 'wc_1',
    index: 8,
    name: 'World Class I',
    short: 'WC I',
    badgeNumber: 'I',
    tierGroup: 'World Class',
    starsRequired: 6,
    checkpoints: [0, 3],
    targetOvr: 120,
    oppScoreIntervalSec: 9.9,
    accentHex: '#c084fc',
    crestBgFrom: '#7e22ce',
    crestBgTo: '#581c87',
    weeklyBaseGems: 14200,
    weeklyBaseShards: 1300,
    weeklyUpgradedGems: 28500,
    weeklyUpgradedShards: 2800,
    promotionBonusGems: 13500,
  },
  {
    id: 'legendary_3',
    index: 9,
    name: 'Legendary III',
    short: 'LEG III',
    badgeNumber: 'III',
    tierGroup: 'Legendary',
    starsRequired: 6,
    checkpoints: [0, 3],
    targetOvr: 121,
    oppScoreIntervalSec: 9.4,
    accentHex: '#f472b6',
    crestBgFrom: '#be185d',
    crestBgTo: '#831843',
    weeklyBaseGems: 16000,
    weeklyBaseShards: 1500,
    weeklyUpgradedGems: 32000,
    weeklyUpgradedShards: 3300,
    promotionBonusGems: 16000,
  },
  {
    id: 'legendary_2',
    index: 10,
    name: 'Legendary II',
    short: 'LEG II',
    badgeNumber: 'II',
    tierGroup: 'Legendary',
    starsRequired: 7,
    checkpoints: [0, 3, 5],
    targetOvr: 122,
    oppScoreIntervalSec: 8.9,
    accentHex: '#fb923c',
    crestBgFrom: '#c2410c',
    crestBgTo: '#7c2d12',
    weeklyBaseGems: 18000,
    weeklyBaseShards: 1750,
    weeklyUpgradedGems: 36000,
    weeklyUpgradedShards: 3800,
    promotionBonusGems: 19000,
  },
  {
    id: 'legendary_1',
    index: 11,
    name: 'Legendary I',
    short: 'LEG I',
    badgeNumber: 'I',
    tierGroup: 'Legendary',
    starsRequired: 8,
    checkpoints: [0, 3, 6],
    targetOvr: 123,
    oppScoreIntervalSec: 8.4,
    accentHex: '#fbbf24',
    crestBgFrom: '#b45309',
    crestBgTo: '#78350f',
    weeklyBaseGems: 20000,
    weeklyBaseShards: 2000,
    weeklyUpgradedGems: 40000,
    weeklyUpgradedShards: 4300,
    promotionBonusGems: 24000,
  },
  {
    id: 'sl_champion',
    index: 12,
    name: 'SL Champion',
    short: 'SL CHAMP',
    badgeNumber: '★',
    tierGroup: 'SL Champion',
    starsRequired: null,
    checkpoints: [0],
    targetOvr: 124,
    oppScoreIntervalSec: 7.9,
    accentHex: '#ef4444',
    crestBgFrom: '#dc2626',
    crestBgTo: '#7f1d1d',
    weeklyBaseGems: 24000,
    weeklyBaseShards: 2400,
    weeklyUpgradedGems: 48000,
    weeklyUpgradedShards: 5200,
    promotionBonusGems: 35000,
  },
];

export interface MatchmakingOpponent {
  id: string;
  clubName: string;
  managerTag: string;
  divisionIndex: number;
  divisionName: string;
  stars: number;
  ovr: number;
  captainName: string;
  oppScoreIntervalSec: number;
  skillDeltaLabel: string;
}

export interface VsAttackMatchLogEntry {
  id: string;
  timestamp: number;
  isRanked: boolean;
  opponentName: string;
  opponentDivision: string;
  opponentOvr: number;
  homeScore: number;
  awayScore: number;
  outcome: 'WIN' | 'LOSS' | 'DRAW';
  starsDelta: number;
  streakApplied: boolean;
  protectionReason: 'CHECKPOINT' | 'DIVISION_FLOOR' | null;
  promotedToName: string | null;
}

export interface DivisionRivalsState {
  divisionIndex: number; // 0..10
  stars: number;
  winStreak: number;
  highestDivisionIndexThisSeason: number;
  claimedPromotionDivisions: number[];
  seasonNumber: number;
  seasonStartedAtMs: number;
  seasonEndsAtMs: number;
  weeklyCycleNumber: number;
  weeklyCycleStartedAtMs: number;
  weeklyCycleEndsAtMs: number;
  weeklyWins: number;
  weeklyPoints: number;
  weeklyBaseClaimed: boolean;
  weeklyUpgradedClaimed: boolean;
  rankedMatchesPlayed: number;
  rankedWins: number;
  rankedDraws: number;
  rankedLosses: number;
  goalsScoredTotal: number;
  recentMatches: VsAttackMatchLogEntry[];
}

export interface VsAttackOutcomeSummary {
  isRanked: boolean;
  outcome: 'WIN' | 'LOSS' | 'DRAW';
  starsDelta: number;
  newStars: number;
  newDivisionIndex: number;
  newDivisionName: string;
  previousDivisionIndex: number;
  promoted: boolean;
  promotionBonusGems: number;
  streakApplied: boolean;
  newWinStreak: number;
  protectionReason: 'CHECKPOINT' | 'DIVISION_FLOOR' | null;
  weeklyWins: number;
  weeklyPoints: number;
}

export interface WeeklyClaimResult {
  tier: 'base' | 'upgraded';
  gemsEarned: number;
  shardsEarned: number;
  nextState: DivisionRivalsState;
}

export interface TimerSyncResult {
  nextState: DivisionRivalsState;
  autoRewardGems: number;
  autoRewardShards: number;
  seasonResetMessage: string | null;
  weeklyResetMessage: string | null;
}

export function getDivisionDef(index: number): DivisionTierDef {
  const clamped = Math.max(0, Math.min(DIVISION_LADDER.length - 1, Math.floor(index)));
  return DIVISION_LADDER[clamped];
}

export function estimateLeaderboardRank(state: DivisionRivalsState): number {
  if (state.divisionIndex === DIVISION_LADDER.length - 1) {
    // SL Champion leaderboard ranking (lower is higher rank)
    return Math.max(1, Math.round(14500 - state.stars * 185 - state.winStreak * 40));
  }
  const tierBase = (DIVISION_LADDER.length - 1 - state.divisionIndex) * 45000;
  return Math.max(15000, tierBase - state.stars * 4200 + 18000);
}

export function createInitialDivisionState(nowMs: number = Date.now()): DivisionRivalsState {
  // Default season starts with 19 days left in a 28-day competitive cycle
  const initialSeasonRemainingMs = 19 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000;
  const initialWeeklyRemainingMs = 4 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000;
  return {
    divisionIndex: 0,
    stars: 0,
    winStreak: 0,
    highestDivisionIndexThisSeason: 0,
    claimedPromotionDivisions: [0],
    seasonNumber: 1,
    seasonStartedAtMs: nowMs - (SEASON_CYCLE_MS - initialSeasonRemainingMs),
    seasonEndsAtMs: nowMs + initialSeasonRemainingMs,
    weeklyCycleNumber: 1,
    weeklyCycleStartedAtMs: nowMs - (WEEKLY_CYCLE_MS - initialWeeklyRemainingMs),
    weeklyCycleEndsAtMs: nowMs + initialWeeklyRemainingMs,
    weeklyWins: 0,
    weeklyPoints: 0,
    weeklyBaseClaimed: false,
    weeklyUpgradedClaimed: false,
    rankedMatchesPlayed: 0,
    rankedWins: 0,
    rankedDraws: 0,
    rankedLosses: 0,
    goalsScoredTotal: 0,
    recentMatches: [],
  };
}

export function loadDivisionState(): DivisionRivalsState {
  try {
    const raw = window.localStorage.getItem(DIVISION_STORAGE_KEY);
    if (!raw) return createInitialDivisionState();
    const parsed = JSON.parse(raw) as Partial<DivisionRivalsState>;
    const fb = createInitialDivisionState();
    const divIdx =
      typeof parsed.divisionIndex === 'number'
        ? Math.max(0, Math.min(DIVISION_LADDER.length - 1, Math.floor(parsed.divisionIndex)))
        : fb.divisionIndex;
    const div = getDivisionDef(divIdx);
    const maxStars = div.starsRequired !== null ? div.starsRequired - 1 : 9999;
    return {
      ...fb,
      ...parsed,
      divisionIndex: divIdx,
      stars:
        typeof parsed.stars === 'number' && parsed.stars >= 0
          ? Math.min(maxStars, Math.floor(parsed.stars))
          : 0,
      winStreak: typeof parsed.winStreak === 'number' && parsed.winStreak >= 0 ? Math.floor(parsed.winStreak) : 0,
      highestDivisionIndexThisSeason:
        typeof parsed.highestDivisionIndexThisSeason === 'number'
          ? Math.min(DIVISION_LADDER.length - 1, Math.max(divIdx, parsed.highestDivisionIndexThisSeason))
          : divIdx,
      claimedPromotionDivisions: Array.isArray(parsed.claimedPromotionDivisions)
        ? parsed.claimedPromotionDivisions
        : [0],
      recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, 16) : [],
    };
  } catch {
    return createInitialDivisionState();
  }
}

export function saveDivisionState(state: DivisionRivalsState): void {
  try {
    window.localStorage.setItem(DIVISION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

/**
 * Synchronizes both Weekly Reward Cycle (7-day) and Seasonal Soft Reset (28-day).
 * Automatically settles unclaimed earned weekly rewards and drops divisions by SEASON_SOFT_RESET_DROP on season turnover.
 */
export function syncDivisionTimers(
  state: DivisionRivalsState,
  nowMs: number = Date.now(),
): TimerSyncResult {
  let next = { ...state };
  let autoRewardGems = 0;
  let autoRewardShards = 0;
  let weeklyResetMessage: string | null = null;
  let seasonResetMessage: string | null = null;

  // 1. Check 7-Day Weekly Reward Cycle expiry
  if (nowMs >= next.weeklyCycleEndsAtMs) {
    const div = getDivisionDef(next.divisionIndex);
    if (next.weeklyWins >= WEEKLY_UPGRADED_WINS && !next.weeklyUpgradedClaimed) {
      autoRewardGems += div.weeklyUpgradedGems;
      autoRewardShards += div.weeklyUpgradedShards;
    } else if (next.weeklyWins >= WEEKLY_BASE_WINS && !next.weeklyBaseClaimed) {
      autoRewardGems += div.weeklyBaseGems;
      autoRewardShards += div.weeklyBaseShards;
    }

    const cyclesPassed = Math.max(
      1,
      Math.floor((nowMs - next.weeklyCycleEndsAtMs) / WEEKLY_CYCLE_MS) + 1,
    );
    next = {
      ...next,
      weeklyCycleNumber: next.weeklyCycleNumber + cyclesPassed,
      weeklyCycleStartedAtMs: next.weeklyCycleEndsAtMs + (cyclesPassed - 1) * WEEKLY_CYCLE_MS,
      weeklyCycleEndsAtMs: next.weeklyCycleEndsAtMs + cyclesPassed * WEEKLY_CYCLE_MS,
      weeklyWins: 0,
      weeklyPoints: 0,
      weeklyBaseClaimed: false,
      weeklyUpgradedClaimed: false,
    };
    weeklyResetMessage =
      autoRewardGems > 0
        ? `Weekly Division Cycle Reset! Auto-delivered +${autoRewardGems.toLocaleString()} Gems & +${autoRewardShards} Shards.`
        : 'New 7-Day Weekly Division Cycle started.';
  }

  // 2. Check 28-Day Seasonal Soft Reset
  if (nowMs >= next.seasonEndsAtMs) {
    const prevDiv = getDivisionDef(next.divisionIndex);
    const droppedIdx = Math.max(0, next.divisionIndex - SEASON_SOFT_RESET_DROP);
    const nextDiv = getDivisionDef(droppedIdx);
    const seasonChestGems = 3000 + prevDiv.index * 1800;
    const seasonChestShards = 300 + prevDiv.index * 220;
    autoRewardGems += seasonChestGems;
    autoRewardShards += seasonChestShards;

    next = {
      ...next,
      divisionIndex: droppedIdx,
      stars: 0,
      winStreak: 0,
      highestDivisionIndexThisSeason: droppedIdx,
      claimedPromotionDivisions: [droppedIdx],
      seasonNumber: next.seasonNumber + 1,
      seasonStartedAtMs: nowMs,
      seasonEndsAtMs: nowMs + SEASON_CYCLE_MS,
      weeklyWins: 0,
      weeklyPoints: 0,
      weeklyBaseClaimed: false,
      weeklyUpgradedClaimed: false,
    };
    seasonResetMessage = `Season ${next.seasonNumber - 1} Soft Reset: Moved from ${prevDiv.name} to ${nextDiv.name} (+${seasonChestGems.toLocaleString()} Gems).`;
  }

  if (weeklyResetMessage || seasonResetMessage) {
    saveDivisionState(next);
  }

  return {
    nextState: next,
    autoRewardGems,
    autoRewardShards,
    seasonResetMessage,
    weeklyResetMessage,
  };
}

/**
 * Triggers a manual Season Soft Reset (drop 2 tiers) for testing/inspecting end-of-season ladder rotation.
 */
export function triggerSeasonalSoftReset(
  state: DivisionRivalsState,
  nowMs: number = Date.now(),
): TimerSyncResult {
  return syncDivisionTimers({ ...state, seasonEndsAtMs: nowMs - 1000 }, nowMs);
}

/**
 * Claims an unlocked weekly win reward milestone for the player's current division.
 */
export function claimWeeklyMilestone(
  state: DivisionRivalsState,
  tier: 'base' | 'upgraded',
): WeeklyClaimResult | null {
  const div = getDivisionDef(state.divisionIndex);
  if (tier === 'base') {
    if (state.weeklyWins < WEEKLY_BASE_WINS || state.weeklyBaseClaimed) return null;
    const nextState: DivisionRivalsState = { ...state, weeklyBaseClaimed: true };
    saveDivisionState(nextState);
    return {
      tier: 'base',
      gemsEarned: div.weeklyBaseGems,
      shardsEarned: div.weeklyBaseShards,
      nextState,
    };
  }
  if (state.weeklyWins < WEEKLY_UPGRADED_WINS || state.weeklyUpgradedClaimed) return null;
  const nextState: DivisionRivalsState = {
    ...state,
    weeklyBaseClaimed: true,
    weeklyUpgradedClaimed: true,
  };
  saveDivisionState(nextState);
  return {
    tier: 'upgraded',
    gemsEarned: div.weeklyUpgradedGems,
    shardsEarned: div.weeklyUpgradedShards,
    nextState,
  };
}

const RIVAL_CLUB_HANDLES = [
  'AthleticBilbaoXI',
  'GalacticoFC99',
  'LaMasiaPress',
  'TikiTakaPrime',
  'NordicFinisher',
  'CurvaSudUltra',
  'AnfieldBlitz',
  'MunichPressing',
  'ParisVelocity',
  'TokyoFinesse',
  'BuenosAires10',
  'LondonCounter',
];

const CAPTAIN_POOL = [
  'mbappe',
  'haaland',
  'vinicius',
  'bellingham',
  'yamal',
  'salah',
  'kane',
  'palmer',
  'saka',
  'pedri',
];

/**
 * Matchmaking engine: pairs user strictly against an opponent in the SAME division
 * (or ±1 only at boundary edge) and within a narrow ±3 OVR skill bracket.
 */
export function findRankedOpponent(
  state: DivisionRivalsState,
  userSquadOvr: number,
): MatchmakingOpponent {
  const div = getDivisionDef(state.divisionIndex);
  const oppDivIdx =
    state.divisionIndex === DIVISION_LADDER.length - 1
      ? Math.random() < 0.85
        ? state.divisionIndex
        : state.divisionIndex - 1
      : state.divisionIndex;
  const oppDiv = getDivisionDef(oppDivIdx);

  // Pair within narrow ±3 OVR around blended user OVR & division target OVR
  const anchorOvr = Math.round(userSquadOvr * 0.58 + oppDiv.targetOvr * 0.42);
  const ovrJitter = Math.floor(Math.random() * 5) - 2; // -2..+2
  const oppOvr = Math.max(76, Math.min(125, anchorOvr + ovrJitter));

  const maxStars = oppDiv.starsRequired ? oppDiv.starsRequired - 1 : state.stars + 6;
  const oppStars = Math.max(0, Math.min(maxStars, state.stars + (Math.floor(Math.random() * 3) - 1)));

  const handle = RIVAL_CLUB_HANDLES[Math.floor(Math.random() * RIVAL_CLUB_HANDLES.length)];
  const capId = CAPTAIN_POOL[Math.floor(Math.random() * CAPTAIN_POOL.length)];
  const captain = PLAYERS[capId] || PLAYERS.mbappe;

  // Scale opponent scoring interval slightly by OVR differential
  const ovrAdvantage = oppOvr - userSquadOvr;
  const oppScoreIntervalSec = Math.max(
    5.8,
    Math.min(18.0, oppDiv.oppScoreIntervalSec - ovrAdvantage * 0.14),
  );

  const skillDeltaLabel =
    oppDivIdx === state.divisionIndex
      ? `Same Division · ${oppOvr - userSquadOvr >= 0 ? '+' : ''}${oppOvr - userSquadOvr} OVR`
      : `Near Division · ${oppOvr} OVR`;

  return {
    id: `opp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    clubName: handle,
    managerTag: `#${1000 + Math.floor(Math.random() * 8999)}`,
    divisionIndex: oppDivIdx,
    divisionName: oppDiv.name,
    stars: oppStars,
    ovr: oppOvr,
    captainName: captain.name,
    oppScoreIntervalSec,
    skillDeltaLabel,
  };
}

/**
 * Core State Machine for Ranked VS Attack Match Resolution:
 * - Win: +1 Star (or +2 Stars with active 2+ Win Streak bonus)
 * - Promotion when stars >= div.starsRequired (overflow carries forward)
 * - Draw: 0 Stars, breaks win streak, awards +1 Weekly Point
 * - Loss: breaks win streak; -1 Star UNLESS sitting on a Checkpoint flag or Division floor (0 stars)
 */
export function applyVsAttackMatchOutcome(
  state: DivisionRivalsState,
  params: {
    isRanked: boolean;
    homeScore: number;
    awayScore: number;
    opponentName: string;
    opponentDivision: string;
    opponentOvr: number;
  },
): { nextState: DivisionRivalsState; summary: VsAttackOutcomeSummary } {
  const outcome: 'WIN' | 'LOSS' | 'DRAW' =
    params.homeScore > params.awayScore
      ? 'WIN'
      : params.homeScore < params.awayScore
        ? 'LOSS'
        : 'DRAW';

  const prevDiv = getDivisionDef(state.divisionIndex);

  if (!params.isRanked) {
    const logEntry: VsAttackMatchLogEntry = {
      id: `vsa_${Date.now()}`,
      timestamp: Date.now(),
      isRanked: false,
      opponentName: params.opponentName,
      opponentDivision: params.opponentDivision,
      opponentOvr: params.opponentOvr,
      homeScore: params.homeScore,
      awayScore: params.awayScore,
      outcome,
      starsDelta: 0,
      streakApplied: false,
      protectionReason: null,
      promotedToName: null,
    };
    const nextState: DivisionRivalsState = {
      ...state,
      goalsScoredTotal: state.goalsScoredTotal + params.homeScore,
      recentMatches: [logEntry, ...state.recentMatches].slice(0, 16),
    };
    saveDivisionState(nextState);
    return {
      nextState,
      summary: {
        isRanked: false,
        outcome,
        starsDelta: 0,
        newStars: state.stars,
        newDivisionIndex: state.divisionIndex,
        newDivisionName: prevDiv.name,
        previousDivisionIndex: state.divisionIndex,
        promoted: false,
        promotionBonusGems: 0,
        streakApplied: false,
        newWinStreak: state.winStreak,
        protectionReason: null,
        weeklyWins: state.weeklyWins,
        weeklyPoints: state.weeklyPoints,
      },
    };
  }

  let nextDivIdx = state.divisionIndex;
  let nextStars = state.stars;
  let nextStreak = state.winStreak;
  let starsDelta = 0;
  let streakApplied = false;
  let protectionReason: 'CHECKPOINT' | 'DIVISION_FLOOR' | null = null;
  let promoted = false;
  let promotionBonusGems = 0;
  const claimedSet = new Set(state.claimedPromotionDivisions);

  if (outcome === 'WIN') {
    nextStreak = state.winStreak + 1;
    // Win Streak Bonus: 2x stars once on 2+ consecutive wins
    streakApplied = nextStreak >= 2;
    starsDelta = streakApplied ? 2 : 1;
    nextStars = state.stars + starsDelta;

    // Check promotion threshold(s)
    let activeDiv = getDivisionDef(nextDivIdx);
    while (
      activeDiv.starsRequired !== null &&
      nextStars >= activeDiv.starsRequired &&
      nextDivIdx < DIVISION_LADDER.length - 1
    ) {
      nextStars -= activeDiv.starsRequired;
      nextDivIdx += 1;
      promoted = true;
      activeDiv = getDivisionDef(nextDivIdx);
      if (!claimedSet.has(nextDivIdx)) {
        claimedSet.add(nextDivIdx);
        promotionBonusGems += activeDiv.promotionBonusGems;
      }
    }
  } else if (outcome === 'DRAW') {
    nextStreak = 0;
    starsDelta = 0;
  } else {
    // LOSS -> Check Relegation Floor & Checkpoint Flag protection
    nextStreak = 0;
    if (state.stars <= 0) {
      starsDelta = 0;
      protectionReason = 'DIVISION_FLOOR';
    } else if (prevDiv.checkpoints.includes(state.stars)) {
      starsDelta = 0;
      protectionReason = 'CHECKPOINT';
    } else {
      starsDelta = -1;
      nextStars = Math.max(0, state.stars - 1);
    }
  }

  const finalDiv = getDivisionDef(nextDivIdx);
  const nextWeeklyWins = state.weeklyWins + (outcome === 'WIN' ? 1 : 0);
  const nextWeeklyPoints =
    state.weeklyPoints + (outcome === 'WIN' ? 3 : outcome === 'DRAW' ? 1 : 0);

  const logEntry: VsAttackMatchLogEntry = {
    id: `vsa_${Date.now()}`,
    timestamp: Date.now(),
    isRanked: true,
    opponentName: params.opponentName,
    opponentDivision: params.opponentDivision,
    opponentOvr: params.opponentOvr,
    homeScore: params.homeScore,
    awayScore: params.awayScore,
    outcome,
    starsDelta,
    streakApplied,
    protectionReason,
    promotedToName: promoted ? finalDiv.name : null,
  };

  const nextState: DivisionRivalsState = {
    ...state,
    divisionIndex: nextDivIdx,
    stars: nextStars,
    winStreak: nextStreak,
    highestDivisionIndexThisSeason: Math.max(
      state.highestDivisionIndexThisSeason,
      nextDivIdx,
    ),
    claimedPromotionDivisions: Array.from(claimedSet),
    weeklyWins: nextWeeklyWins,
    weeklyPoints: nextWeeklyPoints,
    rankedMatchesPlayed: state.rankedMatchesPlayed + 1,
    rankedWins: state.rankedWins + (outcome === 'WIN' ? 1 : 0),
    rankedDraws: state.rankedDraws + (outcome === 'DRAW' ? 1 : 0),
    rankedLosses: state.rankedLosses + (outcome === 'LOSS' ? 1 : 0),
    goalsScoredTotal: state.goalsScoredTotal + params.homeScore,
    recentMatches: [logEntry, ...state.recentMatches].slice(0, 16),
  };

  saveDivisionState(nextState);

  return {
    nextState,
    summary: {
      isRanked: true,
      outcome,
      starsDelta,
      newStars: nextStars,
      newDivisionIndex: nextDivIdx,
      newDivisionName: finalDiv.name,
      previousDivisionIndex: state.divisionIndex,
      promoted,
      promotionBonusGems,
      streakApplied,
      newWinStreak: nextStreak,
      protectionReason,
      weeklyWins: nextWeeklyWins,
      weeklyPoints: nextWeeklyPoints,
    },
  };
}

export function getActiveVsAttackCaptain(
  club: ClubState,
  squadSource: 'legends' | 'club',
): { profile: PlayerProfile; ovr: number } {
  if (squadSource === 'club') {
    const fwd = PLAYERS[club.activeLineup.forward] || PLAYERS.hojlund;
    return { profile: fwd, ovr: calculateSquadOvr(club) };
  }
  const captain = PLAYERS.messi || PLAYERS.vinicius;
  return { profile: captain, ovr: 122 };
}

export function formatCountdownMs(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}
