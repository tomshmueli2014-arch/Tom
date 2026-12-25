import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CarDef, HOME_OBJECT_CATALOG, HomeObjectId, HOUSE_CATALOG, HouseDef } from './openWorldStore';
import { ProceduralTextureSet } from './openWorldTextures';

export interface LoadedCarRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: {
    fl: THREE.Object3D | null;
    fr: THREE.Object3D | null;
    rl: THREE.Object3D | null;
    rr: THREE.Object3D | null;
  };
  wheelSpinRadius: number;
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  headlightCones: THREE.Mesh[];
  paintMats: THREE.MeshPhysicalMaterial[];
  shadowDisc: THREE.Mesh;
  isLoadedGlb: boolean;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export function createLocalDracoGltfLoader(): { loader: GLTFLoader; dispose: () => void } {
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  draco.preload();
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return {
    loader,
    dispose: () => {
      draco.dispose();
    },
  };
}

export function disposeCarRig(rig: LoadedCarRig): void {
  // Always dispose the rig's own contact-shadow disc texture/material/geo safely
  if (rig.shadowDisc) {
    rig.shadowDisc.geometry.dispose();
    const sm = rig.shadowDisc.material;
    if (sm instanceof THREE.MeshBasicMaterial) {
      sm.map?.dispose();
      sm.dispose();
    }
  }
  // Never dispose shared geometries/textures owned by cached GLB templates (Ferrari / Concept)
  if (rig.isLoadedGlb) return;

  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  rig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh === rig.shadowDisc) return;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && !disposedMats.has(m)) {
        disposedMats.add(m);
        m.dispose();
      }
    }
  });
}

// =========================================================================
// SHARED CACHED HIGH-RES FOLIAGE & BARK TEXTURES (minimal VRAM!)
// =========================================================================
let cachedFoliage: {
  palmFrondTex: THREE.CanvasTexture;
  palmBarkTex: THREE.CanvasTexture;
  leafClusterTex: THREE.CanvasTexture;
  treeBarkTex: THREE.CanvasTexture;
  palmFrondMatA: THREE.MeshStandardMaterial;
  palmFrondMatB: THREE.MeshStandardMaterial;
  palmSkirtMat: THREE.MeshStandardMaterial;
  palmTrunkMat: THREE.MeshStandardMaterial;
  leafMats: THREE.MeshStandardMaterial[];
  treeTrunkMat: THREE.MeshStandardMaterial;
} | null = null;

function getSharedFoliageAssets() {
  if (cachedFoliage) return cachedFoliage;

  // 1. Feathered alpha-cutout Palm Frond Texture (512x192)
  const pf = document.createElement('canvas');
  pf.width = 512;
  pf.height = 192;
  const pfc = pf.getContext('2d')!;
  pfc.clearRect(0, 0, 512, 192);
  const midY = 96;
  // Leaflets radiating out along central rachis
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const x = 18 + t * 476;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 86;
    if (span < 6) continue;
    const sweep = 18 + t * 28;
    const shade = Math.round(115 + Math.sin(t * Math.PI) * 38 + (i % 3) * 9);
    const r = Math.round(38 + (i % 2) * 14 + t * 18);
    const b = Math.round(24 + (i % 2) * 8);
    pfc.strokeStyle = `rgb(${r}, ${shade}, ${b})`;
    pfc.lineWidth = 6.2 - t * 2.1;
    pfc.lineCap = 'round';
    // Upper leaflet
    pfc.beginPath();
    pfc.moveTo(x, midY - 1);
    pfc.quadraticCurveTo(x + sweep * 0.55, midY - span * 0.65, x + sweep, midY - span);
    pfc.stroke();
    // Lower leaflet
    pfc.beginPath();
    pfc.moveTo(x, midY + 1);
    pfc.quadraticCurveTo(x + sweep * 0.55, midY + span * 0.65, x + sweep, midY + span);
    pfc.stroke();
    // Crisp bright center highlight rib on every other leaflet
    if (i % 2 === 0) {
      pfc.strokeStyle = `rgba(170, 215, 110, 0.45)`;
      pfc.lineWidth = 1.6;
      pfc.beginPath();
      pfc.moveTo(x, midY);
      pfc.lineTo(x + sweep * 0.88, midY - span * 0.86);
      pfc.moveTo(x, midY);
      pfc.lineTo(x + sweep * 0.88, midY + span * 0.86);
      pfc.stroke();
    }
  }
  // Central stem (rachis)
  const stemGrad = pfc.createLinearGradient(0, midY, 500, midY);
  stemGrad.addColorStop(0, '#6c7a38');
  stemGrad.addColorStop(0.6, '#5c7c2e');
  stemGrad.addColorStop(1, '#4c7026');
  pfc.strokeStyle = stemGrad;
  pfc.lineWidth = 10;
  pfc.beginPath();
  pfc.moveTo(0, midY);
  pfc.lineTo(498, midY);
  pfc.stroke();
  const palmFrondTex = new THREE.CanvasTexture(pf);
  palmFrondTex.colorSpace = THREE.SRGBColorSpace;
  palmFrondTex.anisotropy = 4;

  // 2. Ringed Palm Bark Texture (128x512)
  const pb = document.createElement('canvas');
  pb.width = 128;
  pb.height = 512;
  const pbc = pb.getContext('2d')!;
  pbc.fillStyle = '#755c44';
  pbc.fillRect(0, 0, 128, 512);
  for (let y = 0; y < 512; y += 16) {
    pbc.fillStyle = y % 32 === 0 ? '#5c4632' : '#856b50';
    pbc.fillRect(0, y, 128, 5);
    pbc.fillStyle = 'rgba(42,30,20,0.45)';
    pbc.fillRect(0, y + 5, 128, 2);
  }
  const palmBarkTex = new THREE.CanvasTexture(pb);
  palmBarkTex.colorSpace = THREE.SRGBColorSpace;
  palmBarkTex.wrapS = THREE.RepeatWrapping;
  palmBarkTex.wrapT = THREE.RepeatWrapping;
  palmBarkTex.repeat.set(1, 3);

  // 3. Mediterranean Broadleaf Alpha-Cutout Foliage Cluster Texture (256x256)
  const lc = document.createElement('canvas');
  lc.width = 256;
  lc.height = 256;
  const lcc = lc.getContext('2d')!;
  lcc.clearRect(0, 0, 256, 256);
  const tones = ['#235a22', '#2f6e28', '#3e8431', '#519a38', '#60ab3d'];
  for (let i = 0; i < 95; i++) {
    const a = (i / 95) * Math.PI * 2 + Math.sin(i * 7.3) * 0.6;
    const rad = Math.sqrt((i % 19) / 19) * 86 + (i % 5) * 4;
    const lx = 128 + Math.cos(a) * rad;
    const ly = 128 + Math.sin(a) * rad;
    const rw = 12 + (i % 4) * 4.5;
    const rh = 7 + (i % 3) * 3.2;
    lcc.save();
    lcc.translate(lx, ly);
    lcc.rotate(a + (i % 5) * 0.35);
    lcc.fillStyle = tones[i % tones.length];
    lcc.beginPath();
    lcc.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    lcc.fill();
    lcc.restore();
  }
  const leafClusterTex = new THREE.CanvasTexture(lc);
  leafClusterTex.colorSpace = THREE.SRGBColorSpace;
  leafClusterTex.anisotropy = 4;

  // 4. Broadleaf Tree Bark Texture (128x256)
  const tb = document.createElement('canvas');
  tb.width = 128;
  tb.height = 256;
  const tbc = tb.getContext('2d')!;
  tbc.fillStyle = '#533f2e';
  tbc.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 64; i++) {
    const x = (i * 19) % 128;
    tbc.fillStyle = i % 2 === 0 ? '#3f2f21' : '#654e39';
    tbc.fillRect(x, 0, 3 + (i % 3), 256);
  }
  const treeBarkTex = new THREE.CanvasTexture(tb);
  treeBarkTex.colorSpace = THREE.SRGBColorSpace;
  treeBarkTex.wrapS = THREE.RepeatWrapping;
  treeBarkTex.wrapT = THREE.RepeatWrapping;

  const palmFrondMatA = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02,
    color: 0xffffff,
  });
  const palmFrondMatB = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02,
    color: 0xdff2c8,
  });
  const palmSkirtMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.9,
    color: 0x9b7e4c,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: palmBarkTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  const leafMats = [0xffffff, 0xd8f0c8, 0xc2e6ae].map(
    (tint) =>
      new THREE.MeshStandardMaterial({
        map: leafClusterTex,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.78,
        metalness: 0.01,
        color: tint,
      }),
  );
  const treeTrunkMat = new THREE.MeshStandardMaterial({
    map: treeBarkTex,
    roughness: 0.94,
    metalness: 0.02,
  });

  cachedFoliage = {
    palmFrondTex,
    palmBarkTex,
    leafClusterTex,
    treeBarkTex,
    palmFrondMatA,
    palmFrondMatB,
    palmSkirtMat,
    palmTrunkMat,
    leafMats,
    treeTrunkMat,
  };
  return cachedFoliage;
}

