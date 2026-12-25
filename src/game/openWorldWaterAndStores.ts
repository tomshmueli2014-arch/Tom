import * as THREE from 'three';
import { AABBCollider, sanitizeGlbMaterials } from './openWorldModels';
import {
  CAR_CATALOG,
  CarId,
  HOME_OBJECT_CATALOG,
  HomeObjectId,
  OUTFIT_CATALOG,
  OutfitId,
  OpenWorldTimeOfDay,
} from './openWorldStore';
import { ProceduralTextureSet } from './openWorldTextures';

// =========================================================================
// 1. REALISTIC ANIMATED COASTAL OCEAN SHADER (Waves + Shoreline Foam + Sun Specular)
// =========================================================================
export interface OceanShaderHandle {
  mesh: THREE.Mesh;
  update: (elapsed: number, tod: OpenWorldTimeOfDay) => void;
  dispose: () => void;
}

export function createRealisticOceanShader(initialTod: OpenWorldTimeOfDay): OceanShaderHandle {
  const geo = new THREE.PlaneGeometry(760, 1080, 96, 96);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x064b68) },
    uShallowColor: { value: new THREE.Color(0x139ab0) },
    uSkyHorizon: { value: new THREE.Color(0xffcfa1) },
    uSunColor: { value: new THREE.Color(0xffe9b3) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.24, 0.52).normalize() },
    uShoreX: { value: 149.0 },
    uFoamColor: { value: new THREE.Color(0xf4fbff) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.FrontSide,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float shoreFactor = smoothstep(144.0, 178.0, wp.x);
        float w1 = sin(wp.x * 0.14 + uTime * 1.15 + wp.z * 0.04) * 0.22;
        float w2 = sin(wp.z * 0.19 - uTime * 0.92 + wp.x * 0.06) * 0.14;
        float w3 = cos((wp.x + wp.z) * 0.28 + uTime * 1.65) * 0.07;
        float h = (w1 + w2 + w3) * (0.35 + 0.65 * shoreFactor);
        wp.y += h;
        vWorldPos = wp.xyz;
        vWave = h;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uShoreX;
      uniform vec3 uFoamColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec2 p = vWorldPos.xz;
        float nx = cos(p.x * 0.14 + uTime * 1.15 + p.y * 0.04) * 0.08
                 + sin(p.x * 0.45 - uTime * 1.8 + p.y * 0.22) * 0.04;
        float nz = cos(p.y * 0.19 - uTime * 0.92 + p.x * 0.06) * 0.07
                 + cos(p.y * 0.42 + uTime * 1.5 - p.x * 0.18) * 0.04;
        vec3 N = normalize(vec3(-nx, 1.0, -nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Shallow turquoise near coast blending to deep ocean blue
        float depth = smoothstep(uShoreX - 2.0, uShoreX + 95.0, p.x);
        vec3 waterCol = mix(uShallowColor, uDeepColor, depth);

        // Fresnel sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 col = mix(waterCol, uSkyHorizon * 0.95, clamp(fresnel * 0.72, 0.0, 0.78));

        // Crisp sun sparkle specular
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float broadSpec = pow(max(dot(N, H), 0.0), 16.0) * 0.22;
        col += uSunColor * (spec * 1.35 + broadSpec);

        // Animated shoreline surf foam lapping onto the beach
        float distShore = p.x - uShoreX;
        float surfWave = sin(distShore * 0.85 - uTime * 1.9 + sin(p.y * 0.12) * 1.8);
        float shoreLine = smoothstep(10.0, 0.0, abs(distShore - 2.5));
        float foam = smoothstep(0.45, 0.9, surfWave) * shoreLine;
        float edgeFoam = smoothstep(2.8, 0.2, distShore) * smoothstep(-3.0, 0.0, distShore);
        // Subtle wave crest whitecaps in open sea
        float crest = smoothstep(0.24, 0.38, vWave) * 0.22;
        col = mix(col, uFoamColor, clamp(foam * 0.65 + edgeFoam * 0.7 + crest, 0.0, 0.85));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(524, -0.1, 0); // West edge starts right at x=144 — zero grass covering the ocean!
  mesh.frustumCulled = false;

  const applyTod = (tod: OpenWorldTimeOfDay) => {
    if (tod === 'night') {
      uniforms.uDeepColor.value.setHex(0x041929);
      uniforms.uShallowColor.value.setHex(0x09344a);
      uniforms.uSkyHorizon.value.setHex(0x1f3054);
      uniforms.uSunColor.value.setHex(0xcbd5f5);
      uniforms.uSunDir.value.set(-0.4, 0.42, -0.7).normalize();
      uniforms.uFoamColor.value.setHex(0x8aa7bd);
    } else if (tod === 'day') {
      uniforms.uDeepColor.value.setHex(0x04577d);
      uniforms.uShallowColor.value.setHex(0x17b2c4);
      uniforms.uSkyHorizon.value.setHex(0xd4eeff);
      uniforms.uSunColor.value.setHex(0xfffbe6);
      uniforms.uSunDir.value.set(0.42, 0.72, 0.5).normalize();
      uniforms.uFoamColor.value.setHex(0xffffff);
    } else {
      uniforms.uDeepColor.value.setHex(0x064866);
      uniforms.uShallowColor.value.setHex(0x158fa8);
      uniforms.uSkyHorizon.value.setHex(0xffcb9c);
      uniforms.uSunColor.value.setHex(0xffdf9e);
      uniforms.uSunDir.value.set(0.62, 0.24, 0.52).normalize();
      uniforms.uFoamColor.value.setHex(0xfef3e6);
    }
  };
  applyTod(initialTod);

  return {
    mesh,
    update: (elapsed: number, tod: OpenWorldTimeOfDay) => {
      uniforms.uTime.value = elapsed;
      applyTod(tod);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

// =========================================================================
// 2. FAST GLB INSTANCING & NORMALIZING (1 Draw Call Per Real Web Model!)
// =========================================================================
export interface GlbInstanceTransform {
  x: number;
  y?: number;
  z: number;
  rotY?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  tintHex?: number;
}

export function buildInstancedFromGlb(
  sourceScene: THREE.Group,
  transforms: GlbInstanceTransform[],
  opts?: {
    normalizeBy?: 'height' | 'maxHoriz';
    targetSize?: number;
    sinkY?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    tintable?: boolean;
  },
): THREE.InstancedMesh | null {
  if (transforms.length === 0) return null;
  let firstMesh: THREE.Mesh | null = null;
  sourceScene.updateMatrixWorld(true);
  sourceScene.traverse((obj) => {
    if (!firstMesh && (obj as THREE.Mesh).isMesh) firstMesh = obj as THREE.Mesh;
  });
  if (!firstMesh) return null;

  const mesh = firstMesh as THREE.Mesh;
  const rawGeo = mesh.geometry.clone();
  rawGeo.applyMatrix4(mesh.matrixWorld);
  rawGeo.computeBoundingBox();
  const bb = rawGeo.boundingBox!;
  const size = bb.getSize(new THREE.Vector3());
  const center = bb.getCenter(new THREE.Vector3());

  const target = opts?.targetSize ?? 10;
  const byHeight = (opts?.normalizeBy ?? 'height') === 'height';
  const baseScale = target / Math.max(0.001, byHeight ? size.y : Math.max(size.x, size.z));
  const sinkY = opts?.sinkY ?? 0;

  // Pivot cleanly at bottom-center (0, 0, 0)
  rawGeo.translate(-center.x, -bb.min.y, -center.z);
  rawGeo.scale(baseScale, baseScale, baseScale);
  if (sinkY !== 0) rawGeo.translate(0, sinkY, 0);

  let mat: THREE.Material;
  const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (srcMat instanceof THREE.MeshStandardMaterial) {
    const m = srcMat.clone();
    if (opts?.tintable) m.vertexColors = false;
    m.envMapIntensity = 1.25;
    if (m.map) m.map.anisotropy = 4;
    if (m.normalMap) {
      m.normalMap.anisotropy = 4;
      m.normalScale.set(1.15, 1.15);
    }
    if (m.roughnessMap) m.roughnessMap.anisotropy = 4;
    mat = m;
  } else {
    mat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  }

  const inst = new THREE.InstancedMesh(rawGeo, mat, transforms.length);
  inst.castShadow = opts?.castShadow ?? false;
  inst.receiveShadow = opts?.receiveShadow ?? true;
  inst.frustumCulled = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  transforms.forEach((tr, i) => {
    const s = tr.scale ?? 1;
    dummy.position.set(tr.x, tr.y ?? 0, tr.z);
    dummy.rotation.set(0, tr.rotY ?? 0, 0);
    dummy.scale.set(tr.scaleX ?? s, tr.scaleY ?? s, tr.scaleZ ?? s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    if (opts?.tintable && tr.tintHex !== undefined) {
      inst.setColorAt(i, col.setHex(tr.tintHex));
    }
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

export function buildNormalizedGlbProp(
  sourceScene: THREE.Group,
  targetSize: number,
  normalizeBy: 'height' | 'maxHoriz' | 'length' = 'height',
  sinkY = 0,
  rotY = 0,
  opts?: { castShadow?: boolean; envMapIntensity?: number },
): THREE.Group {
  const wrap = new THREE.Group();
  const clone = sourceScene.clone(true);
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const denom =
    normalizeBy === 'height'
      ? rawSize.y
      : Math.max(rawSize.x, rawSize.z);
  const s = targetSize / Math.max(0.001, denom);
  clone.scale.setScalar(s);
  clone.rotation.y = rotY;
  // Auto-align long hull along +Z for boats/cars when normalizeBy === 'length'
  if (normalizeBy === 'length' && rawSize.x > rawSize.z) {
    clone.rotation.y += Math.PI * 0.5;
  }
  clone.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(clone);
  const center = sb.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, sinkY - sb.min.y, -center.z);
  sanitizeGlbMaterials(clone, {
    castShadow: opts?.castShadow ?? false,
    receiveShadow: true,
    maxAnisotropy: 4,
  });
  const envBoost = opts?.envMapIntensity ?? 1.25;
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.envMapIntensity = envBoost;
        if (m.normalMap) m.normalScale.set(1.15, 1.15);
      }
    }
  });
  wrap.add(clone);
  return wrap;
}

// =========================================================================
// 3. DRIVABLE WATERCRAFT (Speedboat, Jet Ski, Luxury Motor Yacht, Sailboat)
// =========================================================================
export interface DrivableBoat {
  id: string;
  name: string;
  modelUrl: string;
  targetLength: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  helmOffset: { x: number; y: number; z: number };
  root: THREE.Group;
  bodyTilt: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  homePos: { x: number; z: number; yaw: number };
  upgradedGlb: boolean;
  wakeMesh: THREE.Mesh;
}

export function createDrivableBoats(): DrivableBoat[] {
  const specs: Array<{
    id: string;
    name: string;
    modelUrl: string;
    targetLength: number;
    maxSpeed: number;
    accel: number;
    turnRate: number;
    helmOffset: { x: number; y: number; z: number };
    x: number;
    z: number;
    yaw: number;
    color: number;
  }> = [
    {
      id: 'speedboat',
      name: 'Red Speedboat',
      modelUrl: '/models/openworld/red-speedboat.glb',
      targetLength: 9.2,
      maxSpeed: 28,
      accel: 15,
      turnRate: 1.85,
      helmOffset: { x: 0, y: 0.72, z: -0.6 },
      x: 168,
      z: 36,
      yaw: Math.PI * 0.5,
      color: 0xdc2626,
    },
    {
      id: 'jetski',
      name: 'Jet Ski X',
      modelUrl: '/models/openworld/jet-ski.glb',
      targetLength: 4.0,
      maxSpeed: 31,
      accel: 19,
      turnRate: 2.35,
      helmOffset: { x: 0, y: 0.6, z: -0.25 },
      x: 158,
      z: 59,
      yaw: Math.PI * 0.45,
      color: 0x06b6d4,
    },
    {
      id: 'motor_yacht',
      name: 'Palm Bay Motor Yacht',
      modelUrl: '/models/openworld/luxury-motor-yacht.glb',
      targetLength: 19.5,
      maxSpeed: 19,
      accel: 8.5,
      turnRate: 0.95,
      helmOffset: { x: 0, y: 2.55, z: 1.2 },
      x: 196,
      z: 18,
      yaw: Math.PI * 0.15,
      color: 0xf8fafc,
    },
    {
      id: 'sail_yacht',
      name: 'Blue Sailing Yacht',
      modelUrl: '/models/openworld/blue-hull-sailing-yacht.glb',
      targetLength: 16.5,
      maxSpeed: 16.5,
      accel: 7.5,
      turnRate: 1.05,
      helmOffset: { x: 0, y: 1.15, z: -2.4 },
      x: 204,
      z: 74,
      yaw: -Math.PI * 0.25,
      color: 0x1d4ed8,
    },
  ];

  const wakeGeo = new THREE.PlaneGeometry(3.2, 8.5);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  return specs.map((sp) => {
    const root = new THREE.Group();
    const bodyTilt = new THREE.Group();
    root.add(bodyTilt);
    root.position.set(sp.x, 0.0, sp.z);
    root.rotation.y = sp.yaw;

    // Lightweight starter boat placeholder until real GLB upgrades right after intro
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(sp.targetLength * 0.34, sp.targetLength * 0.14, sp.targetLength * 0.85),
      new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.32, metalness: 0.18 }),
    );
    hull.position.y = sp.targetLength * 0.06;
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(sp.targetLength * 0.26, sp.targetLength * 0.13, sp.targetLength * 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
    );
    cab.position.set(0, sp.targetLength * 0.18, -sp.targetLength * 0.08);
    bodyTilt.add(hull, cab);

    const wakeMesh = new THREE.Mesh(wakeGeo.clone(), wakeMat.clone());
    wakeMesh.position.set(0, 0.04, -sp.targetLength * 0.65);
    root.add(wakeMesh);

    return {
      id: sp.id,
      name: sp.name,
      modelUrl: sp.modelUrl,
      targetLength: sp.targetLength,
      maxSpeed: sp.maxSpeed,
      accel: sp.accel,
      turnRate: sp.turnRate,
      helmOffset: sp.helmOffset,
      root,
      bodyTilt,
      pos: new THREE.Vector3(sp.x, 0.0, sp.z),
      yaw: sp.yaw,
      speed: 0,
      homePos: { x: sp.x, z: sp.z, yaw: sp.yaw },
      upgradedGlb: false,
      wakeMesh,
    };
  });
}

// =========================================================================
// 4. OPEN WALK-IN 3D STORES (Look at real 3D items & buy directly!)
// =========================================================================
export type StoreItemKind = 'outfit' | 'furniture' | 'car';

export interface StoreDisplayItem {
  kind: StoreItemKind;
  store: 'drip' | 'furniture' | 'cars';
  id: OutfitId | HomeObjectId | CarId;
  name: string;
  subtitle: string;
  price: number;
  worldPos: THREE.Vector3;
  turntable: THREE.Group;
  pedestalGlowMat: THREE.MeshBasicMaterial;
  placeholderMesh?: THREE.Object3D;
  upgradedGlb: boolean;
}

export interface WalkInStoreSystem {
  group: THREE.Group;
  items: StoreDisplayItem[];
  colliders: AABBCollider[];
  storeCenters: {
    drip: { x: number; z: number };
    furniture: { x: number; z: number };
    cars: { x: number; z: number };
  };
}

function makeOverheadSign(title: string, subtitle: string, accentHex: string, width: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#07111e';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 174, 1024, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 82px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 512, 92);
  ctx.fillStyle = accentHex;
  ctx.font = '700 32px sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 512, 146);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.BoxGeometry(width, 1.9, 0.35),
    new THREE.MeshBasicMaterial({ map: t }),
  );
}

