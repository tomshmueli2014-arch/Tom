import {
  Formation11Id,
  PlayerId,
  PlayerPosition,
  PlayerProfile,
} from './types';

export const ALL_FC_MOBILE_POSITIONS: readonly PlayerPosition[] = [
  'GK',
  'LB',
  'LWB',
  'CB',
  'RB',
  'RWB',
  'CDM',
  'CM',
  'CAM',
  'LM',
  'RM',
  'LW',
  'RW',
  'CF',
  'ST',
] as const;

export type PositionGroup = 'ATT' | 'MID' | 'DEF' | 'GK';

export function getPositionGroup(pos: PlayerPosition): PositionGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM' || pos === 'LM' || pos === 'RM') return 'MID';
  return 'ATT';
}

export function getPositionBadgeColor(pos: PlayerPosition): string {
  const grp = getPositionGroup(pos);
  if (grp === 'GK') return 'bg-amber-500/20 text-amber-300 border-amber-400/50';
  if (grp === 'DEF') return 'bg-sky-500/20 text-sky-300 border-sky-400/50';
  if (grp === 'MID') return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50';
  return 'bg-rose-500/20 text-rose-300 border-rose-400/50';
}

const ALT_POSITION_MAP: Record<PlayerPosition, Partial<Record<PlayerPosition, number>>> = {
  GK: { GK: 100 },
  CB: { CB: 100, CDM: 62, LB: 58, RB: 58 },
  LB: { LB: 100, LWB: 90, CB: 64, LM: 72, RB: 66 },
  RB: { RB: 100, RWB: 90, CB: 64, RM: 72, LB: 66 },
  LWB: { LWB: 100, LB: 92, LM: 84, LW: 64, RWB: 66 },
  RWB: { RWB: 100, RB: 92, RM: 84, RW: 64, LWB: 66 },
  CDM: { CDM: 100, CM: 86, CB: 66, CAM: 58 },
  CM: { CM: 100, CDM: 84, CAM: 84, LM: 70, RM: 70 },
  CAM: { CAM: 100, CM: 84, CF: 84, LW: 74, RW: 74, ST: 70 },
  LM: { LM: 100, LW: 90, LWB: 82, CAM: 74, RM: 76, CM: 72 },
  RM: { RM: 100, RW: 90, RWB: 82, CAM: 74, LM: 76, CM: 72 },
  LW: { LW: 100, LM: 90, RW: 84, CF: 80, ST: 76, CAM: 76 },
  RW: { RW: 100, RM: 90, LW: 84, CF: 80, ST: 76, CAM: 76 },
  CF: { CF: 100, ST: 92, CAM: 86, LW: 78, RW: 78 },
  ST: { ST: 100, CF: 92, LW: 76, RW: 76, CAM: 70 },
};

/**
 * Returns 0..100 compatibility score between a player's natural FC Mobile card position
 * and a tactical formation slot.
 */
export function getPositionFitScore(
  playerPos: PlayerPosition,
  slotPos: PlayerPosition,
): number {
  if (slotPos === 'GK') return playerPos === 'GK' ? 100 : 0;
  if (playerPos === 'GK') return 0;
  return ALT_POSITION_MAP[playerPos]?.[slotPos] ?? 32;
}

/**
 * FC Mobile style OVR deduction when placing a player outside their natural position.
 * - Exact position: 0
 * - Natural adjacent alt (e.g. LW<->LM, ST<->CF, LB<->LWB): -1
 * - Same zone (e.g. CM<->CAM, CM<->CDM, LW<->RW): -2
 * - Moderate shift (e.g. LW<->ST, CM<->LM): -3
 * - Major shift (e.g. CB<->CDM, CB<->LB): -5
 * - Extreme line mismatch (e.g. ST<->CB, LW<->CB): -6
 * - Goalkeeper mismatch (outfield in GK or GK outfield): -10
 */
export function getPositionOvrPenalty(
  playerPos: PlayerPosition,
  slotPos: PlayerPosition,
): number {
  if (playerPos === slotPos) return 0;
  const fit = getPositionFitScore(playerPos, slotPos);
  if (fit >= 90) return -1;
  if (fit >= 80) return -2;
  if (fit >= 70) return -3;
  if (fit >= 55) return -5;
  if (fit >= 1) return -6;
  return -10;
}

