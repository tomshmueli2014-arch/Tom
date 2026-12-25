import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { HeadTemplateMap, HeadVariantKey, sanitizeGeometryNormals } from './AssetLoader';
import { PlayerProfile } from './types';

/**
 * Guards materials against Apple Metal / WebGL2 NaN black silhouette bug.
 * On Apple Silicon / Metal, normalize(vec3(0.0)) evaluates to vec3(NaN), and any NaN in the
 * lighting equation or Cook-Torrance specular causes Metal to output (0, 0, 0, 1) black.
 * This injector guarantees that vertex and fragment normals are always valid unit vectors.
 */
export function makeSafePlayerMaterial<T extends THREE.Material>(mat: T): T {
  mat.customProgramCacheKey = () => 'safe_player_phong_v2';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <normal_vertex>',
      `#include <normal_vertex>
      #ifndef FLAT_SHADED
      // Apple Metal NaN guard: prevent normalize(0.0) -> NaN
      float _nvLen = length(vNormal);
      vNormal = _nvLen > 0.001 ? (vNormal / _nvLen) : vec3(0.0, 1.0, 0.0);
      #endif`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      // Apple Metal NaN guard: ensure normal is always a valid unit vector
      float _nfLen = length(normal);
      normal = _nfLen > 0.001 ? (normal / _nfLen) : vec3(0.0, 1.0, 0.0);`,
    );
  };
  return mat;
}

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'dribble'
  | 'kick'
  | 'pass'
  | 'tackle'
  | 'rainbow'
  | 'gk_crouch'
  | 'gk_dive_left'
  | 'gk_dive_right'
  | 'gk_catch'
  | 'gk_throw'
  | 'celebrate_siuuu'
  | 'celebrate_sky'
  | 'celebrate_fist';

export type ReplayOneShotKind =
  | 'kick'
  | 'chip'
  | 'pass'
  | 'tackle'
  | 'rainbow'
  | 'roulette'
  | 'stepover'
  | 'elastico'
  | 'heel_chop'
  | 'lane_change'
  | 'fake_shot'
  | 'gk_dive_left'
  | 'gk_dive_right'
  | 'gk_catch'
  | 'gk_throw'
  | 'gk_parry';

export interface PlayerJoints {
  root: THREE.Group;
  modelWrap: THREE.Group;
  shadowDisc: THREE.Mesh;
  activeRing: THREE.Mesh;
  passTargetRing: THREE.Mesh;
  nameSprite: THREE.Sprite;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.78, 'rgba(0,0,0,0.14)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

let sharedActiveRingTex: THREE.CanvasTexture | null = null;
function createActiveRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Soft outer radial halo
  const halo = ctx.createRadialGradient(cx, cy, 56, cx, cy, 108);
  halo.addColorStop(0, 'rgba(255,255,255,0)');
  halo.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  halo.addColorStop(0.78, 'rgba(255,255,255,0.08)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fill();

  // Crisp primary inner turf ring
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Faint secondary dashed ring
  ctx.save();
  ctx.setLineDash([18, 14]);
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Forward directional chevron pointing toward +Y in plane UV (aligned with player +Z facing after -PI/2 X rotation)
  ctx.fillStyle = 'rgba(255,255,255,0.98)';
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.lineTo(cx + 22, 42);
  ctx.lineTo(cx, 32);
  ctx.lineTo(cx - 22, 42);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNameplateTexture(profile: PlayerProfile): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  // Sharp high-res shadow text for shirt number + name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 20px "Barlow Condensed", sans-serif';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(4, 10, 16, 0.92)';
  const label = `${profile.number} ${profile.shirtName}`;
  ctx.strokeText(label, 96, 26, 180);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 96, 26, 180);

  // Authentic FC Mobile glowing inverted cursor triangle directly above head
  ctx.fillStyle = '#1df59c';
  ctx.beginPath();
  ctx.moveTo(82, 45);
  ctx.lineTo(110, 45);
  ctx.lineTo(96, 76);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#03120b';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const AVATAR_SDK_HEADS = new Set<HeadVariantKey>(['head_euro_3']);

const SELF_ALIGNED_HEADS = new Set<HeadVariantKey>([
  'head_messi',
  'head_ronaldo',
  'head_pele',
  'head_maradona',
  'head_cruyff',
  'head_zidane',
  'head_ronaldinho',
  'head_mbappe',
  'head_haaland',
  'head_henry',
  'head_maldini',
  'head_bellingham',
  'head_vinicius',
  'head_rodri',
  'head_neymar',
  'head_salah',
  'head_debruyne',
  'head_kane',
  'head_alisson',
  'head_courtois',
  'head_buffon',
  'head_yashin',
  'head_martinez',
  'head_vandijk',
  'head_lewandowski',
  'head_beckham',
  'head_yamal',
  'head_saka',
  'head_modric',
  'head_pedri',
  'head_palmer',
  'head_valverde',
  'head_raphinha',
  'head_alvarez',
  'head_griezmann',
  'head_rodrygo',
]);

const PES_2021_HEADS = new Set<HeadVariantKey>([
  'head_messi',
  'head_ronaldo',
  'head_mbappe',
  'head_courtois',
  'head_vinicius',
  'head_bellingham',
  'head_yamal',
  'head_kane',
  'head_henry',
  'head_maldini',
  'head_haaland',
  'head_rodri',
  'head_neymar',
  'head_valverde',
  'head_pedri',
  'head_raphinha',
  'head_lewandowski',
  'head_alvarez',
  'head_modric',
  'head_griezmann',
  'head_rodrygo',
]);

const REAL_LIFE_HEAD_BY_ID: Record<string, HeadVariantKey> = {
  messi: 'head_messi',
  ronaldo: 'head_ronaldo',
  pele: 'head_pele',
  maradona: 'head_maradona',
  cruyff: 'head_cruyff',
  zidane: 'head_zidane',
  ronaldinho: 'head_ronaldinho',
  mbappe: 'head_mbappe',
  haaland: 'head_haaland',
  henry: 'head_henry',
  maldini: 'head_maldini',
  bellingham: 'head_bellingham',
  vinicius: 'head_vinicius',
  rodri: 'head_rodri',
  neymar: 'head_neymar',
  salah: 'head_salah',
  debruyne: 'head_debruyne',
  kane: 'head_kane',
  alisson: 'head_alisson',
  courtois: 'head_courtois',
  buffon: 'head_buffon',
  yashin: 'head_yashin',
  martinez: 'head_martinez',
  martinez_gk: 'head_martinez',
  vandijk: 'head_vandijk',
  lewandowski: 'head_lewandowski',
  beckham: 'head_beckham',
  yamal: 'head_yamal',
  saka: 'head_saka',
  modric: 'head_modric',
  gk_home: 'head_latino_1',
  gk_away: 'head_euro_1',
  // Premier League, La Liga, Bundesliga, Serie A draft stars
  palmer: 'head_palmer',
  foden: 'head_latino_1',
  rice: 'head_euro_2',
  odegaard: 'head_latino_1',
  saliba: 'head_afro_1',
  son: 'head_youth_1',
  bruno: 'head_latino_2',
  trent: 'head_afro_3',
  isak: 'head_afro_3',
  macallister: 'head_euro_3',
  bernardo: 'head_latino_2',
  rubendias: 'head_latino_2',
  valverde: 'head_valverde',
  pedri: 'head_pedri',
  raphinha: 'head_raphinha',
  alvarez: 'head_alvarez',
  griezmann: 'head_griezmann',
  camavinga: 'head_afro_1',
  rodrygo: 'head_rodrygo',
  gavi: 'head_youth_1',
  olmo: 'head_euro_2',
  kounde: 'head_afro_1',
  nicowilliams: 'head_afro_1',
  musiala: 'head_youth_2',
  wirtz: 'head_euro_2',
  kimmich: 'head_euro_1',
  lautaro: 'head_latino_2',
  leao: 'head_afro_1',
  dybala: 'head_youth_1',
};

const LEGACY_HEAD_REMAP: Partial<Record<HeadVariantKey, HeadVariantKey>> = {};

export function resolvePlayerHeadKey(profile: PlayerProfile): HeadVariantKey {
  if (profile.appearance.headVariant) {
    return LEGACY_HEAD_REMAP[profile.appearance.headVariant] || profile.appearance.headVariant;
  }
  const lower = (profile.basePlayerId || profile.id).toLowerCase().replace(/_(laliga|bdor)$/, '');
  const baseId = lower.startsWith('career_') ? lower.split('_').pop() || lower : lower;
  const match = REAL_LIFE_HEAD_BY_ID[baseId];
  if (match) return match;

  const lum = hexLuminance(profile.appearance.skinHex);
  if (lum < 0.28) return 'head_afro_1';
  if (lum < 0.44) return 'head_afro_3';
  if (lum < 0.62) return 'head_latino_1';
  return 'head_euro_1';
}

const PES_KIT_IDS = [
  'realmadrid_p1',
  'realmadrid_g1',
  'barca_p1',
  'barca_g1',
  'mancity_p1',
  'mancity_g1',
  'liverpool_p1',
  'liverpool_g1',
  'psg_p1',
  'psg_g1',
  'inter_p1',
  'inter_g1',
  'bayern_p1',
  'chelsea_p1',
  'arsenal_p1',
] as const;

export type PesKitId = (typeof PES_KIT_IDS)[number];

const pesKitLoadedImages = new Map<string, HTMLImageElement>();
const pesKitInflight = new Map<string, Promise<HTMLImageElement | null>>();

function loadPesKitImage(url: string): Promise<HTMLImageElement | null> {
  const cached = pesKitLoadedImages.get(url);
  if (cached) return Promise.resolve(cached);
  const existing = pesKitInflight.get(url);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        pesKitLoadedImages.set(url, img);
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  }).finally(() => {
    pesKitInflight.delete(url);
  });
  pesKitInflight.set(url, p);
  return p;
}

export function preloadPesKitTextures(kitIds: readonly PesKitId[] = PES_KIT_IDS): Promise<void> {
  const urls: string[] = [];
  for (const id of kitIds) {
    urls.push(
      `/textures/kits/${id}_jersey.jpg`,
      `/textures/kits/${id}_shorts.jpg`,
      `/textures/kits/${id}_socks.jpg`,
    );
  }
  return Promise.all(urls.map((u) => loadPesKitImage(u))).then(() => undefined);
}

const LIGHT_PES_KITS = new Set<PesKitId>(['realmadrid_p1', 'barca_g1', 'mancity_g1']);

export function resolvePesKitKey(profile: PlayerProfile): PesKitId {
  const club = (profile.clubName || '').toLowerCase();
  const primary = (profile.appearance.jerseyPrimary || '').toUpperCase();
  const pattern = profile.appearance.kitPattern;
  const isGk = profile.position === 'GK';

  if (isGk) {
    if (primary === '#06B6D4' || primary === '#22D3EE') return 'mancity_g1';
    if (primary === '#10B981') return 'realmadrid_g1';
    if (primary === '#F59E0B' || primary === '#F97316') return 'inter_g1';
    if (primary === '#A855F7') return 'psg_g1';
    if (primary === '#EC4899') return 'barca_g1';
    if (/madrid|bernabeu/.test(club)) return 'realmadrid_g1';
    if (/barc|barça/.test(club)) return 'barca_g1';
    if (/city/.test(club)) return 'mancity_g1';
    if (/liverpool/.test(club)) return 'liverpool_g1';
    if (/psg|paris/.test(club)) return 'psg_g1';
    if (/inter|milan/.test(club)) return 'inter_g1';
    return 'inter_g1';
  }

  // Respect explicit TEAM_KIT_PRESETS primary colors first so teams never clash on pitch
  if (primary === '#F8FAFC' || primary === '#FFFFFF') return 'realmadrid_p1';
  if (primary === '#1E3A8A') return 'barca_p1';
  if (primary === '#2563EB') return /chelsea/.test(club) ? 'chelsea_p1' : 'mancity_p1';
  if (primary === '#DC2626') {
    if (/bayern/.test(club)) return 'bayern_p1';
    if (/arsenal/.test(club)) return 'arsenal_p1';
    return 'liverpool_p1';
  }
  if (primary === '#0F172A') return /inter/.test(club) ? 'inter_p1' : 'psg_p1';
  if (primary === '#059669') return 'inter_p1';
  if (primary === '#EA580C') return 'bayern_p1';
  if (primary === '#A3E635') return 'mancity_g1';

  // Fallback by real club affiliation
  if (/madrid/.test(club)) return 'realmadrid_p1';
  if (/barc|barça/.test(club)) return 'barca_p1';
  if (/city/.test(club)) return 'mancity_p1';
  if (/liverpool/.test(club)) return 'liverpool_p1';
  if (/psg|paris/.test(club)) return 'psg_p1';
  if (/inter/.test(club)) return 'inter_p1';
  if (/bayern/.test(club)) return 'bayern_p1';
  if (/chelsea/.test(club)) return 'chelsea_p1';
  if (/arsenal/.test(club)) return 'arsenal_p1';

  if (pattern === 'stripes') return 'barca_p1';
  if (pattern === 'sash') return 'realmadrid_p1';
  return hexLuminance(primary) > 0.62 ? 'realmadrid_p1' : 'psg_p1';
}

function drawBackNameAndNumber(
  ctx: CanvasRenderingContext2D,
  profile: PlayerProfile,
  isLightKit: boolean,
  addPlaque: boolean,
): void {
  const centerX = 563;
  if (addPlaque) {
    ctx.save();
    ctx.fillStyle = profile.appearance.jerseyPrimary;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.roundRect(508, 694, 110, 176, 10);
    ctx.fill();
    ctx.restore();
  }

  const textFill = isLightKit ? '#070B12' : '#FFFFFF';
  const haloColor = isLightKit ? 'rgba(255,255,255,0.88)' : 'rgba(5,9,15,0.92)';
  const label = (profile.shirtName || profile.name).toUpperCase().slice(0, 14);
  const nameFontPx = label.length >= 11 ? 17 : label.length >= 8 ? 20 : 23;
  ctx.font = `900 ${nameFontPx}px "Barlow Condensed", "Impact", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = haloColor;
  ctx.lineWidth = 4.2;
  ctx.strokeText(label, centerX, 718, 104);
  ctx.fillStyle = textFill;
  ctx.fillText(label, centerX, 718, 104);

  const numStr = String(profile.number);
  ctx.font = '900 84px "Barlow Condensed", "Impact", "Arial Black", sans-serif';
  ctx.strokeStyle = haloColor;
  ctx.lineWidth = 6.5;
  ctx.strokeText(numStr, centerX, 796, 102);
  ctx.fillStyle = textFill;
  ctx.fillText(numStr, centerX, 796, 102);
}

