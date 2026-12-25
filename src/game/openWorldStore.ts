export type OpenWorldTimeOfDay = 'golden' | 'day' | 'night';

export type HouseId = 'starter_loft' | 'palm_villa' | 'oceanfront_mansion';
export type CarId = 'ferrari_rosso' | 'ferrari_nero' | 'ferrari_vice' | 'concept_hypercar';
export type OutfitId =
  | 'club_training'
  | 'vice_linen'
  | 'midnight_tech'
  | 'gold_heritage'
  | 'emerald_track'
  | 'carbon_designer';
export type HomeObjectId =
  | 'velvet_sofa'
  | 'sheen_armchair'
  | 'retro_boombox'
  | 'carbon_bike'
  | 'designer_lamp'
  | 'trophy_pedestal';

export interface HouseDef {
  id: HouseId;
  name: string;
  neighborhood: string;
  price: number;
  tagline: string;
  bedrooms: number;
  garageSlots: number;
  pos: { x: number; z: number };
  doorPos: { x: number; z: number };
  spawnPos: { x: number; z: number; yaw: number };
  cameraShowcasePos: { x: number; y: number; z: number };
  cameraShowcaseTarget: { x: number; y: number; z: number };
  accentHex: string;
  modelUrl: string;
}

export interface CarDef {
  id: CarId;
  name: string;
  brand: string;
  price: number;
  modelType: 'ferrari' | 'concept';
  paintHex: string;
  accentHex: string;
  interiorHex: string;
  topSpeedMps: number;
  accel: number;
  handling: number;
  tagline: string;
  parkedPos: { x: number; z: number; yaw: number };
}

export interface OutfitDef {
  id: OutfitId;
  name: string;
  price: number;
  styleTag: string;
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyAccent: string;
  shortsHex: string;
  socksHex: string;
}

export interface HomeObjectDef {
  id: HomeObjectId;
  name: string;
  price: number;
  category: string;
  modelUrl: string;
  targetSize: number;
  description: string;
}

export interface OpenWorldState {
  ownedHouses: HouseId[];
  activeHouseId: HouseId;
  ownedCars: CarId[];
  activeCarId: CarId;
  ownedOutfits: OutfitId[];
  activeOutfitId: OutfitId;
  ownedHomeObjects: HomeObjectId[];
  timeOfDay: OpenWorldTimeOfDay;
  seenIntroCutscene: boolean;
  streetRep: number;
  streetWins: number;
  streetGoals: number;
  streetStreak: number;
  storyChapter: number;
  npcBonds: Record<string, number>;
  trainingDrillsCompleted: number;
}

export const OPEN_WORLD_STORAGE_KEY = 'sl_27_openworld_v1';

export const HOUSE_CATALOG: HouseDef[] = [
  {
    id: 'starter_loft',
    name: 'Palm Ave Loft',
    neighborhood: 'Downtown East',
    price: 0,
    tagline: 'Sunlit starter studio overlooking the street cage with private driveway.',
    bedrooms: 1,
    garageSlots: 1,
    pos: { x: -48, z: 32 },
    doorPos: { x: -37.5, z: 32 },
    spawnPos: { x: -32, z: 32, yaw: Math.PI * 0.5 },
    cameraShowcasePos: { x: -16, y: 11, z: 54 },
    cameraShowcaseTarget: { x: -48, y: 4.5, z: 32 },
    accentHex: '#22c55e',
    modelUrl: '/models/openworld/modern-house.glb',
  },
  {
    id: 'palm_villa',
    name: 'Palm Heights Villa',
    neighborhood: 'West Gardens',
    price: 250000,
    tagline: 'Two-story travertine glass villa with backlit lap pool and palm terrace.',
    bedrooms: 3,
    garageSlots: 2,
    pos: { x: -128, z: -26 },
    doorPos: { x: -115, z: -26 },
    spawnPos: { x: -108, z: -26, yaw: Math.PI * 0.5 },
    cameraShowcasePos: { x: -94, y: 14, z: -6 },
    cameraShowcaseTarget: { x: -128, y: 5.5, z: -26 },
    accentHex: '#38bdf8',
    modelUrl: '/models/openworld/modern-villa.glb',
  },
  {
    id: 'oceanfront_mansion',
    name: 'Vista Bay Mansion',
    neighborhood: 'Oceanfront Ridge',
    price: 1200000,
    tagline: 'Cantilevered coastal estate with infinity pool, twin showroom garage, and skyline view.',
    bedrooms: 6,
    garageSlots: 4,
    pos: { x: 122, z: -56 },
    doorPos: { x: 108, z: -56 },
    spawnPos: { x: 102, z: -56, yaw: -Math.PI * 0.5 },
    cameraShowcasePos: { x: 84, y: 16, z: -26 },
    cameraShowcaseTarget: { x: 122, y: 7, z: -56 },
    accentHex: '#f59e0b',
    modelUrl: '/models/openworld/luxury-mansion.glb',
  },
];

