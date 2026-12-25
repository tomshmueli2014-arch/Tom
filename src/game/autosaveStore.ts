import { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, isQuotaOrRateLimitError, OperationType } from '../firebase';
import {
  CAREER_CLUBS,
  CAREER_STORAGE_KEY,
  CareerState,
  createInitialCareerState,
  saveCareerState,
  syncCareerCalendar,
} from './careerStore';
import {
  calculateSquadOvr,
  getCaliforniaDateInfo,
  hydrateEquippedSkillMove,
  hydrateOwnedSkillMoves,
  MAX_CLUB_SUBS_11,
  MAX_PLAYER_RANK,
  POOL_A_GUARANTEE_MAX,
  POOL_B_GUARANTEE_MAX,
  saveClubState,
  SKILL_MOVE_MAP,
  STARTER_CLUB_11_IDS,
  TEAM_KIT_MAP,
} from './clubStore';
import {
  DIVISION_LADDER,
  DIVISION_STORAGE_KEY,
  DivisionRivalsState,
  getDivisionDef,
  saveDivisionState,
} from './divisionRivalsStore';
import { autoAssign11LineupFromPool, FORMATIONS_11V11 } from './formations';
import { PLAYERS } from './legends';
import {
  DEFAULT_USER_SETTINGS,
  saveUserSettings,
  UserSettings,
} from './settingsStore';
import { ClubState, Formation11Id, LegendId, PlayerId } from './types';

export const SELECTED_STAR_STORAGE_KEY = 'sl27_selected_star_v1';
export const DAILY_META_STORAGE_KEY = 'sl_27_daily_autosave_meta_v1';
const CLUB_STORAGE_KEY = 'fc_legends_27_club_v1';
const SETTINGS_STORAGE_KEY = 'sl27_user_settings_v1';

const IDB_NAME = 'sl27_autosave_db';
const IDB_STORE = 'snapshots';
const IDB_VERSION = 1;
const MAX_DAILY_BACKUPS = 14;

export interface DailyAutosaveMeta {
  lastSavedDateKey: string;
  lastSavedAtMs: number;
  dailyBackupDateKeys: string[];
  lastCloudSyncAtMs?: number;
}

export function loadSelectedStar(): LegendId {
  if (typeof window === 'undefined') return 'messi';
  try {
    const raw = window.localStorage.getItem(SELECTED_STAR_STORAGE_KEY);
    if (raw === 'messi' || raw === 'ronaldo' || raw === 'pele') return raw;
  } catch {
    // ignore storage read errors
  }
  return 'messi';
}

export function saveSelectedStar(star: LegendId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SELECTED_STAR_STORAGE_KEY, star);
  } catch {
    // ignore storage write errors
  }
}

export function loadDailyAutosaveMeta(): DailyAutosaveMeta {
  const cal = getCaliforniaDateInfo();
  if (typeof window === 'undefined') {
    return {
      lastSavedDateKey: cal.dateKey,
      lastSavedAtMs: 0,
      dailyBackupDateKeys: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_META_STORAGE_KEY);
    if (!raw) {
      return {
        lastSavedDateKey: cal.dateKey,
        lastSavedAtMs: 0,
        dailyBackupDateKeys: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<DailyAutosaveMeta>;
    return {
      lastSavedDateKey:
        typeof parsed.lastSavedDateKey === 'string' ? parsed.lastSavedDateKey : cal.dateKey,
      lastSavedAtMs: typeof parsed.lastSavedAtMs === 'number' ? parsed.lastSavedAtMs : 0,
      dailyBackupDateKeys: Array.isArray(parsed.dailyBackupDateKeys)
        ? parsed.dailyBackupDateKeys.filter((k): k is string => typeof k === 'string').slice(-MAX_DAILY_BACKUPS)
        : [],
      lastCloudSyncAtMs:
        typeof parsed.lastCloudSyncAtMs === 'number' ? parsed.lastCloudSyncAtMs : undefined,
    };
  } catch {
    return {
      lastSavedDateKey: cal.dateKey,
      lastSavedAtMs: 0,
      dailyBackupDateKeys: [],
    };
  }
}

function saveDailyAutosaveMeta(meta: DailyAutosaveMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage write errors
  }
}

function openAutosaveDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(IDB_STORE)) {
          dbInst.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const dbInst = await openAutosaveDb();
  if (!dbInst) return null;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => dbInst.close();
    } catch {
      dbInst.close();
      resolve(null);
    }
  });
}

async function idbPutMany(entries: Array<[string, unknown]>): Promise<void> {
  const dbInst = await openAutosaveDb();
  if (!dbInst) return;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const [k, v] of entries) {
        store.put(v, k);
      }
      tx.oncomplete = () => {
        dbInst.close();
        resolve();
      };
      tx.onerror = () => {
        dbInst.close();
        resolve();
      };
    } catch {
      dbInst.close();
      resolve();
    }
  });
}

export interface FullLocalBundle {
  club: ClubState;
  career: CareerState;
  divisionState: DivisionRivalsState;
  settings: UserSettings;
  selectedStar: LegendId;
  dateKey?: string;
  savedAtMs?: number;
}