/** Dispose cached procedural foliage textures & materials on engine unmount so stale GPU handles never persist across remounts. */
export function disposeSharedFoliage(): void {
  if (!cachedFoliage) return;
  cachedFoliage.palmFrondTex.dispose();
  cachedFoliage.palmBarkTex.dispose();
  cachedFoliage.leafClusterTex.dispose();
  cachedFoliage.treeBarkTex.dispose();
  cachedFoliage.palmFrondMatA.dispose();
  cachedFoliage.palmFrondMatB.dispose();
  cachedFoliage.palmSkirtMat.dispose();
  cachedFoliage.palmTrunkMat.dispose();
  cachedFoliage.leafMats.forEach((m) => m.dispose());
  cachedFoliage.treeTrunkMat.dispose();
  cachedFoliage = null;
}

/**
 * Strip expensive glTF physical extensions (KHR_materials_transmission, volume, iridescence)
 * that force Three.js to allocate full-screen offscreen transmissionRenderTargets and render
 * the entire scene twice per frame — a top cause of GPU OOM / webglcontextlost black screens.
 */
export function sanitizeGlbMaterials(root: THREE.Object3D, options?: { castShadow?: boolean; receiveShadow?: boolean; maxAnisotropy?: number }): void {
  const castShadow = options?.castShadow ?? false;
  const receiveShadow = options?.receiveShadow ?? true;
  const maxAniso = options?.maxAnisotropy ?? 4;
  const seen = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    const handleMat = (m: THREE.Material): THREE.Material => {
      if (m instanceof THREE.MeshPhysicalMaterial) {
        const hasTransmission = (m.transmission ?? 0) > 0.01;
        const hasHeavyExtras = hasTransmission || (m.thickness ?? 0) > 0.01 || (m.iridescence ?? 0) > 0.01;
        if (hasHeavyExtras) {
          if (hasTransmission) {
            // Convert transmissive glass into ultra-lightweight transparent standard material
            return new THREE.MeshStandardMaterial({
              name: m.name,
              color: m.color.clone(),
              roughness: Math.max(0.08, m.roughness),
              metalness: Math.min(0.35, m.metalness),
              transparent: true,
              opacity: Math.max(0.28, 1 - m.transmission * 0.65),
              envMapIntensity: 1.0,
              depthWrite: false,
            });
          }
          m.transmission = 0;
          m.thickness = 0;
          m.iridescence = 0;
          m.sheen = 0;
          m.needsUpdate = true;
        }
      }
      if (m instanceof THREE.MeshStandardMaterial && !seen.has(m)) {
        seen.add(m);
        if (m.map) m.map.anisotropy = Math.min(m.map.anisotropy || 1, maxAniso);
        if (m.normalMap) m.normalMap.anisotropy = Math.min(m.normalMap.anisotropy || 1, maxAniso);
        if (m.roughnessMap) m.roughnessMap.anisotropy = Math.min(m.roughnessMap.anisotropy || 1, maxAniso);
        m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 1.05);
      }
      return m;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(handleMat);
    } else if (mesh.material) {
      mesh.material = handleMat(mesh.material);
    }
  });
}

function createSoftContactShadow(w: number, l: number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(0,0,0,0.74)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.44)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.12)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.78 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.032;
  return mesh;
}

function makeHeadlightCones(): THREE.Mesh[] {
  const coneGeo = new THREE.ConeGeometry(1.65, 11.5, 14, 1, true);
  coneGeo.translate(0, -5.75, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfff5d6,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const left = new THREE.Mesh(coneGeo, coneMat);
  left.position.set(-0.72, 0.68, 2.05);
  const right = new THREE.Mesh(coneGeo.clone(), coneMat);
  right.position.set(0.72, 0.68, 2.05);
  left.visible = false;
  right.visible = false;
  return [left, right];
}

export function buildFallbackCarRig(def: CarDef): LoadedCarRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const shadowDisc = createSoftContactShadow(2.45, 5.1);
  root.add(shadowDisc);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: def.paintHex,
    metalness: 0.8,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.42, metalness: 0.58 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    metalness: 0.12,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.88, metalness: 0.05 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: 0.65, roughness: 0.1 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xff1e27, emissiveIntensity: 0.55, roughness: 0.2 });

  // Sculpted sleek coupe lower body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.48, 4.46), paintMat);
  chassis.position.set(0, 0.52, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyTilt.add(chassis);

  const sideSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 2.5), darkTrim);
  sideSkirtL.position.set(-0.98, 0.29, 0);
  const sideSkirtR = sideSkirtL.clone();
  sideSkirtR.position.x = 0.98;
  bodyTilt.add(sideSkirtL, sideSkirtR);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 1.55), paintMat);
  hood.position.set(0, 0.78, 1.24);
  hood.rotation.x = 0.09;
  bodyTilt.add(hood);

  // Raked aerodynamic greenhouse cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.48, 1.98), glassMat);
  cabin.position.set(0, 0.98, -0.22);
  bodyTilt.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 1.32), paintMat);
  roof.position.set(0, 1.22, -0.3);
  bodyTilt.add(roof);

  // Wing mirrors
  const mirL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), paintMat);
  mirL.position.set(-0.96, 0.88, 0.42);
  const mirR = mirL.clone();
  mirR.position.x = 0.96;
  bodyTilt.add(mirL, mirR);

  // Subtle rear ducktail spoiler & diffuser
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.28), darkTrim);
  spoiler.position.set(0, 0.86, -2.06);
  spoiler.rotation.x = 0.15;
  bodyTilt.add(spoiler);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.09, 0.42), darkTrim);
  splitter.position.set(0, 0.27, 2.16);
  bodyTilt.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 0.36), darkTrim);
  diffuser.position.set(0, 0.3, -2.14);
  bodyTilt.add(diffuser);

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.08), hlMat);
  hlL.position.set(-0.68, 0.65, 2.22);
  const hlR = hlL.clone();
  hlR.position.x = 0.68;
  bodyTilt.add(hlL, hlR);

  // Modern LED lightbar taillights
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.08), tlMat);
  tlBar.position.set(0, 0.66, -2.23);
  bodyTilt.add(tlBar);

  const makeWheel = (x: number, z: number): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(x, 0.34, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.275, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    return wg;
  };
  const fl = makeWheel(-0.96, 1.38);
  const fr = makeWheel(0.96, 1.38);
  const rl = makeWheel(-0.96, -1.36);
  const rr = makeWheel(0.96, -1.36);
  root.add(fl, fr, rl, rr);

  const headlightCones = makeHeadlightCones();
  headlightCones.forEach((c) => bodyTilt.add(c));

  return {
    root,
    bodyTilt,
    wheels: { fl, fr, rl, rr },
    wheelSpinRadius: 0.34,
    headlightMats: [hlMat],
    taillightMats: [tlMat],
    headlightCones,
    paintMats: [paintMat],
    shadowDisc,
    isLoadedGlb: false,
  };
}

