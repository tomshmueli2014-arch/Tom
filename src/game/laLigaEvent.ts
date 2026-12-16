import { getCaliforniaDateInfo, saveClubState } from './clubStore';
import { ClubState, LaLigaEventState, PlayerId, PracticeDrill } from './types';

export type LaLigaChallengeKind = 'claim' | 'skill' | 'match';

export interface LaLigaChallengeDef {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  badge: string;
  kind: LaLigaChallengeKind;
  drill?: PracticeDrill;
  rewardRankUpPoints: number;
  rewardGems: number;
  rewardShards: number;
}

export interface LaLigaMilestoneDef {
  id: string;
  requiredCount: number;
  label: string;
  rewardRankUpPoints: number;
  rewardGems: number;
  rewardShards: number;
}

export const LALIGA_EVENT_NAME = 'LA LIGA';
export const LALIGA_EVENT_SEASON_LABEL = 'MADRID · BARÇA · LIVE DAILY TOUR';
export const LEGENDS_EVENT_NAME = 'LEGENDS';
export const LEGENDS_EVENT_SEASON_LABEL = 'PES 3D ICONS · GOLDEN GALA TOUR';
export const LEGENDS_SWITCH_DATE_KEY = '2026-12-16';

export type LiveEventId = 'laliga' | 'legends';

export function getActiveLiveEventId(
  dateKey: string = getCaliforniaDateInfo().dateKey,
): LiveEventId {
  return dateKey >= LEGENDS_SWITCH_DATE_KEY ? 'legends' : 'laliga';
}

export const LALIGA_A_TIER_IDS: PlayerId[] = [
  'mbappe_laliga',
  'vinicius_laliga',
  'bellingham_laliga',
  'yamal_laliga',
  'courtois_laliga',
];
export const LALIGA_B_TIER_IDS: PlayerId[] = [
  'valverde_laliga',
  'pedri_laliga',
  'raphinha_laliga',
  'lewandowski_laliga',
  'alvarez_laliga',
  'modric_laliga',
  'griezmann_laliga',
  'rodrygo_laliga',
];

export const LALIGA_FEATURED_STARS: PlayerId[] = [
  'mbappe_laliga',
  'vinicius_laliga',
  'bellingham_laliga',
  'yamal_laliga',
  'pedri_laliga',
  'courtois_laliga',
];

export const LEGENDS_A_TIER_IDS: PlayerId[] = [
  'henry_legends',
  'maldini_legends',
  'messi_legends',
  'ronaldo_legends',
  'modric_legends',
  'kane_legends',
  'neymar_legends',
  'courtois_legends',
];
export const LEGENDS_B_TIER_IDS: PlayerId[] = [
  'lewandowski_legends',
  'rodri_legends',
  'mbappe',
  'haaland',
  'vinicius',
  'bellingham',
];
export const LEGENDS_FEATURED_STARS: PlayerId[] = [
  'henry_legends',
  'maldini_legends',
  'messi_legends',
  'ronaldo_legends',
  'modric_legends',
  'courtois_legends',
];

export const LALIGA_DAILY_CHALLENGES: LaLigaChallengeDef[] = [
  {
    id: 'laliga_free_gift',
    order: 1,
    title: 'Daily Matchday Check-In',
    subtitle: 'Open today’s free Rank Up locker target',
    badge: 'FREE CLAIM',
    kind: 'claim',
    rewardRankUpPoints: 150,
    rewardGems: 1500,
    rewardShards: 0,
  },
  {
    id: 'laliga_freekick',
    order: 2,
    title: 'Free Kick Targets',
    subtitle: 'Bend curlers into bullseye targets past the wall',
    badge: 'SKILL GAME',
    kind: 'skill',
    drill: 'freekick',
    rewardRankUpPoints: 250,
    rewardGems: 2500,
    rewardShards: 100,
  },
  {
    id: 'laliga_penalty',
    order: 3,
    title: 'Santiago Penalty Shootout',
    subtitle: 'Swipe top-corner penalties & dive to win the duel',
    badge: 'PENALTIES',
    kind: 'skill',
    drill: 'penalty',
    rewardRankUpPoints: 300,
    rewardGems: 3000,
    rewardShards: 120,
  },
  {
    id: 'laliga_slalom',
    order: 4,
    title: 'Tiki-Taka Slalom Gates',
    subtitle: 'Thread quick gates and finish cleanly past the keeper',
    badge: 'DRIBBLING',
    kind: 'skill',
    drill: 'dribbling',
    rewardRankUpPoints: 300,
    rewardGems: 2500,
    rewardShards: 120,
  },
  {
    id: 'laliga_match',
    order: 5,
    title: 'El Clásico Featured Match',
    subtitle: 'Face La Liga Giants in a live 3v3 stadium showdown',
    badge: '3V3 MATCH',
    kind: 'match',
    rewardRankUpPoints: 500,
    rewardGems: 5000,
    rewardShards: 350,
  },
];