export async function mirrorBundleToIndexedDb(bundle: FullLocalBundle): Promise<DailyAutosaveMeta> {
  const cal = getCaliforniaDateInfo();
  const nowMs = Date.now();
  const dailyKey = `daily_${cal.dateKey}`;
  const prevMeta = loadDailyAutosaveMeta();
  const nextKeys = Array.from(new Set([...prevMeta.dailyBackupDateKeys, cal.dateKey])).slice(
    -MAX_DAILY_BACKUPS,
  );

  const dailyBundle: FullLocalBundle = {
    ...bundle,
    dateKey: cal.dateKey,
    savedAtMs: nowMs,
  };

  await idbPutMany([
    ['club', bundle.club],
    ['career', bundle.career],
    ['division', bundle.divisionState],
    ['settings', bundle.settings],
    ['selectedStar', bundle.selectedStar],
    [dailyKey, dailyBundle],
  ]);

  const nextMeta: DailyAutosaveMeta = {
    ...prevMeta,
    lastSavedDateKey: cal.dateKey,
    lastSavedAtMs: nowMs,
    dailyBackupDateKeys: nextKeys,
  };
  saveDailyAutosaveMeta(nextMeta);
  return nextMeta;
}

async function idbGetLatestDaily(): Promise<FullLocalBundle | null> {
  const dbInst = await openAutosaveDb();
  if (!dbInst) return null;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const allKeys = (keysReq.result as unknown[])
          .filter((k): k is string => typeof k === 'string' && k.startsWith('daily_'))
          .sort()
          .reverse();
        const latestKey = allKeys[0];
        if (!latestKey) {
          resolve(null);
          return;
        }
        const valReq = store.get(latestKey);
        valReq.onsuccess = () => resolve((valReq.result as FullLocalBundle) ?? null);
        valReq.onerror = () => resolve(null);
      };
      keysReq.onerror = () => resolve(null);
      tx.oncomplete = () => dbInst.close();
    } catch {
      dbInst.close();
      resolve(null);
    }
  });
}

export async function recoverMissingLocalFromIndexedDb(): Promise<Partial<FullLocalBundle> | null> {
  if (typeof window === 'undefined') return null;
  const hasClub = Boolean(window.localStorage.getItem(CLUB_STORAGE_KEY));
  const hasCareer = Boolean(window.localStorage.getItem(CAREER_STORAGE_KEY));
  const hasDivision = Boolean(window.localStorage.getItem(DIVISION_STORAGE_KEY));
  const hasSettings = Boolean(window.localStorage.getItem(SETTINGS_STORAGE_KEY));
  if (hasClub && hasCareer && hasDivision && hasSettings) {
    return null;
  }

  const [idbClub, idbCareer, idbDiv, idbSettings, idbStar, latestDaily] = await Promise.all([
    !hasClub ? idbGet<ClubState>('club') : Promise.resolve(null),
    !hasCareer ? idbGet<CareerState>('career') : Promise.resolve(null),
    !hasDivision ? idbGet<DivisionRivalsState>('division') : Promise.resolve(null),
    !hasSettings ? idbGet<UserSettings>('settings') : Promise.resolve(null),
    idbGet<LegendId>('selectedStar'),
    !hasClub || !hasCareer || !hasDivision ? idbGetLatestDaily() : Promise.resolve(null),
  ]);

  const resolvedClub = idbClub || latestDaily?.club || null;
  const resolvedCareer = idbCareer || latestDaily?.career || null;
  const resolvedDiv = idbDiv || latestDaily?.divisionState || null;
  const resolvedSettings = idbSettings || latestDaily?.settings || null;
  const resolvedStar = idbStar || latestDaily?.selectedStar || null;

  const recovered: Partial<FullLocalBundle> = {};
  if (!hasClub && resolvedClub && Array.isArray(resolvedClub.ownedIds)) {
    saveClubState(resolvedClub);
    recovered.club = resolvedClub;
  }
  if (!hasCareer && resolvedCareer && resolvedCareer.player) {
    const synced = syncCareerCalendar(resolvedCareer);
    saveCareerState(synced);
    recovered.career = synced;
  }
  if (!hasDivision && resolvedDiv && typeof resolvedDiv.divisionIndex === 'number') {
    saveDivisionState(resolvedDiv);
    recovered.divisionState = resolvedDiv;
  }
  if (!hasSettings && resolvedSettings && typeof resolvedSettings.theme === 'string') {
    saveUserSettings(resolvedSettings);
    recovered.settings = resolvedSettings;
  }
  if (resolvedStar === 'messi' || resolvedStar === 'ronaldo' || resolvedStar === 'pele') {
    saveSelectedStar(resolvedStar);
    recovered.selectedStar = resolvedStar;
  }

  return Object.keys(recovered).length > 0 ? recovered : null;
}

// =========================================================================
// FIRESTORE SANITIZATION & SMART MERGE
// =========================================================================

function isPlainObject(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== 'object') return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

