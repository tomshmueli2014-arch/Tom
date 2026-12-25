import { getCaliforniaDateInfo } from './clubStore';
import { PLAYERS } from './legends';
import { CardTier, PlayerId, PlayerProfile, PracticeDrill } from './types';

export const CAREER_STORAGE_KEY = 'sl_27_career_v2';
export const LEGACY_CAREER_STORAGE_KEY = 'sl_27_career_v1';
export const CAREER_DAYS_PER_YEAR = 20;

export type HairVariant =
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

export type HeadVariant =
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

export type CareerPosition = 'ST' | 'RW' | 'LW' | 'CAM' | 'CM' | 'CB' | 'GK';

export type SquadRole = 'Crucial' | 'Important' | 'Rotation' | 'Prospect';
export type SelectionStatus = 'STARTING_XI' | 'IMPACT_SUB' | 'RESERVES';
export type InjuryStatus = 'FIT' | 'KNOCK_DOUBTFUL' | 'INJURED';
export type ClubInterestLevel = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface CareerPlayerConfig {
  id: 'career_you';
  name: string;
  shirtName: string;
  number: number;
  position: CareerPosition;
  nationality: string;
  skinHex: string;
  headVariant?: HeadVariant;
  hairVariant: HairVariant;
  hairHex: string;
  eyeHex: string;
  hasBeard: boolean;
  facePhotoId?: string;
  celebration: 'sky_point' | 'siuuu' | 'fist_pump';
  ovr: number;
  skillMoves: number;
  weakFoot: number;
  preferredFoot: 'Right' | 'Left';
  heightLabel: string;
  stats: PlayerProfile['stats'];
}

export interface CareerClub {
  id: string;
  name: string;
  short: string;
  leagueId: string;
  leagueName: string;
  tierLevel: number;
  minAge: number;
  teammates: [PlayerId, PlayerId];
  gkId: PlayerId;
  kit: {
    jerseyPrimary: string;
    jerseySecondary: string;
    jerseyAccent: string;
    shortsHex: string;
    socksHex: string;
  };
  baseOvr: number;
  weeklyWage: number;
}

export interface GrowthTreeNode {
  id: string;
  branch: 'Finisher' | 'Playmaker' | 'Engine';
  tier: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  costSp: number;
  unlocked: boolean;
  statBoosts: Partial<PlayerProfile['stats']>;
  injuryResilienceBonus?: number;
  weakFootBonus?: number;
  skillMoveBonus?: number;
}

export interface InjuryState {
  status: InjuryStatus;
  type: string | null;
  matchesRemaining: number;
  reinjuryVulnerabilityMatches: number;
  lastCalculatedRiskPct: number;
}

export interface RivalryState {
  rivalId: PlayerId;
  rivalName: string;
  rivalClubId: string;
  rivalClubName: string;
  rivalOvr: number;
  heat: number; // 0..100
  userDuelWins: number;
  rivalDuelWins: number;
  lastDuelSummary: string | null;
  activeHeadline: string;
}

export interface AgentSeasonalObjective {
  id: string;
  title: string;
  metric: 'goals' | 'assists' | 'avgRating' | 'wins';
  current: number;
  target: number;
  bonusCash: number;
  reputationBoost: number;
}

export interface AgentState {
  name: string;
  agency: string;
  commissionPct: number;
  targetClubId: string;
  contractUntilYear: number;
  releaseClauseM: number | null;
  squadRole: SquadRole;
  seasonalObjectives: AgentSeasonalObjective[];
}

export interface TransferOffer {
  id: string;
  clubId: string;
  clubName: string;
  short: string;
  leagueName: string;
  offerType: 'TRANSFER' | 'LOAN';
  interest: ClubInterestLevel;
  weeklyWage: number;
  signingBonus: number;
  releaseClauseM: number | null;
  contractYears: number;
  role: SquadRole;
  minOvr: number;
  acceptanceScore: number;
  note: string;
}

export interface SocialPost {
  id: string;
  author: string;
  handle: string;
  verified: boolean;
  category: 'Transfer' | 'Rivalry' | 'Matchday' | 'Pundit';
  timeLabel: string;
  body: string;
  likes: number;
}

export interface CareerDilemmaEffects {
  moraleDelta?: number;
  trustDelta?: number;
  reputationDelta?: number;
  fitnessDelta?: number;
  sharpnessDelta?: number;
  rivalryHeatDelta?: number;
  cashDelta?: number;
  skillPointsDelta?: number;
  statBoost?: Partial<PlayerProfile['stats']>;
}

export interface CareerDilemmaChoice {
  label: string;
  consequenceHint: string;
  effects: CareerDilemmaEffects;
}

export interface CareerDilemma {
  id: string;
  category: 'Rivalry' | 'Press' | 'Tactics' | 'Physio' | 'Agent';
  title: string;
  prompt: string;
  optionA: CareerDilemmaChoice;
  optionB: CareerDilemmaChoice;
}

export interface MatchObjective {
  id: string;
  title: string;
  kind: 'score_1' | 'score_2' | 'assist_1' | 'win_margin_2' | 'rating_80';
  rewardTrust: number;
  rewardReputation: number;
  rewardSkillPoints: number;
}

export interface TrainingDrillDef {
  id: string;
  title: string;
  category: 'Finishing' | 'Playmaking' | 'Conditioning' | 'Physio';
  focus: keyof PlayerProfile['stats'];
  secondaryFocus: keyof PlayerProfile['stats'];
  fitnessDelta: number; // negative cost or positive recovery
  sharpnessGain: number;
  practiceDrill: PracticeDrill | null;
  description: string;
}