export const CAR_CATALOG: CarDef[] = [
  {
    id: 'ferrari_rosso',
    name: 'Rosso 458 GT',
    brand: 'Maranello GT',
    price: 0,
    modelType: 'ferrari',
    paintHex: '#c8102e',
    accentHex: '#facc15',
    interiorHex: '#261816',
    topSpeedMps: 36,
    accel: 19,
    handling: 2.55,
    tagline: 'Iconic mid-engine V8 parked right outside your loft.',
    parkedPos: { x: -26, z: 38, yaw: 0 },
  },
  {
    id: 'ferrari_nero',
    name: 'Obsidian Nero 458',
    brand: 'Maranello GT',
    price: 180000,
    modelType: 'ferrari',
    paintHex: '#15181e',
    accentHex: '#ef4444',
    interiorHex: '#5b1418',
    topSpeedMps: 42,
    accel: 22.5,
    handling: 2.7,
    tagline: 'Stealth satin-clearcoat spec with crimson leather cabin.',
    parkedPos: { x: -26, z: 38, yaw: 0 },
  },
  {
    id: 'ferrari_vice',
    name: 'Vice Turquoise 458',
    brand: 'Maranello GT',
    price: 320000,
    modelType: 'ferrari',
    paintHex: '#06b6d4',
    accentHex: '#fb7185',
    interiorHex: '#f3f4f6',
    topSpeedMps: 46,
    accel: 24.5,
    handling: 2.82,
    tagline: 'Coastal metallic flake finish tuned for sunset boulevard runs.',
    parkedPos: { x: -26, z: 38, yaw: 0 },
  },
  {
    id: 'concept_hypercar',
    name: 'Apex Concept X',
    brand: 'Apex Atelier',
    price: 850000,
    modelType: 'concept',
    paintHex: '#e11d48',
    accentHex: '#f8fafc',
    interiorHex: '#111827',
    topSpeedMps: 54,
    accel: 29,
    handling: 2.98,
    tagline: 'One-off sculpted hypercar prototype with full cockpit detail.',
    parkedPos: { x: -26, z: 38, yaw: 0 },
  },
];

export const OUTFIT_CATALOG: OutfitDef[] = [
  {
    id: 'club_training',
    name: 'Club Street Kit',
    price: 0,
    styleTag: 'Default',
    jerseyPrimary: '#111827',
    jerseySecondary: '#1f2937',
    jerseyAccent: '#22c55e',
    shortsHex: '#0f172a',
    socksHex: '#111827',
  },
  {
    id: 'vice_linen',
    name: 'Vice Sunset',
    price: 12000,
    styleTag: 'Resort',
    jerseyPrimary: '#f8fafc',
    jerseySecondary: '#fb7185',
    jerseyAccent: '#06b6d4',
    shortsHex: '#f1f5f9',
    socksHex: '#06b6d4',
  },
  {
    id: 'midnight_tech',
    name: 'Midnight Tech',
    price: 22000,
    styleTag: 'Streetwear',
    jerseyPrimary: '#0b1120',
    jerseySecondary: '#38bdf8',
    jerseyAccent: '#c8ff29',
    shortsHex: '#0f172a',
    socksHex: '#38bdf8',
  },
  {
    id: 'gold_heritage',
    name: 'Gold Heritage',
    price: 45000,
    styleTag: 'Luxury',
    jerseyPrimary: '#171717',
    jerseySecondary: '#f59e0b',
    jerseyAccent: '#fde68a',
    shortsHex: '#0a0a0a',
    socksHex: '#f59e0b',
  },
  {
    id: 'emerald_track',
    name: 'Emerald Pitch',
    price: 18000,
    styleTag: 'Athletic',
    jerseyPrimary: '#065f46',
    jerseySecondary: '#10b981',
    jerseyAccent: '#fef08a',
    shortsHex: '#064e3b',
    socksHex: '#10b981',
  },
  {
    id: 'carbon_designer',
    name: 'Carbon Couture',
    price: 68000,
    styleTag: 'Atelier',
    jerseyPrimary: '#27272a',
    jerseySecondary: '#d4d4d8',
    jerseyAccent: '#f43f5e',
    shortsHex: '#18181b',
    socksHex: '#e4e4e7',
  },
];