export function sanitizeClubForCloud(club: ClubState): Record<string, unknown> {
  const sanitizedRanks: Record<string, number> = {};
  for (const [k, v] of Object.entries(club.playerRanks || {})) {
    if (PLAYERS[k] && typeof v === 'number' && v >= 1) {
      sanitizedRanks[k] = Math.min(MAX_PLAYER_RANK, Math.floor(v));
    }
  }
  const cleanOwned = Array.from(
    new Set((club.ownedIds || []).filter((id) => Boolean(PLAYERS[id]))),
  ).slice(0, 300);

  return stripUndefinedDeep({
    gems: Math.max(0, Math.floor(club.gems || 0)),
    shards: Math.max(0, Math.floor(club.shards || 0)),
    draftVouchers: Math.max(0, Math.floor(club.draftVouchers ?? 0)),
    rankUpPoints: Math.max(0, Math.floor(club.rankUpPoints ?? 0)),
    playerRanks: sanitizedRanks,
    poolBPity: Math.max(1, Math.min(POOL_B_GUARANTEE_MAX, Math.floor(club.poolBPity || POOL_B_GUARANTEE_MAX))),
    poolAPity: Math.max(1, Math.min(POOL_A_GUARANTEE_MAX, Math.floor(club.poolAPity || POOL_A_GUARANTEE_MAX))),
    ownedIds: cleanOwned,
    duplicatesConverted: Math.max(0, Math.floor(club.duplicatesConverted || 0)),
    packsOpened: Math.max(0, Math.floor(club.packsOpened || 0)),
    matchesWon: Math.max(0, Math.floor(club.matchesWon || 0)),
    claimedLoginDays: (club.claimedLoginDays || []).slice(-31),
    claimedLoginDateKeys: (club.claimedLoginDateKeys || []).slice(-365),
    laLigaEvent: club.laLigaEvent || null,
    boxState: club.boxState || { pullsCount: 0, claimedRewardIds: [] },
    preferredTeamSize: club.preferredTeamSize === 3 ? 3 : 11,
    formation11: club.formation11 && FORMATIONS_11V11[club.formation11] ? club.formation11 : '4-3-3-attack',
    activeLineup11: club.activeLineup11 || {},
    subs11: (club.subs11 || []).slice(0, MAX_CLUB_SUBS_11),
    teamKitId: club.teamKitId && TEAM_KIT_MAP[club.teamKitId] ? club.teamKitId : 'club_cobalt',
    ownedSkillMoves: hydrateOwnedSkillMoves(club.ownedSkillMoves),
    equippedSkillMove:
      club.equippedSkillMove && SKILL_MOVE_MAP[club.equippedSkillMove]
        ? club.equippedSkillMove
        : 'stepover',
    activeLineup: club.activeLineup,
  });
}

function sanitizeCareerForCloud(career: CareerState): Record<string, unknown> {
  return stripUndefinedDeep({
    ...career,
    socialFeed: (career.socialFeed || []).slice(0, 15),
    transferOffers: (career.transferOffers || []).slice(0, 8),
  }) as Record<string, unknown>;
}

function sanitizeDivisionForCloud(division: DivisionRivalsState): Record<string, unknown> {
  return stripUndefinedDeep({
    ...division,
    recentMatches: (division.recentMatches || []).slice(0, 16),
  }) as Record<string, unknown>;
}

function sanitizeSettingsForCloud(settings: UserSettings): Record<string, unknown> {
  return stripUndefinedDeep({ ...settings }) as Record<string, unknown>;
}

function scoreClubProgress(c: ClubState): number {
  const ranksSum = Object.values(c.playerRanks || {}).reduce((acc, r) => acc + (r || 0), 0);
  const boxClaims = c.boxState?.claimedRewardIds?.length ?? 0;
  return (
    (c.ownedIds?.length || 0) * 120 +
    (c.packsOpened || 0) * 15 +
    (c.matchesWon || 0) * 15 +
    ranksSum * 20 +
    boxClaims * 40 +
    (c.claimedLoginDateKeys?.length ?? 0) * 10
  );
}

function isStarterUntouchedClub(c: ClubState): boolean {
  return (
    (c.packsOpened || 0) === 0 &&
    (c.matchesWon || 0) === 0 &&
    (c.ownedIds?.length || 0) <= STARTER_CLUB_11_IDS.length &&
    Object.keys(c.playerRanks || {}).length === 0 &&
    (c.boxState?.pullsCount || 0) === 0 &&
    (c.claimedLoginDateKeys?.length || 0) === 0
  );
}