function createJerseyStripTexture(
  profile: PlayerProfile,
  pesKitId: PesKitId,
  compact = false,
): THREE.CanvasTexture {
  const S = compact ? 512 : 1024;
  const BASE = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const { jerseyPrimary, jerseySecondary, jerseyAccent } = profile.appearance;

  const paintProceduralBase = (): boolean => {
    ctx.fillStyle = jerseyPrimary;
    ctx.fillRect(0, 0, BASE, BASE);
    const { kitPattern } = profile.appearance;
    const isBarcaClub = /barcelona|barça/i.test(profile.clubName || '');
    const useStripes = kitPattern ? kitPattern === 'stripes' : profile.position !== 'GK' && isBarcaClub;
    const useSash = kitPattern === 'sash';
    const useHoops = kitPattern === 'hoops';

    if (useStripes) {
      ctx.fillStyle = jerseySecondary;
      for (let x = 0; x < BASE; x += 48) ctx.fillRect(x, 0, 22, BASE);
    } else if (useHoops) {
      ctx.fillStyle = jerseySecondary;
      for (let y = 0; y < BASE; y += 96) ctx.fillRect(0, y, BASE, 42);
    } else if (useSash) {
      ctx.fillStyle = jerseySecondary;
      ctx.beginPath();
      ctx.moveTo(0, 660);
      ctx.lineTo(BASE, 300);
      ctx.lineTo(BASE, BASE);
      ctx.lineTo(0, BASE);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = jerseySecondary;
      ctx.fillRect(0, 0, BASE, 76);
      ctx.fillRect(0, 932, BASE, 92);
      ctx.fillStyle = jerseyAccent;
      ctx.fillRect(0, 76, BASE, 18);
    }
    return Boolean(useStripes || useHoops || useSash);
  };

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;

  const paintWithPesKit = (img: HTMLImageElement | null) => {
    if (tex.userData.disposed) return;
    ctx.save();
    ctx.setTransform(S / BASE, 0, 0, S / BASE, 0, 0);
    if (img) {
      ctx.drawImage(img, 0, 0, BASE, BASE);
      drawBackNameAndNumber(ctx, profile, LIGHT_PES_KITS.has(pesKitId), false);
    } else {
      const hasPattern = paintProceduralBase();
      const lum = hexLuminance(jerseyPrimary);
      const secLum = hexLuminance(jerseySecondary);
      const isLightKit = lum > 0.56 || (lum > 0.45 && secLum > 0.52);
      drawBackNameAndNumber(ctx, profile, isLightKit, hasPattern);
    }
    ctx.restore();
    tex.needsUpdate = true;
  };

  const jerseyUrl = `/textures/kits/${pesKitId}_jersey.jpg`;
  const loaded = pesKitLoadedImages.get(jerseyUrl);
  if (loaded) {
    paintWithPesKit(loaded);
  } else {
    paintWithPesKit(null);
    loadPesKitImage(jerseyUrl).then((img) => {
      if (img && !tex.userData.disposed) paintWithPesKit(img);
    });
  }

  return tex;
}

const sharedKitPartTexCache = new Map<string, THREE.CanvasTexture>();