export function getEffectiveSlotOvr(
  playerOvr: number,
  playerPos: PlayerPosition,
  slotPos: PlayerPosition,
): number {
  return Math.max(1, playerOvr + getPositionOvrPenalty(playerPos, slotPos));
}

export interface FormationSlotDef {
  /** Stable slot key inside ClubState.activeLineup11: 'gk' | 's1'..'s10' */
  key: string;
  position: PlayerPosition;
  /** Row index for UI pitch display (0 = top Attack .. 4 = bottom GK) */
  uiRow: 0 | 1 | 2 | 3 | 4;
  /** Kickoff lateral offset as fraction of pitch HALF_WIDTH (-1..1, left to right for Home) */
  kickoffXFrac: number;
  /** Kickoff depth inside own half as fraction of HALF_LENGTH (0.014 = center spot edge .. 0.94 = GK box) */
  kickoffZFrac: number;
  /** Open-play tactical anchor lateral lane (-1..1 of HALF_WIDTH) */
  anchorXFrac: number;
  /** Open-play base depth fraction from halfway (0.08 = high striker .. 0.72 = CB) */
  anchorZFrac: number;
  /** Outfield role tier for AI pressing, marking & runs */
  roleTier: 'att' | 'mid' | 'def' | 'gk';
}

export interface Formation11Def {
  id: Formation11Id;
  label: string;
  shortLabel: string;
  description: string;
  /** Ordered outfielders s1..s10 (plus gk) */
  slots: FormationSlotDef[];
}