export const HOME_OBJECT_CATALOG: HomeObjectDef[] = [
  {
    id: 'velvet_sofa',
    name: 'Glam Velvet Sofa',
    price: 18000,
    category: 'Living Room',
    modelUrl: '/models/openworld/sofa.glb',
    targetSize: 2.6,
    description: 'Sculpted emerald velvet & walnut lounge sofa for your home.',
  },
  {
    id: 'sheen_armchair',
    name: 'Sheen Accent Chair',
    price: 9000,
    category: 'Living Room',
    modelUrl: '/models/openworld/chair.glb',
    targetSize: 1.15,
    description: 'Designer curved fabric armchair with warm studio sheen.',
  },
  {
    id: 'retro_boombox',
    name: 'Heritage BoomBox',
    price: 4500,
    category: 'Audio',
    modelUrl: '/models/openworld/boombox.glb',
    targetSize: 0.72,
    description: 'High-detail vintage stereo deck for pre-match warmups.',
  },
  {
    id: 'carbon_bike',
    name: 'Carbon Aero Bike',
    price: 14000,
    category: 'Fitness',
    modelUrl: '/models/openworld/road-bike.glb',
    targetSize: 1.85,
    description: 'Featherweight pro-peloton carbon road bike display piece.',
  },
  {
    id: 'designer_lamp',
    name: 'Iridescent Lamp',
    price: 6500,
    category: 'Lighting',
    modelUrl: '/models/openworld/lamp.glb',
    targetSize: 1.55,
    description: 'Architectural iridescent glass floor lamp for evening ambiance.',
  },
  {
    id: 'trophy_pedestal',
    name: 'Golden Ball Trophy',
    price: 35000,
    category: 'Trophies',
    modelUrl: '/models/ballondor.glb',
    targetSize: 0.85,
    description: 'Showpiece golden football sculpture on your home plinth.',
  },
];

export const STREET_RIVALS = [
  {
    id: 'street_rico',
    name: 'Rico',
    title: 'Cage King',
    rewardCash: 25000,
    repReward: 120,
    difficulty: 0.78,
    headVariant: 'head_neymar' as const,
    jerseyPrimary: '#f43f5e',
    jerseySecondary: '#111827',
    jerseyAccent: '#fde047',
    shortsHex: '#18181b',
    socksHex: '#f43f5e',
    skinHex: '#c9936e',
  },
  {
    id: 'street_kai',
    name: 'Kai',
    title: 'Sunset Speedster',
    rewardCash: 35000,
    repReward: 160,
    difficulty: 0.9,
    headVariant: 'head_vinicius' as const,
    jerseyPrimary: '#06b6d4',
    jerseySecondary: '#0f172a',
    jerseyAccent: '#f8fafc',
    shortsHex: '#0f172a',
    socksHex: '#06b6d4',
    skinHex: '#8d5b3e',
  },
  {
    id: 'street_enzo',
    name: 'Enzo',
    title: 'Boulevard Maestro',
    rewardCash: 50000,
    repReward: 220,
    difficulty: 1.04,
    headVariant: 'head_yamal' as const,
    jerseyPrimary: '#f59e0b',
    jerseySecondary: '#1c1917',
    jerseyAccent: '#ffffff',
    shortsHex: '#1c1917',
    socksHex: '#f59e0b',
    skinHex: '#d4a37f',
  },
] as const;