export function buildCarRigFromFerrariGlb(sourceScene: THREE.Group, def: CarDef): LoadedCarRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const shadowDisc = createSoftContactShadow(2.65, 5.4);
  root.add(shadowDisc);

  const car = sourceScene.clone(true);
  car.rotation.y = Math.PI;
  car.scale.setScalar(1.0);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(def.paintHex),
    metalness: 0.88,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x162233),
    metalness: 0.12,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    envMapIntensity: 1.35,
  });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d6,
    emissiveIntensity: 0.85,
    roughness: 0.08,
    metalness: 0.2,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xff1122,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.1,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.interiorHex),
    roughness: 0.72,
    metalness: 0.04,
  });

  const wheels: LoadedCarRig['wheels'] = { fl: null, fr: null, rl: null, rr: null };

  car.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    if (nm === 'wheel_fl') wheels.fl = obj;
    if (nm === 'wheel_fr') wheels.fr = obj;
    if (nm === 'wheel_rl') wheels.rl = obj;
    if (nm === 'wheel_rr') wheels.rr = obj;

    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const matName = Array.isArray(mesh.material)
      ? ''
      : ((mesh.material as THREE.Material)?.name || '').toLowerCase();

    if (nm === 'body' || matName.includes('body_color')) {
      mesh.material = paintMat;
    } else if (nm === 'glass' || matName.includes('glass_gray')) {
      mesh.material = glassMat;
    } else if (nm === 'lights' || nm === 'leds' || matName.includes('projector_glass')) {
      mesh.material = hlMat;
    } else if (nm === 'lights_red' || matName.includes('taillight')) {
      mesh.material = tlMat;
    } else if (nm === 'leather' || matName === 'leather') {
      mesh.material = leatherMat;
    } else if (mesh.material instanceof THREE.MeshStandardMaterial) {
      mesh.material.envMapIntensity = 1.1;
    }
  });

  car.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(car);
  if (Number.isFinite(box.min.y)) {
    car.position.y -= box.min.y;
  }

  bodyTilt.add(car);

  const headlightCones = makeHeadlightCones();
  headlightCones.forEach((c) => bodyTilt.add(c));

  return {
    root,
    bodyTilt,
    wheels,
    wheelSpinRadius: 0.36,
    headlightMats: [hlMat],
    taillightMats: [tlMat],
    headlightCones,
    paintMats: [paintMat],
    shadowDisc,
    isLoadedGlb: true,
  };
}

export function buildCarRigFromConceptGlb(sourceScene: THREE.Group, def: CarDef): LoadedCarRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const shadowDisc = createSoftContactShadow(2.8, 5.6);
  root.add(shadowDisc);

  const car = sourceScene.clone(true);
  car.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(car);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const maxHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
  const scale = 4.65 / maxHoriz;
  car.scale.setScalar(scale);
  if (rawSize.x > rawSize.z) {
    car.rotation.y = Math.PI / 2;
  }
  car.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(car);
  const center = scaledBox.getCenter(new THREE.Vector3());
  car.position.set(-center.x, -scaledBox.min.y, -center.z);

  const paintMats: THREE.MeshPhysicalMaterial[] = [];
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.95,
    roughness: 0.1,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e27,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });

  car.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const nm = (mesh.name || '').toLowerCase();
    const matName = Array.isArray(mesh.material)
      ? ''
      : ((mesh.material as THREE.Material)?.name || '').toLowerCase();
    if (nm.includes('headlight') || matName.includes('headlight')) {
      mesh.material = hlMat;
    } else if (nm.includes('taillight') || matName.includes('brakelight')) {
      mesh.material = tlMat;
    } else if (nm.includes('glass') || matName.includes('glass') || matName.includes('window')) {
      mesh.material = new THREE.MeshPhysicalMaterial({
        color: 0x162233,
        roughness: 0.05,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
    } else if (matName.includes('paint 1')) {
      const pm = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(def.paintHex),
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      paintMats.push(pm);
      mesh.material = pm;
    }
  });
  sanitizeGlbMaterials(car, { castShadow: true, receiveShadow: true, maxAnisotropy: 4 });

  bodyTilt.add(car);
  const headlightCones = makeHeadlightCones();
  headlightCones.forEach((c) => bodyTilt.add(c));

  return {
    root,
    bodyTilt,
    wheels: { fl: null, fr: null, rl: null, rr: null },
    wheelSpinRadius: 0.36,
    headlightMats: [hlMat],
    taillightMats: [tlMat],
    headlightCones,
    paintMats,
    shadowDisc,
    isLoadedGlb: true,
  };
}

export function applyCarPaint(rig: LoadedCarRig, def: CarDef): void {
  const c = new THREE.Color(def.paintHex);
  for (const m of rig.paintMats) {
    m.color.copy(c);
  }
}

// =========================================================================
// PHOTOREALISTIC ALPHA-CUTOUT PALM & BROADLEAF TREES
// =========================================================================
export function createCompositePalmTree(height = 9.5, leanX = 0.7): THREE.Group {
  const foliage = getSharedFoliageAssets();
  const g = new THREE.Group();

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.25, height * 0.32, 0.16),
    new THREE.Vector3(leanX * 0.72, height * 0.68, -0.1),
    new THREE.Vector3(leanX, height, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.27, 10, false);
  const posAttr = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const c = trunkCurve.getPoint(t);
    const scale = 1.28 - t * 0.64 + Math.sin(t * 58) * 0.045;
    posAttr.setX(i, c.x + (posAttr.getX(i) - c.x) * scale);
    posAttr.setZ(i, c.z + (posAttr.getZ(i) - c.z) * scale);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, foliage.palmTrunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, height - 0.18, 0);

  // Arched feathered alpha-cutout fronds arranged in 3 realistic tiers
  const makeFrondGeo = (len: number, width: number, archUp: number, droop: number) => {
    const geo = new THREE.PlaneGeometry(len, width, 10, 2);
    geo.translate(len * 0.5, 0, 0);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const t = lx / len;
      // Gentle spine arch + natural downward droop + subtle V-fold along leaflets
      const yArch = Math.sin(t * Math.PI * 0.78) * archUp - t * t * droop - Math.abs(lz) * 0.22;
      p.setY(i, yArch);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Lower dried frond skirt (adds huge realism to California/Miami palms!)
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + 0.25;
    const f = new THREE.Mesh(makeFrondGeo(2.05, 1.05, 0.2, 2.05), foliage.palmSkirtMat);
    f.rotation.y = yaw;
    f.position.y = -0.35;
    crown.add(f);
  }

  // Outer sweeping canopy tier (9 long drooping fronds)
  for (let i = 0; i < 9; i++) {
    const yaw = (i / 9) * Math.PI * 2 + (i % 2) * 0.12;
    const len = 3.55 + (i % 3) * 0.45;
    const f = new THREE.Mesh(makeFrondGeo(len, 1.65, 1.05, 1.85), i % 2 === 0 ? foliage.palmFrondMatA : foliage.palmFrondMatB);
    f.rotation.y = yaw;
    f.castShadow = true;
    crown.add(f);
  }

  // Inner upright young fronds (7 sunlit fronds arching upward)
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + 0.42;
    const len = 2.65 + (i % 2) * 0.35;
    const f = new THREE.Mesh(makeFrondGeo(len, 1.4, 1.55, 0.72), foliage.palmFrondMatB);
    f.rotation.y = yaw;
    f.position.y = 0.16;
    crown.add(f);
  }

  // Coconuts cluster tucked beneath the fronds
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x4b331c, roughness: 0.85 });
  for (let i = 0; i < 5; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 7), nutMat);
    const a = (i / 5) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.26, -0.24, Math.sin(a) * 0.26);
    crown.add(nut);
  }

  g.add(crown);
  return g;
}

export function createCompositeBroadleafTree(scale = 1.0): THREE.Group {
  const foliage = getSharedFoliageAssets();
  const g = new THREE.Group();

  // Main flared trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.46 * scale, 3.6 * scale, 9),
    foliage.treeTrunkMat,
  );
  trunk.position.y = 1.8 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Branching limbs fanning outward from trunk top
  const branchSpecs = [
    { rx: 0.45, rz: 0.35, h: 2.1, y: 3.15 },
    { rx: -0.5, rz: 0.22, h: 1.9, y: 3.05 },
    { rx: 0.18, rz: -0.52, h: 2.0, y: 3.2 },
    { rx: -0.28, rz: -0.44, h: 1.85, y: 3.1 },
  ];
  for (const b of branchSpecs) {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08 * scale, 0.17 * scale, b.h * scale, 6),
      foliage.treeTrunkMat,
    );
    limb.position.set(Math.sin(b.rz) * 0.45 * scale, b.y * scale, Math.sin(b.rx) * 0.45 * scale);
    limb.rotation.set(b.rx, 0, b.rz);
    g.add(limb);
  }

  // Lush multi-orientation alpha-cutout leaf cluster cards (zero blocky icosahedrons!)
  const cardPositions: Array<[number, number, number, number]> = [
    [0, 4.7, 0, 3.6],
    [-1.25, 4.05, 0.65, 2.9],
    [1.3, 4.1, -0.55, 3.0],
    [0.25, 5.35, 0.4, 2.6],
    [-0.55, 4.25, -1.15, 2.8],
    [0.75, 4.35, 1.1, 2.7],
    [-1.1, 4.85, -0.35, 2.5],
    [0.95, 4.95, 0.25, 2.55],
  ];
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  cardPositions.forEach(([x, y, z, sz], i) => {
    const mat = foliage.leafMats[i % foliage.leafMats.length];
    const c1 = new THREE.Mesh(cardGeo, mat);
    c1.position.set(x * scale, y * scale, z * scale);
    c1.scale.setScalar(sz * scale);
    c1.rotation.set((i % 3 - 1) * 0.35, i * 0.85, (i % 2 === 0 ? 1 : -1) * 0.2);
    c1.castShadow = true;

    const c2 = new THREE.Mesh(cardGeo, mat);
    c2.position.copy(c1.position);
    c2.scale.setScalar(sz * 0.92 * scale);
    c2.rotation.set(0.9 + (i % 2) * 0.4, i * 1.1 + Math.PI * 0.5, 0.15);
    g.add(c1, c2);
  });

  return g;
}