export const FORMATIONS_11V11: Record<Formation11Id, Formation11Def> = {
  '4-3-3-attack': {
    id: '4-3-3-attack',
    label: '4-3-3 Attack',
    shortLabel: '4-3-3 ATK',
    description: 'High front three with a creative CAM behind the striker.',
    slots: [
      { key: 's10', position: 'ST', uiRow: 0, kickoffXFrac: 0.0, kickoffZFrac: 0.018, anchorXFrac: 0.0, anchorZFrac: -0.22, roleTier: 'att' },
      { key: 's8', position: 'LW', uiRow: 0, kickoffXFrac: -0.66, kickoffZFrac: 0.06, anchorXFrac: -0.68, anchorZFrac: -0.18, roleTier: 'att' },
      { key: 's9', position: 'RW', uiRow: 0, kickoffXFrac: 0.66, kickoffZFrac: 0.06, anchorXFrac: 0.68, anchorZFrac: -0.18, roleTier: 'att' },
      { key: 's6', position: 'CAM', uiRow: 1, kickoffXFrac: 0.16, kickoffZFrac: 0.14, anchorXFrac: 0.0, anchorZFrac: 0.04, roleTier: 'mid' },
      { key: 's5', position: 'CM', uiRow: 2, kickoffXFrac: -0.34, kickoffZFrac: 0.28, anchorXFrac: -0.34, anchorZFrac: 0.22, roleTier: 'mid' },
      { key: 's7', position: 'CM', uiRow: 2, kickoffXFrac: 0.34, kickoffZFrac: 0.28, anchorXFrac: 0.34, anchorZFrac: 0.22, roleTier: 'mid' },
      { key: 's1', position: 'LB', uiRow: 3, kickoffXFrac: -0.74, kickoffZFrac: 0.50, anchorXFrac: -0.74, anchorZFrac: 0.50, roleTier: 'def' },
      { key: 's2', position: 'CB', uiRow: 3, kickoffXFrac: -0.24, kickoffZFrac: 0.58, anchorXFrac: -0.24, anchorZFrac: 0.60, roleTier: 'def' },
      { key: 's3', position: 'CB', uiRow: 3, kickoffXFrac: 0.24, kickoffZFrac: 0.58, anchorXFrac: 0.24, anchorZFrac: 0.60, roleTier: 'def' },
      { key: 's4', position: 'RB', uiRow: 3, kickoffXFrac: 0.74, kickoffZFrac: 0.50, anchorXFrac: 0.74, anchorZFrac: 0.50, roleTier: 'def' },
      { key: 'gk', position: 'GK', uiRow: 4, kickoffXFrac: 0.0, kickoffZFrac: 0.94, anchorXFrac: 0.0, anchorZFrac: 0.94, roleTier: 'gk' },
    ],
  },
  '4-3-3-holding': {
    id: '4-3-3-holding',
    label: '4-3-3 Holding',
    shortLabel: '4-3-3 HLD',
    description: 'Dedicated CDM anchor shielding the back four with rapid wingers.',
    slots: [
      { key: 's10', position: 'ST', uiRow: 0, kickoffXFrac: 0.0, kickoffZFrac: 0.018, anchorXFrac: 0.0, anchorZFrac: -0.22, roleTier: 'att' },
      { key: 's8', position: 'LW', uiRow: 0, kickoffXFrac: -0.68, kickoffZFrac: 0.06, anchorXFrac: -0.70, anchorZFrac: -0.18, roleTier: 'att' },
      { key: 's9', position: 'RW', uiRow: 0, kickoffXFrac: 0.68, kickoffZFrac: 0.06, anchorXFrac: 0.70, anchorZFrac: -0.18, roleTier: 'att' },
      { key: 's5', position: 'CM', uiRow: 1, kickoffXFrac: -0.32, kickoffZFrac: 0.20, anchorXFrac: -0.32, anchorZFrac: 0.12, roleTier: 'mid' },
      { key: 's7', position: 'CM', uiRow: 1, kickoffXFrac: 0.32, kickoffZFrac: 0.20, anchorXFrac: 0.32, anchorZFrac: 0.12, roleTier: 'mid' },
      { key: 's6', position: 'CDM', uiRow: 2, kickoffXFrac: 0.0, kickoffZFrac: 0.36, anchorXFrac: 0.0, anchorZFrac: 0.34, roleTier: 'mid' },
      { key: 's1', position: 'LB', uiRow: 3, kickoffXFrac: -0.74, kickoffZFrac: 0.52, anchorXFrac: -0.74, anchorZFrac: 0.52, roleTier: 'def' },
      { key: 's2', position: 'CB', uiRow: 3, kickoffXFrac: -0.24, kickoffZFrac: 0.60, anchorXFrac: -0.24, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 's3', position: 'CB', uiRow: 3, kickoffXFrac: 0.24, kickoffZFrac: 0.60, anchorXFrac: 0.24, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 's4', position: 'RB', uiRow: 3, kickoffXFrac: 0.74, kickoffZFrac: 0.52, anchorXFrac: 0.74, anchorZFrac: 0.52, roleTier: 'def' },
      { key: 'gk', position: 'GK', uiRow: 4, kickoffXFrac: 0.0, kickoffZFrac: 0.94, anchorXFrac: 0.0, anchorZFrac: 0.94, roleTier: 'gk' },
    ],
  },
  '4-4-2': {
    id: '4-4-2',
    label: '4-4-2 Classic',
    shortLabel: '4-4-2',
    description: 'Twin ST + CF strike partnership supported by wide LM/RM midfielders.',
    slots: [
      { key: 's9', position: 'CF', uiRow: 0, kickoffXFrac: -0.20, kickoffZFrac: 0.09, anchorXFrac: -0.22, anchorZFrac: -0.14, roleTier: 'att' },
      { key: 's10', position: 'ST', uiRow: 0, kickoffXFrac: 0.0, kickoffZFrac: 0.018, anchorXFrac: 0.20, anchorZFrac: -0.24, roleTier: 'att' },
      { key: 's8', position: 'LM', uiRow: 2, kickoffXFrac: -0.72, kickoffZFrac: 0.24, anchorXFrac: -0.72, anchorZFrac: 0.14, roleTier: 'mid' },
      { key: 's5', position: 'CM', uiRow: 2, kickoffXFrac: -0.22, kickoffZFrac: 0.29, anchorXFrac: -0.22, anchorZFrac: 0.24, roleTier: 'mid' },
      { key: 's6', position: 'CM', uiRow: 2, kickoffXFrac: 0.22, kickoffZFrac: 0.29, anchorXFrac: 0.22, anchorZFrac: 0.24, roleTier: 'mid' },
      { key: 's7', position: 'RM', uiRow: 2, kickoffXFrac: 0.72, kickoffZFrac: 0.24, anchorXFrac: 0.72, anchorZFrac: 0.14, roleTier: 'mid' },
      { key: 's1', position: 'LB', uiRow: 3, kickoffXFrac: -0.74, kickoffZFrac: 0.52, anchorXFrac: -0.74, anchorZFrac: 0.54, roleTier: 'def' },
      { key: 's2', position: 'CB', uiRow: 3, kickoffXFrac: -0.24, kickoffZFrac: 0.60, anchorXFrac: -0.24, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 's3', position: 'CB', uiRow: 3, kickoffXFrac: 0.24, kickoffZFrac: 0.60, anchorXFrac: 0.24, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 's4', position: 'RB', uiRow: 3, kickoffXFrac: 0.74, kickoffZFrac: 0.52, anchorXFrac: 0.74, anchorZFrac: 0.54, roleTier: 'def' },
      { key: 'gk', position: 'GK', uiRow: 4, kickoffXFrac: 0.0, kickoffZFrac: 0.94, anchorXFrac: 0.0, anchorZFrac: 0.94, roleTier: 'gk' },
    ],
  },
  '4-2-3-1': {
    id: '4-2-3-1',
    label: '4-2-3-1 Narrow',
    shortLabel: '4-2-3-1',
    description: 'Double CDM pivot with LM, CAM, RM feeding a lone target striker.',
    slots: [
      { key: 's10', position: 'ST', uiRow: 0, kickoffXFrac: 0.0, kickoffZFrac: 0.018, anchorXFrac: 0.0, anchorZFrac: -0.24, roleTier: 'att' },
      { key: 's8', position: 'LM', uiRow: 1, kickoffXFrac: -0.66, kickoffZFrac: 0.14, anchorXFrac: -0.68, anchorZFrac: 0.02, roleTier: 'mid' },
      { key: 's7', position: 'CAM', uiRow: 1, kickoffXFrac: 0.16, kickoffZFrac: 0.15, anchorXFrac: 0.0, anchorZFrac: 0.02, roleTier: 'mid' },
      { key: 's9', position: 'RM', uiRow: 1, kickoffXFrac: 0.66, kickoffZFrac: 0.14, anchorXFrac: 0.68, anchorZFrac: 0.02, roleTier: 'mid' },
      { key: 's5', position: 'CDM', uiRow: 2, kickoffXFrac: -0.25, kickoffZFrac: 0.34, anchorXFrac: -0.24, anchorZFrac: 0.32, roleTier: 'mid' },
      { key: 's6', position: 'CDM', uiRow: 2, kickoffXFrac: 0.25, kickoffZFrac: 0.34, anchorXFrac: 0.24, anchorZFrac: 0.32, roleTier: 'mid' },
      { key: 's1', position: 'LB', uiRow: 3, kickoffXFrac: -0.74, kickoffZFrac: 0.54, anchorXFrac: -0.74, anchorZFrac: 0.54, roleTier: 'def' },
      { key: 's2', position: 'CB', uiRow: 3, kickoffXFrac: -0.24, kickoffZFrac: 0.61, anchorXFrac: -0.24, anchorZFrac: 0.63, roleTier: 'def' },
      { key: 's3', position: 'CB', uiRow: 3, kickoffXFrac: 0.24, kickoffZFrac: 0.61, anchorXFrac: 0.24, anchorZFrac: 0.63, roleTier: 'def' },
      { key: 's4', position: 'RB', uiRow: 3, kickoffXFrac: 0.74, kickoffZFrac: 0.54, anchorXFrac: 0.74, anchorZFrac: 0.54, roleTier: 'def' },
      { key: 'gk', position: 'GK', uiRow: 4, kickoffXFrac: 0.0, kickoffZFrac: 0.94, anchorXFrac: 0.0, anchorZFrac: 0.94, roleTier: 'gk' },
    ],
  },
  '3-5-2': {
    id: '3-5-2',
    label: '3-5-2 Wingbacks',
    shortLabel: '3-5-2',
    description: 'Back three with LWB/RWB wingbacks, double CDM, CAM & twin strikers.',
    slots: [
      { key: 's9', position: 'CF', uiRow: 0, kickoffXFrac: -0.20, kickoffZFrac: 0.09, anchorXFrac: -0.20, anchorZFrac: -0.14, roleTier: 'att' },
      { key: 's10', position: 'ST', uiRow: 0, kickoffXFrac: 0.0, kickoffZFrac: 0.018, anchorXFrac: 0.20, anchorZFrac: -0.24, roleTier: 'att' },
      { key: 's7', position: 'CAM', uiRow: 1, kickoffXFrac: 0.14, kickoffZFrac: 0.18, anchorXFrac: 0.0, anchorZFrac: 0.04, roleTier: 'mid' },
      { key: 's4', position: 'LWB', uiRow: 2, kickoffXFrac: -0.78, kickoffZFrac: 0.30, anchorXFrac: -0.78, anchorZFrac: 0.24, roleTier: 'mid' },
      { key: 's5', position: 'CDM', uiRow: 2, kickoffXFrac: -0.24, kickoffZFrac: 0.35, anchorXFrac: -0.24, anchorZFrac: 0.34, roleTier: 'mid' },
      { key: 's6', position: 'CDM', uiRow: 2, kickoffXFrac: 0.24, kickoffZFrac: 0.35, anchorXFrac: 0.24, anchorZFrac: 0.34, roleTier: 'mid' },
      { key: 's8', position: 'RWB', uiRow: 2, kickoffXFrac: 0.78, kickoffZFrac: 0.30, anchorXFrac: 0.78, anchorZFrac: 0.24, roleTier: 'mid' },
      { key: 's1', position: 'CB', uiRow: 3, kickoffXFrac: -0.44, kickoffZFrac: 0.58, anchorXFrac: -0.42, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 's2', position: 'CB', uiRow: 3, kickoffXFrac: 0.0, kickoffZFrac: 0.64, anchorXFrac: 0.0, anchorZFrac: 0.66, roleTier: 'def' },
      { key: 's3', position: 'CB', uiRow: 3, kickoffXFrac: 0.44, kickoffZFrac: 0.58, anchorXFrac: 0.42, anchorZFrac: 0.62, roleTier: 'def' },
      { key: 'gk', position: 'GK', uiRow: 4, kickoffXFrac: 0.0, kickoffZFrac: 0.94, anchorXFrac: 0.0, anchorZFrac: 0.94, roleTier: 'gk' },
    ],
  },
};

