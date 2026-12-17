import {
  autoAssign11LineupFromPool,
  FORMATIONS_11V11,
  getEffectiveSlotOvr,
} from './formations';
import { PACK_POOL_IDS, PLAYERS } from './legends';
import {
  CardTier,
  ClubState,
  Formation11Id,
  PackedCardResult,
  PlayerId,
  PlayerProfile,
  SkillMoveId,
  TeamKitId,
  TeamKitPreset,
} from './types';

export const MAX_CLUB_SUBS_11 = 7;

export const TEAM_KIT_PRESETS: readonly TeamKitPreset[] = [
  {
    id: 'royal_white',
    name: 'Royal White',
    shortLabel: 'WHITE',
    style: 'sash',
    jerseyPrimary: '#F8FAFC',
    jerseySecondary: '#E2E8F0',
    jerseyAccent: '#F59E0B',
    shortsHex: '#FFFFFF',
    socksHex: '#FFFFFF',
    gkPrimary: '#06B6D4',
    gkSecondary: '#0E7490',
    gkAccent: '#FDE047',
  },
  {
    id: 'club_cobalt',
    name: 'Cobalt City',
    shortLabel: 'COBALT',
    style: 'solid',
    jerseyPrimary: '#2563EB',
    jerseySecondary: '#1D4ED8',
    jerseyAccent: '#38BDF8',
    shortsHex: '#FFFFFF',
    socksHex: '#2563EB',
    gkPrimary: '#F59E0B',
    gkSecondary: '#B45309',
    gkAccent: '#0F172A',
  },
  {
    id: 'crimson_red',
    name: 'Crimson Devils',
    shortLabel: 'CRIMSON',
    style: 'solid',
    jerseyPrimary: '#DC2626',
    jerseySecondary: '#991B1B',
    jerseyAccent: '#FFFFFF',
    shortsHex: '#0F172A',
    socksHex: '#DC2626',
    gkPrimary: '#10B981',
    gkSecondary: '#047857',
    gkAccent: '#FFFFFF',
  },
  {
    id: 'neon_volt',
    name: 'Volt Hyper',
    shortLabel: 'VOLT',
    style: 'sash',
    jerseyPrimary: '#A3E635',
    jerseySecondary: '#166534',
    jerseyAccent: '#090D16',
    shortsHex: '#090D16',
    socksHex: '#A3E635',
    gkPrimary: '#EC4899',
    gkSecondary: '#9D174D',
    gkAccent: '#FFFFFF',
  },
  {
    id: 'midnight_black',
    name: 'Obsidian Gold',
    shortLabel: 'BLACK',
    style: 'sash',
    jerseyPrimary: '#0F172A',
    jerseySecondary: '#1E293B',
    jerseyAccent: '#F5D27A',
    shortsHex: '#090D16',
    socksHex: '#0F172A',
    gkPrimary: '#F97316',
    gkSecondary: '#9A3412',
    gkAccent: '#FFFFFF',
  },
  {
    id: 'emerald_green',
    name: 'Emerald FC',
    shortLabel: 'EMERALD',
    style: 'stripes',
    jerseyPrimary: '#059669',
    jerseySecondary: '#ECFDF5',
    jerseyAccent: '#FDE047',
    shortsHex: '#064E3B',
    socksHex: '#059669',
    gkPrimary: '#A855F7',
    gkSecondary: '#6B21A8',
    gkAccent: '#FFFFFF',
  },
  {
    id: 'blaugrana_navy',
    name: 'Blaugrana',
    shortLabel: 'NAVY/RED',
    style: 'stripes',
    jerseyPrimary: '#1E3A8A',
    jerseySecondary: '#991B1B',
    jerseyAccent: '#FBBF24',
    shortsHex: '#1E3A8A',
    socksHex: '#1E3A8A',
    gkPrimary: '#22D3EE',
    gkSecondary: '#0E7490',
    gkAccent: '#0F172A',
  },
  {
    id: 'solar_orange',
    name: 'Solar Strike',
    shortLabel: 'ORANGE',
    style: 'hoops',
    jerseyPrimary: '#EA580C',
    jerseySecondary: '#1E293B',
    jerseyAccent: '#FDE047',
    shortsHex: '#111827',
    socksHex: '#EA580C',
    gkPrimary: '#38BDF8',
    gkSecondary: '#0369A1',
    gkAccent: '#FFFFFF',
  },
] as const;

export const TEAM_KIT_MAP: Record<TeamKitId, TeamKitPreset> = TEAM_KIT_PRESETS.reduce(
  (acc, k) => {
    acc[k.id] = k;
    return acc;
  },
  {} as Record<TeamKitId, TeamKitPreset>,
);

export function getTeamKitPreset(kitId?: TeamKitId): TeamKitPreset {
  return (kitId && TEAM_KIT_MAP[kitId]) || TEAM_KIT_MAP.club_cobalt;
}

export function pickContrastingAwayKit(homeKitId?: TeamKitId): TeamKitPreset {
  switch (homeKitId) {
    case 'crimson_red':
    case 'solar_orange':
      return TEAM_KIT_MAP.club_cobalt;
    case 'royal_white':
      return TEAM_KIT_MAP.midnight_black;
    case 'midnight_black':
    case 'blaugrana_navy':
      return TEAM_KIT_MAP.royal_white;
    case 'neon_volt':
    case 'emerald_green':
      return TEAM_KIT_MAP.crimson_red;
    case 'club_cobalt':
    default:
      return TEAM_KIT_MAP.crimson_red;
  }
}