export function createInitialOpenWorldState(): OpenWorldState {
  return {
    ownedHouses: ['starter_loft'],
    activeHouseId: 'starter_loft',
    ownedCars: ['ferrari_rosso'],
    activeCarId: 'ferrari_rosso',
    ownedOutfits: ['club_training'],
    activeOutfitId: 'club_training',
    ownedHomeObjects: ['retro_boombox'],
    timeOfDay: 'golden',
    seenIntroCutscene: false,
    streetRep: 0,
    streetWins: 0,
    streetGoals: 0,
    streetStreak: 0,
    storyChapter: 0,
    npcBonds: {},
    trainingDrillsCompleted: 0,
  };
}

export function loadOpenWorldState(): OpenWorldState {
  if (typeof window === 'undefined') return createInitialOpenWorldState();
  try {
    const raw = window.localStorage.getItem(OPEN_WORLD_STORAGE_KEY);
    if (!raw) return createInitialOpenWorldState();
    const parsed = JSON.parse(raw) as Partial<OpenWorldState>;
    const base = createInitialOpenWorldState();
    const ownedHouses =
      Array.isArray(parsed.ownedHouses) && parsed.ownedHouses.length > 0
        ? Array.from(new Set(['starter_loft' as HouseId, ...parsed.ownedHouses]))
        : base.ownedHouses;
    const ownedCars =
      Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0
        ? Array.from(new Set(['ferrari_rosso' as CarId, ...parsed.ownedCars]))
        : base.ownedCars;
    const ownedOutfits =
      Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0
        ? Array.from(new Set(['club_training' as OutfitId, ...parsed.ownedOutfits]))
        : base.ownedOutfits;
    const ownedHomeObjects = Array.isArray(parsed.ownedHomeObjects)
      ? Array.from(new Set(parsed.ownedHomeObjects))
      : base.ownedHomeObjects;
    return {
      ownedHouses,
      activeHouseId: ownedHouses.includes(parsed.activeHouseId as HouseId)
        ? (parsed.activeHouseId as HouseId)
        : 'starter_loft',
      ownedCars,
      activeCarId: ownedCars.includes(parsed.activeCarId as CarId)
        ? (parsed.activeCarId as CarId)
        : 'ferrari_rosso',
      ownedOutfits,
      activeOutfitId: ownedOutfits.includes(parsed.activeOutfitId as OutfitId)
        ? (parsed.activeOutfitId as OutfitId)
        : 'club_training',
      ownedHomeObjects,
      timeOfDay:
        parsed.timeOfDay === 'day' || parsed.timeOfDay === 'night' || parsed.timeOfDay === 'golden'
          ? parsed.timeOfDay
          : 'golden',
      seenIntroCutscene: Boolean(parsed.seenIntroCutscene),
      streetRep: Number(parsed.streetRep) || 0,
      streetWins: Number(parsed.streetWins) || 0,
      streetGoals: Number(parsed.streetGoals) || 0,
      streetStreak: Number(parsed.streetStreak) || 0,
      storyChapter: Math.max(0, Number(parsed.storyChapter) || 0),
      npcBonds: parsed.npcBonds && typeof parsed.npcBonds === 'object' ? parsed.npcBonds : {},
      trainingDrillsCompleted: Math.max(0, Number(parsed.trainingDrillsCompleted) || 0),
    };
  } catch {
    return createInitialOpenWorldState();
  }
}

export function saveOpenWorldState(state: OpenWorldState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPEN_WORLD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function getHouseById(id: HouseId): HouseDef {
  return HOUSE_CATALOG.find((h) => h.id === id) || HOUSE_CATALOG[0];
}

export function getCarById(id: CarId): CarDef {
  return CAR_CATALOG.find((c) => c.id === id) || CAR_CATALOG[0];
}

export function getOutfitById(id: OutfitId): OutfitDef {
  return OUTFIT_CATALOG.find((o) => o.id === id) || OUTFIT_CATALOG[0];
}