export const FORMATION_11_LIST: Formation11Def[] = Object.values(FORMATIONS_11V11);

export function getOutfieldSlotsInOrder(formationId: Formation11Id): FormationSlotDef[] {
  const def = FORMATIONS_11V11[formationId] || FORMATIONS_11V11['4-3-3-attack'];
  // Return striker slot ('s10') first so index 0 is the kickoff taker / primary star
  const outfield = def.slots.filter((s) => s.key !== 'gk');
  return [...outfield].sort((a, b) => {
    if (a.key === 's10') return -1;
    if (b.key === 's10') return 1;
    return a.uiRow - b.uiRow;
  });
}

/**
 * Curated 11v11 Legends XI & World XI rosters matched cleanly to 4-3-3 Attack / 4-3-3 Holding.
 */
export const LEGENDS_11V11_ROSTER: {
  formation: Formation11Id;
  /** Ordered matching getOutfieldSlotsInOrder(formation) */
  outfieldBySlot: Record<string, PlayerId>;
  gkId: PlayerId;
} = {
  formation: '4-3-3-attack',
  outfieldBySlot: {
    s10: 'ronaldo', // ST
    s8: 'ronaldinho', // LW
    s9: 'messi', // RW
    s6: 'pele', // CAM
    s5: 'zidane', // CM
    s7: 'modric', // CM
    s1: 'theohernandez', // LB
    s2: 'maldini', // CB
    s3: 'vandijk', // CB
    s4: 'beckham', // RB/RM flank overlapper or trent
  },
  gkId: 'buffon',
};