export function mergeClubStates(local: ClubState, cloudRaw: Partial<ClubState>): ClubState {
  const cloudOwned = Array.isArray(cloudRaw.ownedIds)
    ? cloudRaw.ownedIds.filter((id): id is PlayerId => Boolean(PLAYERS[id]))
    : [];
  const mergedOwned = Array.from(
    new Set([...local.ownedIds.filter((id) => Boolean(PLAYERS[id])), ...cloudOwned]),
  );

  // Merge player ranks by highest unlocked rank per player
  const mergedRanks: Record<PlayerId, number> = {};
  for (const [k, v] of Object.entries(local.playerRanks || {})) {
    if (PLAYERS[k] && typeof v === 'number' && v >= 1) {
      mergedRanks[k] = Math.min(MAX_PLAYER_RANK, Math.floor(v));
    }
  }
  for (const [k, v] of Object.entries(cloudRaw.playerRanks || {})) {
    if (PLAYERS[k] && typeof v === 'number' && v >= 1) {
      mergedRanks[k] = Math.max(mergedRanks[k] || 0, Math.min(MAX_PLAYER_RANK, Math.floor(v)));
    }
  }

  const mergedLoginDays = Array.from(
    new Set([...(local.claimedLoginDays || []), ...(cloudRaw.claimedLoginDays || [])]),
  );
  const mergedLoginKeys = Array.from(
    new Set([...(local.claimedLoginDateKeys || []), ...(cloudRaw.claimedLoginDateKeys || [])]),
  );

  const cloudClubNormalized: ClubState = {
    ...local,
    ...cloudRaw,
    ownedIds: mergedOwned,
    playerRanks: mergedRanks,
  };

  const cloudWinsPrimary =
    isStarterUntouchedClub(local) ||
    scoreClubProgress(cloudClubNormalized) > scoreClubProgress(local);

  const primary = cloudWinsPrimary ? cloudClubNormalized : local;

  const cal = getCaliforniaDateInfo();
  const localEvt = local.laLigaEvent;
  const cloudEvt = cloudRaw.laLigaEvent;
  const sameDayLocal = localEvt?.dateKey === cal.dateKey ? localEvt : null;
  const sameDayCloud = cloudEvt?.dateKey === cal.dateKey ? cloudEvt : null;

  const mergedEvent = {
    dateKey: cal.dateKey,
    freeClaimedToday: Boolean(sameDayLocal?.freeClaimedToday || sameDayCloud?.freeClaimedToday),
    completedChallengeIds: Array.from(
      new Set([
        ...(sameDayLocal?.completedChallengeIds || []),
        ...(sameDayCloud?.completedChallengeIds || []),
      ]),
    ),
    claimedMilestoneIds: Array.from(
      new Set([
        ...(sameDayLocal?.claimedMilestoneIds || []),
        ...(sameDayCloud?.claimedMilestoneIds || []),
      ]),
    ),
    totalChallengesCleared: Math.max(
      localEvt?.totalChallengesCleared ?? 0,
      cloudEvt?.totalChallengesCleared ?? 0,
    ),
  };

  const mergedBoxClaimed = Array.from(
    new Set([
      ...(local.boxState?.claimedRewardIds || []),
      ...(cloudRaw.boxState?.claimedRewardIds || []),
    ]),
  );
  const mergedBoxPulls = Math.max(
    local.boxState?.pullsCount ?? 0,
    cloudRaw.boxState?.pullsCount ?? 0,
    mergedBoxClaimed.length,
  );

  const formation11: Formation11Id =
    primary.formation11 && FORMATIONS_11V11[primary.formation11]
      ? primary.formation11
      : '4-3-3-attack';

  const autoLineup11 = autoAssign11LineupFromPool(
    mergedOwned,
    formation11,
    PLAYERS,
    (id) => (PLAYERS[id]?.ovr ?? 114) + (mergedRanks[id] ?? 0),
  );
  const mergedLineup11 =
    primary.activeLineup11 &&
    FORMATIONS_11V11[formation11].slots.every(
      (s) => primary.activeLineup11?.[s.key] && mergedOwned.includes(primary.activeLineup11[s.key]),
    )
      ? primary.activeLineup11
      : autoLineup11;

  const used11 = new Set(Object.values(mergedLineup11));
  const mergedSubs11 = (primary.subs11 || [])
    .filter((id) => Boolean(PLAYERS[id]) && mergedOwned.includes(id) && !used11.has(id))
    .slice(0, MAX_CLUB_SUBS_11);

  const mergedSkillMoves = hydrateOwnedSkillMoves([
    ...(local.ownedSkillMoves || []),
    ...(cloudRaw.ownedSkillMoves || []),
  ]);
  const mergedEquippedSkill = hydrateEquippedSkillMove(
    primary.equippedSkillMove || local.equippedSkillMove,
    mergedSkillMoves,
  );

  return {
    gems: Math.max(0, Math.floor(primary.gems)),
    shards: Math.max(0, Math.floor(primary.shards)),
    draftVouchers: Math.max(0, Math.floor(primary.draftVouchers ?? 0)),
    rankUpPoints: Math.max(0, Math.floor(primary.rankUpPoints ?? 0)),
    playerRanks: mergedRanks,
    poolBPity: primary.poolBPity ?? POOL_B_GUARANTEE_MAX,
    poolAPity: primary.poolAPity ?? POOL_A_GUARANTEE_MAX,
    ownedIds: mergedOwned,
    duplicatesConverted: Math.max(local.duplicatesConverted, cloudRaw.duplicatesConverted ?? 0),
    packsOpened: Math.max(local.packsOpened, cloudRaw.packsOpened ?? 0),
    matchesWon: Math.max(local.matchesWon, cloudRaw.matchesWon ?? 0),
    claimedLoginDays: mergedLoginDays,
    claimedLoginDateKeys: mergedLoginKeys,
    laLigaEvent: mergedEvent,
    boxState: {
      pullsCount: mergedBoxPulls,
      claimedRewardIds: mergedBoxClaimed,
      lastRewardId: primary.boxState?.lastRewardId || local.boxState?.lastRewardId,
    },
    preferredTeamSize: primary.preferredTeamSize === 3 ? 3 : 11,
    formation11,
    activeLineup11: mergedLineup11,
    subs11: mergedSubs11,
    teamKitId: primary.teamKitId && TEAM_KIT_MAP[primary.teamKitId] ? primary.teamKitId : 'club_cobalt',
    ownedSkillMoves: mergedSkillMoves,
    equippedSkillMove: mergedEquippedSkill,
    activeLineup: primary.activeLineup,
  };
}