export function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.82, roughness: 0.32 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 7.6, 8), metal);
  pole.position.y = 3.8;
  pole.castShadow = true;
  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.45, 8), metal);
  baseCollar.position.y = 0.225;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.12), metal);
  arm.position.set(0.78, 7.55, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.32), metal);
  head.position.set(1.48, 7.48, 0);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e1,
    emissive: 0xffd27d,
    emissiveIntensity: 0.4,
    roughness: 0.15,
  });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.24), bulbMat);
  bulb.position.set(1.48, 7.39, 0);
  g.add(pole, baseCollar, arm, head, bulb);
  return { group: g, bulbMat };
}

// =========================================================================
// URBAN CITY ARCHITECTURE & STREET DRESSING HELPERS
// =========================================================================
export function buildUrbanCityBlock(
  w: number,
  d: number,
  h: number,
  accentHex: string,
  tex: ProceduralTextureSet,
  facadeTint = 0xdbe2ec,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex.buildingGlassMap,
    emissiveMap: tex.buildingGlassEmissive,
    emissive: new THREE.Color(0xffe0ad),
    emissiveIntensity: 0.32,
    color: facadeTint,
    roughness: 0.32,
    metalness: 0.45,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161d28, roughness: 0.45, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.42,
    metalness: 0.25,
  });

  // Sidewalk plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 0.16, d + 1.8), new THREE.MeshStandardMaterial({ map: tex.sidewalkMap, roughness: 0.78 }));
  plinth.position.y = 0.02;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main tower volume (no castShadow on tall background blocks for rock-solid FPS & VRAM!)
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.position.y = h * 0.5 + 0.1;
  body.receiveShadow = true;
  g.add(body);

  // Ground-floor retail podium & glowing awning
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 3.6, d + 0.5), darkMat);
  podium.position.y = 1.9;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.9, 0.24, d + 1.9), accentMat);
  awning.position.y = 3.75;
  g.add(podium, awning);

  // Horizontal Mediterranean balcony floor slabs wrapping the tower!
  const floors = Math.floor((h - 4.5) / 3.8);
  for (let i = 1; i <= floors; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.22, d + 0.9), concreteMat);
    slab.position.y = 3.9 + i * 3.8;
    g.add(slab);
  }

  // Rooftop parapet & mechanical penthouse
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.95, d + 0.6), darkMat);
  parapet.position.y = h + 0.45;
  const mech = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 2.2, d * 0.42), darkMat);
  mech.position.set(w * 0.12, h + 1.8, -d * 0.1);
  g.add(parapet, mech);

  return g;
}

export function buildCrosswalk(x: number, z: number, width: number, alongZ: boolean): THREE.Group {
  const g = new THREE.Group();
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.9 });
  const count = Math.floor(width / 1.15);
  const stripeLen = 3.2;
  const stripeW = 0.52;
  for (let i = 0; i < count; i++) {
    const offset = -width * 0.5 + 0.58 + i * (width / count);
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(alongZ ? stripeLen : stripeW, alongZ ? stripeW : stripeLen),
      stripeMat,
    );
    s.rotation.x = -Math.PI / 2;
    s.position.set(x + (alongZ ? 0 : offset), 0.048, z + (alongZ ? offset : 0));
    g.add(s);
  }
  return g;
}

export function buildTrafficGantry(x: number, z: number, span: number, rotateY = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotateY;
  const steel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.8, 8), steel);
  postL.position.set(-span * 0.5, 3.4, 0);
  const postR = postL.clone();
  postR.position.x = span * 0.5;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, span + 0.4, 8), steel);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 6.5, 0);
  g.add(postL, postR, bar);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const sx of [-span * 0.2, span * 0.2]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.35), housingMat);
    box.position.set(sx, 6.2, 0.22);
    const l1 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), redMat);
    l1.position.set(sx, 6.5, 0.41);
    const l2 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), greenMat);
    l2.position.set(sx, 5.9, 0.41);
    g.add(box, l1, l2);
  }
  return g;
}

export function buildPlazaFountain(x: number, z: number): { group: THREE.Group; waterMat: THREE.MeshPhysicalMaterial } {
  const g = new THREE.Group();
  g.position.set(x, 0.09, z);
  const marble = new THREE.MeshStandardMaterial({ color: 0xf1ece4, roughness: 0.48, metalness: 0.08 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.65, 28), marble);
  basin.position.y = 0.325;
  basin.receiveShadow = true;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.12, 24), waterMat);
  water.position.y = 0.6;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 2.0, 14), marble);
  column.position.y = 1.2;
  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.7, 0.48, 18), marble);
  topBowl.position.y = 2.15;
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 1.5, 10), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 }));
  jet.position.y = 3.0;
  g.add(basin, water, column, topBowl, jet);
  return { group: g, waterMat };
}

export function buildCafeSet(accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  top.position.y = 0.78;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.78, 8), metal);
  leg.position.y = 0.39;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 6), metal);
  pole.position.y = 1.45;
  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.48, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(accentHex), roughness: 0.72, side: THREE.DoubleSide }),
  );
  umbrella.position.y = 2.65;
  const chairGeo = new THREE.BoxGeometry(0.42, 0.44, 0.42);
  const c1 = new THREE.Mesh(chairGeo, metal);
  c1.position.set(-0.98, 0.22, 0);
  const c2 = c1.clone();
  c2.position.x = 0.98;
  g.add(top, leg, pole, umbrella, c1, c2);
  return g;
}

export function buildParkBench(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.78 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.35 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.56), wood);
  seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.08), wood);
  back.position.set(0, 0.78, -0.25);
  back.rotation.x = -0.18;
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.52), iron);
  l1.position.set(-0.85, 0.24, 0);
  const l2 = l1.clone();
  l2.position.x = 0.85;
  g.add(seat, back, l1, l2);
  return g;
}

export function buildBillboard(title: string, subtitle: string, accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.32 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 8.2, 10), steel);
  pole.position.y = 4.1;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.4, 0.42), steel);
  frame.position.y = 9.4;

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 1024, 420);
  grad.addColorStop(0, '#07121f');
  grad.addColorStop(1, '#14263b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 420);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 392, 1024, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 88px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 512, 185);
  ctx.fillStyle = accentHex;
  ctx.font = '700 42px sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 512, 275);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 3.9), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 9.4, 0.24);
  const backFace = face.clone();
  backFace.position.z = -0.24;
  backFace.rotation.y = Math.PI;
  g.add(pole, frame, face, backFace);
  return g;
}

export function buildBoardwalkSection(length: number): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x8b6a48, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.28 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, length), deckMat);
  deck.position.y = 0.06;
  deck.receiveShadow = true;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, length), railMat);
  rail.position.set(2.7, 1.08, 0);
  g.add(deck, rail);
  for (let z = -length * 0.5; z <= length * 0.5; z += 6) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.06, 6), railMat);
    post.position.set(2.7, 0.55, z);
    g.add(post);
  }
  return g;
}

// =========================================================================
// HOUSES & STOREFRONTS
// =========================================================================
export interface BuiltHouse {
  def: HouseDef;
  group: THREE.Group;
  shellGroup: THREE.Group;
  interiorAnchor: THREE.Group;
  forSaleSign: THREE.Group;
  poolMat?: THREE.MeshPhysicalMaterial;
  accentLight: THREE.PointLight;
  colliders: AABBCollider[];
}