export const WORLD_11V11_ROSTER: {
  formation: Formation11Id;
  outfieldBySlot: Record<string, PlayerId>;
  gkId: PlayerId;
} = {
  formation: '4-3-3-holding',
  outfieldBySlot: {
    s10: 'mbappe', // ST
    s8: 'vinicius', // LW
    s9: 'yamal', // RW
    s5: 'bellingham', // CM
    s7: 'valverde', // CM
    s6: 'rodri', // CDM
    s1: 'davies', // LB
    s2: 'saliba', // CB
    s3: 'rudiger', // CB
    s4: 'hakimi', // RB
  },
  gkId: 'courtois',
};

export const LALIGA_11V11_ROSTER: {
  formation: Formation11Id;
  outfieldBySlot: Record<string, PlayerId>;
  gkId: PlayerId;
} = {
  formation: '4-3-3-attack',
  outfieldBySlot: {
    s10: 'mbappe_laliga', // ST
    s8: 'vinicius_laliga', // LW
    s9: 'yamal_laliga', // RW
    s6: 'bellingham_laliga', // CAM
    s5: 'pedri_laliga', // CM
    s7: 'valverde_laliga', // CM
    s1: 'camavinga', // LB
    s2: 'araujo', // CB
    s3: 'rudiger', // CB
    s4: 'carvajal', // RB
  },
  gkId: 'courtois_laliga',
};

