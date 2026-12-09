import { PACK_POOL_IDS, PLAYERS } from './legends';
import { CardTier, ClubState, PackedCardResult, PlayerId, PlayerProfile } from './types';

const STORAGE_KEY = 'fc_legends_27_club_v1';

export const PACK_COST_GEMS = 3000;
export const PACK_10_COST_GEMS = 27000;
export const WIN_REWARD_GEMS = 10000;
export const MATCH_FINISH_GEMS = 1500;
export const ICON_DROP_RATE = 0.0075; // 0.75% FC Mobile Pool A (122-124 OVR) drop chance
export const HERO_DROP_RATE = 0.0925; // 9.25% FC Mobile Pool B (119-121 OVR) chance (90% Pool C 114-118)
export const POOL_B_GUARANTEE_MAX = 10;
export const POOL_A_GUARANTEE_MAX = 60;

// Live California Clock (America/Los_Angeles) Calendar & Ballon d'Or Event
export interface CaliforniaDateInfo {
  year: number;
  monthIndex: number; // 0-11
  monthName: string;
  monthShort: string;
  day: number;
  daysInMonth: number;
  firstWeekday: number; // 0=Sun..6=Sat
  dateKey: string; // YYYY-MM-DD
  timeLabel: string;
  zoneAbbr: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTH_SHORTS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function getCaliforniaDateInfo(now: Date = new Date()): CaliforniaDateInfo {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).formatToParts(now);

  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value || '';