export const LEGENDS_DAILY_CHALLENGES: LaLigaChallengeDef[] = [
  {
    id: 'laliga_free_gift',
    order: 1,
    title: 'Legends Gala Check-In',
    subtitle: 'Open today’s free Legends Rank Up locker target',
    badge: 'FREE CLAIM',
    kind: 'claim',
    rewardRankUpPoints: 200,
    rewardGems: 2000,
    rewardShards: 0,
  },
  {
    id: 'laliga_freekick',
    order: 2,
    title: 'Icon Free Kick Curlers',
    subtitle: 'Whip Henry-style curlers into bullseye targets',
    badge: 'SKILL GAME',
    kind: 'skill',
    drill: 'freekick',
    rewardRankUpPoints: 300,
    rewardGems: 2800,
    rewardShards: 120,
  },
  {
    id: 'laliga_penalty',
    order: 3,
    title: 'Legends Penalty Shootout',
    subtitle: 'Beat Courtois 123 from the spot & make clutch saves',
    badge: 'PENALTIES',
    kind: 'skill',
    drill: 'penalty',
    rewardRankUpPoints: 350,
    rewardGems: 3200,
    rewardShards: 150,
  },
  {
    id: 'laliga_slalom',
    order: 4,
    title: 'Icons Slalom Dribble',
    subtitle: 'Carve through cones and slot past the keeper',
    badge: 'DRIBBLING',
    kind: 'skill',
    drill: 'dribbling',
    rewardRankUpPoints: 350,
    rewardGems: 2800,
    rewardShards: 150,
  },
  {
    id: 'laliga_match',
    order: 5,
    title: 'Legends Icons Showcase',
    subtitle: 'Challenge the all-PES-3D Legends XI in 3v3 action',
    badge: '3V3 MATCH',
    kind: 'match',
    rewardRankUpPoints: 600,
    rewardGems: 5500,
    rewardShards: 400,
  },
];

export function getLiveEventConfig(dateKey: string = getCaliforniaDateInfo().dateKey) {
  const eventId = getActiveLiveEventId(dateKey);
  const isLegends = eventId === 'legends';
  return {
    id: eventId,
    isLegends,
    name: isLegends ? LEGENDS_EVENT_NAME : LALIGA_EVENT_NAME,
    seasonLabel: isLegends ? LEGENDS_EVENT_SEASON_LABEL : LALIGA_EVENT_SEASON_LABEL,
    featuredStars: isLegends ? LEGENDS_FEATURED_STARS : LALIGA_FEATURED_STARS,
    challenges: isLegends ? LEGENDS_DAILY_CHALLENGES : LALIGA_DAILY_CHALLENGES,
    aTierIds: isLegends ? LEGENDS_A_TIER_IDS : LALIGA_A_TIER_IDS,
    bTierIds: isLegends ? LEGENDS_B_TIER_IDS : LALIGA_B_TIER_IDS,
  };
}

export const LALIGA_MILESTONES: LaLigaMilestoneDef[] = [
  {
    id: 'milestone_2',
    requiredCount: 2,
    label: '2 Daily Nodes',
    rewardRankUpPoints: 350,
    rewardGems: 4000,
    rewardShards: 200,
  },
  {
    id: 'milestone_4',
    requiredCount: 4,
    label: '4 Daily Nodes',
    rewardRankUpPoints: 700,
    rewardGems: 8000,
    rewardShards: 600,
  },
];

export function createInitialLaLigaState(
  dateKey: string = getCaliforniaDateInfo().dateKey,
): LaLigaEventState {
  return {
    dateKey,
    freeClaimedToday: false,
    completedChallengeIds: [],
    claimedMilestoneIds: [],
    totalChallengesCleared: 0,
  };
}