export function buildOpenWalkInStorePavilions(tex: ProceduralTextureSet): WalkInStoreSystem {
  const group = new THREE.Group();
  const items: StoreDisplayItem[] = [];
  const colliders: AABBCollider[] = [];

  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: 0.25, metalness: 0.1 });
  const darkMarbleMat = new THREE.MeshStandardMaterial({ color: 0x161f2d, roughness: 0.24, metalness: 0.45 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.65 });

  const makePavilion = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    title: string,
    subtitle: string,
    accentHex: string,
    floorMat: THREE.Material,
  ) => {
    const pg = new THREE.Group();
    pg.position.set(cx, 0, cz);

    // Seamless walkable marble floor (zero step-up snag!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), floorMat);
    floor.position.y = 0.04;
    floor.receiveShadow = true;
    pg.add(floor);

    // Back wall (east side) + cantilevered floating luxury roof so WEST side faces road wide open!
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, h, d), slateMat);
    backWall.position.set(w * 0.5 - 0.22, h * 0.5, 0);
    backWall.receiveShadow = true;
    pg.add(backWall);

    // Side structural pillars only — keeping store open & airy!
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 0, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.48, h, 0.48), slateMat);
        col.position.set(sx * (w * 0.46), h * 0.5, sz * (d * 0.46));
        pg.add(col);
      }
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 0.45, d + 1.8), slateMat);
    roof.position.set(0, h + 0.18, 0);
    pg.add(roof);

    const fasciaStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, d + 1.8),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    fasciaStrip.position.set(-w * 0.5 - 0.85, h + 0.05, 0);
    pg.add(fasciaStrip);

    // Overhead illuminated storefront sign facing Legends Way (West)
    const sign = makeOverheadSign(title, subtitle, accentHex, d * 0.82);
    sign.position.set(-w * 0.5 - 0.9, h + 1.35, 0);
    sign.rotation.y = -Math.PI / 2;
    pg.add(sign);

    // Warm interior ambient light
    const light = new THREE.PointLight(0xfff1d6, 9, 26, 1.5);
    light.position.set(0, h - 0.7, 0);
    pg.add(light);

    group.add(pg);
    // Only collide with back wall — walk straight in from West, North, or South!
    colliders.push({
      minX: cx + w * 0.5 - 0.65,
      maxX: cx + w * 0.5 + 0.25,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  // --- A. ATELIER DRIP (Walk-in 3D Outfit Boutique) ---
  const dripCenter = { x: 34, z: 26 };
  makePavilion(dripCenter.x, dripCenter.z, 15, 17, 6.4, 'Atelier Drip', 'Walk Up To Outfits To Buy', '#f43f5e', marbleMat);
  OUTFIT_CATALOG.forEach((outfit, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = dripCenter.x - 1.5 + col * 4.4;
    const pz = dripCenter.z - 5.2 + row * 5.2;

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.36, 20),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.6 }),
    );
    ped.position.set(px, 0.25, pz);
    const glowMat = new THREE.MeshBasicMaterial({ color: outfit.jerseyAccent, side: THREE.DoubleSide });
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.15, 24), glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(px, 0.13, pz);
    group.add(ped, glow);

    const tt = new THREE.Group();
    tt.position.set(px, 0.44, pz);
    // Lightweight sculpted jersey bust placeholder until blank-soccer-jersey.glb attaches
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.72, 0.26),
      new THREE.MeshStandardMaterial({ color: outfit.jerseyPrimary, roughness: 0.62 }),
    );
    torso.position.y = 1.2;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.18, 0.28),
      new THREE.MeshStandardMaterial({ color: outfit.jerseySecondary, roughness: 0.5 }),
    );
    stripe.position.y = 1.22;
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8),
      slateMat,
    );
    stand.position.y = 0.45;
    tt.add(stand, torso, stripe);
    group.add(tt);

    items.push({
      kind: 'outfit',
      store: 'drip',
      id: outfit.id,
      name: outfit.name,
      subtitle: outfit.styleTag,
      price: outfit.price,
      worldPos: new THREE.Vector3(px, 1.2, pz),
      turntable: tt,
      pedestalGlowMat: glowMat,
      placeholderMesh: torso,
      upgradedGlb: false,
    });
  });

  // --- B. CASA LIVING (Walk-in 3D Home Objects Showroom) ---
  const furnCenter = { x: 34, z: 4 };
  makePavilion(furnCenter.x, furnCenter.z, 15, 18, 6.4, 'Casa Living', 'Inspect 3D Decor & Buy', '#38bdf8', marbleMat);
  HOME_OBJECT_CATALOG.forEach((obj, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 3);
    const px = furnCenter.x - 1.8 + col * 5.0;
    const pz = furnCenter.z - 5.4 + row * 5.4;

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.24, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }),
    );
    ped.position.set(px, 0.19, pz);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const glow = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.38, 24), glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(px, 0.13, pz);
    group.add(ped, glow);

    const tt = new THREE.Group();
    tt.position.set(px, 0.31, pz);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 }),
    );
    box.position.y = 0.35;
    tt.add(box);
    group.add(tt);

    items.push({
      kind: 'furniture',
      store: 'furniture',
      id: obj.id,
      name: obj.name,
      subtitle: obj.category,
      price: obj.price,
      worldPos: new THREE.Vector3(px, 1.0, pz),
      turntable: tt,
      pedestalGlowMat: glowMat,
      placeholderMesh: box,
      upgradedGlb: false,
    });
  });

  // --- C. APEX MOTORS (Real Open-Air Asphalt Parking Lot Car Dealership!) ---
  const carCenter = { x: 38, z: -18 };
  const lotW = 34;
  const lotD = 32;
  const lotGroup = new THREE.Group();
  lotGroup.position.set(carCenter.x, 0, carCenter.z);

  const asphaltLot = new THREE.Mesh(
    new THREE.BoxGeometry(lotW, 0.08, lotD),
    new THREE.MeshStandardMaterial({ map: tex.asphaltMap, color: 0x3f4754, roughness: 0.88, metalness: 0.05 }),
  );
  asphaltLot.position.y = 0.01;
  asphaltLot.receiveShadow = true;
  lotGroup.add(asphaltLot);

  // Concrete perimeter curbing along back/north/south (West entrance WIDE OPEN to Legends Way!)
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.82 });
  const curbBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, lotD), curbMat);
  curbBack.position.set(lotW * 0.5 - 0.22, 0.11, 0);
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.22, 0.45), curbMat);
  curbN.position.set(0, 0.11, -lotD * 0.5 + 0.22);
  const curbS = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.22, 0.45), curbMat);
  curbS.position.set(0, 0.11, lotD * 0.5 - 0.22);
  lotGroup.add(curbBack, curbN, curbS);

  // Small glass dealership office canopy at the east rear of the lot
  const office = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.4, 14.0),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.26, metalness: 0.65 }),
  );
  office.position.set(lotW * 0.5 - 4.0, 2.2, 0);
  const officeGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 3.2, 11.8),
    new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.45 }),
  );
  officeGlass.position.set(lotW * 0.5 - 7.65, 1.8, 0);
  lotGroup.add(office, officeGlass);

  // Iconic dealership street-side pylon archway & sign
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), slateMat);
  archL.position.set(-lotW * 0.5 + 0.6, 3.1, -6.5);
  const archR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), slateMat);
  archR.position.set(-lotW * 0.5 + 0.6, 3.1, 6.5);
  const archSign = makeOverheadSign('Apex Motors Lot', 'Click Any Car To Inspect & Buy', '#f59e0b', 15.2);
  archSign.position.set(-lotW * 0.5 + 0.6, 6.45, 0);
  archSign.rotation.y = -Math.PI / 2;
  lotGroup.add(archL, archR, archSign);

  // Dealership parking-lot light poles + colorful pennant flag lines
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.35 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (const lz of [-lotD * 0.44, lotD * 0.44]) {
    for (const lx of [-lotW * 0.38, 0, lotW * 0.25]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8), poleMat);
      pole.position.set(lx, 3.6, lz);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.65), bulbMat);
      lamp.position.set(lx, 7.2, lz);
      lotGroup.add(pole, lamp);
    }
  }
  const flagCols = [0xf59e0b, 0xef4444, 0xf8fafc, 0x38bdf8];
  for (let i = 0; i < 16; i++) {
    const fz = -lotD * 0.42 + i * ((lotD * 0.84) / 15);
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.65, 3),
      new THREE.MeshBasicMaterial({ color: flagCols[i % flagCols.length] }),
    );
    flag.rotation.x = Math.PI;
    flag.position.set(-lotW * 0.5 + 0.8, 5.2, fz);
    lotGroup.add(flag);
  }
  const lotGlow = new THREE.PointLight(0xfff1d6, 12, 36, 1.3);
  lotGlow.position.set(-2, 8, 0);
  lotGroup.add(lotGlow);

  // Back wall collider only (office + east curb) — drive or walk right into the parking lot!
  colliders.push({
    minX: carCenter.x + lotW * 0.5 - 7.8,
    maxX: carCenter.x + lotW * 0.5 + 0.5,
    minZ: carCenter.z - 7.2,
    maxZ: carCenter.z + 7.2,
  });
  group.add(lotGroup);

  const lineWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  CAR_CATALOG.forEach((car, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = carCenter.x - 9.0 + col * 10.5;
    const pz = carCenter.z - 7.2 + row * 14.4;

    // Painted white parking bay lines flanking each car!
    const stripeL = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.14), lineWhiteMat);
    stripeL.rotation.x = -Math.PI / 2;
    stripeL.position.set(px, 0.065, pz - 2.35);
    const stripeR = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.14), lineWhiteMat);
    stripeR.rotation.x = -Math.PI / 2;
    stripeR.position.set(px, 0.065, pz + 2.35);
    const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 2.5), curbMat);
    wheelStop.position.set(px + 2.4, 0.1, pz);
    const glowMat = new THREE.MeshBasicMaterial({ color: car.accentHex, side: THREE.DoubleSide });
    const bayHalo = new THREE.Mesh(new THREE.RingGeometry(2.75, 2.95, 32), glowMat);
    bayHalo.rotation.x = -Math.PI / 2;
    bayHalo.position.set(px, 0.07, pz);
    group.add(stripeL, stripeR, wheelStop, bayHalo);

    // Clickable invisible raycast hitbox so clicking ANY car in the parking lot opens Marcus's sales pitch!
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.2, 3.0),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.position.set(px, 1.1, pz);
    hitbox.userData.storeCarId = car.id;
    group.add(hitbox);

    const tt = new THREE.Group();
    tt.position.set(px, 0.08, pz);
    tt.rotation.y = -Math.PI * 0.52;
    group.add(tt);

    items.push({
      kind: 'car',
      store: 'cars',
      id: car.id,
      name: car.name,
      subtitle: `${car.brand} · ${Math.round(car.topSpeedMps * 3.6)} km/h`,
      price: car.price,
      worldPos: new THREE.Vector3(px, 1.0, pz),
      turntable: tt,
      pedestalGlowMat: glowMat,
      upgradedGlb: false,
    });
  });

  // Unused dark marble reference guard
  void darkMarbleMat;

  return {
    group,
    items,
    colliders,
    storeCenters: { drip: dripCenter, furniture: furnCenter, cars: carCenter },
  };
}