export function applyKitToProfile(
  profile: PlayerProfile,
  kit: TeamKitPreset,
  isGk = false,
): PlayerProfile {
  return {
    ...profile,
    appearance: {
      ...profile.appearance,
      jerseyPrimary: isGk ? kit.gkPrimary : kit.jerseyPrimary,
      jerseySecondary: isGk ? kit.gkSecondary : kit.jerseySecondary,
      jerseyAccent: isGk ? kit.gkAccent : kit.jerseyAccent,
      kitPattern: isGk ? 'solid' : kit.style,
      shortsHex: isGk ? '#0F172A' : kit.shortsHex,
      socksHex: isGk ? kit.gkPrimary : kit.socksHex,
    },
  };
}

export const STARTER_CLUB_11_IDS: readonly PlayerId[] = [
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
  'pickford',
];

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
  const starterOwned = [...STARTER_CLUB_11_IDS];
  const formation11: Formation11Id = '4-3-3-attack';
  return {
    gems: 6000, // Start with 6,000 gems (2 packs ready to open right away!)
    shards: 0,
    draftVouchers: 0,
    rankUpPoints: 350, // Starter Rank Up Points so users can test FC Mobile Ranking right away
    playerRanks: {},
    poolBPity: POOL_B_GUARANTEE_MAX,
    poolAPity: POOL_A_GUARANTEE_MAX,
    ownedIds: starterOwned,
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
    boxState: {
      pullsCount: 0,
      claimedRewardIds: [],
    },
    activeLineup: {
      forward: 'hojlund',
      winger: 'garnacho',
      midfielder: 'mainoo',
      goalkeeper: 'pickford',
    },
    preferredTeamSize: 11,
    formation11,
    activeLineup11: autoAssign11LineupFromPool(starterOwned, formation11, PLAYERS),
    subs11: [],
    teamKitId: 'club_cobalt',
    ownedSkillMoves: [...FREE_SKILL_MOVE_IDS],
    equippedSkillMove: 'stepover',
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
    if (owned.length < STARTER_CLUB_11_IDS.length) {
      STARTER_CLUB_11_IDS.forEach((id) => {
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

    const formation11: Formation11Id =
      parsed.formation11 && FORMATIONS_11V11[parsed.formation11]
        ? parsed.formation11
        : '4-3-3-attack';

    const autoLineup11 = autoAssign11LineupFromPool(
      owned,
      formation11,
      PLAYERS,
      (pid) => (PLAYERS[pid]?.ovr ?? 114) + (sanitizedRanks[pid] ?? 0),
    );
    const hydratedLineup11: Record<string, PlayerId> = { ...autoLineup11 };
    if (parsed.activeLineup11 && typeof parsed.activeLineup11 === 'object') {
      const formDef = FORMATIONS_11V11[formation11];
      const usedIds = new Set<PlayerId>();
      for (const slot of formDef.slots) {
        const candidate = parsed.activeLineup11[slot.key];
        if (
          candidate &&
          owned.includes(candidate) &&
          PLAYERS[candidate] &&
          !usedIds.has(candidate) &&
          (slot.key === 'gk' ? PLAYERS[candidate].position === 'GK' : PLAYERS[candidate].position !== 'GK')
        ) {
          hydratedLineup11[slot.key] = candidate;
          usedIds.add(candidate);
        }
      }
      // Guarantee uniqueness if an invalid duplicate sneaked in
      for (const slot of formDef.slots) {
        const val = hydratedLineup11[slot.key];
        if (!val || !owned.includes(val) || (usedIds.size < formDef.slots.length && Object.values(hydratedLineup11).filter((v) => v === val).length > 1)) {
          const fallbackPick = autoLineup11[slot.key];
          if (fallbackPick) hydratedLineup11[slot.key] = fallbackPick;
        }
      }
    }

    const state: ClubState = {
      gems: typeof parsed.gems === 'number' && parsed.gems >= 0 ? Math.floor(parsed.gems) : fallback.gems,
      shards:
        typeof parsed.shards === 'number' && parsed.shards >= 0 ? Math.floor(parsed.shards) : 0,
      draftVouchers:
        typeof parsed.draftVouchers === 'number' && parsed.draftVouchers >= 0
          ? Math.floor(parsed.draftVouchers)
          : 0,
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
      boxState: {
        pullsCount:
          typeof parsed.boxState?.pullsCount === 'number' && parsed.boxState.pullsCount >= 0
            ? Math.floor(parsed.boxState.pullsCount)
            : 0,
        claimedRewardIds: Array.isArray(parsed.boxState?.claimedRewardIds)
          ? parsed.boxState.claimedRewardIds.filter((x): x is string => typeof x === 'string')
          : [],
        lastRewardId:
          typeof parsed.boxState?.lastRewardId === 'string'
            ? parsed.boxState.lastRewardId
            : undefined,
      },
      activeLineup: {
        forward: validOr(lineup.forward, owned[0] || fallback.activeLineup.forward),
        winger: validOr(lineup.winger, owned[1] || fallback.activeLineup.winger),
        midfielder: validOr(lineup.midfielder, owned[2] || fallback.activeLineup.midfielder),
        goalkeeper: validOr(
          lineup.goalkeeper,
          owned.find((id) => PLAYERS[id]?.position === 'GK') || fallback.activeLineup.goalkeeper,
        ),
      },
      preferredTeamSize: parsed.preferredTeamSize === 3 ? 3 : 11,
      formation11,
      activeLineup11: hydratedLineup11,
      subs11: Array.isArray(parsed.subs11)
        ? parsed.subs11.filter(
            (id): id is PlayerId =>
              Boolean(PLAYERS[id]) &&
              owned.includes(id) &&
              !Object.values(hydratedLineup11).includes(id),
          ).slice(0, MAX_CLUB_SUBS_11)
        : [],
      teamKitId: parsed.teamKitId && TEAM_KIT_MAP[parsed.teamKitId] ? parsed.teamKitId : 'club_cobalt',
      ownedSkillMoves: hydrateOwnedSkillMoves(parsed.ownedSkillMoves),
      equippedSkillMove: hydrateEquippedSkillMove(
        parsed.equippedSkillMove,
        hydrateOwnedSkillMoves(parsed.ownedSkillMoves),
      ),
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

export function ensureLineup11(state: ClubState): Record<string, PlayerId> {
  const formId: Formation11Id =
    state.formation11 && FORMATIONS_11V11[state.formation11]
      ? state.formation11
      : '4-3-3-attack';
  const formDef = FORMATIONS_11V11[formId];
  const existing = state.activeLineup11;
  if (
    existing &&
    formDef.slots.every((s) => existing[s.key] && PLAYERS[existing[s.key]])
  ) {
    return existing;
  }
  return autoAssign11LineupFromPool(
    state.ownedIds,
    formId,
    PLAYERS,
    (id) => getEffectivePlayerOvr(state, id),
  );
}

export function ensureSubs11(state: ClubState): PlayerId[] {
  const lineupSet = new Set(Object.values(ensureLineup11(state)));
  const cleanExisting = Array.from(new Set(state.subs11 || [])).filter(
    (id) => Boolean(PLAYERS[id]) && state.ownedIds.includes(id) && !lineupSet.has(id),
  );
  const used = new Set<PlayerId>([...lineupSet, ...cleanExisting]);
  const remaining = state.ownedIds
    .filter((id) => !used.has(id) && Boolean(PLAYERS[id]))
    .sort((a, b) => getEffectivePlayerOvr(state, b) - getEffectivePlayerOvr(state, a));
  return [...cleanExisting, ...remaining].slice(0, MAX_CLUB_SUBS_11);
}

export function calculateSquadOvr(
  state: ClubState,
  teamSize: 3 | 11 = state.preferredTeamSize ?? 11,
): number {
  if (teamSize === 11) {
    const formId: Formation11Id =
      state.formation11 && FORMATIONS_11V11[state.formation11]
        ? state.formation11
        : '4-3-3-attack';
    const formDef = FORMATIONS_11V11[formId];
    const lineup11 = ensureLineup11(state);
    if (formDef.slots.length === 0) return 114;
    const sum = formDef.slots.reduce((acc, slot) => {
      const pid = lineup11[slot.key] || 'hojlund';
      const prof = PLAYERS[pid];
      const basePlusRank = getEffectivePlayerOvr(state, pid);
      return acc + (prof ? getEffectiveSlotOvr(basePlusRank, prof.position, slot.position) : basePlusRank);
    }, 0);
    return Math.round(sum / formDef.slots.length);
  }
  const { forward, winger, midfielder, goalkeeper } = state.activeLineup;
  const pairs: [PlayerId, 'ST' | 'LW' | 'CAM' | 'GK'][] = [
    [forward, 'ST'],
    [winger, 'LW'],
    [midfielder, 'CAM'],
    [goalkeeper, 'GK'],
  ];
  const sum = pairs.reduce((acc, [id, slotPos]) => {
    const prof = PLAYERS[id];
    const basePlusRank = getEffectivePlayerOvr(state, id);
    return acc + (prof ? getEffectiveSlotOvr(basePlusRank, prof.position, slotPos) : basePlusRank);
  }, 0);
  return Math.round(sum / pairs.length);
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

export function autoBuildBestSquad11(
  state: ClubState,
  formationOverride?: Formation11Id,
): ClubState {
  const formId: Formation11Id =
    formationOverride && FORMATIONS_11V11[formationOverride]
      ? formationOverride
      : state.formation11 && FORMATIONS_11V11[state.formation11]
      ? state.formation11
      : '4-3-3-attack';
  const nextLineup11 = autoAssign11LineupFromPool(
    state.ownedIds,
    formId,
    PLAYERS,
    (id) => getEffectivePlayerOvr(state, id),
  );
  const nextState: ClubState = {
    ...state,
    formation11: formId,
    activeLineup11: nextLineup11,
  };
  saveClubState(nextState);
  return nextState;
}

export function setClubFormation11(
  state: ClubState,
  formationId: Formation11Id,
): ClubState {
  return autoBuildBestSquad11(state, formationId);
}

export function setClubPreferredTeamSize(
  state: ClubState,
  teamSize: 3 | 11,
): ClubState {
  const nextState: ClubState = {
    ...state,
    preferredTeamSize: teamSize,
  };
  saveClubState(nextState);
  return nextState;
}

export function setClubTeamKit(
  state: ClubState,
  teamKitId: TeamKitId,
): ClubState {
  if (!TEAM_KIT_MAP[teamKitId]) return state;
  const nextState: ClubState = {
    ...state,
    teamKitId,
  };
  saveClubState(nextState);
  return nextState;
}

export function assignClubSlot11(
  state: ClubState,
  slotKey: string,
  playerId: PlayerId,
): ClubState {
  if (!state.ownedIds.includes(playerId) || !PLAYERS[playerId]) return state;
  const current = { ...ensureLineup11(state) };
  const currentSubs = [...ensureSubs11(state)];
  const prevInSlot = current[slotKey];

  let prevSlotKey: string | null = null;
  for (const [k, v] of Object.entries(current)) {
    if (v === playerId) {
      prevSlotKey = k;
      break;
    }
  }

  if (prevSlotKey && prevSlotKey !== slotKey && prevInSlot) {
    current[prevSlotKey] = prevInSlot;
    current[slotKey] = playerId;
  } else if (!prevSlotKey) {
    const subIdx = currentSubs.indexOf(playerId);
    if (subIdx >= 0 && prevInSlot) {
      currentSubs[subIdx] = prevInSlot;
    } else if (prevInSlot) {
      currentSubs.unshift(prevInSlot);
    }
    current[slotKey] = playerId;
  }

  const nextState: ClubState = {
    ...state,
    activeLineup11: current,
    subs11: currentSubs.slice(0, MAX_CLUB_SUBS_11),
  };
  saveClubState(nextState);
  return nextState;
}

export type DragSourceTarget11 =
  | { kind: 'slot'; slotKey: string }
  | { kind: 'sub'; subIdx: number }
  | { kind: 'player'; playerId: PlayerId };

export function swapOrMoveClubPlayer11(
  state: ClubState,
  from: DragSourceTarget11,
  to: { kind: 'slot'; slotKey: string } | { kind: 'sub'; subIdx: number },
): ClubState {
  const lineup = { ...ensureLineup11(state) };
  const subs = [...ensureSubs11(state)];

  if (from.kind === 'player') {
    if (!state.ownedIds.includes(from.playerId) || !PLAYERS[from.playerId]) return state;
    if (to.kind === 'slot') {
      return assignClubSlot11(state, to.slotKey, from.playerId);
    }
    // Dragging a reserve player into a sub slot
    const existingSlotKey = Object.entries(lineup).find(([, pid]) => pid === from.playerId)?.[0];
    if (existingSlotKey) {
      // Redirect to slot->sub flow
      return swapOrMoveClubPlayer11(state, { kind: 'slot', slotKey: existingSlotKey }, to);
    }
    const clampedIdx = Math.max(0, Math.min(subs.length, to.subIdx));
    const existingSubIdx = subs.indexOf(from.playerId);
    if (existingSubIdx >= 0) {
      const targetId = subs[clampedIdx];
      if (targetId) {
        subs[existingSubIdx] = targetId;
        subs[clampedIdx] = from.playerId;
      }
    } else {
      if (clampedIdx < subs.length) {
        subs[clampedIdx] = from.playerId;
      } else if (subs.length < MAX_CLUB_SUBS_11) {
        subs.push(from.playerId);
      } else {
        subs[subs.length - 1] = from.playerId;
      }
    }
    const nextState: ClubState = { ...state, subs11: subs.slice(0, MAX_CLUB_SUBS_11) };
    saveClubState(nextState);
    return nextState;
  }

  if (from.kind === 'slot' && to.kind === 'slot') {
    if (from.slotKey === to.slotKey) return state;
    const fromPid = lineup[from.slotKey];
    const toPid = lineup[to.slotKey];
    if (!fromPid || !toPid) return state;
    lineup[from.slotKey] = toPid;
    lineup[to.slotKey] = fromPid;
    const nextState: ClubState = { ...state, activeLineup11: lineup };
    saveClubState(nextState);
    return nextState;
  }

  if (from.kind === 'sub' && to.kind === 'slot') {
    const incomingSub = subs[from.subIdx];
    const outgoingStarter = lineup[to.slotKey];
    if (!incomingSub || !outgoingStarter) return state;
    lineup[to.slotKey] = incomingSub;
    subs[from.subIdx] = outgoingStarter;
    const nextState: ClubState = {
      ...state,
      activeLineup11: lineup,
      subs11: subs.slice(0, MAX_CLUB_SUBS_11),
    };
    saveClubState(nextState);
    return nextState;
  }

  if (from.kind === 'slot' && to.kind === 'sub') {
    const outgoingStarter = lineup[from.slotKey];
    if (!outgoingStarter) return state;
    const targetSub = subs[to.subIdx];
    if (targetSub) {
      lineup[from.slotKey] = targetSub;
      subs[to.subIdx] = outgoingStarter;
    } else {
      // Dropped starter onto an empty sub slot: pull best non-lineup/non-sub owned reserve if one exists
      const usedSet = new Set<PlayerId>([...Object.values(lineup), ...subs]);
      const extraReserve = state.ownedIds
        .filter((id) => !usedSet.has(id) && Boolean(PLAYERS[id]))
        .sort((a, b) => getEffectivePlayerOvr(state, b) - getEffectivePlayerOvr(state, a))[0];
      if (!extraReserve) return state;
      lineup[from.slotKey] = extraReserve;
      if (subs.length < MAX_CLUB_SUBS_11) subs.push(outgoingStarter);
    }
    const nextState: ClubState = {
      ...state,
      activeLineup11: lineup,
      subs11: subs.slice(0, MAX_CLUB_SUBS_11),
    };
    saveClubState(nextState);
    return nextState;
  }

  if (from.kind === 'sub' && to.kind === 'sub') {
    if (from.subIdx === to.subIdx || !subs[from.subIdx] || !subs[to.subIdx]) return state;
    const tmp = subs[from.subIdx];
    subs[from.subIdx] = subs[to.subIdx];
    subs[to.subIdx] = tmp;
    const nextState: ClubState = { ...state, subs11: subs.slice(0, MAX_CLUB_SUBS_11) };
    saveClubState(nextState);
    return nextState;
  }

  return state;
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
    if (outfieldCount <= 10) {
      return { allowed: false, reason: 'Must keep at least 10 outfielders for 11v11' };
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

  // Also replace inside 11v11 lineup if present
  let nextLineup11 = { ...ensureLineup11(state) };
  if (Object.values(nextLineup11).includes(playerId)) {
    const formId: Formation11Id = state.formation11 ?? '4-3-3-attack';
    nextLineup11 = autoAssign11LineupFromPool(
      nextOwned,
      formId,
      PLAYERS,
      (id) => getEffectivePlayerOvr(state, id),
    );
  }

  const nextState: ClubState = {
    ...state,
    shards: state.shards + shardsEarned,
    ownedIds: nextOwned,
    activeLineup: nextLineup,
    activeLineup11: nextLineup11,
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
  const isPromoVariant = (p: PlayerProfile) =>
    p.id.endsWith('_laliga') || p.id.endsWith('_legends') || p.id === 'pele_124';
  const allTier = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter(
    (p) => p.tier === tier && !isPromoVariant(p) && !excludeIds.has(p.id),
  );
  const fallbackPool = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter(
    (p) => p.tier === tier && !isPromoVariant(p),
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

const LEGENDS_POOL_A_IDS: PlayerId[] = [
  'henry_legends',
  'maldini_legends',
  'messi_legends',
  'ronaldo_legends',
  'modric_legends',
  'kane_legends',
  'neymar_legends',
  'courtois_legends',
];
const LEGENDS_POOL_B_IDS: PlayerId[] = [
  'lewandowski_legends',
  'rodri_legends',
  'mbappe',
  'haaland',
  'vinicius',
  'bellingham',
];

export function openDraftPack(
  state: ClubState,
  count: 1 | 10,
  mode: 'ultimate' | 'ballondor' | 'laliga' | 'legends',
  useVouchers = false,
): {
  nextState: ClubState;
  cards: PackedCardResult[];
  usedVouchers: number;
} | null {
  const isEventDraft = mode === 'ballondor' || mode === 'laliga' || mode === 'legends';
  const unitCost = isEventDraft ? BALLONDOR_DRAFT_COST_GEMS : PACK_COST_GEMS;
  const totalGemCost =
    count === 10
      ? isEventDraft
        ? BALLONDOR_DRAFT_10_COST_GEMS
        : PACK_10_COST_GEMS
      : unitCost;

  const availVouchers = state.draftVouchers ?? 0;
  const vouchersToSpend = useVouchers ? count : 0;
  const gemsToSpend = useVouchers ? 0 : totalGemCost;

  if (useVouchers && availVouchers < count) return null;
  if (!useVouchers && state.gems < gemsToSpend) return null;

  const eventPoolA =
    mode === 'laliga'
      ? LALIGA_POOL_A_IDS
      : mode === 'legends'
      ? LEGENDS_POOL_A_IDS
      : BALLONDOR_A_TIER_IDS;
  const eventPoolB =
    mode === 'laliga'
      ? LALIGA_POOL_B_IDS
      : mode === 'legends'
      ? LEGENDS_POOL_B_IDS
      : BALLONDOR_B_TIER_IDS;
  const eventARate =
    mode === 'legends' ? 0.012 : mode === 'laliga' ? LALIGA_A_DROP_RATE : BALLONDOR_A_DROP_RATE;
  const eventBRate =
    mode === 'legends' ? 0.13 : mode === 'laliga' ? LALIGA_B_DROP_RATE : BALLONDOR_B_DROP_RATE;
  const eventABadge =
    mode === 'laliga'
      ? 'LA LIGA ICON STAR'
      : mode === 'legends'
      ? 'LEGENDS PES ICON'
      : "BALLON D'OR A-TIER";
  const eventBBadge =
    mode === 'laliga'
      ? 'LA LIGA FEATURED'
      : mode === 'legends'
      ? 'LEGENDS FEATURED'
      : "BALLON D'OR NOMINEE";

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
    gems: state.gems - gemsToSpend + bonusGems,
    draftVouchers: Math.max(0, availVouchers - vouchersToSpend),
    poolBPity,
    poolAPity,
    ownedIds: Array.from(ownedSet),
    duplicatesConverted: state.duplicatesConverted + dupes,
    packsOpened: state.packsOpened + count,
  };
  saveClubState(nextState);

  return { nextState, cards, usedVouchers: vouchersToSpend };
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

// =========================================================================
// FC MOBILE STORE (DRAFT VOUCHERS, RANK UP POINTS, FEATURED PLAYERS)
// =========================================================================

export interface StoreBundleOffer {
  id: string;
  category: 'voucher' | 'rup';
  title: string;
  subtitle: string;
  badge?: string;
  amount: number;
  costGems: number;
}

export interface StorePlayerOffer {
  playerId: PlayerId;
  costGems: number;
  badge?: string;
}

export const STORE_BUNDLE_OFFERS: readonly StoreBundleOffer[] = [
  {
    id: 'voucher_1',
    category: 'voucher',
    title: '1x Draft Voucher',
    subtitle: 'Redeem instantly for 1 Draft without spending Gems later',
    badge: 'SAVE 27%',
    amount: 1,
    costGems: 2200,
  },
  {
    id: 'voucher_5',
    category: 'voucher',
    title: '5x Draft Vouchers',
    subtitle: 'Popular 5-pack pass — 2,000 Gems per draft',
    badge: 'POPULAR',
    amount: 5,
    costGems: 10000,
  },
  {
    id: 'voucher_10',
    category: 'voucher',
    title: '10x Draft Vouchers',
    subtitle: 'Full 10x Multi-Draft Pass at massive discount',
    badge: 'BEST VALUE',
    amount: 10,
    costGems: 18500,
  },
  {
    id: 'rup_250',
    category: 'rup',
    title: '250 Rank Up Points',
    subtitle: 'Upgrade starters to Green & Blue ranks fast',
    amount: 250,
    costGems: 1200,
  },
  {
    id: 'rup_750',
    category: 'rup',
    title: '750 Rank Up Points',
    subtitle: 'Enough RUP for Purple Tier Rank 3 promotion',
    badge: 'HOT DEAL',
    amount: 750,
    costGems: 3200,
  },
  {
    id: 'rup_2000',
    category: 'rup',
    title: '2,000 Rank Up Points',
    subtitle: 'Pro bundle for Red & Gold Max Rank upgrades',
    badge: 'MAX RANK',
    amount: 2000,
    costGems: 7500,
  },
];

export const STORE_PLAYER_OFFERS: readonly StorePlayerOffer[] = [
  { playerId: 'lewandowski', costGems: 4500, badge: 'CLINICAL #9' },
  { playerId: 'courtois', costGems: 5200, badge: 'PES 3D GK' },
  { playerId: 'vinicius', costGems: 5500, badge: 'WING WIZARD' },
  { playerId: 'bellingham', costGems: 5500, badge: 'ALL-ROUNDER' },
  { playerId: 'henry', costGems: 6500, badge: 'PES 3D ICON' },
  { playerId: 'maldini', costGems: 6500, badge: 'PES 3D DEF' },
  { playerId: 'mbappe', costGems: 6800, badge: '99 PACE' },
  { playerId: 'zidane', costGems: 9500, badge: '122 ICON' },
  { playerId: 'modric_legends', costGems: 11500, badge: 'LEGENDS 123' },
  { playerId: 'henry_legends', costGems: 14500, badge: 'LEGENDS 124' },
];

export function buyStoreBundle(
  state: ClubState,
  offerId: string,
): { nextState: ClubState; offer: StoreBundleOffer } | null {
  const offer = STORE_BUNDLE_OFFERS.find((o) => o.id === offerId);
  if (!offer || state.gems < offer.costGems) return null;

  const nextState: ClubState = {
    ...state,
    gems: state.gems - offer.costGems,
    draftVouchers:
      offer.category === 'voucher'
        ? (state.draftVouchers ?? 0) + offer.amount
        : state.draftVouchers ?? 0,
    rankUpPoints:
      offer.category === 'rup'
        ? (state.rankUpPoints ?? 0) + offer.amount
        : state.rankUpPoints ?? 0,
  };
  saveClubState(nextState);
  return { nextState, offer };
}

export function buyStorePlayerWithGems(
  state: ClubState,
  playerId: PlayerId,
): { nextState: ClubState; player: PlayerProfile; costGems: number } | null {
  const offer = STORE_PLAYER_OFFERS.find((o) => o.playerId === playerId);
  const player = PLAYERS[playerId];
  if (!offer || !player) return null;
  if (state.ownedIds.includes(playerId)) return null;
  if (state.gems < offer.costGems) return null;

  const nextState: ClubState = {
    ...state,
    gems: state.gems - offer.costGems,
    ownedIds: [...state.ownedIds, playerId],
  };
  saveClubState(nextState);
  return { nextState, player, costGems: offer.costGems };
}

// =========================================================================
// FC MOBILE BOX EVENT (PELÉ 124 BOX · NON-REPEATING GUARANTEED ELIMINATION)
// =========================================================================

export interface PeleBoxRewardDef {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  kind: 'vouchers' | 'rup' | 'player_pack' | 'pele';
  amount?: number;
  baseWeight: number;
  isGrandPrize?: boolean;
}

export const PELE_BOX_REWARDS: readonly PeleBoxRewardDef[] = [
  {
    id: 'box_vouchers_5',
    label: '5x Draft Vouchers',
    shortLabel: '5 DRAFTS',
    subtitle: 'Instant 5-Draft Pass redeemable anytime',
    kind: 'vouchers',
    amount: 5,
    baseWeight: 28,
  },
  {
    id: 'box_rup_1200',
    label: '1,200 Rank Up Points',
    shortLabel: '1,200 RUP',
    subtitle: 'Power up players across Red & Gold ranks',
    kind: 'rup',
    amount: 1200,
    baseWeight: 35,
  },
  {
    id: 'box_vouchers_20',
    label: '20x Draft Vouchers',
    shortLabel: '20 DRAFTS',
    subtitle: 'Massive 20-Draft bundle for Legends & Stars',
    kind: 'vouchers',
    amount: 20,
    baseWeight: 12,
  },
  {
    id: 'box_pack_120_124',
    label: '120–124 Player Pack',
    shortLabel: '120–124 PLAYER',
    subtitle: 'Guaranteed 120–124 OVR Icon or Top Star',
    kind: 'player_pack',
    baseWeight: 16.995,
  },
  {
    id: 'box_vouchers_25',
    label: '25x Draft Vouchers',
    shortLabel: '25 DRAFTS',
    subtitle: 'Quarter-century mega Draft Vault pass',
    kind: 'vouchers',
    amount: 25,
    baseWeight: 8,
  },
  {
    id: 'box_pele_124',
    label: 'Pelé 124 ICON',
    shortLabel: 'PELÉ 124',
    subtitle: 'Grand Prize · Exclusive 124 OVR O Rei Icon',
    kind: 'pele',
    baseWeight: 0.005,
    isGrandPrize: true,
  },
];

export function getBoxNextCostGems(pullsCount: number): number {
  if (pullsCount <= 0) return 0; // First try FREE!
  if (pullsCount === 1) return 2000;
  if (pullsCount === 2) return 5000;
  return 5000 * Math.pow(2, pullsCount - 2);
}

export interface PeleBoxRewardWithOdds extends PeleBoxRewardDef {
  claimed: boolean;
  liveChancePct: number;
}

export function getPeleBoxRewardsWithOdds(state: ClubState): PeleBoxRewardWithOdds[] {
  const claimedSet = new Set(state.boxState?.claimedRewardIds ?? []);
  const unclaimed = PELE_BOX_REWARDS.filter((r) => !claimedSet.has(r.id));

  if (unclaimed.length === 0) {
    return PELE_BOX_REWARDS.map((r) => ({ ...r, claimed: true, liveChancePct: 0 }));
  }

  if (unclaimed.length === 1) {
    const lastId = unclaimed[0].id;
    return PELE_BOX_REWARDS.map((r) => ({
      ...r,
      claimed: claimedSet.has(r.id),
      liveChancePct: r.id === lastId ? 100 : 0,
    }));
  }

  const peleUnclaimed = unclaimed.some((r) => r.id === 'box_pele_124');
  const pelePct = peleUnclaimed ? 0.005 : 0;
  const nonPele = unclaimed.filter((r) => r.id !== 'box_pele_124');
  const nonPeleWeightSum = nonPele.reduce((sum, r) => sum + r.baseWeight, 0);
  const remainingPct = 100 - pelePct;

  return PELE_BOX_REWARDS.map((r) => {
    const claimed = claimedSet.has(r.id);
    if (claimed) return { ...r, claimed: true, liveChancePct: 0 };
    if (r.id === 'box_pele_124') return { ...r, claimed: false, liveChancePct: pelePct };
    const pct =
      nonPeleWeightSum > 0
        ? (r.baseWeight / nonPeleWeightSum) * remainingPct
        : remainingPct / Math.max(1, nonPele.length);
    return { ...r, claimed: false, liveChancePct: pct };
  });
}

export interface OpenPeleBoxResult {
  nextState: ClubState;
  reward: PeleBoxRewardDef;
  wonPlayer?: PlayerProfile;
  isNewPlayer?: boolean;
  duplicateGems?: number;
  costGems: number;
}

export function openPeleBox(state: ClubState): OpenPeleBoxResult | null {
  const box = state.boxState ?? { pullsCount: 0, claimedRewardIds: [] };
  const oddsList = getPeleBoxRewardsWithOdds(state).filter((r) => !r.claimed);
  if (oddsList.length === 0) return null;

  const costGems = getBoxNextCostGems(box.pullsCount);
  if (state.gems < costGems) return null;

  // Weighted roll using live percentages (guarantees Pelé is 0.005% until last item = 100%)
  const roll = Math.random() * 100;
  let accum = 0;
  let picked = oddsList[oddsList.length - 1];
  for (const item of oddsList) {
    accum += item.liveChancePct;
    if (roll <= accum) {
      picked = item;
      break;
    }
  }

  let nextGems = state.gems - costGems;
  let nextVouchers = state.draftVouchers ?? 0;
  let nextRup = state.rankUpPoints ?? 0;
  const nextOwned = [...state.ownedIds];
  let wonPlayer: PlayerProfile | undefined;
  let isNewPlayer = false;
  let duplicateGems = 0;

  if (picked.kind === 'vouchers') {
    nextVouchers += picked.amount ?? 5;
  } else if (picked.kind === 'rup') {
    nextRup += picked.amount ?? 1200;
  } else if (picked.kind === 'pele') {
    wonPlayer = PLAYERS.pele_124 || PLAYERS.pele;
    isNewPlayer = !nextOwned.includes(wonPlayer.id);
    if (isNewPlayer) {
      nextOwned.push(wonPlayer.id);
    } else {
      duplicateGems = 5000;
      nextGems += duplicateGems;
    }
  } else if (picked.kind === 'player_pack') {
    const highPool = PACK_POOL_IDS.map((id) => PLAYERS[id]).filter(
      (p) => p.ovr >= 120 && p.ovr <= 124 && p.id !== 'pele_124',
    );
    wonPlayer = highPool[Math.floor(Math.random() * highPool.length)] || PLAYERS.mbappe;
    isNewPlayer = !nextOwned.includes(wonPlayer.id);
    if (isNewPlayer) {
      nextOwned.push(wonPlayer.id);
    } else {
      duplicateGems = wonPlayer.ovr >= 122 ? 3500 : 1800;
      nextGems += duplicateGems;
    }
  }

  const nextClaimed = [...box.claimedRewardIds, picked.id];
  const nextState: ClubState = {
    ...state,
    gems: nextGems,
    draftVouchers: nextVouchers,
    rankUpPoints: nextRup,
    ownedIds: nextOwned,
    boxState: {
      pullsCount: box.pullsCount + 1,
      claimedRewardIds: nextClaimed,
      lastRewardId: picked.id,
    },
  };
  saveClubState(nextState);

  return {
    nextState,
    reward: picked,
    wonPlayer,
    isNewPlayer,
    duplicateGems,
    costGems,
  };
}

// =========================================================================
// SKILL MOVE STORE & EQUIP CATALOG
// =========================================================================

export interface SkillMoveDef {
  id: SkillMoveId;
  name: string;
  shortLabel: string;
  starsRequired: 2 | 3 | 4 | 5;
  badge: string;
  description: string;
  gestureHint: string;
  costGems: number;
  isFree: boolean;
  accentHex: string;
}

export const FREE_SKILL_MOVE_IDS: readonly SkillMoveId[] = [
  'stepover',
  'rainbow_flick',
  'directional_cut',
];

export const SKILL_MOVES_CATALOG: readonly SkillMoveDef[] = [
  {
    id: 'stepover',
    name: 'Stepover Burst',
    shortLabel: 'STEPOVER',
    starsRequired: 2,
    badge: 'FREE BASE',
    description: 'Rapid alternating foot feints followed by an explosive sprint touch past defenders.',
    gestureHint: 'Swipe Skill (Equipped Default)',
    costGems: 0,
    isFree: true,
    accentHex: '#1DF59C',
  },
  {
    id: 'rainbow_flick',
    name: 'Rainbow Flick',
    shortLabel: 'RAINBOW',
    starsRequired: 4,
    badge: 'FREE BASE',
    description: 'Pin the ball between your heels and flick it smoothly over an incoming defender.',
    gestureHint: 'Swipe Up on Skill (or Equip)',
    costGems: 0,
    isFree: true,
    accentHex: '#38BDF8',
  },
  {
    id: 'directional_cut',
    name: 'Directional La Croqueta',
    shortLabel: 'DIR CUT',
    starsRequired: 3,
    badge: 'FREE BASE',
    description: 'Quick inside-to-inside glide shifting the ball sharply left or right into space.',
    gestureHint: 'Swipe Left / Right on Skill (or Equip)',
    costGems: 0,
    isFree: true,
    accentHex: '#A78BFA',
  },
  {
    id: 'roulette_spin',
    name: '360° Marseilles Roulette',
    shortLabel: 'ROULETTE',
    starsRequired: 4,
    badge: 'STORE MOVE',
    description: 'Spin smoothly through 360 degrees while shielding the ball away from lunging tacklers.',
    gestureHint: 'Equip in My Club · Swipe Skill',
    costGems: 2500,
    isFree: false,
    accentHex: '#F5D27A',
  },
  {
    id: 'elastico_whip',
    name: 'Elastico Flip-Flap',
    shortLabel: 'ELASTICO',
    starsRequired: 5,
    badge: '5★ SIGNATURE',
    description: 'Snappy outside-to-inside ankle whip that baits defenders wide before darting inside.',
    gestureHint: 'Equip in My Club · Swipe Skill',
    costGems: 3500,
    isFree: false,
    accentHex: '#FB7185',
  },
  {
    id: 'heel_chop',
    name: 'Ronaldo Heel Chop',
    shortLabel: 'HEEL CHOP',
    starsRequired: 5,
    badge: 'PRO FINISH',
    description: 'Razor-sharp behind-the-leg chop that freezes fullbacks and opens immediate shooting lanes.',
    gestureHint: 'Equip in My Club · Swipe Skill',
    costGems: 4500,
    isFree: false,
    accentHex: '#C8FF29',
  },
];

export const STORE_SKILL_MOVES: readonly SkillMoveDef[] = SKILL_MOVES_CATALOG.filter(
  (s) => !s.isFree,
);

export const SKILL_MOVE_MAP: Record<SkillMoveId, SkillMoveDef> = Object.fromEntries(
  SKILL_MOVES_CATALOG.map((s) => [s.id, s]),
) as Record<SkillMoveId, SkillMoveDef>;

export function getSkillMoveDef(id?: SkillMoveId | null): SkillMoveDef {
  return (id && SKILL_MOVE_MAP[id]) || SKILL_MOVE_MAP.stepover;
}

export function hydrateOwnedSkillMoves(raw?: SkillMoveId[]): SkillMoveId[] {
  const valid = Array.isArray(raw)
    ? raw.filter((id): id is SkillMoveId => Boolean(SKILL_MOVE_MAP[id]))
    : [];
  return Array.from(new Set<SkillMoveId>([...FREE_SKILL_MOVE_IDS, ...valid]));
}

export function hydrateEquippedSkillMove(
  raw: SkillMoveId | undefined,
  owned: SkillMoveId[],
): SkillMoveId {
  if (raw && SKILL_MOVE_MAP[raw] && owned.includes(raw)) {
    return raw;
  }
  return 'stepover';
}

export function buySkillMove(
  state: ClubState,
  skillId: SkillMoveId,
): { nextState: ClubState; skill: SkillMoveDef } | null {
  const skill = SKILL_MOVE_MAP[skillId];
  if (!skill || skill.isFree) return null;
  const owned = hydrateOwnedSkillMoves(state.ownedSkillMoves);
  if (owned.includes(skillId)) return null;
  if (state.gems < skill.costGems) return null;

  const nextOwned: SkillMoveId[] = [...owned, skillId];
  const nextState: ClubState = {
    ...state,
    gems: state.gems - skill.costGems,
    ownedSkillMoves: nextOwned,
    equippedSkillMove: skillId,
  };
  saveClubState(nextState);
  return { nextState, skill };
}

export function equipSkillMove(state: ClubState, skillId: SkillMoveId): ClubState | null {
  const owned = hydrateOwnedSkillMoves(state.ownedSkillMoves);
  if (!SKILL_MOVE_MAP[skillId] || !owned.includes(skillId)) return null;
  const nextState: ClubState = {
    ...state,
    ownedSkillMoves: owned,
    equippedSkillMove: skillId,
  };
  saveClubState(nextState);
  return nextState;
}