export function autoAssign11LineupFromPool(
  ownedIds: PlayerId[],
  formationId: Formation11Id,
  playersMap: Record<PlayerId, PlayerProfile>,
  getEffectiveOvr?: (id: PlayerId) => number,
): Record<string, PlayerId> {
  const def = FORMATIONS_11V11[formationId] || FORMATIONS_11V11['4-3-3-attack'];
  const ovrOf = (id: PlayerId) =>
    getEffectiveOvr ? getEffectiveOvr(id) : (playersMap[id]?.ovr ?? 114);

  const uniqueOwned = Array.from(new Set(ownedIds)).filter((id) => Boolean(playersMap[id]));
  const used = new Set<PlayerId>();
  const lineup: Record<string, PlayerId> = {};

  // 1. Assign GK first
  const gkSlot = def.slots.find((s) => s.key === 'gk');
  if (gkSlot) {
    const gks = uniqueOwned
      .filter((id) => playersMap[id].position === 'GK')
      .sort((a, b) => ovrOf(b) - ovrOf(a));
    const bestGk = gks[0] || uniqueOwned[0] || 'pickford';
    lineup.gk = bestGk;
    used.add(bestGk);
  }

  // 2. Assign outfield slots: exact/high positional fit first, weighted by OVR + fit
  const outfieldSlots = def.slots.filter((s) => s.key !== 'gk');
  const outfieldOwned = uniqueOwned.filter((id) => playersMap[id].position !== 'GK');

  // Pass A: greedy best score per slot (prioritize scarce positions like LB/RB/CDM/CB)
  const slotDifficultyOrder = [...outfieldSlots].sort((a, b) => {
    const countExact = (pos: PlayerPosition) =>
      outfieldOwned.filter((id) => playersMap[id].position === pos).length;
    return countExact(a.position) - countExact(b.position);
  });

  for (const slot of slotDifficultyOrder) {
    const candidates = outfieldOwned
      .filter((id) => !used.has(id))
      .map((id) => {
        const p = playersMap[id];
        const fit = getPositionFitScore(p.position, slot.position);
        const effOvr = getEffectiveSlotOvr(ovrOf(id), p.position, slot.position);
        return { id, score: effOvr * 2.5 + fit * 0.85 };
      })
      .sort((a, b) => b.score - a.score);

    if (candidates[0]) {
      lineup[slot.key] = candidates[0].id;
      used.add(candidates[0].id);
    }
  }

  // Fallback backfill if owned pool somehow < 10 outfielders
  const fallbackIds: PlayerId[] = [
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
  for (const slot of outfieldSlots) {
    if (!lineup[slot.key]) {
      const pick =
        uniqueOwned.find((id) => !used.has(id) && playersMap[id].position !== 'GK') ||
        fallbackIds.find((id) => !used.has(id)) ||
        'hojlund';
      lineup[slot.key] = pick;
      used.add(pick);
    }
  }

  return lineup;
}
