import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PITCH, StadiumAtmosphere } from './types';
import { preloadPesKitTextures } from './PlayerModel';

/**
 * Local uploaded web assets stored in /public:
 * - /models/football-player.glb (rigged Mixamo footballer with 22 mocap animations)
 * - /models/ball.glb (3D FIFA soccer ball model)
 * - /models/stadium.glb (3D football stadium model)
 * - /models/crowd-spectator.glb (Khronos 3D human spectator model)
 * - /hdr/*.hdr (Poly Haven midday, sunset, and night HDRI skies)
 * - /textures/grass/*.jpg (Poly Haven PBR leafy grass textures)
 * - /textures/seats.jpg, concrete.jpg (stadium textures)
 */
export const UPLOADED_ASSETS = {
  skyMidday: '/hdr/orlando_stadium_1k.hdr',
  skySunset: '/hdr/stadium_01_1k.hdr',
  skyNight: '/hdr/clarens_night_01_1k.hdr',
  ballGlb: '/models/ball.glb',
  ballonDorGlb: '/models/ballondor.glb',
  playerGlb: '/models/football-player.glb',
  playerAnimsGlb: '/models/player-animations.glb',
  stadiumGlb: '/models/stadium.glb',
  goalGlb: '/models/goal.glb',
  pesGoalnetAlbedo: '/textures/goal/pes-goalnet-albedo.png',
  pesGoalnetNormal: '/textures/goal/pes-goalnet-normal.png',
  crowdGlb: '/models/crowd-spectator.glb',
  grassDiff: '/textures/grass/diff.jpg',
  grassNor: '/textures/grass/nor.jpg',
  grassRough: '/textures/grass/rough.jpg',
  seatsTex: '/textures/seats.jpg',
  concreteTex: '/textures/concrete.jpg',
  skillConeGlb: '/models/skill/traffic-cone.glb',
  skillMannequinGlb: '/models/skill/mannequin.glb',
  skillTargetGlb: '/models/skill/target-round.glb',
  skillPylonGlb: '/models/skill/pylon.glb',
  skillFlagGlb: '/models/skill/flag-pole.glb',
} as const;

export type HeadVariantKey =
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
  | 'head_buffon'
  | 'head_yashin'
  | 'head_martinez'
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

const HEAD_URL_MAP: Record<HeadVariantKey, string> = {
  head_messi: '/models/heads/head_messi.glb',
  head_ronaldo: '/models/heads/head_ronaldo.glb',
  head_pele: '/models/heads/head_pele.glb',
  head_maradona: '/models/heads/head_maradona.glb',
  head_cruyff: '/models/heads/head_cruyff.glb',
  head_zidane: '/models/heads/head_zidane.glb',
  head_ronaldinho: '/models/heads/head_ronaldinho.glb',
  head_mbappe: '/models/heads/head_mbappe.glb',
  head_haaland: '/models/heads/head_haaland.glb',
  head_henry: '/models/heads/head_henry.glb',
  head_maldini: '/models/heads/head_maldini.glb',
  head_bellingham: '/models/heads/head_bellingham.glb',
  head_vinicius: '/models/heads/head_vinicius.glb',
  head_rodri: '/models/heads/head_rodri.glb',
  head_neymar: '/models/heads/head_neymar.glb',
  head_salah: '/models/heads/head_salah.glb',
  head_debruyne: '/models/heads/head_debruyne.glb',
  head_kane: '/models/heads/head_kane.glb',
  head_alisson: '/models/heads/head_alisson.glb',
  head_courtois: '/models/heads/head_courtois.glb',
  head_buffon: '/models/heads/head_buffon.glb',
  head_yashin: '/models/heads/head_yashin.glb',
  head_martinez: '/models/heads/head_martinez.glb',
  head_vandijk: '/models/heads/head_vandijk.glb',
  head_lewandowski: '/models/heads/head_lewandowski.glb',
  head_beckham: '/models/heads/head_beckham.glb',
  head_yamal: '/models/heads/head_yamal.glb',
  head_saka: '/models/heads/head_saka.glb',
  head_modric: '/models/heads/head_modric.glb',
  head_pedri: '/models/heads/head_pedri.glb',
  head_palmer: '/models/heads/head_palmer.glb',
  head_valverde: '/models/heads/head_valverde.glb',
  head_raphinha: '/models/heads/head_raphinha.glb',
  head_alvarez: '/models/heads/head_alvarez.glb',
  head_griezmann: '/models/heads/head_griezmann.glb',
  head_rodrygo: '/models/heads/head_rodrygo.glb',
  head_custom: '/models/heads/head_custom.glb',
  head_latino_1: '/models/heads/head_latino_1.glb',
  head_latino_2: '/models/heads/head_latino_2.glb',
  head_euro_1: '/models/heads/head_euro_1.glb',
  head_euro_2: '/models/heads/head_euro_2.glb',
  head_euro_3: '/models/heads/head_euro_3.glb',
  head_afro_1: '/models/heads/head_afro_1.glb',
  head_afro_2: '/models/heads/head_afro_2.glb',
  head_afro_3: '/models/heads/head_afro_3.glb',
  head_mena_1: '/models/heads/head_mena_1.glb',
  head_youth_1: '/models/heads/head_youth_1.glb',
  head_youth_2: '/models/heads/head_youth_2.glb',
};

