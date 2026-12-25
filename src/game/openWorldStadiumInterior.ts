import * as THREE from 'three';
import {
  STADIUM_EXIT_POS,
  STADIUM_INTERIOR_CENTER,
  STADIUM_INTERIOR_HALF_L,
  STADIUM_INTERIOR_HALF_W,
  STADIUM_MATCH_ARCH_POS,
  StoryNpcDef,
} from './openWorldStory';
import { StreetGoalNetRef } from './openWorldModels';
import { PlayerRig } from './PlayerModel';
import { PlayerProfile } from './types';

export interface WalkInStadiumRefs {
  group: THREE.Group;
  center: { x: number; z: number };
  halfW: number;
  halfL: number;
  northGoalZ: number;
  southGoalZ: number;
  goalHalfW: number;
  goalH: number;
  northNet: StreetGoalNetRef;
  southNet: StreetGoalNetRef;
  goalNets: { north: StreetGoalNetRef; south: StreetGoalNetRef };
  exitPos: { x: number; z: number };
  matchArchPos: { x: number; z: number };
  teammates: Array<{
    root: THREE.Group;
    rig: PlayerRig;
    headVariant: NonNullable<PlayerProfile['appearance']['headVariant']>;
    baseX: number;
    baseZ: number;
    phase: number;
    pos: THREE.Vector3;
    yaw: number;
  }>;
}

export interface StoryNpcVisual {
  def: StoryNpcDef;
  root: THREE.Group;
  rig: PlayerRig;
  marker: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
}

function makeBannerTexture(title: string, subtitle: string, accent: string, bg = '#07111e'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 192);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 174, 768, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 66px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 384, 92);
  ctx.fillStyle = accent;
  ctx.font = '700 28px sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 384, 144);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGoal(x: number, z: number, facingDir: 1 | -1, halfW: number, height: number, depth: number): {
  group: THREE.Group;
  net: StreetGoalNetRef;
} {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.6 });
  const r = 0.09;

  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 10), postMat);
  lPost.position.set(-halfW, height / 2, 0);
  const rPost = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 10), postMat);
  rPost.position.set(halfW, height / 2, 0);
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, halfW * 2 + 0.18, 10), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, height, 0);
  g.add(lPost, rPost, crossbar);

  const backZ = facingDir * depth;
  const backL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, height, 8), postMat);
  backL.position.set(-halfW, height / 2, backZ);
  const backR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, height, 8), postMat);
  backR.position.set(halfW, height / 2, backZ);
  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, halfW * 2, 8), postMat);
  backBar.rotation.z = Math.PI / 2;
  backBar.position.set(0, height, backZ);
  g.add(backL, backR, backBar);

  // Subtle net mesh with canvas grid
  const nc = document.createElement('canvas');
  nc.width = 128;
  nc.height = 128;
  const nctx = nc.getContext('2d')!;
  nctx.clearRect(0, 0, 128, 128);
  nctx.strokeStyle = 'rgba(255,255,255,0.78)';
  nctx.lineWidth = 4;
  for (let i = 0; i <= 128; i += 16) {
    nctx.beginPath();
    nctx.moveTo(i, 0);
    nctx.lineTo(i, 128);
    nctx.stroke();
    nctx.beginPath();
    nctx.moveTo(0, i);
    nctx.lineTo(128, i);
    nctx.stroke();
  }
  const nTex = new THREE.CanvasTexture(nc);
  nTex.wrapS = THREE.RepeatWrapping;
  nTex.wrapT = THREE.RepeatWrapping;
  nTex.repeat.set(6, 3);
  const netMat = new THREE.MeshBasicMaterial({
    map: nTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const backGeo = new THREE.PlaneGeometry(halfW * 2, height, 8, 4);
  const backMesh = new THREE.Mesh(backGeo, netMat);
  backMesh.position.set(0, height / 2, backZ);
  const basePositions = new Float32Array((backGeo.attributes.position as THREE.BufferAttribute).array);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, depth), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, height, backZ / 2);
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), netMat);
  sideL.rotation.y = Math.PI / 2;
  sideL.position.set(-halfW, height / 2, backZ / 2);
  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), netMat);
  sideR.rotation.y = Math.PI / 2;
  sideR.position.set(halfW, height / 2, backZ / 2);

  g.add(backMesh, topNet, sideL, sideR);
  return {
    group: g,
    net: {
      mesh: backMesh,
      basePos: basePositions,
      bulgeEnergy: 0,
      dirZ: -facingDir,
    },
  };
}

function makeMowedPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const stripes = 14;
  const sh = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1b7a3d' : '#166632';
    ctx.fillRect(0, i * sh, 1024, sh + 1);
  }
  // Fine turf blade texture micro-noise
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(134,239,172,0.06)' : 'rgba(5,46,22,0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 4);
  }
  // Crisp white pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 10;
  ctx.strokeRect(42, 42, 940, 940);
  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(42, 512);
  ctx.lineTo(982, 512);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 512, 118, 0, Math.PI * 2);
  ctx.stroke();
  // Penalty boxes (both sides!)
  ctx.strokeRect(236, 42, 552, 185);
  ctx.strokeRect(236, 797, 552, 185);
  ctx.strokeRect(368, 42, 288, 72);
  ctx.strokeRect(368, 910, 288, 72);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildWalkInStadiumInterior(
  clubPrimaryHex: string,
  clubSecondaryHex: string,
  baseProfile: PlayerProfile,
): WalkInStadiumRefs {
  const group = new THREE.Group();
  const cx = STADIUM_INTERIOR_CENTER.x;
  const cz = STADIUM_INTERIOR_CENTER.z;
  const halfW = STADIUM_INTERIOR_HALF_W;
  const halfL = STADIUM_INTERIOR_HALF_L;

  // Outer running track / concrete apron (strictly isolated far north at z=-340!)
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2 + 44, halfL * 2 + 44),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(cx, -0.05, cz);
  apron.receiveShadow = true;
  group.add(apron);

  // Lush mowed PES-style emerald pitch
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2 + 4, halfL * 2 + 4),
    new THREE.MeshStandardMaterial({ map: makeMowedPitchTexture(), roughness: 0.86, metalness: 0.02 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(cx, 0.0, cz);
  pitch.receiveShadow = true;
  group.add(pitch);

  // Both full-size goals with nets!
  const goalHalfW = 4.6;
  const goalH = 2.75;
  const northGoalZ = cz - halfL + 2.2;
  const southGoalZ = cz + halfL - 2.2;
  const ng = makeGoal(cx, northGoalZ, -1, goalHalfW, goalH, 2.2);
  const sg = makeGoal(cx, southGoalZ, 1, goalHalfW, goalH, 2.2);
  group.add(ng.group, sg.group);

  // Glowing LED perimeter boards & tiered bowl seating around all 4 sides
  const standMat = new THREE.MeshStandardMaterial({ color: 0x0f2544, roughness: 0.72, metalness: 0.15 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const makeStand = (x: number, z: number, len: number, rotY: number) => {
    const sgWrap = new THREE.Group();
    sgWrap.position.set(x, 0, z);
    sgWrap.rotation.y = rotY;
    const led = new THREE.Mesh(new THREE.BoxGeometry(len, 1.0, 0.35), ledMat);
    led.position.set(0, 0.5, 0);
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(len + 6, 4.5, 5.5), standMat);
    tier1.position.set(0, 2.25, -4.0);
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(len + 12, 6.5, 6.5), standMat);
    tier2.position.set(0, 6.8, -8.5);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(len + 16, 1.0, 12.0), fasciaMat);
    canopy.position.set(0, 12.4, -7.2);
    sgWrap.add(led, tier1, tier2, canopy);
    group.add(sgWrap);
  };
  makeStand(cx, cz - halfL - 5, halfW * 2 + 8, 0);
  makeStand(cx, cz + halfL + 5, halfW * 2 + 8, Math.PI);
  makeStand(cx - halfW - 6, cz, halfL * 2 + 4, Math.PI / 2);
  makeStand(cx + halfW + 6, cz, halfL * 2 + 4, -Math.PI / 2);

  // 4 tall stadium floodlight masts with warm glow lamps
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = cx + sx * (halfW + 10);
      const fz = cz + sz * (halfL + 9);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.58, 22, 8), poleMat);
      pole.position.set(fx, 11, fz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.2, 0.7), lampMat);
      head.position.set(fx, 22.2, fz);
      head.lookAt(cx, 0, cz);
      group.add(pole, head);
    }
  }

  // Soft interior pitch sun/stadium fill light
  const fillLight = new THREE.PointLight(0xfff6e5, 18, 120, 1.1);
  fillLight.position.set(cx, 26, cz);
  group.add(fillLight);

  // Exit Tunnel Arch (south touchline) — walk out to Palm Bay!
  const exitArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.25, 10, 24, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  exitArch.position.set(STADIUM_EXIT_POS.x, 0.1, STADIUM_EXIT_POS.z);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.3, 0.25),
    new THREE.MeshBasicMaterial({ map: makeBannerTexture('Exit Arena', 'Back To Palm Bay', '#38bdf8') }),
  );
  exitSign.position.set(STADIUM_EXIT_POS.x, 3.3, STADIUM_EXIT_POS.z);
  exitSign.rotation.y = Math.PI;
  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.45, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(STADIUM_EXIT_POS.x, 0.06, STADIUM_EXIT_POS.z - 1.2);
  group.add(exitArch, exitSign, exitRing);

  // Official Matchday Kickoff Arch (west touchline — ONLY launches match when player chooses!)
  const matchArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.7, 0.28, 10, 24, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x1df59c }),
  );
  matchArch.rotation.y = Math.PI / 2;
  matchArch.position.set(STADIUM_MATCH_ARCH_POS.x, 0.1, STADIUM_MATCH_ARCH_POS.z);
  const matchSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 1.4, 0.25),
    new THREE.MeshBasicMaterial({ map: makeBannerTexture('Matchday', 'Walk In To Kick Off', '#1df59c') }),
  );
  matchSign.rotation.y = Math.PI / 2;
  matchSign.position.set(STADIUM_MATCH_ARCH_POS.x, 3.5, STADIUM_MATCH_ARCH_POS.z);
  const matchRing = new THREE.Mesh(
    new THREE.RingGeometry(2.0, 2.55, 28),
    new THREE.MeshBasicMaterial({ color: 0x1df59c, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  matchRing.rotation.x = -Math.PI / 2;
  matchRing.position.set(STADIUM_MATCH_ARCH_POS.x + 1.5, 0.06, STADIUM_MATCH_ARCH_POS.z);
  group.add(matchArch, matchSign, matchRing);

  // 3 Live Club Teammates using REAL 3D rigged PlayerRig humanoid models!
  const tmCoords: Array<{
    x: number;
    z: number;
    phase: number;
    name: string;
    number: number;
    headVariant: NonNullable<PlayerProfile['appearance']['headVariant']>;
    skinHex: string;
  }> = [
    { x: cx - 9, z: cz - 11, phase: 0.0, name: 'Lucas', number: 8, headVariant: 'head_pedri', skinHex: '#e0b899' },
    { x: cx + 9, z: cz - 9, phase: 2.1, name: 'Antoine', number: 7, headVariant: 'head_griezmann', skinHex: '#e8c4a8' },
    { x: cx - 4, z: cz + 12, phase: 4.2, name: 'Kofi', number: 14, headVariant: 'head_afro_2', skinHex: '#8d5b3e' },
  ];
  const teammates = tmCoords.map((tc) => {
    const tRoot = new THREE.Group();
    tRoot.position.set(tc.x, 0, tc.z);
    const tmProfile: PlayerProfile = {
      ...baseProfile,
      id: `tm_${tc.number}` as PlayerProfile['id'],
      name: tc.name,
      shirtName: tc.name.toUpperCase(),
      number: tc.number,
      appearance: {
        ...baseProfile.appearance,
        headVariant: tc.headVariant,
        skinHex: tc.skinHex,
        jerseyPrimary: clubPrimaryHex,
        jerseySecondary: clubSecondaryHex,
        jerseyAccent: '#ffffff',
        shortsHex: clubSecondaryHex,
        socksHex: clubPrimaryHex,
      },
    };
    const rig = new PlayerRig(tmProfile);
    rig.setActiveIndicator(false);
    rig.setNameplateVisible(false);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.76, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    tRoot.add(rig.joints.root, ring);
    group.add(tRoot);
    return {
      root: tRoot,
      rig,
      headVariant: tc.headVariant,
      baseX: tc.x,
      baseZ: tc.z,
      phase: tc.phase,
      pos: new THREE.Vector3(tc.x, 0, tc.z),
      yaw: 0,
    };
  });

  return {
    group,
    center: { x: cx, z: cz },
    halfW,
    halfL,
    northGoalZ,
    southGoalZ,
    goalHalfW,
    goalH,
    northNet: ng.net,
    southNet: sg.net,
    goalNets: { north: ng.net, south: sg.net },
    exitPos: STADIUM_EXIT_POS,
    matchArchPos: STADIUM_MATCH_ARCH_POS,
    teammates,
  };
}

export function buildStoryNpcVisual(def: StoryNpcDef, baseProfile: PlayerProfile): StoryNpcVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, 0, def.pos.z);
  root.rotation.y = def.pos.yaw;

  // Ground talk radius ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: def.accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.16, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;

  // Real rigged 3D humanoid model (upgrades to full Mixamo GLB + real sculpted head scan!)
  const npcProfile: PlayerProfile = {
    ...baseProfile,
    id: `npc_${def.id}` as PlayerProfile['id'],
    name: def.name,
    shirtName: def.name.split(' ')[0].toUpperCase(),
    number: 10,
    appearance: {
      ...baseProfile.appearance,
      headVariant: def.headVariant,
      skinHex: def.skinHex,
      hairHex: def.hairHex,
      jerseyPrimary: def.jerseyHex,
      jerseySecondary: def.accentHex,
      jerseyAccent: def.accentHex,
      kitPattern: 'solid',
      shortsHex: def.pantsHex,
      socksHex: def.pantsHex,
      bootsHex: '#111827',
    },
  };
  const rig = new PlayerRig(npcProfile);
  rig.setActiveIndicator(false);
  rig.setNameplateVisible(false);

  // Floating bobbing story diamond marker above NPC
  const marker = new THREE.Group();
  marker.position.y = 2.42;
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: def.accentHex }),
  );
  marker.add(gem);

  root.add(ring, rig.joints.root, marker);
  return { def, root, rig, marker, ringMat };
}