export function buildLuxuryHouse(def: HouseDef, tex: ProceduralTextureSet): BuiltHouse {
  const group = new THREE.Group();
  group.position.set(def.pos.x, 0, def.pos.z);
  const shellGroup = new THREE.Group();
  group.add(shellGroup);

  const colliders: AABBCollider[] = [];
  const stucco = new THREE.MeshStandardMaterial({
    map: tex.stuccoMap,
    color: def.id === 'starter_loft' ? 0xf1ece3 : def.id === 'palm_villa' ? 0xfaf7f2 : 0xebe6dc,
    roughness: 0.82,
    metalness: 0.03,
  });
  const darkSlate = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.46, metalness: 0.52 });
  const warmWood = new THREE.MeshStandardMaterial({ map: tex.woodFloorMap, roughness: 0.58, metalness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x89c4f4,
    transparent: true,
    opacity: 0.34,
    roughness: 0.05,
    metalness: 0.2,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const glowStrip = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: new THREE.Color(def.accentHex),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const w = def.id === 'starter_loft' ? 14 : def.id === 'palm_villa' ? 20 : 25;
  const d = def.id === 'starter_loft' ? 12 : def.id === 'palm_villa' ? 16 : 20;
  const h = def.id === 'starter_loft' ? 5.6 : def.id === 'palm_villa' ? 7.8 : 9.4;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 6, 0.22, d + 6),
    new THREE.MeshStandardMaterial({ map: tex.sidewalkMap, roughness: 0.72 }),
  );
  plinth.position.y = 0.03;
  plinth.receiveShadow = true;
  group.add(plinth);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.14, d - 0.5), warmWood);
  floor.position.y = 0.15;
  floor.receiveShadow = true;
  group.add(floor);

  const doorFacesRight = def.id !== 'oceanfront_mansion';
  const backSide = doorFacesRight ? -1 : 1;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, h * 0.55, d), stucco);
  backWall.position.set(backSide * (w * 0.5), h * 0.275 + 0.14, 0);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  shellGroup.add(backWall);

  const sideWallN = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.55, 0.45), stucco);
  sideWallN.position.set(0, h * 0.275 + 0.14, -d * 0.5);
  sideWallN.castShadow = true;
  const sideWallS = sideWallN.clone();
  sideWallS.position.z = d * 0.5;
  shellGroup.add(sideWallN, sideWallS);

  const frontX = -backSide * (w * 0.5);
  const wingLen = (d - 4.4) * 0.5;
  const glassWingN = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.52, wingLen), glass);
  glassWingN.position.set(frontX, h * 0.26 + 0.14, -(d * 0.5 - wingLen * 0.5));
  const glassWingS = glassWingN.clone();
  glassWingS.position.z = d * 0.5 - wingLen * 0.5;
  shellGroup.add(glassWingN, glassWingS);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 5.2), darkSlate);
  lintel.position.set(frontX, h * 0.52 + 0.1, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, d + 2.8), darkSlate);
  awning.position.set(frontX - backSide * 1.1, h * 0.56, 0);
  awning.castShadow = true;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 4.6), glowStrip);
  strip.position.set(frontX - backSide * 0.5, h * 0.54 - 0.1, 0);
  shellGroup.add(lintel, awning, strip);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 0.42, d + 2.4), darkSlate);
  roof.position.set(0, h * 0.58, 0);
  roof.castShadow = true;
  shellGroup.add(roof);

  if (def.id !== 'starter_loft') {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.42, d * 0.72), stucco);
    upper.position.set(backSide * -0.8, h * 0.79, -d * 0.1);
    upper.castShadow = true;
    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.34, d * 0.62), glass);
    upperGlass.position.set(frontX - backSide * -1.2, h * 0.79, -d * 0.1);
    const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.35, d * 0.84), darkSlate);
    upperRoof.position.set(backSide * -0.8, h * 1.02, -d * 0.1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, d * 0.96), glass);
    rail.position.set(frontX, h * 0.63 + 0.35, 0);
    shellGroup.add(upper, upperGlass, upperRoof, rail);
  }

  let poolMat: THREE.MeshPhysicalMaterial | undefined;
  if (def.id !== 'starter_loft') {
    poolMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      normalMap: tex.oceanNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
    const pw = def.id === 'oceanfront_mansion' ? 8.5 : 5.5;
    const pl = def.id === 'oceanfront_mansion' ? 14 : 9.5;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(pw, pl), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(-backSide * (w * 0.5 + pw * 0.65), 0.19, def.id === 'oceanfront_mansion' ? 6.5 : -2.2);
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(pw + 0.8, 0.16, pl + 0.8),
      new THREE.MeshStandardMaterial({ color: 0xf1ece4, roughness: 0.6 }),
    );
    coping.position.set(pool.position.x, 0.09, pool.position.z);
    group.add(coping, pool);
  }

  const pL = createCompositePalmTree(def.id === 'starter_loft' ? 6.8 : 8.6, doorFacesRight ? 0.5 : -0.5);
  pL.position.set(frontX - backSide * 2.4, 0.1, -d * 0.52);
  const pR = createCompositePalmTree(def.id === 'starter_loft' ? 6.2 : 8.0, doorFacesRight ? 0.4 : -0.4);
  pR.position.set(frontX - backSide * 2.4, 0.1, d * 0.52);
  group.add(pL, pR);

  const accentLight = new THREE.PointLight(0xffe4b5, 7.5, 22, 1.5);
  accentLight.position.set(0, 3.8, 0);
  group.add(accentLight);

  const interiorAnchor = new THREE.Group();
  interiorAnchor.position.set(backSide * 0.6, 0.22, 0);
  group.add(interiorAnchor);

  const forSaleSign = new THREE.Group();
  forSaleSign.position.set(frontX - backSide * 4.5, 0, -3.8);
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), darkSlate);
  sPost.position.y = 1.0;
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 192;
  const sc = sCanvas.getContext('2d')!;
  sc.fillStyle = '#0c1220';
  sc.fillRect(0, 0, 512, 192);
  sc.strokeStyle = def.accentHex;
  sc.lineWidth = 10;
  sc.strokeRect(8, 8, 496, 176);
  sc.fillStyle = '#fbbf24';
  sc.font = 'bold 38px sans-serif';
  sc.textAlign = 'center';
  sc.fillText('FOR SALE', 256, 68);
  sc.fillStyle = '#ffffff';
  sc.font = 'bold 46px sans-serif';
  sc.fillText(def.price > 0 ? `$${(def.price / 1000).toFixed(0)}K` : 'OWNED', 256, 134);
  const sBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.85, 0.1),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(sCanvas), roughness: 0.4 }),
  );
  sBoard.position.y = 1.95;
  sBoard.rotation.y = doorFacesRight ? Math.PI * 0.35 : -Math.PI * 0.35;
  forSaleSign.add(sPost, sBoard);
  group.add(forSaleSign);

  const gx = def.pos.x;
  const gz = def.pos.z;
  colliders.push({
    minX: gx + backSide * (w * 0.5) - 0.55,
    maxX: gx + backSide * (w * 0.5) + 0.55,
    minZ: gz - d * 0.52,
    maxZ: gz + d * 0.52,
  });
  colliders.push({
    minX: gx - w * 0.52,
    maxX: gx + w * 0.52,
    minZ: gz - d * 0.5 - 0.5,
    maxZ: gz - d * 0.5 + 0.5,
  });
  colliders.push({
    minX: gx - w * 0.52,
    maxX: gx + w * 0.52,
    minZ: gz + d * 0.5 - 0.5,
    maxZ: gz + d * 0.5 + 0.5,
  });

  return { def, group, shellGroup, interiorAnchor, forSaleSign, poolMat, accentLight, colliders };
}

/**
 * Swap a house's procedural shell walls for a real textured CC0 architectural 3D GLB model,
 * precisely scaled, centered, and grounded onto the lot plinth while preserving pool, sign & yard.
 */
export function attachHouseGlbModel(house: BuiltHouse, gltfScene: THREE.Group): void {
  const clone = gltfScene.clone(true);
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = rawBox.getSize(new THREE.Vector3());

  const targetSpan =
    house.def.id === 'starter_loft' ? 16.5 : house.def.id === 'palm_villa' ? 22.0 : 27.0;
  const maxHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
  const scale = targetSpan / maxHoriz;
  clone.scale.setScalar(scale);

  // Face main facade toward Legends Way boulevard
  const doorFacesRight = house.def.id !== 'oceanfront_mansion';
  clone.rotation.y = doorFacesRight ? Math.PI * 0.5 : -Math.PI * 0.5;

  clone.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(clone);
  const center = sb.getCenter(new THREE.Vector3());
  // Sink base slightly (0.04m) into plinth top (0.14m) so zero floating gap
  clone.position.set(-center.x, 0.12 - sb.min.y, -center.z);

  sanitizeGlbMaterials(clone, { castShadow: false, receiveShadow: true, maxAnisotropy: 4 });
  house.shellGroup.visible = false;
  house.group.add(clone);
}