  const year = Number(pick('year')) || 2026;
  const monthNum = Math.min(12, Math.max(1, Number(pick('month')) || 1));
  const monthIndex = monthNum - 1;
  const day = Math.min(31, Math.max(1, Number(pick('day')) || 1));
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const dateKey = `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const hour = pick('hour') || '12';
  const minute = pick('minute') || '00';
  const dayPeriod = pick('dayPeriod') || 'PM';
  const zoneAbbr = pick('timeZoneName') || 'PT';

  return {
    year,
    monthIndex,
    monthName: MONTH_NAMES[monthIndex],
    monthShort: MONTH_SHORTS[monthIndex],
    day,
    daysInMonth,
    firstWeekday,
    dateKey,
    timeLabel: `${hour}:${minute} ${dayPeriod}`,
    zoneAbbr,
  };
}

export const TODAY_CALENDAR_DAY = getCaliforniaDateInfo().day;
export const BALLONDOR_WIN_REWARD_GEMS = 20000; // Earned every game played in today's Ballon d'Or Event
export const BALLONDOR_DRAFT_COST_GEMS = 4000;
export const BALLONDOR_DRAFT_10_COST_GEMS = 36000;
export const BALLONDOR_A_DROP_RATE = 0.01; // 1.0% FC Mobile Event Pool A (122-124 OVR)
export const BALLONDOR_B_DROP_RATE = 0.12; // 12.0% FC Mobile Event Pool B (119-121 OVR)
export const LALIGA_A_DROP_RATE = 0.01; // 1.0% FC Mobile La Liga Pool A (122-124 OVR)
export const LALIGA_B_DROP_RATE = 0.12; // 12.0% FC Mobile La Liga Pool B (119-121 OVR)
export const BALLONDOR_A_TIER_IDS: PlayerId[] = ['messi_bdor', 'ronaldo_bdor', 'kane_bdor'];
export const BALLONDOR_B_TIER_IDS: PlayerId[] = [
  'mbappe',
  'haaland',
  'vinicius',
  'bellingham',
  'rodri',
  'henry',
  'maldini',
  'neymar',
];

// Daily login rewards for days 1..31 (all strictly 2,000 to 10,000 Gems)
export const DAILY_LOGIN_REWARDS: readonly number[] = [
  2500, 3000, 2000, 4000, 3500, 5000, 7500,
  3000, 2500, 4500, 5000, 3500, 6000, 8000,
  2000, 3500, 5000, 4000, 6500, 7000, 9000,
  3000, 5000, 10000, 4500, 5500, 6000, 8500,
  4000, 10000, 10000,
];
export const NOVEMBER_LOGIN_REWARDS = DAILY_LOGIN_REWARDS;

// Star Signings Shard Values (FC Mobile 114-124 OVR scale, 3x signing cost)
export function getSellShardsForOvr(ovr: number): number {
  if (ovr >= 124) return 6000;
  if (ovr >= 122) return 3000;
  if (ovr >= 121) return 1800;
  if (ovr >= 119) return 1200;
  if (ovr >= 118) return 750;
  if (ovr >= 117) return 500;
  if (ovr >= 116) return 350;
  if (ovr >= 115) return 220;
  return 150;
}

export function getBuyShardsForOvr(ovr: number): number {
  if (ovr >= 124) return 30000;
  if (ovr >= 122) return 27000;
  if (ovr >= 121) return 22500;
  if (ovr >= 119) return 18000;
  if (ovr >= 118) return 13500;
  if (ovr >= 117) return 10500;
  if (ovr >= 116) return 7500;
  if (ovr >= 115) return 5100;
  return 3600;
}

// FC Mobile 1:1 Player Rank Up Tiers (Ranks 1..5: Green, Blue, Purple, Red, Gold)
export const MAX_PLAYER_RANK = 5;

export interface RankTierDef {
  rank: number;
  label: string;
  colorHex: string;
  costPoints: number;
  ovrBonus: number;
  statBonus: number;
}

export const RANK_TIERS: readonly RankTierDef[] = [
  { rank: 0, label: 'Base', colorHex: '#64748B', costPoints: 0, ovrBonus: 0, statBonus: 0 },
  { rank: 1, label: 'Green', colorHex: '#10B981', costPoints: 100, ovrBonus: 1, statBonus: 2 },
  { rank: 2, label: 'Blue', colorHex: '#3B82F6', costPoints: 250, ovrBonus: 2, statBonus: 4 },
  { rank: 3, label: 'Purple', colorHex: '#A855F7', costPoints: 500, ovrBonus: 3, statBonus: 6 },
  { rank: 4, label: 'Red', colorHex: '#EF4444', costPoints: 900, ovrBonus: 4, statBonus: 8 },
  { rank: 5, label: 'Orange', colorHex: '#F59E0B', costPoints: 1500, ovrBonus: 5, statBonus: 10 },
] as const;

export function getPlayerRank(state: ClubState, playerId: PlayerId): number {
  const raw = state.playerRanks?.[playerId] ?? 0;
  return Math.max(0, Math.min(MAX_PLAYER_RANK, Math.floor(raw)));
}

export function getRankedPlayerProfile(profile: PlayerProfile, rank: number): PlayerProfile {
  const r = Math.max(0, Math.min(MAX_PLAYER_RANK, Math.floor(rank)));
  if (r <= 0) return profile;
  const statAdd = r * 2;
  return {
    ...profile,
    ovr: profile.ovr + r,
    stats: {
      pace: Math.min(99, profile.stats.pace + statAdd),
      shooting: Math.min(99, profile.stats.shooting + statAdd),
      passing: Math.min(99, profile.stats.passing + statAdd),
      dribbling: Math.min(99, profile.stats.dribbling + statAdd),
      curve: Math.min(99, profile.stats.curve + statAdd),
      physical: Math.min(99, profile.stats.physical + statAdd),
    },
  };
}

export function getEffectivePlayerOvr(state: ClubState, playerId: PlayerId): number {
  const base = PLAYERS[playerId]?.ovr ?? 114;
  return base + getPlayerRank(state, playerId);
}

export function getRankUpCostPoints(currentRank: number, chancePct: 20 | 50 | 100 = 100): number {
  const nextRank = currentRank + 1;
  if (nextRank > MAX_PLAYER_RANK) return 0;
  const full = RANK_TIERS[nextRank]?.costPoints ?? 1500;
  if (chancePct >= 100) return full;
  return Math.max(20, Math.round((full * chancePct) / 100));
}

export function rankUpClubPlayer(
  state: ClubState,
  playerId: PlayerId,
  chancePct: 20 | 50 | 100 = 100,
): {
  nextState: ClubState;
  succeeded: boolean;
  newRank: number;
  pointsSpent: number;
} | null {
  if (!state.ownedIds.includes(playerId) || !PLAYERS[playerId]) return null;
  const curRank = getPlayerRank(state, playerId);
  if (curRank >= MAX_PLAYER_RANK) return null;

  const cost = getRankUpCostPoints(curRank, chancePct);
  if ((state.rankUpPoints ?? 0) < cost) return null;

  const succeeded = chancePct >= 100 || Math.random() * 100 < chancePct;
  const newRank = succeeded ? curRank + 1 : curRank;
  const nextRanks = { ...(state.playerRanks || {}) };
  if (newRank > 0) {
    nextRanks[playerId] = newRank;
  }

  const nextState: ClubState = {
    ...state,
    rankUpPoints: state.rankUpPoints - cost,
    playerRanks: nextRanks,
  };
  saveClubState(nextState);
  return { nextState, succeeded, newRank, pointsSpent: cost };
}

export function addRankUpPoints(state: ClubState, amount: number): ClubState {
  const nextState: ClubState = {
    ...state,
    rankUpPoints: Math.max(0, (state.rankUpPoints ?? 0) + Math.floor(amount)),
  };
  saveClubState(nextState);
  return nextState;
}

export function createInitialClubState(): ClubState {
  const cal = getCaliforniaDateInfo();
  return {
    gems: 6000, // Start with 6,000 gems (2 packs ready to open right away!)
    shards: 0,
    rankUpPoints: 350, // Starter Rank Up Points so users can test FC Mobile Ranking right away
    playerRanks: {},
    poolBPity: POOL_B_GUARANTEE_MAX,
    poolAPity: POOL_A_GUARANTEE_MAX,
    ownedIds: ['garnacho', 'hojlund', 'mainoo', 'pickford'],
    duplicatesConverted: 0,
    packsOpened: 0,
    matchesWon: 0,
    claimedLoginDays: [],
    claimedLoginDateKeys: [],
    laLigaEvent: {
      dateKey: cal.dateKey,
      freeClaimedToday: false,
      completedChallengeIds: [],
      claimedMilestoneIds: [],
      totalChallengesCleared: 0,
    },
    activeLineup: {
      forward: 'hojlund',
      winger: 'garnacho',
      midfielder: 'mainoo',
      goalkeeper: 'pickford',
    },
  };
}

export function loadClubState(): ClubState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialClubState();
    const parsed = JSON.parse(raw) as Partial<ClubState>;
    const fallback = createInitialClubState();
    const owned = Array.isArray(parsed.ownedIds)
      ? parsed.ownedIds.filter((id): id is PlayerId => Boolean(PLAYERS[id]))
      : [...fallback.ownedIds];
    if (owned.length < 4) {
      fallback.ownedIds.forEach((id) => {
        if (!owned.includes(id)) owned.push(id);
      });
    }

    const claimedLoginDays = Array.isArray(parsed.claimedLoginDays)
      ? parsed.claimedLoginDays.filter(
          (d): d is number => typeof d === 'number' && d >= 1 && d <= 31,
        )
      : [];

    const claimedLoginDateKeys = Array.isArray(parsed.claimedLoginDateKeys)
      ? parsed.claimedLoginDateKeys.filter(
          (k): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k),
        )
      : [];

    const lineup = parsed.activeLineup ?? fallback.activeLineup;
    const validOr = (id: PlayerId | undefined, fb: PlayerId): PlayerId =>
      id && owned.includes(id) && PLAYERS[id] ? id : fb;

    const sanitizedRanks: Record<PlayerId, number> = {};
    if (parsed.playerRanks && typeof parsed.playerRanks === 'object') {
      for (const [pid, r] of Object.entries(parsed.playerRanks)) {
        if (PLAYERS[pid] && typeof r === 'number' && r >= 1) {
          sanitizedRanks[pid] = Math.min(MAX_PLAYER_RANK, Math.floor(r));
        }
      }
    }

    const calNow = getCaliforniaDateInfo();
    const rawEvent = parsed.laLigaEvent;
    const hydratedEvent =
      rawEvent && rawEvent.dateKey === calNow.dateKey
        ? {
            dateKey: calNow.dateKey,
            freeClaimedToday: Boolean(rawEvent.freeClaimedToday),
            completedChallengeIds: Array.isArray(rawEvent.completedChallengeIds)
              ? rawEvent.completedChallengeIds.filter((x): x is string => typeof x === 'string')
              : [],
            claimedMilestoneIds: Array.isArray(rawEvent.claimedMilestoneIds)
              ? rawEvent.claimedMilestoneIds.filter((x): x is string => typeof x === 'string')
              : [],
            totalChallengesCleared:
              typeof rawEvent.totalChallengesCleared === 'number'
                ? rawEvent.totalChallengesCleared
                : 0,
          }
        : {
            dateKey: calNow.dateKey,
            freeClaimedToday: false,
            completedChallengeIds: [],
            claimedMilestoneIds: [],
            totalChallengesCleared:
              typeof rawEvent?.totalChallengesCleared === 'number'
                ? rawEvent.totalChallengesCleared
                : 0,
          };

    const state: ClubState = {
      gems: typeof parsed.gems === 'number' && parsed.gems >= 0 ? Math.floor(parsed.gems) : fallback.gems,
      shards:
        typeof parsed.shards === 'number' && parsed.shards >= 0 ? Math.floor(parsed.shards) : 0,
      rankUpPoints:
        typeof parsed.rankUpPoints === 'number' && parsed.rankUpPoints >= 0
          ? Math.floor(parsed.rankUpPoints)
          : fallback.rankUpPoints,
      playerRanks: sanitizedRanks,
      poolBPity:
        typeof parsed.poolBPity === 'number' && parsed.poolBPity >= 1
          ? Math.min(POOL_B_GUARANTEE_MAX, Math.floor(parsed.poolBPity))
          : POOL_B_GUARANTEE_MAX,
      poolAPity:
        typeof parsed.poolAPity === 'number' && parsed.poolAPity >= 1
          ? Math.min(POOL_A_GUARANTEE_MAX, Math.floor(parsed.poolAPity))
          : POOL_A_GUARANTEE_MAX,
      ownedIds: owned,
      duplicatesConverted:
        typeof parsed.duplicatesConverted === 'number' ? parsed.duplicatesConverted : 0,
      packsOpened: typeof parsed.packsOpened === 'number' ? parsed.packsOpened : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
      claimedLoginDays,
      claimedLoginDateKeys,
      laLigaEvent: hydratedEvent,
      activeLineup: {
        forward: validOr(lineup.forward, owned[0] || fallback.activeLineup.forward),
        winger: validOr(lineup.winger, owned[1] || fallback.activeLineup.winger),
        midfielder: validOr(lineup.midfielder, owned[2] || fallback.activeLineup.midfielder),
        goalkeeper: validOr(
          lineup.goalkeeper,
          owned.find((id) => PLAYERS[id]?.position === 'GK') || fallback.activeLineup.goalkeeper,
        ),
      },
    };
    return state;
  } catch {
    return createInitialClubState();
  }
}

export function saveClubState(state: ClubState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function isCalendarTodayClaimed(
  state: ClubState,
  cal: CaliforniaDateInfo = getCaliforniaDateInfo(),
): boolean {
  return Boolean(state.claimedLoginDateKeys?.includes(cal.dateKey));
}

export function claimCalendarLoginReward(
  state: ClubState,
  day?: number,
): { nextState: ClubState; gemsEarned: number } | null {
  const cal = getCaliforniaDateInfo();
  if (day !== undefined && day !== cal.day) return null;
  if (isCalendarTodayClaimed(state, cal)) return null;
  const gemsEarned = DAILY_LOGIN_REWARDS[cal.day - 1] ?? 5000;
  const nextDateKeys = [...(state.claimedLoginDateKeys || []), cal.dateKey];
  const nextDays = state.claimedLoginDays.includes(cal.day)
    ? state.claimedLoginDays
    : [...state.claimedLoginDays, cal.day];
  const nextState: ClubState = {
    ...state,
    gems: state.gems + gemsEarned,
    claimedLoginDays: nextDays,
    claimedLoginDateKeys: nextDateKeys,
  };
  saveClubState(nextState);
  return { nextState, gemsEarned };
}

export function calculateSquadOvr(state: ClubState): number {
  const { forward, winger, midfielder, goalkeeper } = state.activeLineup;
  const slots = [forward, winger, midfielder, goalkeeper];
  const sum = slots.reduce((acc, id) => acc + getEffectivePlayerOvr(state, id), 0);
  return Math.round(sum / slots.length);
}

export function autoBuildBestSquad(state: ClubState): ClubState {
  const ownedProfiles = state.ownedIds
    .map((id) => PLAYERS[id])
    .filter((p): p is PlayerProfile => Boolean(p));

  const gks = ownedProfiles
    .filter((p) => p.position === 'GK')
    .sort((a, b) => getEffectivePlayerOvr(state, b.id) - getEffectivePlayerOvr(state, a.id));
  const outfield = ownedProfiles
    .filter((p) => p.position !== 'GK')
    .sort((a, b) => getEffectivePlayerOvr(state, b.id) - getEffectivePlayerOvr(state, a.id));

  const bestGk = gks[0]?.id ?? state.activeLineup.goalkeeper;
  const bestOutfield: PlayerId[] = [];
  for (const p of outfield) {
    if (!bestOutfield.includes(p.id)) bestOutfield.push(p.id);
    if (bestOutfield.length === 3) break;
  }
  while (bestOutfield.length < 3) {
    const fb: PlayerId[] = ['hojlund', 'garnacho', 'mainoo'];
    const next = fb.find((x) => !bestOutfield.includes(x)) || 'hojlund';
    bestOutfield.push(next);
  }

  const nextState: ClubState = {
    ...state,
    activeLineup: {
      forward: bestOutfield[0],
      winger: bestOutfield[1],
      midfielder: bestOutfield[2],
      goalkeeper: bestGk,
    },
  };
  saveClubState(nextState);
  return nextState;
}

export function canSellClubPlayer(state: ClubState, playerId: PlayerId): {
  allowed: boolean;
  reason?: string;
} {
  if (!state.ownedIds.includes(playerId)) {
    return { allowed: false, reason: 'Player not in club' };
  }
  const profile = PLAYERS[playerId];
  if (!profile) return { allowed: false, reason: 'Unknown player' };
  if (profile.position === 'GK') {
    const gkCount = state.ownedIds.filter((id) => PLAYERS[id]?.position === 'GK').length;
    if (gkCount <= 1) {
      return { allowed: false, reason: 'Must keep at least 1 Goalkeeper' };
    }
  } else {
    const outfieldCount = state.ownedIds.filter((id) => PLAYERS[id]?.position !== 'GK').length;
    if (outfieldCount <= 3) {
      return { allowed: false, reason: 'Must keep at least 3 outfielders for 3v3' };
    }
  }
  return { allowed: true };
}

export function sellPlayerForShards(
  state: ClubState,
  playerId: PlayerId,
): { nextState: ClubState; shardsEarned: number } | null {
  const check = canSellClubPlayer(state, playerId);
  if (!check.allowed) return null;

  const profile = PLAYERS[playerId];
  const shardsEarned = getSellShardsForOvr(profile.ovr);
  const nextOwned = state.ownedIds.filter((id) => id !== playerId);

  const nextLineup = { ...state.activeLineup };
  const lineupValues = new Set([
    nextLineup.forward,
    nextLineup.winger,
    nextLineup.midfielder,
    nextLineup.goalkeeper,
  ]);
  if (lineupValues.has(playerId)) {
    if (nextLineup.goalkeeper === playerId) {
      const replacementGk = nextOwned
        .map((id) => PLAYERS[id])
        .filter((p): p is PlayerProfile => Boolean(p) && p.position === 'GK')
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (replacementGk) nextLineup.goalkeeper = replacementGk.id;
    } else {
      const usedOutfield = new Set(
        [nextLineup.forward, nextLineup.winger, nextLineup.midfielder].filter(
          (id) => id !== playerId,
        ),
      );
      const replacementOut = nextOwned
        .map((id) => PLAYERS[id])
        .filter(
          (p): p is PlayerProfile =>
            Boolean(p) && p.position !== 'GK' && !usedOutfield.has(p.id),
        )
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (replacementOut) {
        if (nextLineup.forward === playerId) nextLineup.forward = replacementOut.id;
        else if (nextLineup.winger === playerId) nextLineup.winger = replacementOut.id;
        else if (nextLineup.midfielder === playerId) nextLineup.midfielder = replacementOut.id;
      }
    }
  }

  const nextState: ClubState = {
    ...state,
    shards: state.shards + shardsEarned,
    ownedIds: nextOwned,
    activeLineup: nextLineup,
  };
  saveClubState(nextState);
  return { nextState, shardsEarned };
}

export function buyPlayerWithShards(
  state: ClubState,
  playerId: PlayerId,
): { nextState: ClubState; cost: number } | null {
  const profile = PLAYERS[playerId];
  if (!profile) return null;
  if (state.ownedIds.includes(playerId)) return null;

  const cost = getBuyShardsForOvr(profile.ovr);
  if (state.shards < cost) return null;

  const nextState: ClubState = {
    ...state,
    shards: state.shards - cost,
    ownedIds: [...state.ownedIds, playerId],
  };
  saveClubState(nextState);
  return { nextState, cost };
}

function rollTier(): CardTier {
  const r = Math.random();
  if (r < ICON_DROP_RATE) return 'icon';
  if (r < ICON_DROP_RATE + HERO_DROP_RATE) return 'hero';
  return 'gold';
}

function pickCardFromTier(tier: CardTier, excludeIds: Set<PlayerId>): PlayerProfile {
  const allTier = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter(
    (p) => p.tier === tier && !p.id.endsWith('_laliga') && !excludeIds.has(p.id),
  );
  const fallbackPool = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter(
    (p) => p.tier === tier && !p.id.endsWith('_laliga'),
  );
  const candidates = allTier.length > 0 ? allTier : fallbackPool;

  // Inside 'gold' (114-118 C-Tier), bias (~82%) toward base/mid C-Tier (114-116) vs top C-Tier (117-118)
  if (tier === 'gold') {
    const cTierBase = candidates.filter((p) => p.ovr <= 116);
    const cTierHigh = candidates.filter((p) => p.ovr > 116);
    if (cTierBase.length > 0 && (Math.random() < 0.82 || cTierHigh.length === 0)) {
      return cTierBase[Math.floor(Math.random() * cTierBase.length)];
    }
    if (cTierHigh.length > 0) {
      return cTierHigh[Math.floor(Math.random() * cTierHigh.length)];
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

const LALIGA_POOL_A_IDS: PlayerId[] = [
  'mbappe_laliga',
  'vinicius_laliga',
  'bellingham_laliga',
  'yamal_laliga',
  'courtois_laliga',
];
const LALIGA_POOL_B_IDS: PlayerId[] = [
  'valverde_laliga',
  'pedri_laliga',
  'raphinha_laliga',
  'lewandowski_laliga',
  'alvarez_laliga',
  'modric_laliga',
  'griezmann_laliga',
  'rodrygo_laliga',
];

export function openDraftPack(
  state: ClubState,
  count: 1 | 10,
  mode: 'ultimate' | 'ballondor' | 'laliga',
): {
  nextState: ClubState;
  cards: PackedCardResult[];
} | null {
  const isEventDraft = mode === 'ballondor' || mode === 'laliga';
  const unitCost = isEventDraft ? BALLONDOR_DRAFT_COST_GEMS : PACK_COST_GEMS;
  const totalCost =
    count === 10
      ? isEventDraft
        ? BALLONDOR_DRAFT_10_COST_GEMS
        : PACK_10_COST_GEMS
      : unitCost;

  if (state.gems < totalCost) return null;

  const eventPoolA = mode === 'laliga' ? LALIGA_POOL_A_IDS : BALLONDOR_A_TIER_IDS;
  const eventPoolB = mode === 'laliga' ? LALIGA_POOL_B_IDS : BALLONDOR_B_TIER_IDS;
  const eventARate = mode === 'laliga' ? LALIGA_A_DROP_RATE : BALLONDOR_A_DROP_RATE;
  const eventBRate = mode === 'laliga' ? LALIGA_B_DROP_RATE : BALLONDOR_B_DROP_RATE;
  const eventABadge = mode === 'laliga' ? 'LA LIGA ICON STAR' : "BALLON D'OR A-TIER";
  const eventBBadge = mode === 'laliga' ? 'LA LIGA FEATURED' : "BALLON D'OR NOMINEE";

  const cards: PackedCardResult[] = [];
  let bonusGems = 0;
  let dupes = 0;
  const ownedSet = new Set<PlayerId>(state.ownedIds);
  let poolBPity = state.poolBPity;
  let poolAPity = state.poolAPity;

  for (let d = 0; d < count; d++) {
    const pickedIds = new Set<PlayerId>();
    const draftCards: PackedCardResult[] = [];

    for (let i = 0; i < 3; i++) {
      let player: PlayerProfile;
      let displayTier: CardTier;
      let draftBadge: string | undefined;

      if (isEventDraft) {
        const r = Math.random();
        if (r < eventARate) {
          const avail = eventPoolA.filter((id) => !pickedIds.has(id));
          const pool = avail.length > 0 ? avail : eventPoolA;
          player = PLAYERS[pool[Math.floor(Math.random() * pool.length)]];
          displayTier = 'icon';
          draftBadge = eventABadge;
        } else if (r < eventARate + eventBRate) {
          const avail = eventPoolB.filter((id) => !pickedIds.has(id));
          const pool = avail.length > 0 ? avail : eventPoolB;
          player = PLAYERS[pool[Math.floor(Math.random() * pool.length)]];
          displayTier = 'hero';
          draftBadge = eventBBadge;
        } else {
          player = pickCardFromTier('gold', pickedIds);
          displayTier = 'gold';
        }
      } else {
        displayTier = rollTier();
        player = pickCardFromTier(displayTier, pickedIds);
      }

      pickedIds.add(player.id);
      draftCards.push({ player, isNew: false, duplicateGems: 0, tier: displayTier, draftBadge });
    }

    // Apply Pool A / Pool B Guarantee counters
    poolAPity -= 1;
    poolBPity -= 1;
    const hasPoolA = draftCards.some((c) => c.tier === 'icon');
    const hasPoolBOrHigher = draftCards.some((c) => c.tier === 'icon' || c.tier === 'hero');

    if (poolAPity <= 0 && !hasPoolA) {
      if (isEventDraft) {
        const p = PLAYERS[eventPoolA[Math.floor(Math.random() * eventPoolA.length)]];
        draftCards[0] = {
          player: p,
          isNew: false,
          duplicateGems: 0,
          tier: 'icon',
          draftBadge: eventABadge,
        };
      } else {
        const p = pickCardFromTier('icon', pickedIds);
        draftCards[0] = { player: p, isNew: false, duplicateGems: 0, tier: 'icon' };
      }
    } else if (poolBPity <= 0 && !hasPoolBOrHigher) {
      if (isEventDraft) {
        const p = PLAYERS[eventPoolB[Math.floor(Math.random() * eventPoolB.length)]];
        draftCards[0] = {
          player: p,
          isNew: false,
          duplicateGems: 0,
          tier: 'hero',
          draftBadge: eventBBadge,
        };
      } else {
        const p = pickCardFromTier('hero', pickedIds);
        draftCards[0] = { player: p, isNew: false, duplicateGems: 0, tier: 'hero' };
      }
    }

    const gotA = draftCards.some((c) => c.tier === 'icon');
    const gotBOrHigher = draftCards.some((c) => c.tier === 'icon' || c.tier === 'hero');
    if (gotA) {
      poolAPity = POOL_A_GUARANTEE_MAX;
      poolBPity = POOL_B_GUARANTEE_MAX;
    } else if (gotBOrHigher) {
      poolBPity = POOL_B_GUARANTEE_MAX;
    }

    // Resolve ownership & duplicate gems
    for (const item of draftCards) {
      const isNew = !ownedSet.has(item.player.id);
      let duplicateGems = 0;
      if (isNew) {
        ownedSet.add(item.player.id);
      } else {
        dupes++;
        if (isEventDraft) {
          duplicateGems =
            item.tier === 'icon'
              ? 3500
              : item.tier === 'hero'
              ? 1400
              : item.player.ovr >= 117
              ? 550
              : 320;
        } else {
          duplicateGems =
            item.tier === 'icon'
              ? 3000
              : item.tier === 'hero'
              ? 1200
              : item.player.ovr >= 117
              ? 500
              : 280;
        }
        bonusGems += duplicateGems;
      }
      cards.push({ ...item, isNew, duplicateGems });
    }
  }

  // Sort so highest tier / highest OVR is the grand Book Walkout reveal (index 0)
  cards.sort((a, b) => {
    const tierScore = (t: CardTier) => (t === 'icon' ? 3 : t === 'hero' ? 2 : 1);
    const diff = tierScore(b.tier) - tierScore(a.tier);
    return diff !== 0 ? diff : b.player.ovr - a.player.ovr;
  });

  const nextState: ClubState = {
    ...state,
    gems: state.gems - totalCost + bonusGems,
    poolBPity,
    poolAPity,
    ownedIds: Array.from(ownedSet),
    duplicatesConverted: state.duplicatesConverted + dupes,
    packsOpened: state.packsOpened + count,
  };
  saveClubState(nextState);

  return { nextState, cards };
}

export function openUltimatePack(state: ClubState): {
  nextState: ClubState;
  cards: PackedCardResult[];
} | null {
  return openDraftPack(state, 1, 'ultimate');
}

export function openBallonDorDraft(state: ClubState): {
  nextState: ClubState;
  cards: PackedCardResult[];
} | null {
  return openDraftPack(state, 1, 'ballondor');
}