// =========================================================================
// 5. OPEN LUSH CENTRAL PARK (Zero Fences — Walk & Drive Freely!)
// =========================================================================
export function buildCentralPark(tex: ProceduralTextureSet): {
  group: THREE.Group;
  fountainSpot: { x: number; z: number };
  benchSpots: Array<{ x: number; z: number; rotY: number }>;
  treeSpots: Array<{ x: number; z: number; kind: 'oak' | 'maple'; scale: number }>;
} {
  const g = new THREE.Group();
  const cx = -50;
  const cz = -58;

  // Lush rolling emerald meadow lawn
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 42),
    new THREE.MeshStandardMaterial({ color: 0x2f6b32, roughness: 0.94 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(cx, -0.04, cz);
  lawn.receiveShadow = true;
  g.add(lawn);

  // Winding paved sandstone paths radiating from center fountain plaza
  const pathMat = new THREE.MeshStandardMaterial({ map: tex.sidewalkMap, color: 0xe6dcc9, roughness: 0.8 });
  const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(52, 4.6), pathMat);
  pathEW.rotation.x = -Math.PI / 2;
  pathEW.position.set(cx, -0.015, cz);
  const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 40), pathMat);
  pathNS.rotation.x = -Math.PI / 2;
  pathNS.position.set(cx, -0.012, cz);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.2, 32), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(cx, -0.008, cz);
  g.add(pathEW, pathNS, plaza);

  // Decorative Park Signpost (non-blocking)
  const sign = makeOverheadSign('Palm Bay Park', 'Open Lawn · Walk & Drive', '#4ade80', 7.2);
  sign.position.set(-25, 3.2, -58);
  sign.rotation.y = Math.PI * 0.5;
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  sPost.position.set(-25, 1.5, -58);
  g.add(sign, sPost);

  const benchSpots = [
    { x: cx - 8.5, z: cz - 3.6, rotY: 0 },
    { x: cx + 8.5, z: cz - 3.6, rotY: 0 },
    { x: cx - 8.5, z: cz + 3.6, rotY: Math.PI },
    { x: cx + 8.5, z: cz + 3.6, rotY: Math.PI },
  ];

  const treeSpots: Array<{ x: number; z: number; kind: 'oak' | 'maple'; scale: number }> = [
    { x: -68, z: -72, kind: 'oak', scale: 1.15 },
    { x: -62, z: -46, kind: 'maple', scale: 1.0 },
    { x: -42, z: -74, kind: 'oak', scale: 1.2 },
    { x: -34, z: -44, kind: 'maple', scale: 1.05 },
    { x: -72, z: -56, kind: 'oak', scale: 1.08 },
    { x: -36, z: -69, kind: 'oak', scale: 0.95 },
    { x: -65, z: -64, kind: 'maple', scale: 0.92 },
    // Extra coastal park & hills canopy
    { x: -112, z: 6, kind: 'oak', scale: 1.2 },
    { x: -118, z: -52, kind: 'maple', scale: 1.1 },
    { x: 112, z: -26, kind: 'oak', scale: 1.05 },
    { x: 42, z: 72, kind: 'maple', scale: 1.12 },
    { x: -32, z: -98, kind: 'oak', scale: 1.15 },
    { x: 48, z: -102, kind: 'maple', scale: 1.1 },
  ];

  return { group: g, fountainSpot: { x: cx, z: cz }, benchSpots, treeSpots };
}