export interface LeagueStandingRow {
  clubId: string;
  clubName: string;
  short: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface CareerStats {
  matchesPlayed: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  wins: number;
  motmCount: number;
  lastMatchRating: number;
  avgMatchRating: number;
}

export interface CareerState {
  created: boolean;
  player: CareerPlayerConfig;
  currentClubId: string;
  age: number;
  calendarDaysElapsed: number;
  lastCalendarDateKey: string;
  bankBalance: number;
  weeklyWage: number;
  matchday: number;
  season: number;
  seasonMatchday: number; // 1..6
  seasonGoals: number;
  seasonAssists: number;
  seasonWins: number;
  trophies: number;
  goldenBoots: number;
  playmakerAwards: number;
  skillPoints: number;
  form: number; // 0..99
  morale: number; // 0..99
  matchFitness: number; // 0..100
  sharpness: number; // 0..100
  reputation: number; // 0..100
  managerTrust: number; // 0..100
  fans: number;
  injury: InjuryState;
  growthTree: GrowthTreeNode[];
  rivalry: RivalryState;
  agent: AgentState;
  currentObjective: MatchObjective;
  activeDrillBoost: {
    label: string;
    statBoost: Partial<PlayerProfile['stats']>;
  } | null;
  pendingDilemma: CareerDilemma | null;
  nextOpponentClubId: string;
  standings: LeagueStandingRow[];
  transferOffers: TransferOffer[];
  socialFeed: SocialPost[];
  difficultySetting: 'beginner' | 'amateur' | 'pro' | 'worldclass';
  matchDurationSec: 120 | 180 | 240;
  stats: CareerStats;
}

export interface LiveRatingBreakdown {
  baseOvr: number;
  liveOvr: number;
  ovrDelta: number;
  formDelta: number;
  moraleDelta: number;
  fitnessStatDelta: number;
  knockPenalty: number;
  drillStatBoost: Partial<PlayerProfile['stats']>;
  effectiveStats: PlayerProfile['stats'];
  formLabel: 'Excellent' | 'Good' | 'OK' | 'Poor' | 'Slump';
  formArrow: '↑' | '↗' | '→' | '↘' | '↓';
  moraleLabel: 'Ecstatic' | 'Happy' | 'Content' | 'Unhappy' | 'Furious';
  fitnessLabel: 'Sharp' | 'Match Fit' | 'Fatigued' | 'Exhausted';
  selectionStatus: SelectionStatus;
  injuryRiskPct: number;
  marketValueM: number;
}

export const CAREER_CLUBS: Record<string, CareerClub> = {
  barca_atletic: {
    id: 'barca_atletic',
    name: 'Barça Atlètic',
    short: 'BARB',
    leagueId: 'primera_fed',
    leagueName: 'Primera Federación',
    tierLevel: 3,
    minAge: 17,
    teammates: ['olmo', 'fermin'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#004d98',
      jerseySecondary: '#a50044',
      jerseyAccent: '#edbb00',
      shortsHex: '#002c5c',
      socksHex: '#004d98',
    },
    baseOvr: 77,
    weeklyWage: 14500,
  },
  fc_barcelona: {
    id: 'fc_barcelona',
    name: 'FC Barcelona',
    short: 'BAR',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 6,
    minAge: 18,
    teammates: ['yamal', 'pedri'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#004d98',
      jerseySecondary: '#a50044',
      jerseyAccent: '#edbb00',
      shortsHex: '#002c5c',
      socksHex: '#004d98',
    },
    baseOvr: 87,
    weeklyWage: 185000,
  },
  real_madrid: {
    id: 'real_madrid',
    name: 'Real Madrid',
    short: 'RMA',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 6,
    minAge: 18,
    teammates: ['mbappe', 'vinicius'],
    gkId: 'courtois',
    kit: {
      jerseyPrimary: '#f8fafc',
      jerseySecondary: '#d4af37',
      jerseyAccent: '#1e3a8a',
      shortsHex: '#f8fafc',
      socksHex: '#f8fafc',
    },
    baseOvr: 89,
    weeklyWage: 230000,
  },
  atletico_madrid: {
    id: 'atletico_madrid',
    name: 'Atlético Madrid',
    short: 'ATM',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 5,
    minAge: 18,
    teammates: ['alvarez', 'griezmann'],
    gkId: 'courtois',
    kit: {
      jerseyPrimary: '#cb3524',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#272e61',
      shortsHex: '#272e61',
      socksHex: '#cb3524',
    },
    baseOvr: 84,
    weeklyWage: 135000,
  },
  athletic_club: {
    id: 'athletic_club',
    name: 'Athletic Club',
    short: 'ATH',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 5,
    minAge: 18,
    teammates: ['nicowilliams', 'baena'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#ee2523',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#111111',
      shortsHex: '#111111',
      socksHex: '#111111',
    },
    baseOvr: 82,
    weeklyWage: 95000,
  },
  valencia: {
    id: 'valencia',
    name: 'Valencia CF',
    short: 'VAL',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 4,
    minAge: 17,
    teammates: ['kubo', 'baena'],
    gkId: 'pickford',
    kit: {
      jerseyPrimary: '#ffffff',
      jerseySecondary: '#111111',
      jerseyAccent: '#f97316',
      shortsHex: '#111111',
      socksHex: '#ffffff',
    },
    baseOvr: 79,
    weeklyWage: 62000,
  },
  sevilla: {
    id: 'sevilla',
    name: 'Sevilla FC',
    short: 'SEV',
    leagueId: 'laliga',
    leagueName: 'La Liga EA Sports',
    tierLevel: 4,
    minAge: 17,
    teammates: ['olmo', 'depaul'],
    gkId: 'courtois',
    kit: {
      jerseyPrimary: '#ffffff',
      jerseySecondary: '#d4002a',
      jerseyAccent: '#d4af37',
      shortsHex: '#ffffff',
      socksHex: '#111111',
    },
    baseOvr: 80,
    weeklyWage: 68000,
  },
  man_city: {
    id: 'man_city',
    name: 'Manchester City',
    short: 'MCI',
    leagueId: 'premier_league',
    leagueName: 'Premier League',
    tierLevel: 6,
    minAge: 18,
    teammates: ['haaland', 'foden'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#6cabdd',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#1c2c5b',
      shortsHex: '#ffffff',
      socksHex: '#6cabdd',
    },
    baseOvr: 89,
    weeklyWage: 245000,
  },
  arsenal: {
    id: 'arsenal',
    name: 'Arsenal FC',
    short: 'ARS',
    leagueId: 'premier_league',
    leagueName: 'Premier League',
    tierLevel: 6,
    minAge: 18,
    teammates: ['saka', 'odegaard'],
    gkId: 'pickford',
    kit: {
      jerseyPrimary: '#ef0107',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#063672',
      shortsHex: '#ffffff',
      socksHex: '#ef0107',
    },
    baseOvr: 86,
    weeklyWage: 175000,
  },
  liverpool: {
    id: 'liverpool',
    name: 'Liverpool FC',
    short: 'LIV',
    leagueId: 'premier_league',
    leagueName: 'Premier League',
    tierLevel: 6,
    minAge: 18,
    teammates: ['salah', 'vandijk'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#c8102e',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#f6eb61',
      shortsHex: '#c8102e',
      socksHex: '#c8102e',
    },
    baseOvr: 88,
    weeklyWage: 215000,
  },
  chelsea: {
    id: 'chelsea',
    name: 'Chelsea FC',
    short: 'CHE',
    leagueId: 'premier_league',
    leagueName: 'Premier League',
    tierLevel: 5,
    minAge: 18,
    teammates: ['palmer', 'caicedo'],
    gkId: 'pickford',
    kit: {
      jerseyPrimary: '#034694',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#dba111',
      shortsHex: '#034694',
      socksHex: '#ffffff',
    },
    baseOvr: 84,
    weeklyWage: 145000,
  },
  bayern: {
    id: 'bayern',
    name: 'Bayern Munich',
    short: 'FCB',
    leagueId: 'bundesliga',
    leagueName: 'Bundesliga',
    tierLevel: 6,
    minAge: 18,
    teammates: ['kane', 'musiala'],
    gkId: 'courtois',
    kit: {
      jerseyPrimary: '#dc052d',
      jerseySecondary: '#ffffff',
      jerseyAccent: '#0066b2',
      shortsHex: '#dc052d',
      socksHex: '#dc052d',
    },
    baseOvr: 88,
    weeklyWage: 210000,
  },
  dortmund: {
    id: 'dortmund',
    name: 'Borussia Dortmund',
    short: 'BVB',
    leagueId: 'bundesliga',
    leagueName: 'Bundesliga',
    tierLevel: 5,
    minAge: 17,
    teammates: ['wirtz', 'musiala'],
    gkId: 'pickford',
    kit: {
      jerseyPrimary: '#fde100',
      jerseySecondary: '#111111',
      jerseyAccent: '#ffffff',
      shortsHex: '#111111',
      socksHex: '#fde100',
    },
    baseOvr: 83,
    weeklyWage: 112000,
  },
  psg: {
    id: 'psg',
    name: 'Paris Saint-Germain',
    short: 'PSG',
    leagueId: 'ligue_1',
    leagueName: 'Ligue 1 McDonald’s',
    tierLevel: 6,
    minAge: 18,
    teammates: ['dembele', 'vitinha'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#004170',
      jerseySecondary: '#da291c',
      jerseyAccent: '#ffffff',
      shortsHex: '#004170',
      socksHex: '#004170',
    },
    baseOvr: 87,
    weeklyWage: 215000,
  },
  inter: {
    id: 'inter',
    name: 'Inter Milan',
    short: 'INT',
    leagueId: 'serie_a',
    leagueName: 'Serie A Enilive',
    tierLevel: 6,
    minAge: 18,
    teammates: ['lautaro', 'barella'],
    gkId: 'courtois',
    kit: {
      jerseyPrimary: '#010e80',
      jerseySecondary: '#111111',
      jerseyAccent: '#d4af37',
      shortsHex: '#111111',
      socksHex: '#010e80',
    },
    baseOvr: 86,
    weeklyWage: 155000,
  },
  ac_milan: {
    id: 'ac_milan',
    name: 'AC Milan',
    short: 'ACM',
    leagueId: 'serie_a',
    leagueName: 'Serie A Enilive',
    tierLevel: 5,
    minAge: 18,
    teammates: ['leao', 'pulisic'],
    gkId: 'alisson',
    kit: {
      jerseyPrimary: '#fb090b',
      jerseySecondary: '#111111',
      jerseyAccent: '#f5d27a',
      shortsHex: '#111111',
      socksHex: '#111111',
    },
    baseOvr: 84,
    weeklyWage: 132000,
  },
};

const LEAGUE_TABLES: Record<
  string,
  Array<{ clubId: string; clubName: string; short: string }>
> = {
  primera_fed: [
    { clubId: 'barca_atletic', clubName: 'Barça Atlètic', short: 'BARB' },
    { clubId: 'valencia', clubName: 'Valencia CF', short: 'VAL' },
    { clubId: 'sevilla', clubName: 'Sevilla FC', short: 'SEV' },
    { clubId: 'athletic_club', clubName: 'Athletic Club', short: 'ATH' },
    { clubId: 'dortmund', clubName: 'Borussia Dortmund', short: 'BVB' },
    { clubId: 'ac_milan', clubName: 'AC Milan', short: 'ACM' },
  ],
  laliga: [
    { clubId: 'fc_barcelona', clubName: 'FC Barcelona', short: 'BAR' },
    { clubId: 'real_madrid', clubName: 'Real Madrid', short: 'RMA' },
    { clubId: 'atletico_madrid', clubName: 'Atlético Madrid', short: 'ATM' },
    { clubId: 'athletic_club', clubName: 'Athletic Club', short: 'ATH' },
    { clubId: 'sevilla', clubName: 'Sevilla FC', short: 'SEV' },
    { clubId: 'valencia', clubName: 'Valencia CF', short: 'VAL' },
  ],
  premier_league: [
    { clubId: 'man_city', clubName: 'Manchester City', short: 'MCI' },
    { clubId: 'liverpool', clubName: 'Liverpool FC', short: 'LIV' },
    { clubId: 'arsenal', clubName: 'Arsenal FC', short: 'ARS' },
    { clubId: 'chelsea', clubName: 'Chelsea FC', short: 'CHE' },
    { clubId: 'real_madrid', clubName: 'Real Madrid', short: 'RMA' },
    { clubId: 'fc_barcelona', clubName: 'FC Barcelona', short: 'BAR' },
  ],
  bundesliga: [
    { clubId: 'bayern', clubName: 'Bayern Munich', short: 'FCB' },
    { clubId: 'dortmund', clubName: 'Borussia Dortmund', short: 'BVB' },
    { clubId: 'man_city', clubName: 'Manchester City', short: 'MCI' },
    { clubId: 'arsenal', clubName: 'Arsenal FC', short: 'ARS' },
    { clubId: 'psg', clubName: 'Paris Saint-Germain', short: 'PSG' },
    { clubId: 'inter', clubName: 'Inter Milan', short: 'INT' },
  ],
  ligue_1: [
    { clubId: 'psg', clubName: 'Paris Saint-Germain', short: 'PSG' },
    { clubId: 'fc_barcelona', clubName: 'FC Barcelona', short: 'BAR' },
    { clubId: 'inter', clubName: 'Inter Milan', short: 'INT' },
    { clubId: 'ac_milan', clubName: 'AC Milan', short: 'ACM' },
    { clubId: 'chelsea', clubName: 'Chelsea FC', short: 'CHE' },
    { clubId: 'dortmund', clubName: 'Borussia Dortmund', short: 'BVB' },
  ],
  serie_a: [
    { clubId: 'inter', clubName: 'Inter Milan', short: 'INT' },
    { clubId: 'ac_milan', clubName: 'AC Milan', short: 'ACM' },
    { clubId: 'fc_barcelona', clubName: 'FC Barcelona', short: 'BAR' },
    { clubId: 'atletico_madrid', clubName: 'Atlético Madrid', short: 'ATM' },
    { clubId: 'bayern', clubName: 'Bayern Munich', short: 'FCB' },
    { clubId: 'arsenal', clubName: 'Arsenal FC', short: 'ARS' },
  ],
};

export const TRAINING_DRILLS: TrainingDrillDef[] = [
  {
    id: 'top_corner_finishing',
    title: 'Clinical Top-Corner Lab',
    category: 'Finishing',
    focus: 'shooting',
    secondaryFocus: 'curve',
    fitnessDelta: -14,
    sharpnessGain: 16,
    practiceDrill: 'finesse',
    description: 'High-rep driven and finesse finishing inside the 18-yard arc.',
  },
  {
    id: 'explosive_sprint_gates',
    title: 'Explosive Sprint & Touch Gates',
    category: 'Playmaking',
    focus: 'pace',
    secondaryFocus: 'dribbling',
    fitnessDelta: -15,
    sharpnessGain: 15,
    practiceDrill: 'dribbling',
    description: 'First-5-meter burst intervals paired with close-control slalom.',
  },
  {
    id: 'line_breaking_rondo',
    title: 'Line-Breaking Rondo & Vision',
    category: 'Playmaking',
    focus: 'passing',
    secondaryFocus: 'dribbling',
    fitnessDelta: -11,
    sharpnessGain: 14,
    practiceDrill: 'passing',
    description: 'High-press triangle combinations and weighted through balls.',
  },
  {
    id: 'deadball_bend',
    title: 'Free-Kick Curl Specialist',
    category: 'Finishing',
    focus: 'curve',
    secondaryFocus: 'shooting',
    fitnessDelta: -10,
    sharpnessGain: 12,
    practiceDrill: 'freekick',
    description: 'Dipping swerve deliveries over the defensive wall from 22 meters.',
  },
  {
    id: 'engine_conditioning',
    title: 'High-Press Match Conditioning',
    category: 'Conditioning',
    focus: 'physical',
    secondaryFocus: 'pace',
    fitnessDelta: -16,
    sharpnessGain: 18,
    practiceDrill: 'penalty',
    description: 'Match-pace aerobic threshold work and shielding duels.',
  },
  {
    id: 'physio_cryo_rehab',
    title: 'Physio Cryo & Injury Rehab',
    category: 'Physio',
    focus: 'physical',
    secondaryFocus: 'passing',
    fitnessDelta: 28,
    sharpnessGain: -3,
    practiceDrill: null,
    description: 'Sports-science cryo chamber, soft-tissue recovery & knock clearance.',
  },
];

export function createInitialGrowthTree(): GrowthTreeNode[] {
  return [
    {
      id: 'fin_1',
      branch: 'Finisher',
      tier: 1,
      title: 'First-Step Separation',
      description: 'Explosive initial burst away from markers in the final third.',
      costSp: 1,
      unlocked: false,
      statBoosts: { pace: 2, shooting: 1 },
    },
    {
      id: 'fin_2',
      branch: 'Finisher',
      tier: 2,
      title: 'Driven Lace Technique',
      description: 'Cleaner ball strike transfers extra velocity onto low driven shots.',
      costSp: 2,
      unlocked: false,
      statBoosts: { shooting: 3, physical: 1 },
    },
    {
      id: 'fin_3',
      branch: 'Finisher',
      tier: 3,
      title: 'Finesse Whip Arc',
      description: 'Adds dramatic far-post bend on curled strikes from the edge of the box.',
      costSp: 3,
      unlocked: false,
      statBoosts: { curve: 3, shooting: 2 },
    },
    {
      id: 'fin_4',
      branch: 'Finisher',
      tier: 4,
      title: 'Elite Match Winner',
      description: 'Apex striker composure in high-stakes rivals and title deciders.',
      costSp: 4,
      unlocked: false,
      statBoosts: { shooting: 3, pace: 2, curve: 1 },
    },
    {
      id: 'ply_1',
      branch: 'Playmaker',
      tier: 1,
      title: 'Split-Second Scan',
      description: 'Pre-scans midfield lanes before receiving on the half-turn.',
      costSp: 1,
      unlocked: false,
      statBoosts: { passing: 2, dribbling: 1 },
    },
    {
      id: 'ply_2',
      branch: 'Playmaker',
      tier: 2,
      title: 'Velvet First Touch',
      description: 'Instant ball cushioning on high-speed passes into tight pockets.',
      costSp: 2,
      unlocked: false,
      statBoosts: { dribbling: 3, curve: 1 },
    },
    {
      id: 'ply_3',
      branch: 'Playmaker',
      tier: 3,
      title: 'Weak Foot Mastery',
      description: 'Balanced bilateral striking & passing (+1★ Weak Foot).',
      costSp: 3,
      unlocked: false,
      statBoosts: { passing: 2, shooting: 2 },
      weakFootBonus: 1,
    },
    {
      id: 'ply_4',
      branch: 'Playmaker',
      tier: 4,
      title: 'Flair & Skill Architect',
      description: 'Unlocks signature flicks and razor-sharp box vision (+1★ Skill Moves).',
      costSp: 4,
      unlocked: false,
      statBoosts: { dribbling: 3, passing: 3 },
      skillMoveBonus: 1,
    },
    {
      id: 'eng_1',
      branch: 'Engine',
      tier: 1,
      title: 'Aerobic Recovery Base',
      description: 'Higher match endurance & reduced late-game fatigue drop-off.',
      costSp: 1,
      unlocked: false,
      statBoosts: { physical: 3 },
    },
    {
      id: 'eng_2',
      branch: 'Engine',
      tier: 2,
      title: 'Shoulder Balance Shield',
      description: 'Hold off physical defenders in 50/50 challenges.',
      costSp: 2,
      unlocked: false,
      statBoosts: { physical: 2, dribbling: 2 },
    },
    {
      id: 'eng_3',
      branch: 'Engine',
      tier: 3,
      title: 'Ligament Resilience',
      description: 'Cuts match & training muscle injury probability by 28%.',
      costSp: 3,
      unlocked: false,
      statBoosts: { physical: 2, pace: 1 },
      injuryResilienceBonus: 0.28,
    },
    {
      id: 'eng_4',
      branch: 'Engine',
      tier: 4,
      title: 'Box-to-Box Ironman',
      description: 'Sustains elite athletic intensity across congested derby fixtures.',
      costSp: 4,
      unlocked: false,
      statBoosts: { pace: 2, physical: 3, passing: 1 },
      injuryResilienceBonus: 0.14,
    },
  ];
}

// Position-weighted authentic FC OVR (60..99 scale)
export function computePositionWeightedOvr(
  stats: PlayerProfile['stats'],
  position: CareerPosition,
): number {
  let score = 0;
  switch (position) {
    case 'ST':
      score =
        stats.shooting * 0.34 +
        stats.pace * 0.24 +
        stats.dribbling * 0.20 +
        stats.physical * 0.12 +
        stats.curve * 0.06 +
        stats.passing * 0.04;
      break;
    case 'RW':
    case 'LW':
      score =
        stats.pace * 0.28 +
        stats.dribbling * 0.28 +
        stats.shooting * 0.18 +
        stats.passing * 0.14 +
        stats.curve * 0.08 +
        stats.physical * 0.04;
      break;
    case 'CAM':
      score =
        stats.dribbling * 0.27 +
        stats.passing * 0.27 +
        stats.shooting * 0.18 +
        stats.curve * 0.12 +
        stats.pace * 0.11 +
        stats.physical * 0.05;
      break;
    case 'CM':
      score =
        stats.passing * 0.30 +
        stats.dribbling * 0.22 +
        stats.physical * 0.20 +
        stats.pace * 0.12 +
        stats.shooting * 0.10 +
        stats.curve * 0.06;
      break;
    case 'CB':
      score =
        stats.physical * 0.38 +
        stats.pace * 0.22 +
        stats.passing * 0.22 +
        stats.dribbling * 0.10 +
        stats.shooting * 0.04 +
        stats.curve * 0.04;
      break;
    case 'GK':
      score =
        stats.physical * 0.42 +
        stats.passing * 0.28 +
        stats.pace * 0.16 +
        stats.dribbling * 0.10 +
        stats.curve * 0.04;
      break;
  }
  return Math.min(99, Math.max(60, Math.round(score + 1.5)));
}

export function computeMarketValueM(
  liveOvr: number,
  age: number,
  reputation: number,
  form: number,
): number {
  const agePeakFactor =
    age <= 20 ? 1.34 : age <= 24 ? 1.24 : age <= 28 ? 1.05 : age <= 31 ? 0.78 : 0.48;
  const repMult = 0.75 + (reputation / 100) * 0.55;
  const formMult = 0.88 + (form / 100) * 0.28;
  const expTerm = Math.pow(Math.max(1, liveOvr - 58) / 10, 2.38);
  const rawM = expTerm * 3.8 * agePeakFactor * repMult * formMult;
  return Math.round(Math.max(0.8, rawM) * 10) / 10;
}

export function computeWeeklyWageFromValue(marketValueM: number): number {
  const raw = (marketValueM * 1_000_000) / 175;
  return Math.max(4500, Math.round(raw / 500) * 500);
}

export function computeSelectionStatus(
  managerTrust: number,
  injury: InjuryState,
): SelectionStatus {
  if (injury.status === 'INJURED' || managerTrust < 36) return 'RESERVES';
  if (managerTrust < 58) return 'IMPACT_SUB';
  return 'STARTING_XI';
}

export function computeInjuryRiskPct(
  matchFitness: number,
  injury: InjuryState,
  growthTree: GrowthTreeNode[],
): number {
  const resilienceBonus = growthTree
    .filter((n) => n.unlocked && n.injuryResilienceBonus)
    .reduce((acc, n) => acc + (n.injuryResilienceBonus || 0), 0);
  const baseHazard = Math.max(0.015, (72 - matchFitness) * 0.0048);
  const reinjuryMult = injury.reinjuryVulnerabilityMatches > 0 ? 2.35 : 1.0;
  const knockMult = injury.status === 'KNOCK_DOUBTFUL' ? 3.2 : 1.0;
  const prob = Math.min(0.48, Math.max(0.01, baseHazard * reinjuryMult * knockMult * (1 - resilienceBonus)));
  return Math.round(prob * 100);
}

export function computeLiveRatings(state: CareerState): LiveRatingBreakdown {
  const formDelta = Math.round((state.form - 55) / 14); // -3..+3
  const moraleDelta = Math.round((state.morale - 55) / 18); // -2..+2
  const fitnessStatDelta =
    state.matchFitness >= 80
      ? 2
      : state.matchFitness >= 55
      ? 0
      : state.matchFitness >= 30
      ? -2
      : -4;
  const knockPenalty = state.injury.status === 'KNOCK_DOUBTFUL' ? -3 : state.injury.status === 'INJURED' ? -8 : 0;
  const drillBoost = state.activeDrillBoost?.statBoost || {};

  const s = state.player.stats;
  const clampStat = (v: number) => Math.min(99, Math.max(45, v));
  const effectiveStats: PlayerProfile['stats'] = {
    pace: clampStat(s.pace + formDelta + moraleDelta + fitnessStatDelta + knockPenalty + (drillBoost.pace || 0)),
    shooting: clampStat(s.shooting + formDelta + moraleDelta + (drillBoost.shooting || 0)),
    passing: clampStat(s.passing + formDelta + moraleDelta + (drillBoost.passing || 0)),
    dribbling: clampStat(s.dribbling + formDelta + moraleDelta + Math.min(0, fitnessStatDelta) + (drillBoost.dribbling || 0)),
    curve: clampStat(s.curve + formDelta + (drillBoost.curve || 0)),
    physical: clampStat(s.physical + moraleDelta + fitnessStatDelta + knockPenalty + (drillBoost.physical || 0)),
  };

  const baseOvr = computePositionWeightedOvr(s, state.player.position);
  const liveOvr = computePositionWeightedOvr(effectiveStats, state.player.position);

  const formLabel: LiveRatingBreakdown['formLabel'] =
    state.form >= 80
      ? 'Excellent'
      : state.form >= 65
      ? 'Good'
      : state.form >= 45
      ? 'OK'
      : state.form >= 30
      ? 'Poor'
      : 'Slump';
  const formArrow: LiveRatingBreakdown['formArrow'] =
    state.form >= 80
      ? '↑'
      : state.form >= 65
      ? '↗'
      : state.form >= 45
      ? '→'
      : state.form >= 30
      ? '↘'
      : '↓';

  const moraleLabel: LiveRatingBreakdown['moraleLabel'] =
    state.morale >= 85
      ? 'Ecstatic'
      : state.morale >= 70
      ? 'Happy'
      : state.morale >= 50
      ? 'Content'
      : state.morale >= 30
      ? 'Unhappy'
      : 'Furious';

  const fitnessLabel: LiveRatingBreakdown['fitnessLabel'] =
    state.matchFitness >= 80
      ? 'Sharp'
      : state.matchFitness >= 55
      ? 'Match Fit'
      : state.matchFitness >= 30
      ? 'Fatigued'
      : 'Exhausted';

  const marketValueM = computeMarketValueM(liveOvr, state.age, state.reputation, state.form);
  const selectionStatus = computeSelectionStatus(state.managerTrust, state.injury);
  const injuryRiskPct = computeInjuryRiskPct(state.matchFitness, state.injury, state.growthTree);

  return {
    baseOvr,
    liveOvr,
    ovrDelta: liveOvr - baseOvr,
    formDelta,
    moraleDelta,
    fitnessStatDelta,
    knockPenalty,
    drillStatBoost: drillBoost,
    effectiveStats,
    formLabel,
    formArrow,
    moraleLabel,
    fitnessLabel,
    selectionStatus,
    injuryRiskPct,
    marketValueM,
  };
}

function buildInitialStandings(clubId: string): LeagueStandingRow[] {
  const club = CAREER_CLUBS[clubId] || CAREER_CLUBS.barca_atletic;
  const rows = LEAGUE_TABLES[club.leagueId] || LEAGUE_TABLES.primera_fed;
  return rows.map((r) => ({
    clubId: r.clubId,
    clubName: r.clubName,
    short: r.short,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));
}

function pickNextOpponent(clubId: string, standings: LeagueStandingRow[], seasonMatchday: number): string {
  const opponents = standings.filter((r) => r.clubId !== clubId);
  if (opponents.length === 0) return 'real_madrid';
  return opponents[(seasonMatchday - 1) % opponents.length].clubId;
}

function pickRivalForClub(clubId: string, standings: LeagueStandingRow[]): RivalryState {
  const leagueOpps = standings.filter((r) => r.clubId !== clubId);
  const topOppId = leagueOpps[0]?.clubId || (clubId === 'real_madrid' ? 'fc_barcelona' : 'real_madrid');
  const oppClub = CAREER_CLUBS[topOppId] || CAREER_CLUBS.real_madrid;
  const rivalPlayerId = oppClub.teammates[0] || 'bellingham';
  const rivalPlayer = PLAYERS[rivalPlayerId] || PLAYERS.bellingham;
  return {
    rivalId: rivalPlayer.id,
    rivalName: rivalPlayer.name,
    rivalClubId: oppClub.id,
    rivalClubName: oppClub.name,
    rivalOvr: Math.min(93, Math.max(79, oppClub.baseOvr + 1)),
    heat: 42,
    userDuelWins: 0,
    rivalDuelWins: 0,
    lastDuelSummary: null,
    activeHeadline: `${rivalPlayer.name} (${oppClub.name}) tipped as your direct league benchmark this season.`,
  };
}

export function buildTransferOffers(
  age: number,
  liveOvr: number,
  reputation: number,
  form: number,
  currentClubId: string,
  targetClubId: string,
): TransferOffer[] {
  const offers: TransferOffer[] = [];
  const marketValM = computeMarketValueM(liveOvr, age, reputation, form);
  const fairWage = computeWeeklyWageFromValue(marketValM);

  const candidates: Array<{ clubId: string; minOvr: number; minRep: number }> = [
    { clubId: 'valencia', minOvr: 75, minRep: 20 },
    { clubId: 'sevilla', minOvr: 77, minRep: 25 },
    { clubId: 'dortmund', minOvr: 79, minRep: 35 },
    { clubId: 'ac_milan', minOvr: 80, minRep: 40 },
    { clubId: 'atletico_madrid', minOvr: 81, minRep: 42 },
    { clubId: 'chelsea', minOvr: 81, minRep: 44 },
    { clubId: 'arsenal', minOvr: 83, minRep: 50 },
    { clubId: 'inter', minOvr: 83, minRep: 52 },
    { clubId: 'fc_barcelona', minOvr: 84, minRep: 55 },
    { clubId: 'liverpool', minOvr: 85, minRep: 58 },
    { clubId: 'bayern', minOvr: 85, minRep: 60 },
    { clubId: 'psg', minOvr: 85, minRep: 62 },
    { clubId: 'man_city', minOvr: 86, minRep: 68 },
    { clubId: 'real_madrid', minOvr: 86, minRep: 68 },
  ];

  for (const cand of candidates) {
    if (cand.clubId === currentClubId) continue;
    const club = CAREER_CLUBS[cand.clubId];
    if (!club) continue;

    const ovrGap = liveOvr - cand.minOvr;
    const repGap = reputation - cand.minRep;
    const isTarget = cand.clubId === targetClubId;

    // Loan offers appear when slightly below permanent threshold (-4..-1 OVR)
    if (ovrGap >= -4 && ovrGap < 0 && repGap >= -12) {
      offers.push({
        id: `loan_${club.id}`,
        clubId: club.id,
        clubName: club.name,
        short: club.short,
        leagueName: club.leagueName,
        offerType: 'LOAN',
        interest: isTarget ? 'High' : 'Medium',
        weeklyWage: Math.round(fairWage * 1.1),
        signingBonus: Math.round(fairWage * 1.5),
        releaseClauseM: null,
        contractYears: 1,
        role: 'Rotation',
        minOvr: cand.minOvr,
        acceptanceScore: 76,
        note: `${club.name} wants a 1-season loan deal to accelerate your top-flight minutes.`,
      });
    } else if (ovrGap >= 0 && repGap >= -8) {
      const interest: ClubInterestLevel =
        ovrGap >= 3 && form >= 65 ? 'Urgent' : ovrGap >= 2 || isTarget ? 'High' : 'Medium';
      const role: SquadRole =
        ovrGap >= 3 ? 'Crucial' : ovrGap >= 1 ? 'Important' : 'Rotation';
      const mult = interest === 'Urgent' ? 1.25 : interest === 'High' ? 1.15 : 1.05;
      offers.push({
        id: `trf_${club.id}`,
        clubId: club.id,
        clubName: club.name,
        short: club.short,
        leagueName: club.leagueName,
        offerType: 'TRANSFER',
        interest,
        weeklyWage: Math.round((Math.max(fairWage, club.weeklyWage * 0.55) * mult) / 500) * 500,
        signingBonus: Math.round(fairWage * (interest === 'Urgent' ? 6 : 3.5)),
        releaseClauseM: Math.round(marketValM * 1.8 * 10) / 10,
        contractYears: interest === 'Urgent' ? 5 : 4,
        role,
        minOvr: cand.minOvr,
        acceptanceScore: interest === 'Urgent' ? 88 : interest === 'High' ? 78 : 66,
        note: `${club.name} Sporting Director tabled a formal ${role} contract bid via TransferRoom.`,
      });
    }
  }

  // Sort target club and urgent bids first
  offers.sort((a, b) => {
    const aT = a.clubId === targetClubId ? 100 : 0;
    const bT = b.clubId === targetClubId ? 100 : 0;
    return bT + b.acceptanceScore - (aT + a.acceptanceScore);
  });

  return offers.slice(0, 6);
}

export function computeTargetClubReadiness(state: CareerState): {
  targetClub: CareerClub;
  ovrPct: number;
  repPct: number;
  objPct: number;
  overallPct: number;
  requiredOvr: number;
  requiredRep: number;
} {
  const targetClub = CAREER_CLUBS[state.agent.targetClubId] || CAREER_CLUBS.fc_barcelona;
  const requiredOvr = Math.max(76, targetClub.baseOvr - 2);
  const requiredRep = Math.min(85, Math.max(38, targetClub.tierLevel * 10));
  const ratings = computeLiveRatings(state);
  const ovrPct = Math.min(100, Math.round((ratings.liveOvr / requiredOvr) * 100));
  const repPct = Math.min(100, Math.round((state.reputation / requiredRep) * 100));

  const objProgress = state.agent.seasonalObjectives.map((o) =>
    Math.min(1, o.current / Math.max(1, o.target)),
  );
  const objPct =
    objProgress.length > 0
      ? Math.round((objProgress.reduce((a, b) => a + b, 0) / objProgress.length) * 100)
      : 50;

  const overallPct = Math.min(100, Math.round(ovrPct * 0.45 + repPct * 0.3 + objPct * 0.25));
  return {
    targetClub,
    ovrPct,
    repPct,
    objPct,
    overallPct,
    requiredOvr,
    requiredRep,
  };
}

function rollMatchObjective(seed: number, isRivalMatch: boolean, rivalName: string): MatchObjective {
  if (isRivalMatch) {
    return {
      id: `obj_rival_${seed}`,
      title: `Win the H2H duel & outperform ${rivalName}`,
      kind: 'rating_80',
      rewardTrust: 9,
      rewardReputation: 8,
      rewardSkillPoints: 2,
    };
  }
  const pool: Array<Omit<MatchObjective, 'id'>> = [
    {
      title: 'Score 1+ goal to boost transfer stock',
      kind: 'score_1',
      rewardTrust: 6,
      rewardReputation: 4,
      rewardSkillPoints: 1,
    },
    {
      title: 'Provide 1+ assist to unlock midfield runs',
      kind: 'assist_1',
      rewardTrust: 6,
      rewardReputation: 4,
      rewardSkillPoints: 1,
    },
    {
      title: 'Deliver an 8.0+ Match Rating',
      kind: 'rating_80',
      rewardTrust: 7,
      rewardReputation: 5,
      rewardSkillPoints: 2,
    },
    {
      title: 'Win by 2+ goals for clean dressing-room dominance',
      kind: 'win_margin_2',
      rewardTrust: 7,
      rewardReputation: 5,
      rewardSkillPoints: 2,
    },
    {
      title: 'Bag a match-winning brace (2+ goals)',
      kind: 'score_2',
      rewardTrust: 9,
      rewardReputation: 7,
      rewardSkillPoints: 2,
    },
  ];
  const pick = pool[Math.abs(seed) % pool.length];
  return { id: `obj_${seed}_${pick.kind}`, ...pick };
}

function rollCareerDilemma(
  playerName: string,
  clubName: string,
  rival: RivalryState,
  seed: number,
): CareerDilemma {
  const pool: Array<Omit<CareerDilemma, 'id'>> = [
    {
      category: 'Rivalry',
      title: `${rival.rivalName} Fires Pre-Match Shot in Press`,
      prompt: `${rival.rivalName} told reporters that ${clubName} builds hype faster than real silverware. How does ${playerName} respond?`,
      optionA: {
        label: 'Back Yourself Publicly',
        consequenceHint: '+6 Reputation, +14 Rivalry Heat, -3 Trust',
        effects: { reputationDelta: 6, rivalryHeatDelta: 14, trustDelta: -3, moraleDelta: 4 },
      },
      optionB: {
        label: 'Stay Locked On The Pitch',
        consequenceHint: '+6 Manager Trust, +6 Sharpness, +4 Rivalry Heat',
        effects: { trustDelta: 6, sharpnessDelta: 6, rivalryHeatDelta: 4 },
      },
    },
    {
      category: 'Physio',
      title: 'Sports Science Load Warning',
      prompt: `Club physios flagged mild hamstring tightness after double-sprint sessions ahead of matchday.`,
      optionA: {
        label: 'Complete Cryo & Light Recovery',
        consequenceHint: '+18 Match Fitness, +5 Morale, -4 Sharpness',
        effects: { fitnessDelta: 18, moraleDelta: 5, sharpnessDelta: -4 },
      },
      optionB: {
        label: 'Push Full Tactical Intensity',
        consequenceHint: '+12 Sharpness, +4 Manager Trust, -10 Match Fitness',
        effects: { sharpnessDelta: 12, trustDelta: 4, fitnessDelta: -10 },
      },
    },
    {
      category: 'Tactics',
      title: 'Manager Asks For Compact Press',
      prompt: `The head coach wants ${playerName} dropping deeper on transitions instead of staying high in the pockets.`,
      optionA: {
        label: 'Commit To Pressing Duties',
        consequenceHint: '+8 Manager Trust, +2 PAS, -6 Match Fitness',
        effects: { trustDelta: 8, statBoost: { passing: 2 }, fitnessDelta: -6 },
      },
      optionB: {
        label: 'Request Free-Roam Attacking License',
        consequenceHint: '+6 Morale, +2 DRI, -4 Manager Trust',
        effects: { moraleDelta: 6, statBoost: { dribbling: 2 }, trustDelta: -4 },
      },
    },
    {
      category: 'Agent',
      title: 'TransferRoom Leak Circulation',
      prompt: `Your agent asks whether to brief ${rival.rivalClubName}'s European rivals on your contract availability.`,
      optionA: {
        label: 'Float Availability Quietly',
        consequenceHint: '+5 Reputation, +5 Morale, -5 Manager Trust',
        effects: { reputationDelta: 5, moraleDelta: 5, trustDelta: -5 },
      },
      optionB: {
        label: `Publicly Pledge Focus To ${clubName}`,
        consequenceHint: '+7 Manager Trust, +1 Skill Point',
        effects: { trustDelta: 7, skillPointsDelta: 1 },
      },
    },
  ];
  const pick = pool[Math.abs(seed) % pool.length];
  return { id: `dil_${seed}_${Date.now()}`, ...pick };
}

function buildSeasonalObjectives(tierLevel: number, season: number): AgentSeasonalObjective[] {
  const mult = Math.max(1, tierLevel - 2);
  return [
    {
      id: `seas_goals_${season}`,
      title: `Score ${5 + Math.min(4, mult)} Season Goals`,
      metric: 'goals',
      current: 0,
      target: 5 + Math.min(4, mult),
      bonusCash: 35000 * mult,
      reputationBoost: 6,
    },
    {
      id: `seas_rating_${season}`,
      title: 'Hold 7.6+ Avg Match Rating',
      metric: 'avgRating',
      current: 7.5,
      target: 7.6,
      bonusCash: 25000 * mult,
      reputationBoost: 5,
    },
    {
      id: `seas_wins_${season}`,
      title: 'Secure 4+ League Wins',
      metric: 'wins',
      current: 0,
      target: 4,
      bonusCash: 40000 * mult,
      reputationBoost: 7,
    },
  ];
}

export function createInitialCareerState(): CareerState {
  const cal = getCaliforniaDateInfo();
  const initialClubId = 'barca_atletic';
  const club = CAREER_CLUBS[initialClubId];
  const stats: PlayerProfile['stats'] = {
    pace: 79,
    shooting: 77,
    passing: 78,
    dribbling: 81,
    curve: 76,
    physical: 72,
  };
  const standings = buildInitialStandings(initialClubId);
  const rivalry = pickRivalForClub(initialClubId, standings);
  const baseOvr = computePositionWeightedOvr(stats, 'CAM');
  const marketVal = computeMarketValueM(baseOvr, 18, 44, 66);

  return {
    created: false,
    player: {
      id: 'career_you',
      name: 'Leo Silva',
      shirtName: 'SILVA',
      number: 10,
      position: 'CAM',
      nationality: 'Spain',
      skinHex: '#e6b89c',
      headVariant: 'head_youth_1',
      hairVariant: 'embedded',
      hairHex: '#1b1411',
      eyeHex: '#3b2416',
      hasBeard: false,
      facePhotoId: 'yamal',
      celebration: 'sky_point',
      ovr: baseOvr,
      skillMoves: 4,
      weakFoot: 4,
      preferredFoot: 'Right',
      heightLabel: `5'11"/172 LBS`,
      stats,
    },
    currentClubId: initialClubId,
    age: 18,
    calendarDaysElapsed: 0,
    lastCalendarDateKey: cal.dateKey,
    bankBalance: 85000,
    weeklyWage: computeWeeklyWageFromValue(marketVal),
    matchday: 1,
    season: 1,
    seasonMatchday: 1,
    seasonGoals: 0,
    seasonAssists: 0,
    seasonWins: 0,
    trophies: 0,
    goldenBoots: 0,
    playmakerAwards: 0,
    skillPoints: 3,
    form: 66,
    morale: 74,
    matchFitness: 92,
    sharpness: 76,
    reputation: 44,
    managerTrust: 68,
    fans: 18500,
    injury: {
      status: 'FIT',
      type: null,
      matchesRemaining: 0,
      reinjuryVulnerabilityMatches: 0,
      lastCalculatedRiskPct: 4,
    },
    growthTree: createInitialGrowthTree(),
    rivalry,
    agent: {
      name: 'Jorge Mendes',
      agency: 'Polaris Sports Management',
      commissionPct: 6,
      targetClubId: 'fc_barcelona',
      contractUntilYear: 2029,
      releaseClauseM: 28.5,
      squadRole: 'Important',
      seasonalObjectives: buildSeasonalObjectives(club.tierLevel, 1),
    },
    currentObjective: rollMatchObjective(1, false, rivalry.rivalName),
    activeDrillBoost: null,
    pendingDilemma: rollCareerDilemma('Leo Silva', club.name, rivalry, 1),
    nextOpponentClubId: pickNextOpponent(initialClubId, standings, 1),
    standings,
    transferOffers: buildTransferOffers(18, baseOvr, 44, 66, initialClubId, 'fc_barcelona'),
    socialFeed: [
      {
        id: 'soc_init_1',
        author: 'TransferRoom',
        handle: '@TransferRoomLive',
        verified: true,
        category: 'Transfer',
        timeLabel: '2h ago',
        body: `Scouts from FC Barcelona & La Liga clubs are closely monitoring ${club.name}'s #10 prospect ahead of Season 1.`,
        likes: 1840,
      },
      {
        id: 'soc_init_2',
        author: 'OptaPro Analytics',
        handle: '@OptaPro',
        verified: true,
        category: 'Pundit',
        timeLabel: '5h ago',
        body: `${rivalry.rivalName} vs your #10: Early metrics show a fierce creative duel brewing across the league table.`,
        likes: 942,
      },
    ],
    difficultySetting: 'pro',
    matchDurationSec: 180,
    stats: {
      matchesPlayed: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      wins: 0,
      motmCount: 0,
      lastMatchRating: 7.4,
      avgMatchRating: 7.4,
    },
  };
}

export function loadCareerState(): CareerState {
  try {
    const rawV2 = window.localStorage.getItem(CAREER_STORAGE_KEY);
    const fb = createInitialCareerState();
    if (!rawV2) {
      // Check legacy v1 save strictly to preserve user's created Pro identity & appearance
      const rawV1 = window.localStorage.getItem(LEGACY_CAREER_STORAGE_KEY);
      if (rawV1) {
        const legacy = JSON.parse(rawV1) as { created?: boolean; player?: Partial<CareerPlayerConfig> };
        if (legacy?.created && legacy.player) {
          const migratedStats = { ...fb.player.stats };
          const migrated: CareerState = {
            ...fb,
            created: true,
            player: {
              ...fb.player,
              name: legacy.player.name || fb.player.name,
              shirtName: legacy.player.shirtName || fb.player.shirtName,
              number: legacy.player.number || fb.player.number,
              position: legacy.player.position || fb.player.position,
              nationality: legacy.player.nationality || fb.player.nationality,
              skinHex: legacy.player.skinHex || fb.player.skinHex,
              headVariant: legacy.player.headVariant || fb.player.headVariant,
              hairVariant: 'embedded',
              hairHex: legacy.player.hairHex || fb.player.hairHex,
              eyeHex: legacy.player.eyeHex || fb.player.eyeHex,
              hasBeard: Boolean(legacy.player.hasBeard),
              facePhotoId: legacy.player.facePhotoId || fb.player.facePhotoId,
              celebration: legacy.player.celebration || fb.player.celebration,
              stats: migratedStats,
              ovr: computePositionWeightedOvr(migratedStats, legacy.player.position || fb.player.position),
            },
          };
          saveCareerState(migrated);
          return migrated;
        }
      }
      return fb;
    }

    const parsed = JSON.parse(rawV2) as Partial<CareerState>;
    const clubId =
      parsed.currentClubId && CAREER_CLUBS[parsed.currentClubId]
        ? parsed.currentClubId
        : fb.currentClubId;
    const merged: CareerState = {
      ...fb,
      ...parsed,
      currentClubId: clubId,
      player: {
        ...fb.player,
        ...(parsed.player || {}),
        stats: { ...fb.player.stats, ...(parsed.player?.stats || {}) },
      },
      injury: { ...fb.injury, ...(parsed.injury || {}) },
      rivalry: { ...fb.rivalry, ...(parsed.rivalry || {}) },
      agent: {
        ...fb.agent,
        ...(parsed.agent || {}),
        seasonalObjectives:
          Array.isArray(parsed.agent?.seasonalObjectives) && parsed.agent!.seasonalObjectives.length > 0
            ? parsed.agent!.seasonalObjectives
            : fb.agent.seasonalObjectives,
      },
      growthTree:
        Array.isArray(parsed.growthTree) && parsed.growthTree.length > 0
          ? parsed.growthTree
          : fb.growthTree,
      standings:
        Array.isArray(parsed.standings) && parsed.standings.length > 0
          ? parsed.standings
          : buildInitialStandings(clubId),
      transferOffers: Array.isArray(parsed.transferOffers) ? parsed.transferOffers : fb.transferOffers,
      socialFeed: Array.isArray(parsed.socialFeed) && parsed.socialFeed.length > 0 ? parsed.socialFeed : fb.socialFeed,
      stats: { ...fb.stats, ...(parsed.stats || {}) },
    };
    return syncCareerCalendar(merged);
  } catch {
    return createInitialCareerState();
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetCareerState(): CareerState {
  const fresh = createInitialCareerState();
  saveCareerState(fresh);
  return fresh;
}

function parseDateKeyEpochDay(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function syncCareerCalendar(state: CareerState): CareerState {
  const cal = getCaliforniaDateInfo();
  if (!state.lastCalendarDateKey || state.lastCalendarDateKey === cal.dateKey) {
    return state;
  }
  const prevEpoch = parseDateKeyEpochDay(state.lastCalendarDateKey);
  const nowEpoch = parseDateKeyEpochDay(cal.dateKey);
  const deltaDays = Math.max(0, nowEpoch - prevEpoch);
  if (deltaDays <= 0) {
    return { ...state, lastCalendarDateKey: cal.dateKey };
  }

  const nextDays = state.calendarDaysElapsed + deltaDays;
  const calAge = 18 + Math.floor(nextDays / CAREER_DAYS_PER_YEAR);
  const nextAge = Math.max(state.age, calAge);
  const nextFitness = Math.min(100, state.matchFitness + deltaDays * 15);
  const ratings = computeLiveRatings({ ...state, age: nextAge, matchFitness: nextFitness });

  const updated: CareerState = {
    ...state,
    age: nextAge,
    calendarDaysElapsed: nextDays,
    lastCalendarDateKey: cal.dateKey,
    matchFitness: nextFitness,
    transferOffers: buildTransferOffers(
      nextAge,
      ratings.liveOvr,
      state.reputation,
      state.form,
      state.currentClubId,
      state.agent.targetClubId,
    ),
  };
  saveCareerState(updated);
  return updated;
}

export function createCareerFromWizard(
  state: CareerState,
  config: Omit<CareerPlayerConfig, 'id' | 'ovr' | 'stats' | 'skillMoves' | 'weakFoot' | 'preferredFoot' | 'heightLabel'>,
): CareerState {
  const posTemplates: Record<CareerPosition, PlayerProfile['stats']> = {
    ST: { pace: 81, shooting: 83, passing: 72, dribbling: 79, curve: 75, physical: 77 },
    RW: { pace: 84, shooting: 77, passing: 77, dribbling: 83, curve: 79, physical: 70 },
    LW: { pace: 84, shooting: 78, passing: 76, dribbling: 83, curve: 78, physical: 71 },
    CAM: { pace: 78, shooting: 77, passing: 82, dribbling: 83, curve: 80, physical: 71 },
    CM: { pace: 76, shooting: 74, passing: 83, dribbling: 80, curve: 77, physical: 78 },
    CB: { pace: 77, shooting: 64, passing: 76, dribbling: 73, curve: 66, physical: 84 },
    GK: { pace: 74, shooting: 60, passing: 77, dribbling: 71, curve: 65, physical: 83 },
  };
  const stats = posTemplates[config.position] || posTemplates.CAM;
  const baseOvr = computePositionWeightedOvr(stats, config.position);
  const fresh = createInitialCareerState();
  const club = CAREER_CLUBS[fresh.currentClubId];

  const next: CareerState = {
    ...fresh,
    created: true,
    player: {
      ...fresh.player,
      ...config,
      id: 'career_you',
      shirtName: (config.shirtName || config.name).toUpperCase().slice(0, 14),
      stats,
      ovr: baseOvr,
    },
    pendingDilemma: rollCareerDilemma(config.name, club.name, fresh.rivalry, 1),
    transferOffers: buildTransferOffers(18, baseOvr, fresh.reputation, fresh.form, fresh.currentClubId, fresh.agent.targetClubId),
    socialFeed: [
      {
        id: `debut_${Date.now()}`,
        author: 'TransferRoom',
        handle: '@TransferRoomLive',
        verified: true,
        category: 'Transfer',
        timeLabel: 'Just now',
        body: `BREAKING: ${config.name} (#${config.number}, ${config.position}) signs pro breakthrough deal at ${club.name} — rated ${baseOvr} OVR out of the gate.`,
        likes: 2450,
      },
      ...fresh.socialFeed,
    ],
  };
  saveCareerState(next);
  return next;
}

export function updateCareerAppearance(
  state: CareerState,
  config: Omit<CareerPlayerConfig, 'id' | 'ovr' | 'stats' | 'skillMoves' | 'weakFoot' | 'preferredFoot' | 'heightLabel'>,
): CareerState {
  const nextOvr = computePositionWeightedOvr(state.player.stats, config.position);
  const next: CareerState = {
    ...state,
    player: {
      ...state.player,
      ...config,
      shirtName: (config.shirtName || config.name).toUpperCase().slice(0, 14),
      ovr: nextOvr,
    },
  };
  saveCareerState(next);
  return next;
}

export function unlockGrowthNode(
  state: CareerState,
  nodeId: string,
): { nextState: CareerState; summary: string } | null {
  const node = state.growthTree.find((n) => n.id === nodeId);
  if (!node || node.unlocked || state.skillPoints < node.costSp) return null;

  // Enforce tier progression inside branch (tier 2 requires tier 1, etc.)
  if (node.tier > 1) {
    const prevNode = state.growthTree.find((n) => n.branch === node.branch && n.tier === node.tier - 1);
    if (prevNode && !prevNode.unlocked) return null;
  }

  const nextStats = { ...state.player.stats };
  (Object.keys(node.statBoosts) as Array<keyof PlayerProfile['stats']>).forEach((k) => {
    const add = node.statBoosts[k] || 0;
    nextStats[k] = Math.min(99, nextStats[k] + add);
  });

  const nextOvr = computePositionWeightedOvr(nextStats, state.player.position);
  const nextTree = state.growthTree.map((n) => (n.id === nodeId ? { ...n, unlocked: true } : n));
  const nextSkillMoves = Math.min(5, state.player.skillMoves + (node.skillMoveBonus || 0));
  const nextWeakFoot = Math.min(5, state.player.weakFoot + (node.weakFootBonus || 0));

  const draft: CareerState = {
    ...state,
    skillPoints: state.skillPoints - node.costSp,
    growthTree: nextTree,
    player: {
      ...state.player,
      stats: nextStats,
      ovr: nextOvr,
      skillMoves: nextSkillMoves,
      weakFoot: nextWeakFoot,
    },
  };
  const live = computeLiveRatings(draft);
  const nextState: CareerState = {
    ...draft,
    injury: {
      ...draft.injury,
      lastCalculatedRiskPct: live.injuryRiskPct,
    },
    transferOffers: buildTransferOffers(
      draft.age,
      live.liveOvr,
      draft.reputation,
      draft.form,
      draft.currentClubId,
      draft.agent.targetClubId,
    ),
  };
  saveCareerState(nextState);
  return { nextState, summary: `Unlocked ${node.title} (${node.branch} Tier ${node.tier})` };
}

export function runCareerTrainingDrill(
  state: CareerState,
  drillId: string,
): { nextState: CareerState; summary: string; injuredNotice?: string } | null {
  const drill = TRAINING_DRILLS.find((d) => d.id === drillId);
  if (!drill) return null;

  if (drill.category !== 'Physio' && state.matchFitness < 22) {
    return null;
  }

  // Physio recovery drill heals fitness & reduces injury countdown
  if (drill.category === 'Physio') {
    const nextFitness = Math.min(100, state.matchFitness + drill.fitnessDelta);
    const nextSharpness = Math.max(25, state.sharpness + drill.sharpnessGain);
    const clearedKnock = state.injury.status === 'KNOCK_DOUBTFUL';
    const nextInjury: InjuryState = clearedKnock
      ? {
          status: 'FIT',
          type: null,
          matchesRemaining: 0,
          reinjuryVulnerabilityMatches: 2,
          lastCalculatedRiskPct: 0,
        }
      : state.injury.status === 'INJURED'
      ? {
          ...state.injury,
          matchesRemaining: Math.max(0, state.injury.matchesRemaining - 1),
          status: state.injury.matchesRemaining - 1 <= 0 ? 'FIT' : 'INJURED',
          type: state.injury.matchesRemaining - 1 <= 0 ? null : state.injury.type,
          reinjuryVulnerabilityMatches: state.injury.matchesRemaining - 1 <= 0 ? 3 : 0,
        }
      : state.injury;

    const draft: CareerState = {
      ...state,
      matchFitness: nextFitness,
      sharpness: nextSharpness,
      injury: nextInjury,
      morale: Math.min(99, state.morale + 3),
    };
    const live = computeLiveRatings(draft);
    draft.injury.lastCalculatedRiskPct = live.injuryRiskPct;
    saveCareerState(draft);
    return {
      nextState: draft,
      summary: clearedKnock
        ? `Physio cleared your knock! Match Fitness ${nextFitness}%`
        : `Recovery complete: Match Fitness ${nextFitness}%`,
    };
  }

  if (state.injury.status === 'INJURED') {
    return null;
  }

  const prevStats = state.player.stats;
  const nextStats: PlayerProfile['stats'] = {
    ...prevStats,
    [drill.focus]: Math.min(99, prevStats[drill.focus] + 1),
  };
  const nextOvr = computePositionWeightedOvr(nextStats, state.player.position);
  const nextFitness = Math.max(10, state.matchFitness + drill.fitnessDelta);
  const nextSharpness = Math.min(100, state.sharpness + drill.sharpnessGain);

  // Overtraining injury risk check
  const riskPct = computeInjuryRiskPct(nextFitness, state.injury, state.growthTree);
  let nextInjury = state.injury;
  let injuredNotice: string | undefined;
  if (Math.random() * 100 < riskPct * 0.55) {
    nextInjury = {
      status: 'KNOCK_DOUBTFUL',
      type: 'Adductor Tightness',
      matchesRemaining: 1,
      reinjuryVulnerabilityMatches: 2,
      lastCalculatedRiskPct: riskPct,
    };
    injuredNotice = 'Overtraining Alert: Picked up mild Adductor Tightness.';
  }

  const draft: CareerState = {
    ...state,
    matchFitness: nextFitness,
    sharpness: nextSharpness,
    managerTrust: Math.min(100, state.managerTrust + 2),
    injury: nextInjury,
    activeDrillBoost: {
      label: `${drill.title} (+2 ${drill.focus.toUpperCase()}, +1 ${drill.secondaryFocus.toUpperCase()})`,
      statBoost: {
        [drill.focus]: 2,
        [drill.secondaryFocus]: 1,
      },
    },
    player: {
      ...state.player,
      stats: nextStats,
      ovr: nextOvr,
    },
  };
  const live = computeLiveRatings(draft);
  draft.injury.lastCalculatedRiskPct = live.injuryRiskPct;
  draft.transferOffers = buildTransferOffers(
    draft.age,
    live.liveOvr,
    draft.reputation,
    draft.form,
    draft.currentClubId,
    draft.agent.targetClubId,
  );
  saveCareerState(draft);
  return {
    nextState: draft,
    summary: `+1 Permanent ${drill.focus.toUpperCase()} · Sharpness ${nextSharpness}% · Match boost active`,
    injuredNotice,
  };
}

export function resolveCareerDilemma(
  state: CareerState,
  choice: 'A' | 'B',
): { nextState: CareerState; summary: string } | null {
  if (!state.pendingDilemma) return null;
  const dil = state.pendingDilemma;
  const picked = choice === 'A' ? dil.optionA : dil.optionB;
  const fx = picked.effects;

  const nextStats = { ...state.player.stats };
  if (fx.statBoost) {
    (Object.keys(fx.statBoost) as Array<keyof PlayerProfile['stats']>).forEach((k) => {
      nextStats[k] = Math.min(99, nextStats[k] + (fx.statBoost?.[k] || 0));
    });
  }
  const nextOvr = computePositionWeightedOvr(nextStats, state.player.position);

  const nextFitness = Math.min(100, Math.max(12, state.matchFitness + (fx.fitnessDelta || 0)));
  let nextInjury = state.injury;
  if (fx.fitnessDelta && fx.fitnessDelta > 12 && state.injury.status === 'KNOCK_DOUBTFUL') {
    nextInjury = {
      status: 'FIT',
      type: null,
      matchesRemaining: 0,
      reinjuryVulnerabilityMatches: 2,
      lastCalculatedRiskPct: 0,
    };
  }

  const nextRep = Math.min(100, Math.max(10, state.reputation + (fx.reputationDelta || 0)));
  const nextTrust = Math.min(100, Math.max(10, state.managerTrust + (fx.trustDelta || 0)));
  const nextMorale = Math.min(99, Math.max(15, state.morale + (fx.moraleDelta || 0)));
  const nextSharpness = Math.min(100, Math.max(20, state.sharpness + (fx.sharpnessDelta || 0)));

  const draft: CareerState = {
    ...state,
    bankBalance: Math.max(0, state.bankBalance + (fx.cashDelta || 0)),
    skillPoints: state.skillPoints + (fx.skillPointsDelta || 0),
    matchFitness: nextFitness,
    sharpness: nextSharpness,
    managerTrust: nextTrust,
    reputation: nextRep,
    morale: nextMorale,
    injury: nextInjury,
    rivalry: {
      ...state.rivalry,
      heat: Math.min(100, Math.max(10, state.rivalry.heat + (fx.rivalryHeatDelta || 0))),
    },
    pendingDilemma: null,
    player: {
      ...state.player,
      stats: nextStats,
      ovr: nextOvr,
    },
    socialFeed: [
      {
        id: `soc_dil_${Date.now()}`,
        author: dil.category === 'Rivalry' ? 'Marca Directo' : 'Club Insider',
        handle: dil.category === 'Rivalry' ? '@MarcaDirecto' : '@DressRoomWire',
        verified: true,
        category: dil.category === 'Rivalry' ? 'Rivalry' : 'Pundit',
        timeLabel: 'Just now',
        body: `${state.player.name} chose "${picked.label}" — ${picked.consequenceHint}.`,
        likes: 640 + Math.round(nextRep * 24),
      },
      ...state.socialFeed.slice(0, 14),
    ],
  };
  const live = computeLiveRatings(draft);
  draft.injury.lastCalculatedRiskPct = live.injuryRiskPct;
  draft.transferOffers = buildTransferOffers(
    draft.age,
    live.liveOvr,
    draft.reputation,
    draft.form,
    draft.currentClubId,
    draft.agent.targetClubId,
  );
  saveCareerState(draft);
  return { nextState: draft, summary: `${picked.label}: ${picked.consequenceHint}` };
}

export function setTargetTransferClub(state: CareerState, targetClubId: string): CareerState {
  if (!CAREER_CLUBS[targetClubId]) return state;
  const live = computeLiveRatings(state);
  const nextState: CareerState = {
    ...state,
    agent: {
      ...state.agent,
      targetClubId,
    },
    transferOffers: buildTransferOffers(
      state.age,
      live.liveOvr,
      state.reputation,
      state.form,
      state.currentClubId,
      targetClubId,
    ),
  };
  saveCareerState(nextState);
  return nextState;
}

export function negotiateTransferOffer(
  state: CareerState,
  offerId: string,
  proposedWage: number,
  proposedRole: SquadRole,
  requestedClauseM: number | null,
): { accepted: boolean; nextState: CareerState; message: string } {
  const offer = state.transferOffers.find((o) => o.id === offerId);
  if (!offer) {
    return { accepted: false, nextState: state, message: 'Offer expired.' };
  }
  const targetClub = CAREER_CLUBS[offer.clubId];
  if (!targetClub) {
    return { accepted: false, nextState: state, message: 'Club unavailable.' };
  }

  // Negotiation formula: acceptance probability vs club interest, wage ask ratio, role ambition
  const wageRatio = proposedWage / Math.max(1000, offer.weeklyWage);
  const rolePenalty =
    proposedRole === 'Crucial' && offer.role !== 'Crucial'
      ? 14
      : proposedRole === 'Important' && offer.role === 'Rotation'
      ? 8
      : 0;
  const score = offer.acceptanceScore - Math.max(0, (wageRatio - 1) * 95) - rolePenalty;

  if (score < 42) {
    // Talks collapsed
    const cooled: CareerState = {
      ...state,
      morale: Math.max(20, state.morale - 4),
      transferOffers: state.transferOffers.filter((o) => o.id !== offerId),
      socialFeed: [
        {
          id: `soc_neg_fail_${Date.now()}`,
          author: 'TransferRoom',
          handle: '@TransferRoomLive',
          verified: true,
          category: 'Transfer',
          timeLabel: 'Just now',
          body: `TALKS COLLAPSED: ${targetClub.name} walked away after ${state.player.name}'s camp demanded $${(proposedWage / 1000).toFixed(1)}K/wk.`,
          likes: 1120,
        },
        ...state.socialFeed.slice(0, 14),
      ],
    };
    saveCareerState(cooled);
    return {
      accepted: false,
      nextState: cooled,
      message: `${targetClub.name} walked away from the table over wage/role demands.`,
    };
  }

  const netBonus = Math.round(offer.signingBonus * (1 - state.agent.commissionPct / 100));
  const nextStandings = buildInitialStandings(targetClub.id);
  const nextRivalry = pickRivalForClub(targetClub.id, nextStandings);

  const nextState: CareerState = {
    ...state,
    currentClubId: targetClub.id,
    weeklyWage: proposedWage,
    bankBalance: state.bankBalance + netBonus,
    matchday: 1,
    seasonMatchday: 1,
    seasonGoals: 0,
    seasonAssists: 0,
    seasonWins: 0,
    managerTrust: Math.max(70, proposedRole === 'Crucial' ? 80 : 72),
    morale: Math.min(99, state.morale + 14),
    reputation: Math.min(100, state.reputation + (offer.offerType === 'TRANSFER' ? 6 : 2)),
    standings: nextStandings,
    nextOpponentClubId: pickNextOpponent(targetClub.id, nextStandings, 1),
    rivalry: nextRivalry,
    currentObjective: rollMatchObjective(state.season * 17 + 1, false, nextRivalry.rivalName),
    pendingDilemma: rollCareerDilemma(state.player.name, targetClub.name, nextRivalry, state.season * 9),
    agent: {
      ...state.agent,
      squadRole: proposedRole,
      contractUntilYear: 2026 + offer.contractYears,
      releaseClauseM: requestedClauseM,
      seasonalObjectives: buildSeasonalObjectives(targetClub.tierLevel, state.season),
    },
    transferOffers: [],
    socialFeed: [
      {
        id: `soc_signed_${Date.now()}`,
        author: 'TransferRoom',
        handle: '@TransferRoomLive',
        verified: true,
        category: 'Transfer',
        timeLabel: 'Just now',
        body: `HERE WE GO! ${state.player.name} joins ${targetClub.name} on a ${offer.offerType.toLowerCase()} deal ($${(proposedWage / 1000).toFixed(1)}K/wk · ${proposedRole}).`,
        likes: 18400 + Math.round(state.reputation * 350),
      },
      ...state.socialFeed.slice(0, 14),
    ],
  };
  saveCareerState(nextState);
  return {
    accepted: true,
    nextState,
    message: `Official ${offer.offerType === 'LOAN' ? 'Loan' : 'Transfer'} completed to ${targetClub.name}!`,
  };
}

export function recordCareerMatchResult(
  state: CareerState,
  result: {
    won: boolean;
    draw: boolean;
    homeScore: number;
    awayScore: number;
    opponentClubId: string;
    playerGoals: number;
    playerAssists: number;
  },
): CareerState {
  const club = CAREER_CLUBS[state.currentClubId] || CAREER_CLUBS.barca_atletic;
  const opp = CAREER_CLUBS[result.opponentClubId] || CAREER_CLUBS.real_madrid;

  // 1. Match Rating formula (5.0 .. 10.0)
  const rawRating =
    6.3 +
    result.playerGoals * 0.95 +
    result.playerAssists * 0.65 +
    (result.won ? 0.65 : result.draw ? 0.15 : -0.35) +
    (state.sharpness >= 75 ? 0.25 : 0) -
    (state.matchFitness < 45 ? 0.35 : 0);
  const matchRating = Math.min(10.0, Math.max(5.0, Math.round(rawRating * 10) / 10));

  // 2. Evaluate Match Objective
  const obj = state.currentObjective;
  const objectiveCleared =
    (obj.kind === 'score_1' && result.playerGoals >= 1) ||
    (obj.kind === 'score_2' && result.playerGoals >= 2) ||
    (obj.kind === 'assist_1' && result.playerAssists >= 1) ||
    (obj.kind === 'win_margin_2' && result.homeScore - result.awayScore >= 2) ||
    (obj.kind === 'rating_80' && matchRating >= 8.0);

  // 3. Form EWMA & Morale update
  const ratingScore100 = Math.min(99, Math.max(15, ((matchRating - 5.5) / 4.2) * 100));
  const nextForm = Math.round(Math.min(99, Math.max(12, state.form * 0.62 + ratingScore100 * 0.38)));
  const moraleShift =
    (result.won ? 5 : result.draw ? 1 : -5) +
    (objectiveCleared ? 5 : 0) +
    (matchRating >= 8.5 ? 4 : matchRating < 6.3 ? -4 : 0);
  const nextMorale = Math.min(99, Math.max(15, state.morale + moraleShift));

  // 4. Manager Trust Formula
  const trustDelta = Math.round(
    (matchRating - 6.8) * 4.2 +
      (result.won ? 3 : result.draw ? 1 : -3) +
      (objectiveCleared ? obj.rewardTrust : -2),
  );
  const nextTrust = Math.min(100, Math.max(10, state.managerTrust + trustDelta));

  // 5. Rivalry H2H Duel Evaluation
  const isRivalFixture = result.opponentClubId === state.rivalry.rivalClubId;
  const rivalSimulatedRating =
    6.8 + (state.rivalry.rivalOvr - 80) * 0.08 + (Math.random() - 0.45) * 1.4;
  let nextRivalry = { ...state.rivalry };
  let rivalRepBonus = 0;
  if (isRivalFixture || matchRating >= 8.2 || matchRating < 6.4) {
    if (matchRating > rivalSimulatedRating) {
      nextRivalry.userDuelWins += 1;
      nextRivalry.heat = Math.min(100, nextRivalry.heat + (isRivalFixture ? 15 : 6));
      nextRivalry.lastDuelSummary = `Outplayed ${nextRivalry.rivalName} (${matchRating.toFixed(1)} vs ${rivalSimulatedRating.toFixed(1)})`;
      nextRivalry.activeHeadline = `${state.player.name} wins statistical duel over ${nextRivalry.rivalName} this matchweek.`;
      rivalRepBonus = isRivalFixture ? 5 : 2;
    } else if (isRivalFixture) {
      nextRivalry.rivalDuelWins += 1;
      nextRivalry.heat = Math.min(100, nextRivalry.heat + 12);
      nextRivalry.lastDuelSummary = `${nextRivalry.rivalName} edged duel (${rivalSimulatedRating.toFixed(1)} vs ${matchRating.toFixed(1)})`;
      nextRivalry.activeHeadline = `${nextRivalry.rivalName} claims bragging rights after outscoring ${state.player.name} on matchday.`;
      rivalRepBonus = -2;
    }
  }

  // 6. Reputation Formula
  const repDelta = Math.round(
    (matchRating >= 7.8 ? (matchRating - 7.3) * 3.0 : matchRating < 6.2 ? -2.0 : 0.6) +
      rivalRepBonus +
      (objectiveCleared ? obj.rewardReputation * 0.5 : 0),
  );
  const nextRep = Math.min(100, Math.max(10, state.reputation + repDelta));

  // 7. Match Fitness & Injury / Reinjury Risk State Machine
  const physMitigation = Math.max(0, (state.player.stats.physical - 70) * 0.18);
  const fitnessDrain = Math.round(Math.max(12, 22 - physMitigation));
  const postMatchFitness = Math.max(15, state.matchFitness - fitnessDrain + 10); // light post-match cooldown included
  const preRisk = computeInjuryRiskPct(postMatchFitness, state.injury, state.growthTree);

  let nextInjury: InjuryState = { ...state.injury };
  let injuredMsg: string | null = null;
  if (nextInjury.status === 'INJURED') {
    const rem = Math.max(0, nextInjury.matchesRemaining - 1);
    nextInjury = {
      status: rem <= 0 ? 'FIT' : 'INJURED',
      type: rem <= 0 ? null : nextInjury.type,
      matchesRemaining: rem,
      reinjuryVulnerabilityMatches: rem <= 0 ? 3 : 0,
      lastCalculatedRiskPct: preRisk,
    };
  } else if (nextInjury.status === 'KNOCK_DOUBTFUL') {
    if (Math.random() < 0.42) {
      nextInjury = {
        status: 'INJURED',
        type: 'Hamstring Strain',
        matchesRemaining: 2,
        reinjuryVulnerabilityMatches: 0,
        lastCalculatedRiskPct: preRisk,
      };
      injuredMsg = `${state.player.name} aggravated a knock into a 2-match Hamstring Strain.`;
    } else {
      nextInjury = {
        status: 'FIT',
        type: null,
        matchesRemaining: 0,
        reinjuryVulnerabilityMatches: 2,
        lastCalculatedRiskPct: preRisk,
      };
    }
  } else {
    if (nextInjury.reinjuryVulnerabilityMatches > 0) {
      nextInjury.reinjuryVulnerabilityMatches -= 1;
    }
    if (Math.random() * 100 < preRisk * 0.65) {
      const serious = postMatchFitness < 35;
      nextInjury = {
        status: serious ? 'INJURED' : 'KNOCK_DOUBTFUL',
        type: serious ? 'Calf Muscle Strain' : 'Ankle Knock',
        matchesRemaining: serious ? 2 : 1,
        reinjuryVulnerabilityMatches: 2,
        lastCalculatedRiskPct: preRisk,
      };
      injuredMsg = `${state.player.name} sustained a minor ${nextInjury.type} late in the match.`;
    }
  }

  // 8. Standings & Simulated Other League Fixtures
  const nextStandings = state.standings.map((row) => ({ ...row }));
  const homeRow = nextStandings.find((r) => r.clubId === state.currentClubId);
  const oppRow = nextStandings.find((r) => r.clubId === result.opponentClubId);
  if (homeRow) {
    homeRow.played += 1;
    homeRow.gf += result.homeScore;
    homeRow.ga += result.awayScore;
    if (result.won) {
      homeRow.won += 1;
      homeRow.points += 3;
    } else if (result.draw) {
      homeRow.drawn += 1;
      homeRow.points += 1;
    } else {
      homeRow.lost += 1;
    }
  }
  if (oppRow) {
    oppRow.played += 1;
    oppRow.gf += result.awayScore;
    oppRow.ga += result.homeScore;
    if (!result.won && !result.draw) {
      oppRow.won += 1;
      oppRow.points += 3;
    } else if (result.draw) {
      oppRow.drawn += 1;
      oppRow.points += 1;
    } else {
      oppRow.lost += 1;
    }
  }
  const others = nextStandings.filter(
    (r) => r.clubId !== state.currentClubId && r.clubId !== result.opponentClubId,
  );
  for (let i = 0; i + 1 < others.length; i += 2) {
    const a = others[i];
    const b = others[i + 1];
    const gA = Math.floor(Math.random() * 4);
    const gB = Math.floor(Math.random() * 3);
    a.played += 1;
    b.played += 1;
    a.gf += gA;
    a.ga += gB;
    b.gf += gB;
    b.ga += gA;
    if (gA > gB) {
      a.won += 1;
      a.points += 3;
      b.lost += 1;
    } else if (gB > gA) {
      b.won += 1;
      b.points += 3;
      a.lost += 1;
    } else {
      a.drawn += 1;
      b.drawn += 1;
      a.points += 1;
      b.points += 1;
    }
  }
  nextStandings.sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);

  // 9. Earnings, Stats & Season Loop (6-match seasons)
  const newMatches = state.stats.matchesPlayed + 1;
  const newAvgRating =
    Math.round(((state.stats.avgMatchRating * state.stats.matchesPlayed + matchRating) / newMatches) * 100) /
    100;
  const earnedSp =
    1 + (matchRating >= 8.0 ? 1 : 0) + (objectiveCleared ? obj.rewardSkillPoints : 0);

  const seasonComplete = state.seasonMatchday >= 6;
  const totalSeasonGoals = state.seasonGoals + result.playerGoals;
  const totalSeasonAssists = state.seasonAssists + result.playerAssists;
  const totalSeasonWins = state.seasonWins + (result.won ? 1 : 0);
  const finishedRank = Math.max(1, nextStandings.findIndex((r) => r.clubId === state.currentClubId) + 1);

  let nextSeason = state.season;
  let nextSeasonMatchday = state.seasonMatchday + 1;
  let nextAge = state.age;
  let nextTrophies = state.trophies;
  let nextGoldenBoots = state.goldenBoots;
  let nextPlaymakers = state.playmakerAwards;
  let nextSeasonGoals = totalSeasonGoals;
  let nextSeasonAssists = totalSeasonAssists;
  let nextSeasonWins = totalSeasonWins;
  let finalStandings = nextStandings;
  let seasonRepBonus = 0;
  let seasonSpBonus = 0;
  let seasonCashBonus = 0;

  const extraPosts: SocialPost[] = [];

  if (seasonComplete) {
    const wonLeague = finishedRank === 1;
    const wonBoot = totalSeasonGoals >= 6;
    const wonPlaymaker = totalSeasonAssists >= 4;
    if (wonLeague) {
      nextTrophies += 1;
      seasonRepBonus += 8;
      seasonSpBonus += 2;
      seasonCashBonus += club.tierLevel * 22000;
    }
    if (wonBoot) {
      nextGoldenBoots += 1;
      seasonRepBonus += 4;
      seasonSpBonus += 1;
    }
    if (wonPlaymaker) {
      nextPlaymakers += 1;
      seasonSpBonus += 1;
    }

    nextSeason += 1;
    nextSeasonMatchday = 1;
    nextAge += 1;
    nextSeasonGoals = 0;
    nextSeasonAssists = 0;
    nextSeasonWins = 0;
    finalStandings = buildInitialStandings(state.currentClubId);

    extraPosts.push({
      id: `soc_seas_${Date.now()}`,
      author: 'FC 27 Official',
      handle: '@FC27CareerWire',
      verified: true,
      category: 'Matchday',
      timeLabel: 'Season Wrap',
      body: wonLeague
        ? `CHAMPIONS! ${state.player.name} lifts the ${club.leagueName} title (#1) with ${totalSeasonGoals}G ${totalSeasonAssists}A!`
        : `Season ${state.season} closes with ${club.name} in #${finishedRank}. ${state.player.name} enters Age ${nextAge} in strong demand.`,
      likes: 9400,
    });
  }

  const nextAgentObjectives = (
    seasonComplete
      ? buildSeasonalObjectives(club.tierLevel, nextSeason)
      : state.agent.seasonalObjectives.map((o) => {
          if (o.metric === 'goals') return { ...o, current: totalSeasonGoals };
          if (o.metric === 'assists') return { ...o, current: totalSeasonAssists };
          if (o.metric === 'wins') return { ...o, current: totalSeasonWins };
          return { ...o, current: Number(newAvgRating.toFixed(1)) };
        })
  );

  const nextOppId = pickNextOpponent(state.currentClubId, finalStandings, nextSeasonMatchday);
  const nextIsRival = nextOppId === nextRivalry.rivalClubId;
  const nextMatchday = state.matchday + 1;

  const postMatchFeed: SocialPost[] = [
    ...extraPosts,
    {
      id: `soc_m_${Date.now()}`,
      author: matchRating >= 8.2 ? 'OptaPro Analytics' : 'Matchday Live',
      handle: matchRating >= 8.2 ? '@OptaPro' : '@MatchdayFeed',
      verified: true,
      category: isRivalFixture ? 'Rivalry' : 'Matchday',
      timeLabel: 'Full Time',
      body: `${club.short} ${result.homeScore}-${result.awayScore} ${opp.short}: ${state.player.name} posted a ${matchRating.toFixed(1)} rating (${result.playerGoals}G, ${result.playerAssists}A).${injuredMsg ? ` ${injuredMsg}` : ''}`,
      likes: Math.round(520 + matchRating * 420),
    },
    ...state.socialFeed.slice(0, 12),
  ];

  const draft: CareerState = {
    ...state,
    age: nextAge,
    matchday: nextMatchday,
    season: nextSeason,
    seasonMatchday: nextSeasonMatchday,
    seasonGoals: nextSeasonGoals,
    seasonAssists: nextSeasonAssists,
    seasonWins: nextSeasonWins,
    trophies: nextTrophies,
    goldenBoots: nextGoldenBoots,
    playmakerAwards: nextPlaymakers,
    skillPoints: state.skillPoints + earnedSp + seasonSpBonus,
    bankBalance: state.bankBalance + state.weeklyWage + seasonCashBonus + (objectiveCleared ? 12000 : 0),
    form: nextForm,
    morale: nextMorale,
    matchFitness: postMatchFitness,
    sharpness: Math.min(100, state.sharpness + 4),
    reputation: Math.min(100, nextRep + seasonRepBonus),
    managerTrust: nextTrust,
    fans: Math.max(1000, state.fans + result.playerGoals * 1800 + (result.won ? 2400 : 400)),
    injury: nextInjury,
    rivalry: nextRivalry,
    activeDrillBoost: null,
    currentObjective: rollMatchObjective(nextMatchday * 7 + nextSeason, nextIsRival, nextRivalry.rivalName),
    pendingDilemma:
      state.pendingDilemma || rollCareerDilemma(state.player.name, club.name, nextRivalry, nextMatchday + nextSeason * 5),
    nextOpponentClubId: nextOppId,
    standings: finalStandings,
    agent: {
      ...state.agent,
      seasonalObjectives: nextAgentObjectives,
    },
    socialFeed: postMatchFeed,
    stats: {
      matchesPlayed: newMatches,
      goals: state.stats.goals + result.playerGoals,
      assists: state.stats.assists + result.playerAssists,
      cleanSheets: state.stats.cleanSheets + (result.awayScore === 0 ? 1 : 0),
      wins: state.stats.wins + (result.won ? 1 : 0),
      motmCount: state.stats.motmCount + (matchRating >= 8.3 ? 1 : 0),
      lastMatchRating: matchRating,
      avgMatchRating: newAvgRating,
    },
  };

  const live = computeLiveRatings(draft);
  draft.injury.lastCalculatedRiskPct = live.injuryRiskPct;
  draft.weeklyWage = Math.max(draft.weeklyWage, computeWeeklyWageFromValue(live.marketValueM));
  draft.transferOffers = buildTransferOffers(
    draft.age,
    live.liveOvr,
    draft.reputation,
    draft.form,
    draft.currentClubId,
    draft.agent.targetClubId,
  );
  saveCareerState(draft);
  return draft;
}

export function simulateCareerMatch(state: CareerState): {
  nextState: CareerState;
  scoreline: string;
  playerGoals: number;
  playerAssists: number;
  won: boolean;
} {
  const homeClub = CAREER_CLUBS[state.currentClubId] || CAREER_CLUBS.barca_atletic;
  const oppClub = CAREER_CLUBS[state.nextOpponentClubId] || CAREER_CLUBS.real_madrid;
  const live = computeLiveRatings(state);
  const strengthDiff =
    (live.liveOvr - oppClub.baseOvr) * 0.055 +
    (state.managerTrust - 60) * 0.008 +
    (state.matchFitness >= 60 ? 0.25 : -0.35);

  const expectedHome = Math.max(0.4, 1.5 + strengthDiff + (Math.random() - 0.45) * 1.6);
  const expectedAway = Math.max(0.3, 1.25 - strengthDiff * 0.55 + (Math.random() - 0.5) * 1.5);
  const homeScore = Math.min(6, Math.max(0, Math.round(expectedHome)));
  const awayScore = Math.min(5, Math.max(0, Math.round(expectedAway)));
  const won = homeScore > awayScore;
  const draw = homeScore === awayScore;

  const canPlay = live.selectionStatus !== 'RESERVES';
  const playerGoals =
    canPlay && homeScore > 0 ? Math.min(homeScore, Math.random() < 0.72 ? 1 + (homeScore >= 3 ? 1 : 0) : 0) : 0;
  const playerAssists = canPlay && homeScore - playerGoals > 0 && Math.random() < 0.65 ? 1 : 0;

  const nextState = recordCareerMatchResult(state, {
    won,
    draw,
    homeScore,
    awayScore,
    opponentClubId: oppClub.id,
    playerGoals,
    playerAssists,
  });

  return {
    nextState,
    scoreline: `${homeClub.short} ${homeScore} - ${awayScore} ${oppClub.short}`,
    playerGoals,
    playerAssists,
    won,
  };
}

export function updateCareerSettings(
  state: CareerState,
  patch: Partial<Pick<CareerState, 'difficultySetting' | 'matchDurationSec'>>,
): CareerState {
  const next: CareerState = { ...state, ...patch };
  saveCareerState(next);
  return next;
}

export function buildCareerPlayerProfile(
  career: CareerState,
  clubOverride?: CareerClub,
): PlayerProfile {
  const club = clubOverride || CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic;
  const p = career.player;
  const live = computeLiveRatings(career);
  const engineOvr = Math.min(124, Math.max(82, Math.round(82 + ((live.liveOvr - 60) / 39) * 42)));
  const tier: CardTier = engineOvr >= 118 ? 'icon' : engineOvr >= 108 ? 'hero' : 'gold';
  const facePhotoUrl =
    p.facePhotoId && p.facePhotoId !== 'custom' ? `/players/${p.facePhotoId}.jpg` : 'custom';

  return {
    id: 'career_you',
    name: p.name,
    shirtName: (p.shirtName || p.name).toUpperCase().slice(0, 14),
    number: p.number,
    nationality: p.nationality,
    clubTag: club.short,
    clubName: club.name,
    position: p.position,
    ovr: engineOvr,
    tier,
    photoUrl: facePhotoUrl,
    heightMeters: 1.79,
    dominantFoot: 'both',
    stats: live.effectiveStats,
    appearance: {
      skinHex: p.skinHex,
      headVariant: p.headVariant || 'head_youth_1',
      hairHex: p.hairHex,
      hairStyle: 'messi_swept',
      hairVariant: p.hairVariant,
      eyeHex: p.eyeHex,
      hasBeard: p.hasBeard,
      jerseyPrimary: club.kit.jerseyPrimary,
      jerseySecondary: club.kit.jerseySecondary,
      jerseyAccent: club.kit.jerseyAccent,
      shortsHex: club.kit.shortsHex,
      socksHex: club.kit.socksHex,
      bootsHex: '#111827',
    },
    celebration: p.celebration,
    tagline: `Age ${career.age} · ${live.liveOvr} OVR · ${club.name}`,
  };
}

function makeClubProfile(
  baseId: PlayerId,
  slotId: string,
  club: CareerClub,
  scaleOvr?: number,
): PlayerProfile {
  const base = PLAYERS[baseId] || PLAYERS.pedri;
  return {
    ...base,
    id: slotId,
    clubTag: club.short,
    clubName: club.name,
    ovr: scaleOvr ?? base.ovr,
    appearance: {
      ...base.appearance,
      jerseyPrimary: club.kit.jerseyPrimary,
      jerseySecondary: club.kit.jerseySecondary,
      jerseyAccent: club.kit.jerseyAccent,
      shortsHex: club.kit.shortsHex,
      socksHex: club.kit.socksHex,
    },
  };
}

export function buildCareerMatchPayload(career: CareerState): {
  homeOutfieldIds: [PlayerId, PlayerId, PlayerId];
  homeGkId: PlayerId;
  awayOutfieldIds: [PlayerId, PlayerId, PlayerId];
  awayGkId: PlayerId;
  customProfiles: Record<PlayerId, PlayerProfile>;
  homeClub: CareerClub;
  opponentClub: CareerClub;
} {
  const homeClub = CAREER_CLUBS[career.currentClubId] || CAREER_CLUBS.barca_atletic;
  const opponentClub = CAREER_CLUBS[career.nextOpponentClubId] || CAREER_CLUBS.real_madrid;
  const youProfile = buildCareerPlayerProfile(career, homeClub);

  const mate1Id = `career_home_1_${homeClub.teammates[0]}`;
  const mate2Id = `career_home_2_${homeClub.teammates[1]}`;
  const homeGkId = `career_home_gk_${homeClub.gkId}`;

  const away0Id = `career_away_0_${opponentClub.teammates[0]}`;
  const away1Id = `career_away_1_${opponentClub.teammates[1]}`;
  const away2Id = `career_away_2_${opponentClub.id === 'real_madrid' ? 'bellingham' : opponentClub.teammates[0]}`;
  const awayGkId = `career_away_gk_${opponentClub.gkId}`;

  const homeScaledOvr = Math.min(122, Math.max(88, homeClub.baseOvr + 24));
  const oppScaledOvr = Math.min(122, Math.max(88, opponentClub.baseOvr + 24));

  const customProfiles: Record<PlayerId, PlayerProfile> = {
    career_you: youProfile,
    [mate1Id]: makeClubProfile(homeClub.teammates[0], mate1Id, homeClub, homeScaledOvr),
    [mate2Id]: makeClubProfile(homeClub.teammates[1], mate2Id, homeClub, homeScaledOvr - 1),
    [homeGkId]: makeClubProfile(homeClub.gkId, homeGkId, {
      ...homeClub,
      kit: {
        jerseyPrimary: '#10b981',
        jerseySecondary: '#064e3b',
        jerseyAccent: '#34f5a3',
        shortsHex: '#064e3b',
        socksHex: '#10b981',
      },
    }),
    [away0Id]: makeClubProfile(opponentClub.teammates[0], away0Id, opponentClub, oppScaledOvr),
    [away1Id]: makeClubProfile(opponentClub.teammates[1], away1Id, opponentClub, oppScaledOvr - 1),
    [away2Id]: makeClubProfile(
      opponentClub.id === 'real_madrid' ? 'bellingham' : 'valverde',
      away2Id,
      opponentClub,
      oppScaledOvr - 2,
    ),
    [awayGkId]: makeClubProfile(opponentClub.gkId, awayGkId, {
      ...opponentClub,
      kit: {
        jerseyPrimary: '#f97316',
        jerseySecondary: '#7c2d12',
        jerseyAccent: '#ffffff',
        shortsHex: '#1c1917',
        socksHex: '#f97316',
      },
    }),
  };

  return {
    homeOutfieldIds: ['career_you', mate1Id, mate2Id],
    homeGkId,
    awayOutfieldIds: [away0Id, away1Id, away2Id],
    awayGkId,
    customProfiles,
    homeClub,
    opponentClub,
  };
}

export function adjustCareerBankBalance(
  state: CareerState,
  delta: number,
): CareerState {
  const nextBalance = Math.max(0, Math.round(state.bankBalance + delta));
  const updated: CareerState = {
    ...state,
    bankBalance: nextBalance,
  };
  saveCareerState(updated);
  return updated;
}