export function mergeCareerStates(local: CareerState, cloudRaw: Partial<CareerState>): CareerState {
  if (!cloudRaw || !cloudRaw.player) return local;
  if (!local.created && cloudRaw.created) {
    const fb = createInitialCareerState();
    const clubId =
      cloudRaw.currentClubId && CAREER_CLUBS[cloudRaw.currentClubId]
        ? cloudRaw.currentClubId
        : fb.currentClubId;
    return syncCareerCalendar({
      ...fb,
      ...cloudRaw,
      currentClubId: clubId,
      player: { ...fb.player, ...cloudRaw.player, stats: { ...fb.player.stats, ...(cloudRaw.player.stats || {}) } },
      injury: { ...fb.injury, ...(cloudRaw.injury || {}) },
      rivalry: { ...fb.rivalry, ...(cloudRaw.rivalry || {}) },
      agent: { ...fb.agent, ...(cloudRaw.agent || {}) },
      stats: { ...fb.stats, ...(cloudRaw.stats || {}) },
    });
  }
  if (local.created && !cloudRaw.created) return local;

  const localScore = (local.stats?.matchesPlayed || 0) * 10 + (local.season || 1) * 100 + (local.matchday || 1);
  const cloudScore =
    ((cloudRaw.stats?.matchesPlayed as number) || 0) * 10 +
    ((cloudRaw.season as number) || 1) * 100 +
    ((cloudRaw.matchday as number) || 1);

  if (cloudScore > localScore) {
    const fb = createInitialCareerState();
    return syncCareerCalendar({
      ...fb,
      ...cloudRaw,
      player: { ...fb.player, ...cloudRaw.player, stats: { ...fb.player.stats, ...(cloudRaw.player.stats || {}) } },
      injury: { ...fb.injury, ...(cloudRaw.injury || {}) },
      rivalry: { ...fb.rivalry, ...(cloudRaw.rivalry || {}) },
      agent: { ...fb.agent, ...(cloudRaw.agent || {}) },
      stats: { ...fb.stats, ...(cloudRaw.stats || {}) },
    });
  }
  return local;
}

export function mergeDivisionStates(
  local: DivisionRivalsState,
  cloudRaw: Partial<DivisionRivalsState>,
): DivisionRivalsState {
  if (!cloudRaw || typeof cloudRaw.divisionIndex !== 'number') return local;
  const localScore =
    (local.rankedMatchesPlayed || 0) * 20 +
    (local.divisionIndex || 0) * 15 +
    (local.stars || 0) +
    (local.seasonNumber || 1) * 100;
  const cloudScore =
    (cloudRaw.rankedMatchesPlayed || 0) * 20 +
    (cloudRaw.divisionIndex || 0) * 15 +
    (cloudRaw.stars || 0) +
    (cloudRaw.seasonNumber || 1) * 100;

  if (cloudScore > localScore) {
    const divIdx = Math.max(0, Math.min(DIVISION_LADDER.length - 1, Math.floor(cloudRaw.divisionIndex)));
    const div = getDivisionDef(divIdx);
    const maxStars = div.starsRequired !== null ? div.starsRequired - 1 : 9999;
    return {
      ...local,
      ...cloudRaw,
      divisionIndex: divIdx,
      stars:
        typeof cloudRaw.stars === 'number' && cloudRaw.stars >= 0
          ? Math.min(maxStars, Math.floor(cloudRaw.stars))
          : 0,
    };
  }
  return local;
}

// =========================================================================
// CLOUD AUTOSAVE MANAGER (QUOTA-GUARDED + PERMISSION-SAFE)
// =========================================================================

type SaveCategory = 'club' | 'career' | 'division' | 'settings';