/**
 * Create a lightweight grounded architectural clone from a loaded CC0 building GLB (skyscrapers / towers).
 */
export function buildNormalizedBuildingClone(
  source: THREE.Group,
  targetHeight: number,
  rotY = 0,
  sinkY = 0,
): THREE.Group {
  const wrap = new THREE.Group();
  const clone = source.clone(true);
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(rawSize.y, 0.001);
  clone.scale.setScalar(scale);
  clone.rotation.y = rotY;
  clone.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(clone);
  const center = sb.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, sinkY - sb.min.y, -center.z);
  sanitizeGlbMaterials(clone, { castShadow: false, receiveShadow: true, maxAnisotropy: 4 });
  wrap.add(clone);
  return wrap;
}

export function buildStorefrontBuilding(
  name: string,
  subtitle: string,
  accentHex: string,
  x: number,
  z: number,
  tex: ProceduralTextureSet,
  facingSign: -1 | 1 = -1,
): { group: THREE.Group; doorPos: { x: number; z: number }; colliders: AABBCollider[] } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const w = 13;
  const d = 14;
  const h = 7.4;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.5, 0.16, d + 2.5),
    new THREE.MeshStandardMaterial({ map: tex.sidewalkMap, roughness: 0.65 }),
  );
  base.position.y = 0.04;
  base.receiveShadow = true;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: 0x151c27, roughness: 0.42, metalness: 0.36 }),
  );
  body.position.set(-facingSign * 0.5, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;

  // Architectural roof cornice & cantilevered entrance awning
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.9, 0.42, d + 0.9),
    new THREE.MeshStandardMaterial({ color: 0x0b111c, roughness: 0.35, metalness: 0.65 }),
  );
  cornice.position.set(-facingSign * 0.5, h + 0.15, 0);
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.18, d * 0.9),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(accentHex), roughness: 0.45 }),
  );
  awning.position.set(facingSign * (w * 0.5 + 0.75), 3.9, 0);

  const win = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 3.6, d * 0.84),
    new THREE.MeshPhysicalMaterial({
      color: 0xfff7ed,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
    }),
  );
  win.position.set(facingSign * (w * 0.5 - 0.38), 1.95, 0);

  const sCanvas = document.createElement('canvas');
  sCanvas.width = 1024;
  sCanvas.height = 192;
  const sctx = sCanvas.getContext('2d')!;
  sctx.fillStyle = '#090e18';
  sctx.fillRect(0, 0, 1024, 192);
  sctx.fillStyle = accentHex;
  sctx.fillRect(0, 174, 1024, 18);
  sctx.fillStyle = '#ffffff';
  sctx.font = '900 italic 84px sans-serif';
  sctx.textAlign = 'center';
  sctx.fillText(name.toUpperCase(), 512, 92);
  sctx.fillStyle = accentHex;
  sctx.font = '700 32px sans-serif';
  sctx.fillText(subtitle.toUpperCase(), 512, 146);
  const signTex = new THREE.CanvasTexture(sCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(d * 0.88, 1.85),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signMesh.position.set(facingSign * (w * 0.5 - 0.22), h - 1.25, 0);
  signMesh.rotation.y = facingSign > 0 ? Math.PI / 2 : -Math.PI / 2;

  const entryGlow = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 32),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  entryGlow.rotation.x = -Math.PI / 2;
  entryGlow.position.set(facingSign * (w * 0.5 + 1.8), 0.11, 0);

  g.add(base, body, cornice, awning, win, signMesh, entryGlow);

  return {
    group: g,
    doorPos: { x: x + facingSign * (w * 0.5 + 1.8), z },
    colliders: [{ minX: x - w * 0.52, maxX: x + w * 0.52, minZ: z - d * 0.52, maxZ: z + d * 0.52 }],
  };
}

// =========================================================================
// STREET COURT WITH EXACT PES 2021 EUROPEAN BOX GOALS + REAL TEXTURED NETS!
// =========================================================================
export interface StreetGoalNetRef {
  mesh: THREE.Mesh;
  basePos: Float32Array;
  bulgeEnergy: number;
  dirZ: number;
}

export interface StreetCourtRefs {
  group: THREE.Group;
  center: { x: number; z: number };
  halfW: number;
  halfL: number;
  northGoalZ: number;
  southGoalZ: number;
  goalHalfW: number;
  goalH: number;
  challengerSpot: { x: number; z: number };
  challengeRing: THREE.Mesh;
  goalNets: {
    north: StreetGoalNetRef;
    south: StreetGoalNetRef;
  };
}