const CORE_HEAD_KEYS: HeadVariantKey[] = [
  'head_messi',
  'head_ronaldo',
  'head_pele',
  'head_mbappe',
  'head_haaland',
  'head_bellingham',
  'head_alisson',
  'head_courtois',
  'head_custom',
  'head_latino_1',
  'head_euro_1',
  'head_afro_1',
];

const globalHeadCache: HeadTemplateMap = {};
const globalHeadInflight = new Map<HeadVariantKey, Promise<THREE.Group | null>>();
let globalPlayerTemplateCache: PlayerTemplateAsset | null = null;
let globalPlayerTemplateInflight: Promise<PlayerTemplateAsset | null> | null = null;
let globalBallonDorCache: THREE.Group | null = null;
let globalBallonDorInflight: Promise<THREE.Group | null> | null = null;
let globalBallCache: THREE.Group | null = null;
let globalBallInflight: Promise<THREE.Group | null> | null = null;
let globalStadiumCache: THREE.Group | null = null;
let globalStadiumInflight: Promise<THREE.Group | null> | null = null;
let globalGoalCache: {
  model: THREE.Group;
  netAlbedo: THREE.Texture;
  netNormal: THREE.Texture;
} | null = null;
let globalGoalInflight: Promise<{
  model: THREE.Group;
  netAlbedo: THREE.Texture;
  netNormal: THREE.Texture;
} | null> | null = null;
let globalCrowdCache: {
  standingGeo: THREE.BufferGeometry;
  cheeringGeo: THREE.BufferGeometry;
  map: THREE.Texture | null;
} | null = null;
let globalCrowdInflight: Promise<{
  standingGeo: THREE.BufferGeometry;
  cheeringGeo: THREE.BufferGeometry;
  map: THREE.Texture | null;
} | null> | null = null;

export function sanitizeGeometryNormals(geom: THREE.BufferGeometry): void {
  const normAttr = geom.attributes.normal;
  if (!normAttr) return;
  if ((normAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    // Only validate safely via getX/Y/Z/setXYZ up to normAttr.count without touching interleaved position/uv bytes
    let fixed = false;
    for (let i = 0; i < normAttr.count; i++) {
      const nx = normAttr.getX(i);
      const ny = normAttr.getY(i);
      const nz = normAttr.getZ(i);
      const len = Math.hypot(nx, ny, nz);
      if (!Number.isFinite(len) || len < 1e-5) {
        normAttr.setXYZ(i, 0, 1, 0);
        fixed = true;
      } else if (Math.abs(len - 1) > 1e-3) {
        normAttr.setXYZ(i, nx / len, ny / len, nz / len);
        fixed = true;
      }
    }
    if (fixed) normAttr.needsUpdate = true;
    return;
  }
  const arr = normAttr.array as Float32Array;
  let fixed = false;
  for (let i = 0; i < arr.length; i += 3) {
    const nx = arr[i];
    const ny = arr[i + 1];
    const nz = arr[i + 2];
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-5) {
      arr[i] = 0;
      arr[i + 1] = 1;
      arr[i + 2] = 0;
      fixed = true;
    } else if (Math.abs(len - 1) > 1e-3) {
      arr[i] = nx / len;
      arr[i + 1] = ny / len;
      arr[i + 2] = nz / len;
      fixed = true;
    }
  }
  if (fixed) {
    normAttr.needsUpdate = true;
  }
}