function getSharedPesKitPartTexture(url: string, fallbackHex: string): THREE.CanvasTexture {
  const key = `${url}|${fallbackHex.toUpperCase()}`;
  const existing = sharedKitPartTexCache.get(key);
  if (existing) return existing;

  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.userData.sharedTex = true;
  sharedKitPartTexCache.set(key, tex);

  const loaded = pesKitLoadedImages.get(url);
  if (loaded) {
    ctx.drawImage(loaded, 0, 0, S, S);
    tex.needsUpdate = true;
  } else {
    ctx.fillStyle = fallbackHex;
    ctx.fillRect(0, 0, S, S);
    tex.needsUpdate = true;
    loadPesKitImage(url).then((img) => {
      if (img) {
        ctx.drawImage(img, 0, 0, S, S);
        tex.needsUpdate = true;
      }
    });
  }
  return tex;
}


let sharedShadowTex: THREE.CanvasTexture | null = null;

export class PlayerRig {
  public readonly profile: PlayerProfile;
  public readonly joints: PlayerJoints;
  public animState: PlayerAnimState = 'idle';

  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private activeOneShot: THREE.AnimationAction | null = null;
  private oneShotTimer = 0;
  private oneShotDuration = 0;
  private oneShotMaxWeight = 1;
  private oneShotClamp = false;
  private celebrationKind: 'siuuu' | 'sky_point' | 'fist_pump' | null = null;
  private celebrationElapsed = 0;
  private celebrationSpinY = 0;
  private celebrationAction: THREE.AnimationAction | null = null;
  private lastYaw = 0;
  private hasLastYaw = false;
  private smoothedSpeed = 0;
  private smoothedWalkScale = 1;
  private smoothedDribbleScale = 1;
  private smoothedRunScale = 1;
  private smoothedSprintScale = 1;
  private readonly scaleFactor: number;
  public oneShotSeq = 0;
  public lastOneShotKind: ReplayOneShotKind | null = null;
  private lastRingVisible = false;
  private lastRingColor = 0xc8ff29;
  private skillSpinTimer = 0;
  private skillSpinDir = 1;

  private boneHead: THREE.Object3D | null = null;
  private boneLeftToe: THREE.Object3D | null = null;
  private boneRightToe: THREE.Object3D | null = null;
  private boneLeftFoot: THREE.Object3D | null = null;
  private boneRightFoot: THREE.Object3D | null = null;
  private smoothedGroundY = -0.012;
  private readonly _footScratch = new THREE.Vector3();

  // Fallback mesh until GLB finishes hydrating (takes <50ms from local /public)
  private fallbackCapsule: THREE.Mesh;

  constructor(profile: PlayerProfile) {
    this.profile = profile;
    this.scaleFactor = profile.heightMeters / 1.78;
    const { joints, fallbackCapsule } = this.buildBaseContainer(profile);
    this.joints = joints;
    this.fallbackCapsule = fallbackCapsule;
  }

  private buildBaseContainer(profile: PlayerProfile) {
    const root = new THREE.Group();

    if (!sharedShadowTex) {
      sharedShadowTex = createContactShadowTexture();
    }

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 1.28),
      new THREE.MeshBasicMaterial({
        map: sharedShadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.014;
    root.add(shadowDisc);

    if (!sharedActiveRingTex) {
      sharedActiveRingTex = createActiveRingTexture();
    }

    const activeRing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.42),
      new THREE.MeshBasicMaterial({
        map: sharedActiveRingTex,
        color: 0xc8ff29,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      }),
    );
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.rotation.z = Math.PI;
    activeRing.position.y = 0.022;
    activeRing.visible = false;
    root.add(activeRing);