function stableStringify(val: unknown, seen = new WeakSet<object>()): string {
  if (val === null || val === undefined) {
    return 'null';
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : 'null';
  }
  if (typeof val !== 'object') {
    return JSON.stringify(val) ?? 'null';
  }
  if (val instanceof Date) {
    return JSON.stringify(val.toISOString());
  }
  if (typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    try {
      return String((val as { toMillis: () => number }).toMillis());
    } catch {
      return '"[timestamp]"';
    }
  }
  if (seen.has(val as object)) {
    return '"[circular]"';
  }
  seen.add(val as object);
  try {
    if (Array.isArray(val)) {
      return `[${val.map((item) => stableStringify(item, seen)).join(',')}]`;
    }
    if (!isPlainObject(val)) {
      return JSON.stringify(String(val));
    }
    const keys = Object.keys(val)
      .filter((k) => val[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(val[k], seen)}`).join(',')}}`;
  } finally {
    seen.delete(val as object);
  }
}

const CLOUD_COOLDOWN_KEY = 'sl27_cloud_cooldown_until_v1';
const TRANSIENT_RATE_COOLDOWN_MS = 5 * 60 * 1000;
const DAILY_QUOTA_COOLDOWN_MS = 60 * 60 * 1000;
const SAVE_DEBOUNCE_MS = 8000;
const MIN_FLUSH_INTERVAL_MS = 15000;
const MIN_BOOTSTRAP_INTERVAL_MS = 60000;

class CloudAutosaveManager {
  private activeUid: string | null = null;
  private syncedInitialUid: string | null = null;
  private existingDocIds = new Set<string>();
  private lastSyncedHashes: Partial<Record<SaveCategory | 'daily', string>> = {};
  private timers: Partial<Record<SaveCategory, number>> = {};
  private latestBundle: FullLocalBundle | null = null;
  private cooldownUntilMs = 0;
  private lastFlushAtMs = 0;
  private lastBootstrapUid: string | null = null;
  private lastBootstrapAtMs = 0;
  private inflightBootstrap: Promise<{ merged: FullLocalBundle; restoredFromCloud: boolean }> | null =
    null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(CLOUD_COOLDOWN_KEY);
        const parsed = raw ? Number(raw) : 0;
        if (Number.isFinite(parsed) && parsed > Date.now()) {
          this.cooldownUntilMs = parsed;
        }
      } catch {
        // ignore storage read errors
      }
    }
  }

  public isCooldownActive(): boolean {
    return Date.now() < this.cooldownUntilMs;
  }

  private tripCooldown(error: unknown): void {
    const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
    const isDaily = msg.includes('daily') || msg.includes('quota exceeded');
    const duration = isDaily ? DAILY_QUOTA_COOLDOWN_MS : TRANSIENT_RATE_COOLDOWN_MS;
    const until = Date.now() + duration;
    this.cooldownUntilMs = Math.max(this.cooldownUntilMs, until);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CLOUD_COOLDOWN_KEY, String(this.cooldownUntilMs));
      } catch {
        // ignore storage write errors
      }
    }
    for (const k of Object.keys(this.timers) as SaveCategory[]) {
      const t = this.timers[k];
      if (t !== undefined) window.clearTimeout(t);
      delete this.timers[k];
    }
  }

  public resetSession(): void {
    this.activeUid = null;
    this.syncedInitialUid = null;
    this.existingDocIds.clear();
    this.lastSyncedHashes = {};
    this.lastBootstrapUid = null;
    this.lastBootstrapAtMs = 0;
    this.inflightBootstrap = null;
    for (const k of Object.keys(this.timers) as SaveCategory[]) {
      const t = this.timers[k];
      if (t !== undefined) window.clearTimeout(t);
      delete this.timers[k];
    }
  }

  private async ensureUserRootDoc(user: User): Promise<void> {
    if (!db || this.isCooldownActive()) return;
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    let snapExists = false;
    let existingData: Record<string, unknown> = {};
    try {
      const snap = await getDoc(ref);
      snapExists = snap.exists();
      if (snapExists) {
        existingData = (snap.data() || {}) as Record<string, unknown>;
      }
    } catch (error) {
      if (isQuotaOrRateLimitError(error)) {
        this.tripCooldown(error);
        return;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }

    const profileFields = stripUndefinedDeep({
      displayName: user.displayName ? user.displayName.slice(0, 120) : undefined,
      email: user.email ? user.email.slice(0, 200) : undefined,
      photoURL: user.photoURL ? user.photoURL.slice(0, 512) : undefined,
    });

    if (!snapExists) {
      try {
        await setDoc(ref, {
          uid: user.uid,
          ...profileFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        if (isQuotaOrRateLimitError(error)) {
          this.tripCooldown(error);
          return;
        }
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return;
    }

    // Skip no-op profile updates to avoid wasted writes on every reload
    const unchanged =
      (profileFields.displayName ?? undefined) === (existingData.displayName ?? undefined) &&
      (profileFields.email ?? undefined) === (existingData.email ?? undefined) &&
      (profileFields.photoURL ?? undefined) === (existingData.photoURL ?? undefined);
    if (unchanged) return;

    try {
      await updateDoc(ref, {
        ...profileFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isQuotaOrRateLimitError(error)) {
        this.tripCooldown(error);
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  private async readSaveDoc<T>(uid: string, saveId: string): Promise<{ payload: T; selectedStar?: string } | null> {
    if (!db || this.isCooldownActive()) return null;
    const path = `users/${uid}/saves/${saveId}`;
    const ref = doc(db, 'users', uid, 'saves', saveId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        this.existingDocIds.add(saveId);
        const data = snap.data() as { payload?: T; selectedStar?: string };
        return data?.payload ? { payload: data.payload, selectedStar: data.selectedStar } : null;
      }
      return null;
    } catch (error) {
      if (isQuotaOrRateLimitError(error)) {
        this.tripCooldown(error);
        return null;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  private async writeSaveDoc(
    uid: string,
    saveId: string,
    kind: 'club' | 'career' | 'division' | 'settings' | 'daily_snapshot',
    payload: Record<string, unknown>,
    selectedStar?: LegendId,
  ): Promise<void> {
    if (!db || this.isCooldownActive()) return;
    const cal = getCaliforniaDateInfo();
    const path = `users/${uid}/saves/${saveId}`;
    const ref = doc(db, 'users', uid, 'saves', saveId);

    const cleanPayload = stripUndefinedDeep(payload);
    const common: Record<string, unknown> = {
      dateKey: cal.dateKey,
      ...(selectedStar ? { selectedStar } : {}),
      payload: cleanPayload,
      updatedAt: serverTimestamp(),
    };

    if (this.existingDocIds.has(saveId)) {
      try {
        await updateDoc(ref, common);
        return;
      } catch (error) {
        if (isQuotaOrRateLimitError(error)) {
          this.tripCooldown(error);
          return;
        }
        const msg = error instanceof Error ? error.message : String(error);
        if (!msg.toLowerCase().includes('no document to update') && !msg.includes('not-found')) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
        this.existingDocIds.delete(saveId);
      }
    }

    try {
      await setDoc(ref, {
        ownerId: uid,
        kind,
        ...common,
        createdAt: serverTimestamp(),
      });
      this.existingDocIds.add(saveId);
    } catch (error) {
      if (isQuotaOrRateLimitError(error)) {
        this.tripCooldown(error);
        return;
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public async bootstrapAndMergeForUser(
    user: User,
    local: FullLocalBundle,
  ): Promise<{ merged: FullLocalBundle; restoredFromCloud: boolean }> {
    if (!db || this.isCooldownActive()) {
      return { merged: local, restoredFromCloud: false };
    }
    if (
      this.lastBootstrapUid === user.uid &&
      Date.now() - this.lastBootstrapAtMs < MIN_BOOTSTRAP_INTERVAL_MS &&
      this.syncedInitialUid === user.uid
    ) {
      return { merged: this.latestBundle || local, restoredFromCloud: false };
    }
    if (this.inflightBootstrap && this.activeUid === user.uid) {
      return this.inflightBootstrap;
    }
    const promise = this.runBootstrap(user, local).finally(() => {
      if (this.inflightBootstrap === promise) {
        this.inflightBootstrap = null;
      }
    });
    this.inflightBootstrap = promise;
    return promise;
  }

  private async runBootstrap(
    user: User,
    local: FullLocalBundle,
  ): Promise<{ merged: FullLocalBundle; restoredFromCloud: boolean }> {
    this.activeUid = user.uid;
    this.syncedInitialUid = null;
    this.existingDocIds.clear();
    this.lastSyncedHashes = {};
    this.lastBootstrapUid = user.uid;
    this.lastBootstrapAtMs = Date.now();

    await this.ensureUserRootDoc(user);
    if (this.isCooldownActive()) {
      return { merged: local, restoredFromCloud: false };
    }

    const cal = getCaliforniaDateInfo();
    const dailyId = `daily_${cal.dateKey}`;

    const [clubDoc, careerDoc, divDoc, settingsDoc, dailyDoc] = await Promise.all([
      this.readSaveDoc<Partial<ClubState>>(user.uid, 'club'),
      this.readSaveDoc<Partial<CareerState>>(user.uid, 'career'),
      this.readSaveDoc<Partial<DivisionRivalsState>>(user.uid, 'division'),
      this.readSaveDoc<Partial<UserSettings>>(user.uid, 'settings'),
      this.readSaveDoc<Record<string, unknown>>(user.uid, dailyId),
    ]);
    if (this.isCooldownActive()) {
      return { merged: local, restoredFromCloud: false };
    }

    const mergedClub = clubDoc ? mergeClubStates(local.club, clubDoc.payload) : local.club;
    const mergedCareer = careerDoc ? mergeCareerStates(local.career, careerDoc.payload) : local.career;
    const mergedDiv = divDoc
      ? mergeDivisionStates(local.divisionState, divDoc.payload)
      : local.divisionState;
    const mergedSettings: UserSettings = settingsDoc
      ? { ...DEFAULT_USER_SETTINGS, ...settingsDoc.payload, ...local.settings }
      : local.settings;
    const mergedStar: LegendId =
      clubDoc?.selectedStar === 'messi' ||
      clubDoc?.selectedStar === 'ronaldo' ||
      clubDoc?.selectedStar === 'pele'
        ? clubDoc.selectedStar
        : local.selectedStar;

    const restoredFromCloud = Boolean(
      clubDoc &&
        (mergedClub.ownedIds.length > local.club.ownedIds.length ||
          scoreClubProgress(mergedClub) > scoreClubProgress(local.club) ||
          (!local.career.created && mergedCareer.created)),
    );

    const mergedBundle: FullLocalBundle = {
      club: mergedClub,
      career: mergedCareer,
      divisionState: mergedDiv,
      settings: mergedSettings,
      selectedStar: mergedStar,
    };

    // Persist locally immediately
    saveClubState(mergedClub);
    saveCareerState(mergedCareer);
    saveDivisionState(mergedDiv);
    saveUserSettings(mergedSettings);
    saveSelectedStar(mergedStar);
    await mirrorBundleToIndexedDb(mergedBundle);

    this.latestBundle = mergedBundle;
    this.syncedInitialUid = user.uid;

    // Seed hashes for cloud slots that match merged state cleanly, otherwise upload merged state
    const clubPayload = sanitizeClubForCloud(mergedClub);
    const careerPayload = sanitizeCareerForCloud(mergedCareer);
    const divPayload = sanitizeDivisionForCloud(mergedDiv);
    const settingsPayload = sanitizeSettingsForCloud(mergedSettings);

    const clubHash = stableStringify(clubPayload);
    const careerHash = stableStringify(careerPayload);
    const divHash = stableStringify(divPayload);
    const settingsHash = stableStringify(settingsPayload);

    const writes: Promise<void>[] = [];
    if (!clubDoc || stableStringify(clubDoc.payload) !== clubHash) {
      writes.push(this.writeSaveDoc(user.uid, 'club', 'club', clubPayload, mergedStar));
    }
    this.lastSyncedHashes.club = clubHash;

    if (!careerDoc || stableStringify(careerDoc.payload) !== careerHash) {
      writes.push(this.writeSaveDoc(user.uid, 'career', 'career', careerPayload, mergedStar));
    }
    this.lastSyncedHashes.career = careerHash;

    if (!divDoc || stableStringify(divDoc.payload) !== divHash) {
      writes.push(this.writeSaveDoc(user.uid, 'division', 'division', divPayload, mergedStar));
    }
    this.lastSyncedHashes.division = divHash;

    if (!settingsDoc || stableStringify(settingsDoc.payload) !== settingsHash) {
      writes.push(this.writeSaveDoc(user.uid, 'settings', 'settings', settingsPayload, mergedStar));
    }
    this.lastSyncedHashes.settings = settingsHash;

    // Guarantee today's daily checkpoint document exists in Firestore
    if (!dailyDoc) {
      writes.push(
        this.writeSaveDoc(
          user.uid,
          dailyId,
          'daily_snapshot',
          this.buildDailySnapshotPayload(mergedBundle, cal.dateKey),
          mergedStar,
        ),
      );
    }
    this.lastSyncedHashes.daily = cal.dateKey;

    if (writes.length > 0) {
      await Promise.all(writes);
    }

    const prevMeta = loadDailyAutosaveMeta();
    saveDailyAutosaveMeta({
      ...prevMeta,
      lastCloudSyncAtMs: Date.now(),
    });

    return { merged: mergedBundle, restoredFromCloud };
  }

  private buildDailySnapshotPayload(
    bundle: FullLocalBundle,
    dateKey: string,
  ): Record<string, unknown> {
    return stripUndefinedDeep({
      dateKey,
      savedAtMs: Date.now(),
      squadOvr: calculateSquadOvr(bundle.club),
      gems: bundle.club.gems,
      shards: bundle.club.shards,
      draftVouchers: bundle.club.draftVouchers ?? 0,
      rankUpPoints: bundle.club.rankUpPoints ?? 0,
      ownedCount: bundle.club.ownedIds.length,
      ownedIds: bundle.club.ownedIds.slice(0, 300),
      playerRanks: bundle.club.playerRanks,
      boxState: bundle.club.boxState || { pullsCount: 0, claimedRewardIds: [] },
      divisionIndex: bundle.divisionState.divisionIndex,
      divisionStars: bundle.divisionState.stars,
      careerSeason: bundle.career.season,
      careerOvr: bundle.career.player.ovr,
    });
  }

  public scheduleSave(
    user: User | null,
    category: SaveCategory,
    bundle: FullLocalBundle,
  ): void {
    this.latestBundle = bundle;
    if (!db || !user || !user.emailVerified || this.isCooldownActive()) return;
    if (this.activeUid !== user.uid || this.syncedInitialUid !== user.uid) return;

    const existingTimer = this.timers[category];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    this.timers[category] = window.setTimeout(() => {
      delete this.timers[category];
      this.flushCategory(user, category, this.latestBundle || bundle).catch((err) => {
        console.warn('Background cloud save paused:', err);
        this.tripCooldown(err);
      });
    }, SAVE_DEBOUNCE_MS);
  }

  private async flushCategory(
    user: User,
    category: SaveCategory,
    bundle: FullLocalBundle,
  ): Promise<void> {
    if (!user.emailVerified || this.syncedInitialUid !== user.uid || this.isCooldownActive()) return;

    const payload =
      category === 'club'
        ? sanitizeClubForCloud(bundle.club)
        : category === 'career'
        ? sanitizeCareerForCloud(bundle.career)
        : category === 'division'
        ? sanitizeDivisionForCloud(bundle.divisionState)
        : sanitizeSettingsForCloud(bundle.settings);

    const hash = stableStringify(payload);
    if (this.lastSyncedHashes[category] === hash) return;

    try {
      await this.writeSaveDoc(user.uid, category, category, payload, bundle.selectedStar);
    } catch (err) {
      console.warn(`Cloud save skipped for ${category}:`, err);
      this.tripCooldown(err);
      return;
    }
    if (this.isCooldownActive()) return;
    this.lastSyncedHashes[category] = hash;

    // Also update daily checkpoint snapshot on club changes when a new California day begins
    const cal = getCaliforniaDateInfo();
    if (category === 'club' && this.lastSyncedHashes.daily !== cal.dateKey) {
      try {
        await this.writeSaveDoc(
          user.uid,
          `daily_${cal.dateKey}`,
          'daily_snapshot',
          this.buildDailySnapshotPayload(bundle, cal.dateKey),
          bundle.selectedStar,
        );
        if (!this.isCooldownActive()) {
          this.lastSyncedHashes.daily = cal.dateKey;
        }
      } catch (err) {
        console.warn('Daily snapshot cloud save skipped:', err);
        this.tripCooldown(err);
        return;
      }
    }

    const prevMeta = loadDailyAutosaveMeta();
    saveDailyAutosaveMeta({
      ...prevMeta,
      lastCloudSyncAtMs: Date.now(),
    });
  }

  public async flushAllNow(user: User | null, bundle: FullLocalBundle, forceDailySnapshot = false): Promise<void> {
    this.latestBundle = bundle;
    saveClubState(bundle.club);
    saveCareerState(bundle.career);
    saveDivisionState(bundle.divisionState);
    saveUserSettings(bundle.settings);
    saveSelectedStar(bundle.selectedStar);
    await mirrorBundleToIndexedDb(bundle);

    if (
      !db ||
      !user ||
      !user.emailVerified ||
      this.syncedInitialUid !== user.uid ||
      this.isCooldownActive()
    ) {
      return;
    }

    const now = Date.now();
    if (!forceDailySnapshot && now - this.lastFlushAtMs < MIN_FLUSH_INTERVAL_MS) {
      return;
    }
    this.lastFlushAtMs = now;

    for (const k of Object.keys(this.timers) as SaveCategory[]) {
      const t = this.timers[k];
      if (t !== undefined) window.clearTimeout(t);
      delete this.timers[k];
    }

    await Promise.all([
      this.flushCategory(user, 'club', bundle),
      this.flushCategory(user, 'career', bundle),
      this.flushCategory(user, 'division', bundle),
      this.flushCategory(user, 'settings', bundle),
    ]);

    const cal = getCaliforniaDateInfo();
    if (
      !this.isCooldownActive() &&
      (forceDailySnapshot || this.lastSyncedHashes.daily !== cal.dateKey)
    ) {
      try {
        await this.writeSaveDoc(
          user.uid,
          `daily_${cal.dateKey}`,
          'daily_snapshot',
          this.buildDailySnapshotPayload(bundle, cal.dateKey),
          bundle.selectedStar,
        );
        if (!this.isCooldownActive()) {
          this.lastSyncedHashes.daily = cal.dateKey;
        }
      } catch (err) {
        console.warn('Daily snapshot flush skipped:', err);
        this.tripCooldown(err);
      }
    }
  }
}

export const cloudAutosave = new CloudAutosaveManager();