export type HeadTemplateMap = Partial<Record<HeadVariantKey, THREE.Group>>;

export interface PlayerTemplateAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  headTemplates?: HeadTemplateMap;
}

export interface SkillArenaAssetTemplates {
  cone: THREE.Group | null;
  mannequin: THREE.Group | null;
  target: THREE.Group | null;
  pylon: THREE.Group | null;
  flag: THREE.Group | null;
}

export class AssetLoader {
  private pmremGenerator: THREE.PMREMGenerator;
  private rgbeLoader = new RGBELoader();
  private gltfLoader = new GLTFLoader();
  private skillLoadingManager = new THREE.LoadingManager();
  private skillGltfLoader: GLTFLoader;
  private texLoader = new THREE.TextureLoader();
  private envCache = new Map<string, THREE.Texture>();
  private defaultStudioEnv: THREE.Texture;
  private skillAssetsCache: SkillArenaAssetTemplates | null = null;

  constructor(renderer: THREE.WebGLRenderer) {
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    this.skillLoadingManager.setURLModifier((url) =>
      url.includes('Textures/colormap.png')
        ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
        : url,
    );
    this.skillGltfLoader = new GLTFLoader(this.skillLoadingManager);
    this.skillGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this.defaultStudioEnv = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  }

  public getDefaultEnv(): THREE.Texture {
    return this.defaultStudioEnv;
  }

