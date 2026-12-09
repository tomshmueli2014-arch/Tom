import { getCaliforniaDateInfo } from './clubStore';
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

export const LALIGA_DAILY_CHALLENGES: LaLigaChallengeDef[] = [
  {
    id: 'laliga_free_gift',
    order: 1,
    title: 'Daily Matchday Check-In',
    subtitle: 'Open today’s free La Liga Rank Up locker target',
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
  const def = LALIGA_DAILY_CHALLENGES.find((c) => c.id === challengeId);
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

  return {
    nextState,
    rankUpPointsEarned: def.rewardRankUpPoints,
    gemsEarned: def.rewardGems,
    shardsEarned: def.rewardShards,
    label: def.label,
  };
}