    const passTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    );
    passTargetRing.rotation.x = -Math.PI / 2;
    passTargetRing.position.y = 0.02;
    passTargetRing.visible = false;
    root.add(passTargetRing);

    // GLB wrap: football-player.glb faces -Z at rest, so rotate Y by PI so it faces +Z (yaw = 0).
    // Subtle -0.012m Y ground offset keeps cleats kissing the grass blades cleanly.
    const modelWrap = new THREE.Group();
    modelWrap.rotation.y = Math.PI;
    modelWrap.position.y = -0.012;
    modelWrap.scale.setScalar(this.scaleFactor);
    root.add(modelWrap);

    const fallbackCapsule = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 1.1, 4, 8),
      makeSafePlayerMaterial(
        new THREE.MeshPhongMaterial({
          color: profile.appearance.jerseyPrimary,
          emissive: new THREE.Color(profile.appearance.jerseyPrimary),
          emissiveIntensity: 0.22,
          shininess: 14,
        }),
      ),
    );
    fallbackCapsule.position.y = 0.85;
    modelWrap.add(fallbackCapsule);

    // Overhead FC Mobile triangle cursor + compact active name badge (hidden unless active)
    const spriteMat = new THREE.SpriteMaterial({
      map: createNameplateTexture(profile),
      transparent: true,
      depthTest: false,
    });
    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.16 * this.scaleFactor, 0);
    nameSprite.scale.set(0.98, 0.38, 1);
    nameSprite.renderOrder = 6;
    nameSprite.visible = false;
    root.add(nameSprite);

    return {
      joints: {
        root,
        modelWrap,
        shadowDisc,
        activeRing,
        passTargetRing,
        nameSprite,
      },
      fallbackCapsule,
    };
  }

  private disposeAttachedModel(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
      this.mixer = null;
    }
    this.actions = {};
    this.activeOneShot = null;
    this.celebrationAction = null;
    this.oneShotTimer = 0;
    this.oneShotDuration = 0;
    this.oneShotClamp = false;
    this.boneHead = null;
    this.boneLeftToe = null;
    this.boneRightToe = null;
    this.boneLeftFoot = null;
    this.boneRightFoot = null;
    this.smoothedGroundY = -0.012;

    for (let i = this.joints.modelWrap.children.length - 1; i >= 0; i--) {
      const child = this.joints.modelWrap.children[i];
      if (child === this.fallbackCapsule) continue;
      this.joints.modelWrap.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Object3D & { userData?: { isCustomHead?: boolean } }).userData?.isCustomHead) {
          obj.traverse((headChild) => {
            const hm = headChild as THREE.Mesh;
            if (hm.isMesh) {
              if (Array.isArray(hm.material)) hm.material.forEach((mat) => mat.dispose());
              else hm.material?.dispose();
            }
          });
          return;
        }
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
          const sm = obj as THREE.SkinnedMesh;
          if (sm.skeleton) {
            sm.skeleton.dispose();
          }
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          if (mesh.geometry && !mesh.geometry.userData?.sharedGeo) {
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial;
            if (std.map && !std.map.userData?.sharedTex) {
              std.map.userData.disposed = true;
              std.map.dispose();
            }
            m.dispose();
          });
        }
      });
    }
  }

  public dispose(): void {
    this.disposeAttachedModel();
    this.fallbackCapsule.geometry.dispose();
    (this.fallbackCapsule.material as THREE.Material).dispose();
    this.joints.shadowDisc.geometry.dispose();
    (this.joints.shadowDisc.material as THREE.Material).dispose();
    this.joints.activeRing.geometry.dispose();
    (this.joints.activeRing.material as THREE.Material).dispose();
    this.joints.passTargetRing.geometry.dispose();
    (this.joints.passTargetRing.material as THREE.Material).dispose();
    const spriteMat = this.joints.nameSprite.material as THREE.SpriteMaterial;
    spriteMat.map?.dispose();
    spriteMat.dispose();
  }

  private mountHeadModel(headTemplates?: HeadTemplateMap, compactTextures = false): void {
    if (!this.boneHead) return;
    for (let i = this.boneHead.children.length - 1; i >= 0; i--) {
      const prev = this.boneHead.children[i];
      if ((prev as THREE.Object3D & { userData?: { isCustomHead?: boolean } }).userData?.isCustomHead) {
        this.boneHead.remove(prev);
        prev.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.isMesh) {
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material?.dispose();
          }
        });
      }
    }

    const resolvedHeadKey = resolvePlayerHeadKey(this.profile);
    let activeHeadKey: HeadVariantKey = resolvedHeadKey;
    let headTmpl = headTemplates?.[resolvedHeadKey];
    if (!headTmpl && headTemplates) {
      const skinCol = new THREE.Color(this.profile.appearance.skinHex || '#d4a17a');
      const lum = skinCol.r * 0.299 + skinCol.g * 0.587 + skinCol.b * 0.114;
      const fallbackOrder: HeadVariantKey[] =
        lum < 0.34
          ? ['head_afro_1', 'head_pele', 'head_latino_1', 'head_custom', 'head_euro_1']
          : lum < 0.52
          ? ['head_latino_1', 'head_messi', 'head_custom', 'head_euro_1', 'head_afro_1']
          : ['head_euro_1', 'head_ronaldo', 'head_custom', 'head_latino_1', 'head_afro_1'];
      for (const fk of fallbackOrder) {
        if (headTemplates[fk]) {
          headTmpl = headTemplates[fk];
          activeHeadKey = fk;
          break;
        }
      }
      if (!headTmpl) {
        const firstLoaded = Object.entries(headTemplates).find(([, val]) => Boolean(val));
        if (firstLoaded) {
          activeHeadKey = firstLoaded[0] as HeadVariantKey;
          headTmpl = firstLoaded[1];
        }
      }
    }
    if (!headTmpl) return;

    const headClone = headTmpl.clone(true);
    headClone.userData.isCustomHead = true;
    headClone.traverse((child) => {
      const m = child as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = !compactTextures;
      m.receiveShadow = false;
      m.frustumCulled = false;

      if (m.geometry && !m.geometry.attributes.normal) {
        m.geometry.computeVertexNormals();
      }
      if (m.geometry) {
        sanitizeGeometryNormals(m.geometry);
      }

      const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (origMat) {
        const src = origMat as THREE.MeshStandardMaterial;
        const matName = (src.name || '').toLowerCase();
        const phong = new THREE.MeshPhongMaterial({
          name: src.name,
          color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
          map: src.map || null,
          opacity: src.opacity ?? 1,
          transparent: src.transparent ?? false,
          alphaTest: src.alphaTest ?? 0,
          depthWrite: src.depthWrite ?? true,
          side: src.side ?? THREE.FrontSide,
          specular: new THREE.Color('#221814'),
          shininess: 16,
        });

        if (PES_2021_HEADS.has(activeHeadKey)) {
          if (matName.includes('hair') || matName.includes('beard') || matName.includes('eyelash')) {
            phong.alphaTest = matName.includes('cap') ? 0.2 : 0.24;
            phong.transparent = false;
            phong.depthWrite = true;
            phong.side = THREE.DoubleSide;
            phong.shininess = 10;
            phong.specular = new THREE.Color('#181818');
          } else if (matName.includes('eye')) {
            phong.shininess = 46;
            phong.specular = new THREE.Color('#94a3b8');
            phong.transparent = false;
          } else {
            phong.transparent = false;
            phong.alphaTest = 0;
            phong.shininess = 14;
            phong.specular = new THREE.Color('#1c1410');
          }
        } else {
          if (activeHeadKey === 'head_custom') {
            if (matName === 'head' || matName.includes('skin')) {
              const targetSkin = new THREE.Color(this.profile.appearance.skinHex);
              phong.color.copy(targetSkin).lerp(new THREE.Color('#ffffff'), 0.42);
            } else if (matName === 'eyes' && this.profile.appearance.eyeHex) {
              const targetEye = new THREE.Color(this.profile.appearance.eyeHex);
              phong.color.copy(targetEye).lerp(new THREE.Color('#ffffff'), 0.45);
            } else if (matName === 'eyeao') {
              phong.transparent = true;
            }
          }
        }

        if (phong.map) {
          phong.map.generateMipmaps = true;
          phong.map.minFilter = THREE.LinearMipmapLinearFilter;
          phong.map.magFilter = THREE.LinearFilter;
          phong.map.anisotropy = 4;
          phong.emissiveMap = phong.map;
          phong.emissive = new THREE.Color('#ffffff');
          phong.emissiveIntensity = 0.24;
        } else {
          phong.emissive = phong.color.clone();
          phong.emissiveIntensity = 0.24;
        }
        m.material = makeSafePlayerMaterial(phong);
      }
    });

    if (SELF_ALIGNED_HEADS.has(activeHeadKey)) {
      headClone.scale.setScalar(1);
      headClone.position.set(0, 0, 0);
    } else if (activeHeadKey === 'head_custom') {
      headClone.scale.set(0.96, 0.96, 0.98);
      headClone.position.set(0, -0.078, 0.008);
    } else if (activeHeadKey === 'head_youth_1' || activeHeadKey === 'head_youth_2') {
      headClone.scale.set(1.18, 1.18, 1.18);
      headClone.position.set(0, 0.025, 0.008);
    } else if (AVATAR_SDK_HEADS.has(activeHeadKey)) {
      headClone.scale.set(0.92, 0.92, 0.92);
      headClone.position.set(0, -0.032, 0.0);
    } else {
      headClone.position.set(0, 0.0, 0.004);
    }

    this.boneHead.add(headClone);
  }

  public refreshHead(headTemplates?: HeadTemplateMap, compactTextures = false): boolean {
    if (!this.mixer || !this.boneHead) return false;
    this.mountHeadModel(headTemplates, compactTextures);
    return true;
  }

  /**
   * Hydrates this player rig with the uploaded Mixamo football-player.glb skeleton
   * and motion-captured animations, customized per star with back name/number,
   * bespoke kit graphics, 3D head, and GK gloves. Safe to call repeatedly.
   */
  public attachUploadedGlb(
    templateScene: THREE.Group,
    clips: THREE.AnimationClip[],
    headTemplates?: HeadTemplateMap,
    compactTextures = false,
  ): void {
    this.disposeAttachedModel();
    this.fallbackCapsule.visible = false;

    const cloned = cloneSkeleton(templateScene) as THREE.Group;
    const pesKitId = resolvePesKitKey(this.profile);
    const jerseyTex = createJerseyStripTexture(this.profile, pesKitId, compactTextures);
    const shortsTex = getSharedPesKitPartTexture(
      `/textures/kits/${pesKitId}_shorts.jpg`,
      this.profile.appearance.shortsHex,
    );
    const socksTex = getSharedPesKitPartTexture(
      `/textures/kits/${pesKitId}_socks.jpg`,
      this.profile.appearance.socksHex,
    );

    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = !compactTextures;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      if (mesh.geometry && !mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals();
      }
      const nAttr = mesh.geometry?.attributes.normal;
      if (nAttr) {
        let fixed = false;
        for (let ni = 0; ni < nAttr.count; ni++) {
          const nx = nAttr.getX(ni);
          const ny = nAttr.getY(ni);
          const nz = nAttr.getZ(ni);
          const len = Math.hypot(nx, ny, nz);
          if (!Number.isFinite(len) || len < 1e-5) {
            nAttr.setXYZ(ni, 0, 1, 0);
            fixed = true;
          }
        }
        if (fixed) nAttr.needsUpdate = true;
      }

      const name = mesh.name;
      if (name === 'Player_Jersey') {
        mesh.material = makeSafePlayerMaterial(
          new THREE.MeshPhongMaterial({
            map: jerseyTex,
            emissiveMap: jerseyTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.24,
            specular: new THREE.Color('#1a1a1a'),
            shininess: 10,
          }),
        );
      } else if (name === 'Player_Shorts') {
        mesh.material = makeSafePlayerMaterial(
          new THREE.MeshPhongMaterial({
            map: shortsTex,
            emissiveMap: shortsTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.22,
            specular: new THREE.Color('#1a1a1a'),
            shininess: 10,
          }),
        );
      } else if (name === 'Player_Socks') {
        mesh.material = makeSafePlayerMaterial(
          new THREE.MeshPhongMaterial({
            map: socksTex,
            emissiveMap: socksTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.22,
            specular: new THREE.Color('#141414'),
            shininess: 8,
          }),
        );
      } else if (name === 'Ch38_Shoes') {
        const bootCol = new THREE.Color(this.profile.appearance.bootsHex);
        mesh.material = makeSafePlayerMaterial(
          new THREE.MeshPhongMaterial({
            color: bootCol,
            emissive: bootCol,
            emissiveIntensity: 0.20,
            specular: new THREE.Color('#64748b'),
            shininess: 36,
          }),
        );
      } else if (name === 'Ch38_Hair') {
        // Remove unused Mixamo mannequin hair cap from scene graph so it doesn't allocate bone textures
        mesh.visible = false;
        if ((mesh as THREE.SkinnedMesh).skeleton) {
          (mesh as THREE.SkinnedMesh).skeleton.dispose();
        }
      } else if (/body/i.test(name)) {
        const skinCol = new THREE.Color(this.profile.appearance.skinHex);
        mesh.material = makeSafePlayerMaterial(
          new THREE.MeshPhongMaterial({
            color: skinCol,
            emissive: skinCol,
            emissiveIntensity: 0.24,
            specular: new THREE.Color('#221814'),
            shininess: 16,
          }),
        );
        // Remove mannequin head above collar line once if not already stripped on template
        if (mesh.geometry && !mesh.geometry.userData?.headStripped) {
          mesh.geometry = mesh.geometry.clone();
          const geom = mesh.geometry;
          const pos = geom.attributes.position;
          const idx = geom.index;
          if (idx && pos) {
            const oldIndices = idx.array;
            const newIndices: number[] = [];
            for (let i = 0; i < oldIndices.length; i += 3) {
              const a = oldIndices[i];
              const b = oldIndices[i + 1];
              const c = oldIndices[i + 2];
              const midY = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
              const midX = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
              if (midY >= 1.502 && Math.abs(midX) < 0.14) {
                continue;
              }
              newIndices.push(a, b, c);
            }
            geom.setIndex(newIndices);
            geom.computeVertexNormals();
            const bAttr = geom.attributes.normal;
            if (bAttr) {
              let bFixed = false;
              for (let bi = 0; bi < bAttr.count; bi++) {
                const bx = bAttr.getX(bi);
                const by = bAttr.getY(bi);
                const bz = bAttr.getZ(bi);
                if (!Number.isFinite(bx) || Math.hypot(bx, by, bz) < 1e-5) {
                  bAttr.setXYZ(bi, 0, 1, 0);
                  bFixed = true;
                }
              }
              if (bFixed) bAttr.needsUpdate = true;
            }
          }
          geom.userData.headStripped = true;
        }
      }
    });

    this.joints.modelWrap.add(cloned);

    const getMixamoBone = (suffix: string): THREE.Object3D | null =>
      cloned.getObjectByName(`mixamorig5${suffix}`) ||
      cloned.getObjectByName(`mixamorig5:${suffix}`) ||
      null;

    this.boneHead = getMixamoBone('Head');
    this.boneLeftToe = getMixamoBone('LeftToe_End') || getMixamoBone('LeftToeBase');
    this.boneRightToe = getMixamoBone('RightToe_End') || getMixamoBone('RightToeBase');
    this.boneLeftFoot = getMixamoBone('LeftFoot');
    this.boneRightFoot = getMixamoBone('RightFoot');

    // Attach real 3D Head model onto mixamorig5Head
    this.mountHeadModel(headTemplates, compactTextures);

    // 2. Padded goalkeeper gloves on LeftHand & RightHand for keepers
    if (this.profile.position === 'GK') {
      const gloveColor = this.profile.appearance.glovesHex || '#c8ff29';
      const gloveMat = makeSafePlayerMaterial(
        new THREE.MeshPhongMaterial({
          color: gloveColor,
          emissive: new THREE.Color(gloveColor),
          emissiveIntensity: 0.20,
          specular: new THREE.Color('#475569'),
          shininess: 22,
        }),
      );
      const cuffMat = makeSafePlayerMaterial(
        new THREE.MeshPhongMaterial({
          color: '#1e293b',
          emissive: new THREE.Color('#1e293b'),
          emissiveIntensity: 0.16,
          specular: new THREE.Color('#334155'),
          shininess: 14,
        }),
      );
      for (const handSuffix of ['LeftHand', 'RightHand']) {
        const handBone = getMixamoBone(handSuffix);
        if (!handBone) continue;
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.145, 0.044), gloveMat);
        palm.position.set(0, 0.082, 0.004);
        palm.castShadow = true;
        handBone.add(palm);

        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.045, 10), cuffMat);
        cuff.position.set(0, 0.008, 0);
        handBone.add(cuff);
      }
    }

    this.mixer = new THREE.AnimationMixer(cloned);
    this.actions = {};
    clips.forEach((clip) => {
      const act = this.mixer!.clipAction(clip);
      act.setEffectiveWeight(0);
      this.actions[clip.name] = act;
    });

    // Keep core locomotion & GK stance loops playing continuously with smooth weight blending (zero pop)
    (['Idle', 'Walk', 'Dribble', 'Run', 'Sprint', 'GK_Idle', 'GK_Hold'] as const).forEach((name) => {
      const act = this.actions[name];
      if (!act) return;
      act.reset().play();
      const startIdle =
        this.profile.position === 'GK' && this.actions['GK_Idle']
          ? name === 'GK_Idle'
          : name === 'Idle';
      act.setEffectiveWeight(startIdle ? 1 : 0);
    });
  }

  private clearActiveOneShot(): void {
    if (this.activeOneShot) {
      this.activeOneShot.setEffectiveWeight(0);
      this.activeOneShot.stop();
      this.activeOneShot = null;
    }
    this.oneShotTimer = 0;
    this.oneShotDuration = 0;
    this.oneShotMaxWeight = 1;
    this.oneShotClamp = false;
    this.joints.modelWrap.scale.x = this.scaleFactor;
  }

  private playOneShot(
    clipName: string,
    maxDur?: number,
    timeScale = 1,
    startTime = 0,
    maxWeight = 1,
    clampEnd = false,
    initialWeightFrac = 0.08,
  ): void {
    const act = this.actions[clipName];
    if (!act) return;
    if (this.activeOneShot && this.activeOneShot !== act) {
      this.activeOneShot.setEffectiveWeight(0);
      this.activeOneShot.stop();
    }
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = clampEnd;
    act.timeScale = timeScale;
    const clipDur = act.getClip().duration;
    const safeStart = Math.min(startTime, Math.max(0, clipDur - 0.18));
    act.time = safeStart;
    // Start crisp kicks/passes with higher weight so foot strike aligns immediately with ball launch
    act.setEffectiveWeight(initialWeightFrac * maxWeight);
    act.play();
    this.activeOneShot = act;
    this.oneShotMaxWeight = maxWeight;
    this.oneShotClamp = clampEnd;
    const remainingClip = Math.max(0.22, clipDur - safeStart);
    this.oneShotDuration = Math.min(remainingClip / timeScale, maxDur ?? 1.45);
    this.oneShotTimer = this.oneShotDuration;
  }

  public triggerKick(isFinesse = false): void {
    const kind: ReplayOneShotKind = isFinesse && this.actions['Chip'] ? 'chip' : 'kick';
    this.oneShotSeq++;
    this.lastOneShotKind = kind;
    if (kind === 'chip' && this.actions['Chip']) {
      this.playOneShot('Chip', 0.56, 1.72, 0.16, 1, false, 0.68);
    } else if (this.actions['Kick']) {
      this.playOneShot('Kick', 0.54, 1.78, 0.18, 1, false, 0.72);
    }
  }

  public triggerPass(): void {
    this.oneShotSeq++;
    this.lastOneShotKind = 'pass';
    if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.56, 1.48, 0.06, 0.96, false, 0.48);
    } else if (this.actions['Kick']) {
      this.playOneShot('Kick', 0.48, 1.62, 0.14, 0.92, false, 0.52);
    }
  }

  public triggerReceive(): void {
    if (this.activeOneShot) return;
    if (this.actions['Receive']) {
      this.playOneShot('Receive', 0.28, 1.95, 0.08, 0.40, false, 0.20);
    }
  }

  public triggerRainbowFlick(): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'rainbow';
    if (this.actions['Skill_Rainbow']) {
      this.playOneShot('Skill_Rainbow', 0.84, 1.05, 0, 1, false, 0.25);
    } else if (this.actions['Spin']) {
      this.playOneShot('Spin', 0.76, 1.45, 0);
    } else if (this.actions['Chip']) {
      this.playOneShot('Chip', 0.68, 1.35, 0);
    }
  }

  public triggerRouletteSpin(dir: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'roulette';
    if (this.actions['Skill_Roulette']) {
      // Authentic Mixamo 360° soccer spin clip already rotates the hips 360° — mirror X for left/right spin
      this.skillSpinTimer = 0;
      this.joints.modelWrap.scale.x = dir < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_Roulette', 0.78, 1.62, 0.04, 1, false, 0.28);
    } else {
      this.skillSpinTimer = 0.44;
      this.skillSpinDir = dir;
      if (this.actions['Spin']) {
        this.playOneShot('Spin', 0.72, 1.55, 0);
      } else if (this.actions['Pass']) {
        this.playOneShot('Pass', 0.55, 1.65, 0);
      }
    }
  }

  public triggerElastico(side: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'elastico';
    if (this.actions['Skill_Elastico']) {
      this.joints.modelWrap.scale.x = side < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_Elastico', 0.52, 1.18, 0, 1, false, 0.30);
    } else if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.56, 2.05, 0.08, 0.92, false, 0.46);
    } else if (this.actions['Receive']) {
      this.playOneShot('Receive', 0.65, 1.75, 0, 0.85, false, 0.46);
    }
  }

  public triggerHeelChop(side: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'heel_chop';
    if (this.actions['Skill_HeelChop']) {
      this.joints.modelWrap.scale.x = side < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_HeelChop', 0.50, 1.16, 0, 1, false, 0.30);
    } else if (this.actions['Chip']) {
      this.playOneShot('Chip', 0.58, 1.95, 0.08, 0.9, false, 0.44);
    } else if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.55, 1.9, 0.08, 0.9, false, 0.44);
    }
  }

  public triggerStepover(side: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'stepover';
    if (this.actions['Skill_Stepover']) {
      this.joints.modelWrap.scale.x = side < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_Stepover', 0.50, 1.24, 0, 1, false, 0.30);
    } else if (this.actions['Receive']) {
      this.playOneShot('Receive', 0.6, 1.9, 0, 0.8, false, 0.42);
    } else if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.48, 1.95, 0.08, 0.85, false, 0.42);
    }
  }

  public triggerLaneChange(side: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'lane_change';
    if (this.actions['Skill_LaneChange']) {
      this.joints.modelWrap.scale.x = side < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_LaneChange', 0.46, 1.15, 0, 1, false, 0.32);
    } else if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.44, 1.85, 0.08, 0.88, false, 0.44);
    }
  }

  public triggerFakeShot(side: 1 | -1 = 1): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'fake_shot';
    if (this.actions['Skill_FakeShot']) {
      this.joints.modelWrap.scale.x = side < 0 ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('Skill_FakeShot', 0.56, 1.18, 0, 1, false, 0.30);
    } else if (this.actions['Pass']) {
      this.playOneShot('Pass', 0.48, 1.8, 0.1, 0.9, false, 0.45);
    }
  }

  public triggerTackle(): void {
    this.oneShotSeq++;
    this.lastOneShotKind = 'tackle';
    if (this.actions['Tackle']) {
      this.playOneShot('Tackle', 0.88, 1.30, 0, 0.98);
    }
  }

  public triggerDive(diveLeft: boolean): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = diveLeft ? 'gk_dive_left' : 'gk_dive_right';
    const clipName = diveLeft ? 'GK_Dive_Left' : 'GK_Dive_Right';
    if (this.actions[clipName]) {
      this.playOneShot(clipName, 0.96, 1.38, 0);
    } else if (this.actions['GK_Dive']) {
      this.joints.modelWrap.scale.x = diveLeft ? -this.scaleFactor : this.scaleFactor;
      this.playOneShot('GK_Dive', 0.92, 1.75, 0.68);
    }
  }

  public triggerCatch(): void {
    this.clearActiveOneShot();
    this.oneShotSeq++;
    this.lastOneShotKind = 'gk_catch';
    if (this.actions['GK_Catch']) {
      this.playOneShot('GK_Catch', 0.72, 1.35, 0, 1, true);
    }
  }

  public triggerHandParry(): void {
    this.oneShotSeq++;
    this.lastOneShotKind = 'gk_parry';
    if (this.actions['GK_Catch']) {
      this.playOneShot('GK_Catch', 0.56, 1.65, 0);
    }
  }

  public triggerThrow(): void {
    this.oneShotSeq++;
    this.lastOneShotKind = 'gk_throw';
    if (this.actions['GK_Throw']) {
      this.playOneShot('GK_Throw', 0.88, 1.45, 0);
    }
  }

  public triggerReplayOneShot(kind: ReplayOneShotKind): void {
    if (kind === 'kick') this.playOneShot('Kick', 0.62, 1.62, 0.16, 1, false, 0.62);
    else if (kind === 'chip') {
      if (this.actions['Chip']) this.playOneShot('Chip', 0.62, 1.56, 0.14, 1, false, 0.58);
      else this.playOneShot('Kick', 0.62, 1.62, 0.16, 1, false, 0.62);
    } else if (kind === 'pass') {
      if (this.actions['Pass']) this.playOneShot('Pass', 0.52, 1.65, 0.10, 1, false, 0.55);
      else this.playOneShot('Kick', 0.50, 1.62, 0.14, 0.92, false, 0.55);
    } else if (kind === 'tackle') this.playOneShot('Tackle', 0.78, 1.45, 0.06, 0.98, false, 0.42);
    else if (kind === 'rainbow') {
      this.clearActiveOneShot();
      if (this.actions['Skill_Rainbow']) this.playOneShot('Skill_Rainbow', 0.84, 1.05, 0, 1, false, 0.25);
      else if (this.actions['Spin']) this.playOneShot('Spin', 0.76, 1.45, 0);
    } else if (kind === 'roulette') {
      this.clearActiveOneShot();
      if (this.actions['Skill_Roulette']) this.playOneShot('Skill_Roulette', 0.78, 1.62, 0.04, 1, false, 0.28);
      else if (this.actions['Spin']) this.playOneShot('Spin', 0.72, 1.55, 0);
    } else if (kind === 'stepover') {
      this.clearActiveOneShot();
      if (this.actions['Skill_Stepover']) this.playOneShot('Skill_Stepover', 0.50, 1.24, 0, 1, false, 0.30);
    } else if (kind === 'elastico') {
      this.clearActiveOneShot();
      if (this.actions['Skill_Elastico']) this.playOneShot('Skill_Elastico', 0.52, 1.18, 0, 1, false, 0.30);
    } else if (kind === 'heel_chop') {
      this.clearActiveOneShot();
      if (this.actions['Skill_HeelChop']) this.playOneShot('Skill_HeelChop', 0.50, 1.16, 0, 1, false, 0.30);
    } else if (kind === 'lane_change') {
      this.clearActiveOneShot();
      if (this.actions['Skill_LaneChange']) this.playOneShot('Skill_LaneChange', 0.46, 1.15, 0, 1, false, 0.32);
    } else if (kind === 'fake_shot') {
      this.clearActiveOneShot();
      if (this.actions['Skill_FakeShot']) this.playOneShot('Skill_FakeShot', 0.56, 1.18, 0, 1, false, 0.30);
    } else if (kind === 'gk_dive_left' || kind === 'gk_dive_right') {
      const diveLeft = kind === 'gk_dive_left';
      this.clearActiveOneShot();
      const clipName = diveLeft ? 'GK_Dive_Left' : 'GK_Dive_Right';
      if (this.actions[clipName]) {
        this.playOneShot(clipName, 0.96, 1.38, 0);
      } else if (this.actions['GK_Dive']) {
        this.joints.modelWrap.scale.x = diveLeft ? -this.scaleFactor : this.scaleFactor;
        this.playOneShot('GK_Dive', 0.92, 1.75, 0.68);
      }
    } else if (kind === 'gk_catch') this.playOneShot('GK_Catch', 0.72, 1.35, 0, 1, true);
    else if (kind === 'gk_parry') this.playOneShot('GK_Catch', 0.56, 1.65, 0);
    else if (kind === 'gk_throw') this.playOneShot('GK_Throw', 0.88, 1.45, 0);
  }

  public resetPoseForReplay(): void {
    this.clearActiveOneShot();
    this.stopCelebrationClip();
    this.celebrationKind = null;
    this.celebrationElapsed = 0;
    this.celebrationSpinY = 0;
    this.hasLastYaw = false;
    this.smoothedSpeed = 0;
    this.smoothedWalkScale = 1;
    this.smoothedDribbleScale = 1;
    this.smoothedRunScale = 1;
    this.smoothedSprintScale = 1;
    this.joints.modelWrap.rotation.x = 0;
    this.joints.modelWrap.rotation.y = Math.PI;
    this.joints.modelWrap.rotation.z = 0;
    this.joints.modelWrap.scale.x = this.scaleFactor;
    if (this.actions['Idle']) this.actions['Idle'].setEffectiveWeight(1);
    if (this.actions['Walk']) this.actions['Walk'].setEffectiveWeight(0);
    if (this.actions['Dribble']) this.actions['Dribble'].setEffectiveWeight(0);
    if (this.actions['Run']) this.actions['Run'].setEffectiveWeight(0);
    if (this.actions['Sprint']) this.actions['Sprint'].setEffectiveWeight(0);
    if (this.actions['GK_Idle']) this.actions['GK_Idle'].setEffectiveWeight(0);
    if (this.actions['GK_Hold']) this.actions['GK_Hold'].setEffectiveWeight(0);
  }

  private stopCelebrationClip(): void {
    if (this.celebrationAction) {
      this.celebrationAction.setEffectiveWeight(0);
      this.celebrationAction.stop();
      this.celebrationAction = null;
    }
  }

  public triggerCelebration(kind: 'siuuu' | 'sky_point' | 'fist_pump'): void {
    this.clearActiveOneShot();
    this.stopCelebrationClip();
    this.celebrationKind = kind;
    this.celebrationElapsed = 0;
    this.celebrationSpinY = 0;

    const clipName =
      kind === 'siuuu'
        ? 'Celebrate_Siuuu'
        : kind === 'sky_point'
        ? 'Celebrate_Sky'
        : 'Celebrate_Fist';
    const act = this.actions[clipName] || this.actions['Celebrate_Sky'];
    if (act) {
      act.reset();
      if (clipName === 'Celebrate_Sky') {
        act.setLoop(THREE.LoopRepeat, Infinity);
        act.clampWhenFinished = false;
      } else {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      act.timeScale = 1;
      act.setEffectiveWeight(0.25);
      act.play();
      this.celebrationAction = act;
    }
  }

  public setActiveIndicator(active: boolean, colorHex = 0xc8ff29): void {
    if (this.lastRingVisible !== active) {
      this.lastRingVisible = active;
      this.joints.activeRing.visible = active;
      this.joints.nameSprite.visible = active;
    }
    if (active) {
      this.joints.passTargetRing.visible = false;
      if (this.lastRingColor !== colorHex) {
        this.lastRingColor = colorHex;
        (this.joints.activeRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      }
    }
  }

  public setPassTargetIndicator(active: boolean, isExplicitClick = false): void {
    const show = active && !this.joints.activeRing.visible;
    this.joints.passTargetRing.visible = show;
    if (show) {
      const mat = this.joints.passTargetRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(isExplicitClick ? 0x1df59c : 0x38bdf8);
      mat.opacity = isExplicitClick ? 0.95 : 0.56;
      const s = isExplicitClick ? 1.24 : 1.0;
      this.joints.passTargetRing.scale.set(s, s, 1);
    }
  }

  public setNameplateVisible(visible: boolean): void {
    this.joints.nameSprite.visible = visible;
  }

  public updateAnimation(dt: number, speed: number, state: PlayerAnimState): void {
    this.animState = state;

    if (!this.mixer) {
      this.fallbackCapsule.position.y =
        0.85 + Math.abs(Math.sin(performance.now() * 0.008)) * (speed > 0.4 ? 0.05 : 0.01);
      return;
    }

    const isCelebrating =
      state === 'celebrate_siuuu' || state === 'celebrate_sky' || state === 'celebrate_fist';

    if (isCelebrating) {
      const targetKind =
        state === 'celebrate_siuuu'
          ? 'siuuu'
          : state === 'celebrate_sky'
          ? 'sky_point'
          : 'fist_pump';
      if (this.celebrationKind !== targetKind) {
        this.triggerCelebration(targetKind);
      }
      this.celebrationElapsed += dt;
    } else if (this.celebrationKind !== null) {
      this.stopCelebrationClip();
      this.celebrationKind = null;
      this.celebrationElapsed = 0;
      this.celebrationSpinY = 0;
      this.joints.modelWrap.rotation.y = Math.PI;
    }

    this.smoothedSpeed = THREE.MathUtils.damp(this.smoothedSpeed, speed, 18, dt);
    const animSpeed = this.smoothedSpeed;

    // 1. One-shot action envelope with fast-snap attack for kicks/passes + smooth release
    let oneShotWeight = 0;
    const stepDt = Math.max(0, dt);
    if (this.activeOneShot) {
      if (this.oneShotTimer > 0) {
        this.oneShotTimer = Math.max(0, this.oneShotTimer - stepDt);
        const elapsed = this.oneShotDuration - this.oneShotTimer;
        const isFastStrike =
          this.lastOneShotKind === 'kick' ||
          this.lastOneShotKind === 'chip' ||
          this.lastOneShotKind === 'pass' ||
          this.lastOneShotKind === 'tackle';
        const fadeIn = Math.min(1, elapsed / (isFastStrike ? 0.032 : 0.075));
        const fadeOut = this.oneShotClamp ? 1 : Math.min(1, this.oneShotTimer / (isFastStrike ? 0.16 : 0.21));
        const t = Math.min(fadeIn, fadeOut);
        const targetW = t * t * (3 - 2 * t) * this.oneShotMaxWeight;
        oneShotWeight = THREE.MathUtils.damp(
          this.activeOneShot.getEffectiveWeight(),
          targetW,
          isFastStrike ? 38 : 24,
          stepDt,
        );
        this.activeOneShot.setEffectiveWeight(oneShotWeight);
        if (this.oneShotTimer === 0 && !this.oneShotClamp) {
          this.clearActiveOneShot();
          oneShotWeight = 0;
        }
      } else if (this.oneShotClamp) {
        if (state === 'gk_catch') {
          // Cross-fade seamlessly from GK_Catch end pose into breathing GK_Hold loop
          oneShotWeight = THREE.MathUtils.damp(this.activeOneShot.getEffectiveWeight(), 0, 8, stepDt);
          this.activeOneShot.setEffectiveWeight(oneShotWeight);
          if (oneShotWeight < 0.02) {
            this.clearActiveOneShot();
            oneShotWeight = 0;
          }
        } else {
          this.clearActiveOneShot();
          oneShotWeight = 0;
        }
      }
    }

    // 2. Goal celebration clip weight
    let celebWeight = 0;
    if (this.celebrationAction) {
      const fadeIn = Math.min(1, this.celebrationElapsed / 0.16);
      celebWeight = THREE.MathUtils.damp(
        this.celebrationAction.getEffectiveWeight(),
        fadeIn,
        14,
        dt,
      );
      this.celebrationAction.setEffectiveWeight(celebWeight);
    }

    const isHoldingBall = state === 'gk_catch';
    const isGkGuard = state === 'gk_crouch';
    const locoBudget = Math.max(0, 1 - Math.max(oneShotWeight, celebWeight));

    const idleAct = this.actions['Idle'];
    const walkAct = this.actions['Walk'];
    const dribbleAct = this.actions['Dribble'];
    const runAct = this.actions['Run'];
    const sprintAct = this.actions['Sprint'];
    const gkIdleAct = this.actions['GK_Idle'];
    const gkHoldAct = this.actions['GK_Hold'];

    if (idleAct && runAct && sprintAct) {
      let targetIdle = 0;
      let targetWalk = 0;
      let targetDribble = 0;
      let targetRun = 0;
      let targetSprint = 0;
      let targetGkIdle = 0;
      let targetGkHold = 0;

      if (isHoldingBall && gkHoldAct) {
        targetGkHold = 1;
      } else if (isGkGuard && animSpeed < 0.35 && gkIdleAct) {
        targetGkIdle = 1;
      } else if (animSpeed < 0.14) {
        if (isGkGuard && gkIdleAct) targetGkIdle = 1;
        else targetIdle = 1;
      } else if (state === 'dribble') {
        // Dedicated smooth ball-carrier locomotion using symmetric Walk/Run/Sprint cycles
        // (avoids the bouncy, asymmetric Dribble clip so running with the ball feels fluid like FC Mobile)
        if (walkAct && animSpeed < 2.0) {
          const raw = THREE.MathUtils.clamp((animSpeed - 0.14) / 1.86, 0, 1);
          const smooth = raw * raw * (3 - 2 * raw);
          targetIdle = 1 - smooth;
          targetWalk = smooth;
        } else if (animSpeed < 4.55) {
          if (walkAct) {
            const raw = THREE.MathUtils.clamp((animSpeed - 2.0) / 2.55, 0, 1);
            const smooth = raw * raw * (3 - 2 * raw);
            targetWalk = 1 - smooth;
            targetRun = smooth;
          } else {
            const raw = THREE.MathUtils.clamp((animSpeed - 0.14) / 4.41, 0, 1);
            const smooth = raw * raw * (3 - 2 * raw);
            targetIdle = 1 - smooth;
            targetRun = smooth;
          }
        } else {
          const raw = THREE.MathUtils.clamp((animSpeed - 4.55) / 2.1, 0, 1);
          const smooth = raw * raw * (3 - 2 * raw);
          targetRun = 1 - smooth;
          targetSprint = smooth;
        }
      } else if (walkAct && animSpeed < 2.25) {
        const raw = THREE.MathUtils.clamp((animSpeed - 0.14) / 2.11, 0, 1);
        const smooth = raw * raw * (3 - 2 * raw);
        if (isGkGuard && gkIdleAct) targetGkIdle = 1 - smooth;
        else targetIdle = 1 - smooth;
        targetWalk = smooth;
      } else if (animSpeed < 4.4) {
        if (walkAct) {
          const raw = THREE.MathUtils.clamp((animSpeed - 2.25) / 2.15, 0, 1);
          const smooth = raw * raw * (3 - 2 * raw);
          targetWalk = 1 - smooth;
          targetRun = smooth;
        } else {
          const raw = THREE.MathUtils.clamp((animSpeed - 0.14) / 4.26, 0, 1);
          const smooth = raw * raw * (3 - 2 * raw);
          if (isGkGuard && gkIdleAct) targetGkIdle = 1 - smooth;
          else targetIdle = 1 - smooth;
          targetRun = smooth;
        }
      } else {
        const raw = THREE.MathUtils.clamp((animSpeed - 4.4) / 2.55, 0, 1);
        const smooth = raw * raw * (3 - 2 * raw);
        targetRun = 1 - smooth;
        targetSprint = smooth;
      }

      // Slightly quicker, tighter foot turnover when carrying the ball
      const carrierCadence = state === 'dribble' ? 1.07 : 1.0;
      const desiredWalkScale = THREE.MathUtils.clamp((animSpeed / 1.58) * carrierCadence, 0.78, 1.44);
      const desiredDribbleScale = THREE.MathUtils.clamp(animSpeed / 2.82, 0.84, 1.72);
      const desiredRunScale = THREE.MathUtils.clamp((animSpeed / 3.12) * carrierCadence, 0.88, 1.68);
      const desiredSprintScale = THREE.MathUtils.clamp((animSpeed / 4.28) * (state === 'dribble' ? 1.04 : 1.0), 0.96, 1.72);
      this.smoothedWalkScale = THREE.MathUtils.damp(
        this.smoothedWalkScale,
        desiredWalkScale,
        18,
        dt,
      );
      this.smoothedDribbleScale = THREE.MathUtils.damp(
        this.smoothedDribbleScale,
        desiredDribbleScale,
        18,
        dt,
      );
      this.smoothedRunScale = THREE.MathUtils.damp(this.smoothedRunScale, desiredRunScale, 18, dt);
      this.smoothedSprintScale = THREE.MathUtils.damp(
        this.smoothedSprintScale,
        desiredSprintScale,
        18,
        dt,
      );
      if (walkAct) walkAct.timeScale = this.smoothedWalkScale;
      if (dribbleAct) dribbleAct.timeScale = this.smoothedDribbleScale;
      runAct.timeScale = this.smoothedRunScale;
      sprintAct.timeScale = this.smoothedSprintScale;

      const k = 22;
      const nextIdleW = THREE.MathUtils.damp(idleAct.getEffectiveWeight(), targetIdle * locoBudget, k, dt);
      const nextWalkW = walkAct
        ? THREE.MathUtils.damp(walkAct.getEffectiveWeight(), targetWalk * locoBudget, k, dt)
        : 0;
      const nextDribbleW = dribbleAct
        ? THREE.MathUtils.damp(dribbleAct.getEffectiveWeight(), targetDribble * locoBudget, k, dt)
        : 0;
      const nextRunW = THREE.MathUtils.damp(runAct.getEffectiveWeight(), targetRun * locoBudget, k, dt);
      const nextSprintW = THREE.MathUtils.damp(
        sprintAct.getEffectiveWeight(),
        targetSprint * locoBudget,
        k,
        dt,
      );
      idleAct.setEffectiveWeight(nextIdleW);
      if (walkAct) walkAct.setEffectiveWeight(nextWalkW);
      if (dribbleAct) dribbleAct.setEffectiveWeight(nextDribbleW);
      runAct.setEffectiveWeight(nextRunW);
      sprintAct.setEffectiveWeight(nextSprintW);
      if (gkIdleAct) {
        gkIdleAct.setEffectiveWeight(
          THREE.MathUtils.damp(gkIdleAct.getEffectiveWeight(), targetGkIdle * locoBudget, k, dt),
        );
      }
      if (gkHoldAct) {
        gkHoldAct.setEffectiveWeight(
          THREE.MathUtils.damp(gkHoldAct.getEffectiveWeight(), targetGkHold * locoBudget, k, dt),
        );
      }

      // Phase-synchronize Walk (1-cycle), Dribble (2-cycle clip), Run (1-cycle), and Sprint (1-cycle)
      const walkDur = walkAct ? walkAct.getClip().duration : 0;
      const dribbleHalfDur = dribbleAct ? dribbleAct.getClip().duration * 0.5 : 0;
      const runDur = runAct.getClip().duration;
      const sprintDur = sprintAct.getClip().duration;

      let dominantPhase = -1;
      if (nextDribbleW >= nextRunW && nextDribbleW >= nextSprintW && nextDribbleW >= nextWalkW && nextDribbleW > 0.02 && dribbleAct && dribbleHalfDur > 0.05) {
        dominantPhase = (dribbleAct.time % dribbleHalfDur) / dribbleHalfDur;
      } else if (nextRunW >= nextSprintW && nextRunW >= nextWalkW && nextRunW > 0.02 && runDur > 0.05) {
        dominantPhase = (runAct.time % runDur) / runDur;
      } else if (nextSprintW >= nextWalkW && nextSprintW > 0.02 && sprintDur > 0.05) {
        dominantPhase = (sprintAct.time % sprintDur) / sprintDur;
      } else if (nextWalkW > 0.02 && walkAct && walkDur > 0.05) {
        dominantPhase = (walkAct.time % walkDur) / walkDur;
      }

      if (dominantPhase >= 0) {
        if (walkAct && nextWalkW > 0.01 && nextWalkW < nextRunW && walkDur > 0.05) {
          walkAct.time = dominantPhase * walkDur;
        }
        if (dribbleAct && nextDribbleW > 0.01 && nextDribbleW < nextRunW && nextDribbleW < nextSprintW && dribbleHalfDur > 0.05) {
          const halfIdx = Math.floor((dribbleAct.time % (dribbleHalfDur * 2)) / dribbleHalfDur);
          dribbleAct.time = (halfIdx + dominantPhase) * dribbleHalfDur;
        }
        if (nextRunW > 0.01 && nextRunW < nextSprintW && runDur > 0.05) {
          runAct.time = dominantPhase * runDur;
        }
        if (nextSprintW > 0.01 && nextSprintW < nextRunW && sprintDur > 0.05) {
          sprintAct.time = dominantPhase * sprintDur;
        }
      }
    }

    // Athletic FC Mobile sprint drive lean + sharp cut banking
    const currentYaw = this.joints.root.rotation.y;
    let yawDelta = 0;
    if (this.hasLastYaw && dt > 0.001) {
      yawDelta = currentYaw - this.lastYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    }
    this.lastYaw = currentYaw;
    this.hasLastYaw = true;

    const actionDamp = 1 - Math.max(oneShotWeight, celebWeight) * 0.88;
    const isDribblingBall = state === 'dribble' && animSpeed > 0.45;
    const speedRatio = THREE.MathUtils.clamp((animSpeed - 1.0) / 6.8, 0, 1);
    const targetLeanX =
      -(speedRatio * 0.088 + (isDribblingBall ? 0.072 : 0)) * actionDamp;
    const targetBankZ =
      THREE.MathUtils.clamp((yawDelta / Math.max(dt, 0.016)) * (isDribblingBall ? 0.023 : 0.019), -0.16, 0.16) * actionDamp;

    this.joints.modelWrap.rotation.x = THREE.MathUtils.damp(
      this.joints.modelWrap.rotation.x,
      targetLeanX,
      16,
      dt,
    );
    this.joints.modelWrap.rotation.z = THREE.MathUtils.damp(
      this.joints.modelWrap.rotation.z,
      targetBankZ,
      17,
      dt,
    );

    // Optional clean 180-deg SIUUU spin or 360-deg Roulette spin synced smoothly
    if (this.celebrationKind === 'siuuu') {
      const ce = this.celebrationElapsed;
      if (ce >= 0.42 && ce <= 0.94) {
        const p = (ce - 0.42) / 0.52;
        const smoothP = p * p * (3 - 2 * p);
        this.celebrationSpinY = smoothP * Math.PI;
      } else if (ce > 0.94) {
        this.celebrationSpinY = Math.PI;
      }
      this.joints.modelWrap.rotation.y = Math.PI + this.celebrationSpinY;
    } else if (this.skillSpinTimer > 0) {
      this.skillSpinTimer = Math.max(0, this.skillSpinTimer - dt);
      const frac = 1 - this.skillSpinTimer / 0.44;
      this.joints.modelWrap.rotation.y = Math.PI + this.skillSpinDir * frac * Math.PI * 2;
    } else {
      this.joints.modelWrap.rotation.y = THREE.MathUtils.damp(
        this.joints.modelWrap.rotation.y,
        Math.PI,
        12,
        dt,
      );
    }

    this.mixer.update(dt);

    // Dynamic stance-foot turf grounding: sample lowest planted foot/toe bone and keep cleats touching turf cleanly
    const isAirborneClip =
      state === 'celebrate_siuuu' ||
      state === 'gk_dive_left' ||
      state === 'gk_dive_right' ||
      (this.lastOneShotKind === 'rainbow' && this.activeOneShot !== null);
    let targetGroundY = -0.014;
    if (!isAirborneClip && (this.boneLeftToe || this.boneRightToe || this.boneLeftFoot || this.boneRightFoot)) {
      this.joints.root.updateMatrixWorld(true);
      const rootY = this.joints.root.position.y;
      let minClearance = 0.25;
      const sampleBone = (bone: THREE.Object3D | null, soleThickness: number) => {
        if (!bone) return;
        bone.getWorldPosition(this._footScratch);
        const relY = this._footScratch.y - rootY - this.joints.modelWrap.position.y - soleThickness;
        if (relY < minClearance) minClearance = relY;
      };
      sampleBone(this.boneLeftToe, 0.022 * this.scaleFactor);
      sampleBone(this.boneRightToe, 0.022 * this.scaleFactor);
      sampleBone(this.boneLeftFoot, 0.072 * this.scaleFactor);
      sampleBone(this.boneRightFoot, 0.072 * this.scaleFactor);

      // Pull modelWrap slightly down whenever both cleats lift mid-stride so the stance cleat plants solidly on turf
      targetGroundY = THREE.MathUtils.clamp(-minClearance - 0.008, -0.14, 0.025);
    }

    this.smoothedGroundY = THREE.MathUtils.damp(this.smoothedGroundY, targetGroundY, 26, dt);
    this.joints.modelWrap.position.y = this.smoothedGroundY;

    const shadowScale = isAirborneClip
      ? 1.12
      : THREE.MathUtils.clamp(0.98 + Math.min(0.14, animSpeed * 0.015), 0.96, 1.14);
    this.joints.shadowDisc.scale.set(shadowScale, shadowScale, 1);
  }
}