  public createProceduralSkyTexture(atmosphere: StadiumAtmosphere): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);

    if (atmosphere === 'midday') {
      grad.addColorStop(0.0, '#1e5aa8');
      grad.addColorStop(0.45, '#599ae6');
      grad.addColorStop(0.7, '#b5d6f7');
      grad.addColorStop(1.0, '#2a3a2f');
    } else if (atmosphere === 'sunset') {
      grad.addColorStop(0.0, '#141d3d');
      grad.addColorStop(0.35, '#563c73');
      grad.addColorStop(0.58, '#d96f49');
      grad.addColorStop(0.72, '#f4b56a');
      grad.addColorStop(1.0, '#1e2620');
    } else {
      grad.addColorStop(0.0, '#040710');
      grad.addColorStop(0.5, '#0b1426');
      grad.addColorStop(0.75, '#17233a');
      grad.addColorStop(1.0, '#091016');
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public async loadStadiumSky(atmosphere: StadiumAtmosphere): Promise<{
    background: THREE.Texture;
    environment: THREE.Texture;
    fromWeb: boolean;
  }> {
    const url =
      atmosphere === 'midday'
        ? UPLOADED_ASSETS.skyMidday
        : atmosphere === 'sunset'
        ? UPLOADED_ASSETS.skySunset
        : UPLOADED_ASSETS.skyNight;

    const resolveEnv = (tex: THREE.Texture) =>
      atmosphere === 'night' ? this.defaultStudioEnv : tex;

    if (this.envCache.has(url)) {
      const cached = this.envCache.get(url)!;
      return { background: cached, environment: resolveEnv(cached), fromWeb: true };
    }

    try {
      const hdr = await this.withTimeout(
        new Promise<THREE.DataTexture>((resolve, reject) => {
          this.rgbeLoader.load(url, resolve, undefined, reject);
        }),
        10000,
      );
      const envMap = this.pmremGenerator.fromEquirectangular(hdr).texture;
      hdr.dispose();
      this.envCache.set(url, envMap);
      return { background: envMap, environment: resolveEnv(envMap), fromWeb: true };
    } catch {
      const fallback = this.createProceduralSkyTexture(atmosphere);
      return { background: fallback, environment: this.defaultStudioEnv, fromWeb: false };
    }
  }

  public createProceduralBall(): THREE.Group {
    const group = new THREE.Group();
    const geo = new THREE.SphereGeometry(PITCH.BALL_RADIUS, 28, 20);
    const mat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.24,
      metalness: 0.12,
      envMapIntensity: 1.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }

  public async loadUploadedBallModel(): Promise<THREE.Group | null> {
    if (globalBallCache) return globalBallCache.clone(true);
    if (!globalBallInflight) {
      globalBallInflight = this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.gltfLoader.load(UPLOADED_ASSETS.ballGlb, resolve, undefined, reject);
        }),
        10000,
      )
        .then((gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim <= 0) return null;

          const targetDiameter = PITCH.BALL_RADIUS * 2;
          const scale = targetDiameter / maxDim;
          model.scale.setScalar(scale);
          model.position.copy(center).multiplyScalar(-scale);

          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });

          const wrapper = new THREE.Group();
          wrapper.add(model);
          globalBallCache = wrapper;
          return wrapper;
        })
        .catch(() => null)
        .finally(() => {
          globalBallInflight = null;
        });
    }
    const loaded = await globalBallInflight;
    return loaded ? loaded.clone(true) : null;
  }

  public async loadBallonDorModel(): Promise<THREE.Group | null> {
    if (globalBallonDorCache) {
      return globalBallonDorCache.clone(true);
    }
    if (!globalBallonDorInflight) {
      globalBallonDorInflight = this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.gltfLoader.load(UPLOADED_ASSETS.ballonDorGlb, resolve, undefined, reject);
        }),
        15000,
      )
        .then((gltf) => {
          gltf.scene.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              m.castShadow = true;
              m.receiveShadow = true;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => {
                if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  (mat as THREE.MeshStandardMaterial).envMapIntensity = 1.65;
                }
              });
            }
          });
          globalBallonDorCache = gltf.scene;
          return gltf.scene;
        })
        .catch(() => null)
        .finally(() => {
          globalBallonDorInflight = null;
        });
    }
    const loaded = await globalBallonDorInflight;
    return loaded ? loaded.clone(true) : null;
  }

  private headCache: HeadTemplateMap = globalHeadCache;

  public async loadHeadTemplates(neededHeads?: HeadVariantKey[]): Promise<HeadTemplateMap> {
    const requested = new Set<HeadVariantKey>(
      neededHeads && neededHeads.length > 0 ? neededHeads : CORE_HEAD_KEYS,
    );
    requested.add('head_custom');

    const keysToLoad = Array.from(requested).filter((k) => !this.headCache[k]);
    if (keysToLoad.length > 0) {
      const loadOne = async (key: HeadVariantKey) => {
        const url = HEAD_URL_MAP[key];
        if (!url) return;
        let promise = globalHeadInflight.get(key);
        if (!promise) {
          promise = this.withTimeout(
            new Promise<{ scene: THREE.Group }>((resolve, reject) => {
              this.gltfLoader.load(url, resolve, undefined, reject);
            }),
            25000,
          )
            .then((gltf) => {
              gltf.scene.traverse((obj) => {
                const m = obj as THREE.Mesh;
                if (m.isMesh) {
                  if (m.geometry) {
                    if (!m.geometry.attributes.normal) {
                      m.geometry.computeVertexNormals();
                    }
                    sanitizeGeometryNormals(m.geometry);
                    m.geometry.userData.sharedGeo = true;
                  }
                  const mats = Array.isArray(m.material) ? m.material : [m.material];
                  mats.forEach((mat) => {
                    const std = mat as THREE.MeshStandardMaterial | undefined;
                    if (std?.map) std.map.userData.sharedTex = true;
                    if (std?.emissiveMap) std.emissiveMap.userData.sharedTex = true;
                  });
                }
              });
              this.headCache[key] = gltf.scene;
              return gltf.scene;
            })
            .catch(() => null)
            .finally(() => {
              globalHeadInflight.delete(key);
            });
          globalHeadInflight.set(key, promise);
        }
        await promise;
      };

      // Load in batches of 6 for fast startup while preventing mobile ArrayBuffer bursts
      for (let i = 0; i < keysToLoad.length; i += 6) {
        await Promise.all(keysToLoad.slice(i, i + 6).map(loadOne));
      }
    }

    return this.headCache;
  }

  public async loadUploadedPlayerTemplate(_neededHeads?: HeadVariantKey[]): Promise<PlayerTemplateAsset | null> {
    if (globalPlayerTemplateCache) {
      return {
        ...globalPlayerTemplateCache,
        headTemplates: this.headCache,
      };
    }
    if (globalPlayerTemplateInflight) {
      return globalPlayerTemplateInflight;
    }

    globalPlayerTemplateInflight = (async () => {
      try {
        // Warm default showcase/match kits in background without blocking 3D player attachment
        void preloadPesKitTextures(['realmadrid_p1', 'barca_p1', 'psg_p1', 'liverpool_p1', 'inter_g1']);

        const [gltf, animGltf] = await Promise.all([
          this.withTimeout(
            new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((resolve, reject) => {
              this.gltfLoader.load(UPLOADED_ASSETS.playerGlb, resolve, undefined, reject);
            }),
            45000,
          ),
          this.withTimeout(
            new Promise<{ animations: THREE.AnimationClip[] }>((resolve, reject) => {
              this.gltfLoader.load(UPLOADED_ASSETS.playerAnimsGlb, resolve, undefined, reject);
            }),
            45000,
          ).catch(() => ({ animations: [] as THREE.AnimationClip[] })),
        ]);
        gltf.scene.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          if (/body/i.test(m.name) && !m.geometry.userData.headStripped) {
            const geom = m.geometry;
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
                if (midY >= 1.502 && Math.abs(midX) < 0.14) continue;
                newIndices.push(a, b, c);
              }
              geom.setIndex(newIndices);
            }
            geom.userData.headStripped = true;
          }
          if (!m.geometry.attributes.normal || /body/i.test(m.name)) {
            m.geometry.computeVertexNormals();
          }
          sanitizeGeometryNormals(m.geometry);
          m.geometry.userData.sharedGeo = true;
        });
        const loaded: PlayerTemplateAsset = {
          scene: gltf.scene,
          animations: animGltf.animations.length > 0 ? animGltf.animations : (gltf.animations || []),
          headTemplates: this.headCache,
        };
        globalPlayerTemplateCache = loaded;
        return loaded;
      } catch {
        return null;
      } finally {
        globalPlayerTemplateInflight = null;
      }
    })();

    return globalPlayerTemplateInflight;
  }

  public async loadCrowdSpectatorAsset(): Promise<{
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  } | null> {
    if (globalCrowdCache) {
      return {
        standingGeo: globalCrowdCache.standingGeo.clone(),
        cheeringGeo: globalCrowdCache.cheeringGeo.clone(),
        map: globalCrowdCache.map,
      };
    }
    if (!globalCrowdInflight) {
      globalCrowdInflight = this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.gltfLoader.load(UPLOADED_ASSETS.crowdGlb, resolve, undefined, reject);
        }),
        10000,
      )
        .then((gltf) => {
          return this.bakeCrowdAssetFromGltf(gltf.scene);
        })
        .then((asset) => {
          if (asset) globalCrowdCache = asset;
          return asset;
        })
        .catch(() => null)
        .finally(() => {
          globalCrowdInflight = null;
        });
    }
    const res = await globalCrowdInflight;
    return res
      ? {
          standingGeo: res.standingGeo.clone(),
          cheeringGeo: res.cheeringGeo.clone(),
          map: res.map,
        }
      : null;
  }

  private bakeCrowdAssetFromGltf(scene: THREE.Group): {
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  } | null {
    try {
      const gltf = { scene };

      let skinned: THREE.SkinnedMesh | null = null;
      let fallbackMesh: THREE.Mesh | null = null;
      gltf.scene.traverse((obj) => {
        if (!skinned && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
          skinned = obj as THREE.SkinnedMesh;
        } else if (!fallbackMesh && (obj as THREE.Mesh).isMesh) {
          fallbackMesh = obj as THREE.Mesh;
        }
      });

      const relaxObj = gltf.scene.getObjectByName('Seated_Relaxed') as THREE.Mesh | undefined;
      const cheerObj = gltf.scene.getObjectByName('Seated_Cheering') as THREE.Mesh | undefined;

      const bakeSingleMesh = (mesh: THREE.Mesh, isPreSeated: boolean): THREE.BufferGeometry => {
        gltf.scene.updateMatrixWorld(true);
        const src = mesh.geometry;
        const posAttr = src.attributes.position as THREE.BufferAttribute;
        const baked = new THREE.BufferGeometry();
        if (src.index) baked.setIndex(src.index.clone());
        if (src.attributes.uv) baked.setAttribute('uv', src.attributes.uv.clone());

        const outPos = new Float32Array(posAttr.count * 3);
        const v = new THREE.Vector3();
        const skinnedMesh = (mesh as THREE.SkinnedMesh).isSkinnedMesh
          ? (mesh as THREE.SkinnedMesh)
          : null;
        if (skinnedMesh) {
          skinnedMesh.skeleton.update();
          for (let i = 0; i < posAttr.count; i++) {
            v.fromBufferAttribute(posAttr, i);
            skinnedMesh.applyBoneTransform(i, v);
            v.applyMatrix4(skinnedMesh.matrixWorld);
            outPos[i * 3] = v.x;
            outPos[i * 3 + 1] = v.y;
            outPos[i * 3 + 2] = v.z;
          }
        } else {
          for (let i = 0; i < posAttr.count; i++) {
            v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
            outPos[i * 3] = v.x;
            outPos[i * 3 + 1] = v.y;
            outPos[i * 3 + 2] = v.z;
          }
        }
        baked.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
        baked.computeBoundingBox();
        const box = baked.boundingBox;
        if (box && !isPreSeated) {
          const cx = (box.min.x + box.max.x) * 0.5;
          const cz = (box.min.z + box.max.z) * 0.5;
          const h = Math.max(0.05, box.max.y - box.min.y);
          const s = 1.68 / h;
          baked.translate(-cx, -box.min.y, -cz);
          baked.scale(s, s, s);
        }
        baked.computeVertexNormals();
        baked.computeBoundingSphere();
        return baked;
      };

      const targetMesh: THREE.Mesh | null = relaxObj ?? skinned ?? fallbackMesh;
      if (!targetMesh) return null;

      let map: THREE.Texture | null = null;
      const mat = Array.isArray(targetMesh.material)
        ? targetMesh.material[0]
        : targetMesh.material;
      if (mat && (mat as THREE.MeshStandardMaterial).map) {
        map = (mat as THREE.MeshStandardMaterial).map!;
        map.colorSpace = THREE.SRGBColorSpace;
      }

      if (relaxObj && cheerObj) {
        const standingGeo = bakeSingleMesh(relaxObj, true);
        const cheeringGeo = bakeSingleMesh(cheerObj, true);
        return { standingGeo, cheeringGeo, map };
      }

      // Fallback rigged GLB path: pose legs/arms into seated position
      const standingGeo = bakeSingleMesh(targetMesh, false);
      const armR = gltf.scene.getObjectByName('Skeleton_arm_joint_R');
      const armL = gltf.scene.getObjectByName('Skeleton_arm_joint_L__4_');
      if (armR) armR.rotateZ(-1.35);
      if (armL) armL.rotateZ(1.35);
      const cheeringGeo = bakeSingleMesh(targetMesh, false);

      return { standingGeo, cheeringGeo, map };
    } catch {
      return null;
    }
  }

  public async loadCrowdSpectatorGeometry(): Promise<THREE.BufferGeometry | null> {
    const asset = await this.loadCrowdSpectatorAsset();
    if (!asset) return null;
    asset.cheeringGeo.dispose();
    return asset.standingGeo;
  }

  public async loadStadiumBowlModel(): Promise<THREE.Group | null> {
    if (globalStadiumCache) return globalStadiumCache.clone(true);
    if (!globalStadiumInflight) {
      globalStadiumInflight = this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.gltfLoader.load(UPLOADED_ASSETS.stadiumGlb, resolve, undefined, reject);
        }),
        20000,
      )
        .then((gltf) => {
          globalStadiumCache = gltf.scene;
          return gltf.scene;
        })
        .catch(() => null)
        .finally(() => {
          globalStadiumInflight = null;
        });
    }
    const loaded = await globalStadiumInflight;
    return loaded ? loaded.clone(true) : null;
  }

  public async loadGoalAsset(): Promise<{
    model: THREE.Group;
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  } | null> {
    if (globalGoalCache) {
      return {
        model: globalGoalCache.model.clone(true),
        netAlbedo: globalGoalCache.netAlbedo,
        netNormal: globalGoalCache.netNormal,
      };
    }
    if (!globalGoalInflight) {
      globalGoalInflight = this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.gltfLoader.load(UPLOADED_ASSETS.goalGlb, resolve, undefined, reject);
        }),
        15000,
      )
        .then((gltf) => {
          const netAlbedo = this.loadRepeatedTexture(UPLOADED_ASSETS.pesGoalnetAlbedo, 22, 8, true);
          const netNormal = this.loadRepeatedTexture(UPLOADED_ASSETS.pesGoalnetNormal, 22, 8, false);
          globalGoalCache = { model: gltf.scene, netAlbedo, netNormal };
          return globalGoalCache;
        })
        .catch(() => null)
        .finally(() => {
          globalGoalInflight = null;
        });
    }
    const loaded = await globalGoalInflight;
    return loaded
      ? {
          model: loaded.model.clone(true),
          netAlbedo: loaded.netAlbedo,
          netNormal: loaded.netNormal,
        }
      : null;
  }

  private async loadSingleGlb(url: string, timeoutMs = 15000): Promise<THREE.Group | null> {
    try {
      const gltf = await this.withTimeout(
        new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          this.skillGltfLoader.load(url, resolve, undefined, reject);
        }),
        timeoutMs,
      );
      return gltf.scene;
    } catch {
      return null;
    }
  }

  public async loadSkillArenaAssets(): Promise<SkillArenaAssetTemplates> {
    if (this.skillAssetsCache) return this.skillAssetsCache;
    const [cone, mannequin, target, pylon, flag] = await Promise.all([
      this.loadSingleGlb(UPLOADED_ASSETS.skillConeGlb),
      this.loadSingleGlb(UPLOADED_ASSETS.skillMannequinGlb),
      this.loadSingleGlb(UPLOADED_ASSETS.skillTargetGlb),
      this.loadSingleGlb(UPLOADED_ASSETS.skillPylonGlb),
      this.loadSingleGlb(UPLOADED_ASSETS.skillFlagGlb),
    ]);
    this.skillAssetsCache = { cone, mannequin, target, pylon, flag };
    return this.skillAssetsCache;
  }

  public loadRepeatedTexture(url: string, rx: number, ry: number, srgb = true): THREE.Texture {
    const tex = this.texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Asset load timeout')), ms)),
    ]);
  }

  public dispose(): void {
    this.envCache.forEach((tex) => tex.dispose());
    this.envCache.clear();
    this.defaultStudioEnv.dispose();
    this.pmremGenerator.dispose();
  }
}