export function syncLaLigaEventState(club: ClubState): LaLigaEventState {
  const cal = getCaliforniaDateInfo();
  const cur = club.laLigaEvent;
  if (!cur || cur.dateKey !== cal.dateKey) {
    return {
      dateKey: cal.dateKey,
      freeClaimedToday: false,
      completedChallengeIds: [],
      claimedMilestoneIds: [],
      totalChallengesCleared: cur?.totalChallengesCleared ?? 0,
    };
  }
  return {
    dateKey: cur.dateKey,
    freeClaimedToday: Boolean(cur.freeClaimedToday),
    completedChallengeIds: Array.isArray(cur.completedChallengeIds)
      ? [...cur.completedChallengeIds]
      : [],
    claimedMilestoneIds: Array.isArray(cur.claimedMilestoneIds)
      ? [...cur.claimedMilestoneIds]
      : [],
    totalChallengesCleared:
      typeof cur.totalChallengesCleared === 'number' ? cur.totalChallengesCleared : 0,
  };
}

export interface LaLigaRewardOutcome {
  nextState: ClubState;
  rankUpPointsEarned: number;
  gemsEarned: number;
  shardsEarned: number;
  alreadyCompletedToday: boolean;
  challengeTitle: string;
}

export function completeLaLigaChallenge(
  club: ClubState,
  challengeId: string,
  wonMatchOrCleared = true,
): LaLigaRewardOutcome | null {
  const cfg = getLiveEventConfig();
  const def = cfg.challenges.find((c) => c.id === challengeId);
  if (!def) return null;

  const synced = syncLaLigaEventState(club);
  const alreadyDone = synced.completedChallengeIds.includes(def.id);
  if (def.kind === 'claim' && alreadyDone) return null;

  const multiplier = alreadyDone ? 0.35 : wonMatchOrCleared ? 1 : 0.6;
  const rankUpPointsEarned = Math.max(25, Math.round(def.rewardRankUpPoints * multiplier));
  const gemsEarned = Math.max(250, Math.round(def.rewardGems * multiplier));
  const shardsEarned = Math.round(def.rewardShards * multiplier);

  const nextCompleted = alreadyDone
    ? synced.completedChallengeIds
    : [...synced.completedChallengeIds, def.id];

  const nextEvent: LaLigaEventState = {
    ...synced,
    freeClaimedToday: synced.freeClaimedToday || def.kind === 'claim',
    completedChallengeIds: nextCompleted,
    totalChallengesCleared: synced.totalChallengesCleared + (alreadyDone ? 0 : 1),
  };

  const nextState: ClubState = {
    ...club,
    gems: club.gems + gemsEarned,
    shards: club.shards + shardsEarned,
    rankUpPoints: (club.rankUpPoints ?? 0) + rankUpPointsEarned,
    laLigaEvent: nextEvent,
  };
  saveClubState(nextState);

  return {
    nextState,
    rankUpPointsEarned,
    gemsEarned,
    shardsEarned,
    alreadyCompletedToday: alreadyDone,
    challengeTitle: def.title,
  };
}

export function claimLaLigaMilestone(
  club: ClubState,
  milestoneId: string,
): {
  nextState: ClubState;
  rankUpPointsEarned: number;
  gemsEarned: number;
  shardsEarned: number;
  label: string;
} | null {
  const def = LALIGA_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return null;
  const synced = syncLaLigaEventState(club);
  if (synced.claimedMilestoneIds.includes(def.id)) return null;
  if (synced.completedChallengeIds.length < def.requiredCount) return null;

  const nextEvent: LaLigaEventState = {
    ...synced,
    claimedMilestoneIds: [...synced.claimedMilestoneIds, def.id],
  };

  const nextState: ClubState = {
    ...club,
    gems: club.gems + def.rewardGems,
    shards: club.shards + def.rewardShards,
    rankUpPoints: (club.rankUpPoints ?? 0) + def.rewardRankUpPoints,
    laLigaEvent: nextEvent,
  };
  saveClubState(nextState);

  return {
    nextState,
    rankUpPointsEarned: def.rewardRankUpPoints,
    gemsEarned: def.rewardGems,
    shardsEarned: def.rewardShards,
    label: def.label,
  };
}