function buildDetailedPesStreetGoal(
  gz: number,
  dirZ: number,
  hw: number,
  h: number,
  d: number,
  fallbackNetTex: THREE.CanvasTexture,
): { group: THREE.Group; netRef: StreetGoalNetRef } {
  const gw = hw * 2;
  const r = 0.056;

  // Exact PES 2021 European Box Goal materials (mirrored from StadiumBuilder.ts!)
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.35 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.55 });
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.72 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
  const netClipMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.2 });

  const goalGroup = new THREE.Group();
  goalGroup.position.set(0, 0.055, gz);

  // Front regulation white enamel posts & crossbar
  const postGeo = new THREE.CylinderGeometry(r, r, h, 18);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-hw, h * 0.5, 0);
  leftPost.castShadow = true;
  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(hw, h * 0.5, 0);
  rightPost.castShadow = true;

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, gw, 18), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, h, 0);
  crossbar.castShadow = true;

  // Smooth spherical corner elbow caps
  const cornerCapGeo = new THREE.SphereGeometry(r * 1.02, 14, 10);
  const capL = new THREE.Mesh(cornerCapGeo, postMat);
  capL.position.set(-hw, h, 0);
  const capR = new THREE.Mesh(cornerCapGeo, postMat);
  capR.position.set(hw, h, 0);

  // Subtle metallic elbow collar rings
  const collarGeo = new THREE.TorusGeometry(r * 1.03, r * 0.13, 8, 14);
  const collarL = new THREE.Mesh(collarGeo, jointMat);
  collarL.rotation.x = Math.PI / 2;
  collarL.position.set(-hw, h - r * 1.4, 0);
  const collarR = new THREE.Mesh(collarGeo, jointMat);
  collarR.rotation.x = Math.PI / 2;
  collarR.position.set(hw, h - r * 1.4, 0);

  // Recessed dark ground anchor sleeves
  const sleeveGeo = new THREE.CylinderGeometry(r * 1.32, r * 1.46, 0.075, 14);
  const sleeveL = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeveL.position.set(-hw, 0.025, 0);
  const sleeveR = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeveR.position.set(hw, 0.025, 0);

  goalGroup.add(leftPost, rightPost, crossbar, capL, capR, collarL, collarR, sleeveL, sleeveR);

  // Anodized aluminum European box stanchions
  const sr = r * 0.48;
  const backBend = 0.16;
  const stanchionOutX = hw + sr * 1.2;
  const stanchionBackZ = dirZ * (d + sr * 1.35);
  const stanchionTopY = h + sr * 0.6;

  const addBar = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
    const delta = new THREE.Vector3().subVectors(b, a);
    const len = delta.length();
    if (len < 0.001) return;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
    bar.position.copy(a).addScaledVector(delta, 0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    goalGroup.add(bar);
  };

  for (const sx of [-1, 1]) {
    const x = sx * stanchionOutX;
    const postX = sx * hw;
    // Vertical rear column
    addBar(new THREE.Vector3(x, 0.02, stanchionBackZ), new THREE.Vector3(x, stanchionTopY - backBend, stanchionBackZ), sr, stanchionMat);
    // Curved top-rear elbow
    const elbow = new THREE.Mesh(new THREE.TorusGeometry(backBend, sr, 8, 12, Math.PI / 2), stanchionMat);
    elbow.rotation.y = Math.PI / 2;
    elbow.rotation.z = dirZ > 0 ? 0 : Math.PI / 2;
    elbow.position.set(x, stanchionTopY - backBend, stanchionBackZ - dirZ * backBend);
    goalGroup.add(elbow);
    // Top depth arm
    addBar(new THREE.Vector3(x, stanchionTopY, stanchionBackZ - dirZ * backBend), new THREE.Vector3(postX, stanchionTopY - sr * 0.6, dirZ * r * 0.55), sr * 0.92, stanchionMat);
    // Base side rail
    addBar(new THREE.Vector3(postX, 0.03, dirZ * r * 0.6), new THREE.Vector3(x, 0.03, stanchionBackZ), sr * 0.85, stanchionMat);
    // Diagonal side tension strut
    addBar(new THREE.Vector3(x, 0.035, dirZ * (d * 0.42)), new THREE.Vector3(x, stanchionTopY * 0.68, stanchionBackZ), sr * 0.56, stanchionMat);
    // Ground anchor feet
    const rearFoot = new THREE.Mesh(new THREE.CylinderGeometry(sr * 1.45, sr * 1.65, 0.06, 8), sleeveMat);
    rearFoot.position.set(x, 0.025, stanchionBackZ);
    const midFoot = new THREE.Mesh(new THREE.CylinderGeometry(sr * 1.25, sr * 1.4, 0.055, 8), sleeveMat);
    midFoot.position.set(x, 0.02, dirZ * (d * 0.42));
    goalGroup.add(rearFoot, midFoot);
  }

  // Rear top crossbar tension rod, bottom weighting bar & secondary bumper rail
  addBar(new THREE.Vector3(-stanchionOutX, stanchionTopY, stanchionBackZ), new THREE.Vector3(stanchionOutX, stanchionTopY, stanchionBackZ), sr * 0.78, stanchionMat);
  addBar(new THREE.Vector3(-stanchionOutX, 0.032, stanchionBackZ), new THREE.Vector3(stanchionOutX, 0.032, stanchionBackZ), sr * 0.92, stanchionMat);
  addBar(new THREE.Vector3(-stanchionOutX, h * 0.22, stanchionBackZ), new THREE.Vector3(stanchionOutX, h * 0.22, stanchionBackZ), sr * 0.44, stanchionMat);

  // Dark net-tension clips along rear bottom rail
  const clipGeo = new THREE.CylinderGeometry(sr * 1.3, sr * 1.3, 0.04, 8);
  clipGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const cx = THREE.MathUtils.lerp(-hw * 0.92, hw * 0.92, i / 6);
    const clip = new THREE.Mesh(clipGeo, netClipMat);
    clip.position.set(cx, 0.035, stanchionBackZ);
    goalGroup.add(clip);
  }

  // High-subdivision combined box net strictly fitted inside posts & crossbar
  const netW = gw - r * 1.45;
  const netHW = netW * 0.5;
  const netTopY = h - r * 0.72;
  const netD = d - 0.025;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const appendNetPlane = (
    plane: THREE.PlaneGeometry,
    pos: THREE.Vector3,
    rot: THREE.Euler,
    sagFn?: (lx: number, ly: number, lz: number) => [number, number, number],
  ) => {
    const mat4 = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1));
    plane.applyMatrix4(mat4);
    const pa = plane.attributes.position;
    const ua = plane.attributes.uv;
    for (let i = 0; i < pa.count; i++) {
      let vx = pa.getX(i);
      let vy = pa.getY(i);
      let vz = pa.getZ(i);
      if (sagFn) [vx, vy, vz] = sagFn(vx, vy, vz);
      vy = THREE.MathUtils.clamp(vy, 0.015, netTopY);
      vx = THREE.MathUtils.clamp(vx, -netHW, netHW);
      positions.push(vx, vy, vz);
      uvs.push(ua.getX(i), ua.getY(i));
    }
    const idx = plane.index!;
    for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + vOff);
    vOff += pa.count;
    plane.dispose();
  };

  // Back panel
  appendNetPlane(
    new THREE.PlaneGeometry(netW, netTopY - 0.015, 18, 10),
    new THREE.Vector3(0, (netTopY + 0.015) * 0.5, dirZ * netD),
    new THREE.Euler(0, dirZ < 0 ? 0 : Math.PI, 0),
    (vx, vy, vz) => {
      const nx = 1 - Math.abs(vx) / Math.max(0.01, netHW);
      const ny = Math.sin((vy / Math.max(0.01, netTopY)) * Math.PI);
      return [vx, vy, vz - dirZ * nx * ny * 0.04];
    },
  );
  // Roof panel
  appendNetPlane(
    new THREE.PlaneGeometry(netW, netD, 18, 6),
    new THREE.Vector3(0, netTopY, dirZ * (netD * 0.5)),
    new THREE.Euler(Math.PI / 2, 0, 0),
    (vx, vy, vz) => {
      const nx = Math.cos((vx / Math.max(0.01, netHW)) * Math.PI * 0.5);
      const nz = Math.sin((Math.abs(vz) / Math.max(0.01, netD)) * Math.PI);
      return [vx, vy - nx * nz * 0.04, vz];
    },
  );
  // Side panels
  appendNetPlane(new THREE.PlaneGeometry(netD, netTopY - 0.015, 6, 10), new THREE.Vector3(-netHW, (netTopY + 0.015) * 0.5, dirZ * (netD * 0.5)), new THREE.Euler(0, Math.PI / 2, 0));
  appendNetPlane(new THREE.PlaneGeometry(netD, netTopY - 0.015, 6, 10), new THREE.Vector3(netHW, (netTopY + 0.015) * 0.5, dirZ * (netD * 0.5)), new THREE.Euler(0, -Math.PI / 2, 0));

  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  netGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  netGeo.setIndex(indices);
  netGeo.computeVertexNormals();

  const netMesh = new THREE.Mesh(
    netGeo,
    new THREE.MeshBasicMaterial({
      map: fallbackNetTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  goalGroup.add(netMesh);

  return {
    group: goalGroup,
    netRef: {
      mesh: netMesh,
      basePos: new Float32Array(positions),
      bulgeEnergy: 0,
      dirZ,
    },
  };
}

export function applyStreetGoalNetTextures(
  court: StreetCourtRefs,
  asset: { netAlbedo: THREE.Texture; netNormal: THREE.Texture },
): void {
  // Clone tiny texture metadata so repeat scaling fits street goal proportions cleanly
  const albedo = asset.netAlbedo.clone();
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(9.5, 4.2);
  albedo.needsUpdate = true;

  const normal = asset.netNormal.clone();
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(9.5, 4.2);
  normal.needsUpdate = true;

  const makeMat = () =>
    new THREE.MeshStandardMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.14,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

  for (const nr of [court.goalNets.north, court.goalNets.south]) {
    const prev = nr.mesh.material as THREE.Material;
    nr.mesh.material = makeMat();
    prev.dispose();
  }
}

export function triggerStreetGoalNetBulge(court: Pick<StreetCourtRefs, 'goalNets'>, side: 'north' | 'south'): void {
  if (!court?.goalNets?.[side]) return;
  court.goalNets[side].bulgeEnergy = 1.0;
}

export function updateStreetGoalNetBulge(court: Pick<StreetCourtRefs, 'goalNets'>, dt: number): void {
  if (!court?.goalNets) return;
  for (const nr of [court.goalNets.north, court.goalNets.south]) {
    if (!nr || nr.bulgeEnergy <= 0.004) continue;
    nr.bulgeEnergy = Math.max(0, nr.bulgeEnergy - dt * 1.45);
    const pos = nr.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = nr.basePos;
    const wave = Math.sin(nr.bulgeEnergy * Math.PI * 5.0) * nr.bulgeEnergy * 0.38;
    for (let i = 0; i < arr.length; i += 3) {
      const bz = base[i + 2];
      const by = base[i + 1];
      const bx = base[i];
      // Only displace the back panel outward for crisp PES goal physics!
      if (Math.abs(bz) > 0.85 && by > 0.08 && by < 1.72) {
        const wFactor = Math.max(0, 1 - Math.abs(bx) / 2.1);
        arr[i + 2] = bz + nr.dirZ * wave * wFactor;
      }
    }
    pos.needsUpdate = true;
  }
}

export function buildStreetFootballCourt(tex: ProceduralTextureSet): StreetCourtRefs {
  const center = { x: -2, z: 6 };
  const halfW = 9.0;
  const halfL = 13.5;
  const goalHalfW = 2.15;
  const goalH = 1.85;
  const goalDepth = 1.15;

  const g = new THREE.Group();
  g.position.set(center.x, 0, center.z);

  // Raised concrete curb apron (eliminates z-fighting against island grass!)
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2.48, 0.14, halfL * 2.38),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
  );
  curb.position.y = -0.02;
  curb.receiveShadow = true;
  g.add(curb);

  // Urban concrete deck with painted street markings
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2.24, halfL * 2.22),
    new THREE.MeshStandardMaterial({
      map: tex.streetCourtMap,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.055;
  deck.receiveShadow = true;
  g.add(deck);

  // Steel perimeter cage posts + chain-link mesh + low kickboards
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.34 });
  const kickMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.7, metalness: 0.12 });

  const clCanvas = document.createElement('canvas');
  clCanvas.width = 64;
  clCanvas.height = 64;
  const clctx = clCanvas.getContext('2d')!;
  clctx.strokeStyle = 'rgba(241,245,249,0.58)';
  clctx.lineWidth = 3.2;
  clctx.beginPath();
  clctx.moveTo(0, 32); clctx.lineTo(32, 0); clctx.lineTo(64, 32); clctx.lineTo(32, 64); clctx.closePath();
  clctx.stroke();
  const clTex = new THREE.CanvasTexture(clCanvas);
  clTex.wrapS = THREE.RepeatWrapping;
  clTex.wrapT = THREE.RepeatWrapping;
  clTex.repeat.set(16, 4);
  const fenceMat = new THREE.MeshStandardMaterial({
    map: clTex,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.72,
    depthWrite: false,
  });

  // Back wall graffiti mural on West side facing boulevard
  const mural = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 4.4, halfL * 1.98),
    new THREE.MeshStandardMaterial({ map: tex.graffitiMuralMap, roughness: 0.76 }),
  );
  mural.position.set(-halfW - 0.5, 2.25, 0);
  mural.castShadow = true;
  mural.receiveShadow = true;
  g.add(mural);

  // Fence along East side (wide open walk-in gap in center!)
  const eastSegL = halfL - 3.8;
  const fenceE1 = new THREE.Mesh(new THREE.PlaneGeometry(eastSegL, 3.6), fenceMat);
  fenceE1.position.set(halfW + 0.35, 2.05, -(halfL - eastSegL * 0.5));
  fenceE1.rotation.y = Math.PI / 2;
  const fenceE2 = fenceE1.clone();
  fenceE2.position.z = halfL - eastSegL * 0.5;
  g.add(fenceE1, fenceE2);

  // Fence top & mid rails for crisp industrial cage look
  for (const ry of [0.85, 3.82]) {
    const railN = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, halfW * 2.08, 6), postMat);
    railN.rotation.z = Math.PI / 2;
    railN.position.set(0, ry, -halfL - 0.35);
    const railS = railN.clone();
    railS.position.z = halfL + 0.35;
    g.add(railN, railS);
  }

  // Low kickboards behind goals & ends
  const kickN = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.05, 0.85, 0.25), kickMat);
  kickN.position.set(0, 0.48, -halfL - 0.35);
  const kickS = kickN.clone();
  kickS.position.z = halfL + 0.35;
  g.add(kickN, kickS);

  // Fence above goal ends
  const fenceN = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2.05, 3.0), fenceMat);
  fenceN.position.set(0, 2.4, -halfL - 0.35);
  const fenceS = fenceN.clone();
  fenceS.position.z = halfL + 0.35;
  g.add(fenceN, fenceS);

  // LED Scoreboard Arch Banner over North end of Street Court
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 128;
  const sbc = sbCanvas.getContext('2d')!;
  sbc.fillStyle = '#07111e';
  sbc.fillRect(0, 0, 512, 128);
  sbc.strokeStyle = '#fbbf24';
  sbc.lineWidth = 8;
  sbc.strokeRect(4, 4, 504, 120);
  sbc.fillStyle = '#fbbf24';
  sbc.font = '900 italic 48px sans-serif';
  sbc.textAlign = 'center';
  sbc.fillText('PALM CAGE · 1v1', 256, 80);
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;
  const sbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.5, 0.28),
    new THREE.MeshBasicMaterial({ map: sbTex }),
  );
  sbMesh.position.set(0, 4.9, -halfL - 0.35);
  g.add(sbMesh);

  // Corner floodlight trusses
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe8b5,
    emissiveIntensity: 1.45,
  });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8), postMat);
      pole.position.set(sx * (halfW + 0.45), 3.8, sz * (halfL + 0.45));
      pole.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.48), lampMat);
      head.position.set(sx * (halfW - 0.08), 7.65, sz * (halfL + 0.2));
      head.rotation.y = sx > 0 ? -Math.PI * 0.2 : Math.PI * 0.2;
      g.add(pole, head);
    }
  }

  // Exact PES 2021 European Box Goals (upgraded asynchronously with real pes-goalnet textures!)
  const fallbackNetTex = clTex.clone();
  fallbackNetTex.repeat.set(9, 4);
  fallbackNetTex.needsUpdate = true;
  const northGoal = buildDetailedPesStreetGoal(-halfL + 1.05, -1, goalHalfW, goalH, goalDepth, fallbackNetTex);
  const southGoal = buildDetailedPesStreetGoal(halfL - 1.05, 1, goalHalfW, goalH, goalDepth, fallbackNetTex);
  g.add(northGoal.group, southGoal.group);

  // Concrete spectator bleachers on East sideline edge
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.42 * (i + 1), 6.8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x334155 : 0x475569, roughness: 0.85 }),
    );
    step.position.set(halfW + 2.4 + i * 1.05, 0.21 * (i + 1) + 0.04, -7.2);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Glowing gold chalk circle to trigger 1v1 duel
  const challengeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.85, 40),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  challengeRing.rotation.x = -Math.PI / 2;
  challengeRing.position.set(0, 0.082, -2.5);
  g.add(challengeRing);

  return {
    group: g,
    center,
    halfW,
    halfL,
    northGoalZ: center.z - halfL + 1.05,
    southGoalZ: center.z + halfL - 1.05,
    goalHalfW,
    goalH,
    challengerSpot: { x: center.x, z: center.z - 2.5 },
    challengeRing,
    goalNets: {
      north: northGoal.netRef,
      south: southGoal.netRef,
    },
  };
}

export function buildHomeObjectPlaceholder(id: HomeObjectId): THREE.Group {
  const def = HOME_OBJECT_CATALOG.find((h) => h.id === id);
  const g = new THREE.Group();
  const c = id === 'trophy_pedestal' ? 0xf59e0b : id === 'velvet_sofa' ? 0x059669 : 0x64748b;
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(def ? def.targetSize * 0.6 : 0.8, 0.6, 0.6),
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }),
  );
  m.position.y = 0.3;
  g.add(m);
  return g;
}

export function normalizeGlbToTargetSize(source: THREE.Group, targetSize: number): THREE.Group {
  const wrap = new THREE.Group();
  const clone = source.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const s = targetSize / maxDim;
  clone.scale.setScalar(s);
  clone.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(clone);
  const center = sb.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, -sb.min.y, -center.z);
  sanitizeGlbMaterials(clone, { castShadow: false, receiveShadow: true, maxAnisotropy: 4 });
  wrap.add(clone);
  return wrap;
}

export function getHouseInteriorObjectSlots(houseId: HouseDef['id']): Array<{ x: number; z: number; yaw: number }> {
  if (houseId === 'starter_loft') {
    return [
      { x: -1.8, z: -2.6, yaw: Math.PI * 0.5 },
      { x: -1.2, z: 2.5, yaw: Math.PI * 0.25 },
      { x: 1.5, z: -3.2, yaw: 0.2 },
      { x: 1.2, z: 3.1, yaw: Math.PI },
      { x: -3.4, z: 0.0, yaw: Math.PI * 0.5 },
      { x: 0.0, z: -3.9, yaw: 0 },
    ];
  }
  return [
    { x: -2.8, z: -3.6, yaw: Math.PI * 0.5 },
    { x: -2.4, z: 3.2, yaw: Math.PI * 0.35 },
    { x: 1.6, z: -4.4, yaw: 0.25 },
    { x: 2.4, z: 4.1, yaw: -Math.PI * 0.3 },
    { x: -4.2, z: 0.2, yaw: Math.PI * 0.5 },
    { x: 0.0, z: -5.2, yaw: 0 },
  ];
}

export function getDefaultHouseById(id: string): HouseDef {
  return HOUSE_CATALOG.find((h) => h.id === id) || HOUSE_CATALOG[0];
}
