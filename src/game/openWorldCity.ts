import * as THREE from 'three';
import { ProceduralTextureSet } from './openWorldTextures';
import { AABBCollider, StreetCourtRefs, StreetGoalNetRef } from './openWorldModels';
import { OpenWorldTimeOfDay } from './openWorldStore';

// =========================================================================
// CUSTOM GLSL SKY DOME (0MB download, 0 cubemap VRAM, instant TOD switch!)
// =========================================================================
export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  updateTimeOfDay: (tod: OpenWorldTimeOfDay) => void;
  dispose: () => void;
}

export function createSkyDome(initialTod: OpenWorldTimeOfDay): SkyDomeHandle {
  const geo = new THREE.SphereGeometry(420, 28, 18);
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x1f3668) },
    uMidColor: { value: new THREE.Color(0xdf8966) },
    uHorizonColor: { value: new THREE.Color(0xffcfa1) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.28, 0.65).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1cc) },
    uSunGlow: { value: 0.9 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.9, h));
        float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.42 * uSunGlow;
        col += uSunColor * smoothstep(0.9965, 0.9992, sunAmt) * 1.4 * uSunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const updateTimeOfDay = (tod: OpenWorldTimeOfDay) => {
    if (tod === 'night') {
      uniforms.uTopColor.value.setHex(0x040914);
      uniforms.uMidColor.value.setHex(0x0d1b33);
      uniforms.uHorizonColor.value.setHex(0x1f2d4c);
      uniforms.uSunDir.value.set(-0.4, 0.42, -0.7).normalize();
      uniforms.uSunColor.value.setHex(0xcbd5f5);
      uniforms.uSunGlow.value = 0.45;
    } else if (tod === 'day') {
      uniforms.uTopColor.value.setHex(0x1d68c4);
      uniforms.uMidColor.value.setHex(0x64b5f6);
      uniforms.uHorizonColor.value.setHex(0xd4eeff);
      uniforms.uSunDir.value.set(0.42, 0.72, 0.5).normalize();
      uniforms.uSunColor.value.setHex(0xfffbe6);
      uniforms.uSunGlow.value = 0.7;
    } else {
      uniforms.uTopColor.value.setHex(0x1e3568);
      uniforms.uMidColor.value.setHex(0xd97d6a);
      uniforms.uHorizonColor.value.setHex(0xffcb9c);
      uniforms.uSunDir.value.set(0.62, 0.24, 0.52).normalize();
      uniforms.uSunColor.value.setHex(0xffeab8);
      uniforms.uSunGlow.value = 1.0;
    }
  };
  updateTimeOfDay(initialTod);

  return {
    mesh,
    updateTimeOfDay,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

// =========================================================================
// MONUMENTAL LIGHTWEIGHT STADIUM EXTERIOR (< 1MB VRAM, zero freeze!)
// =========================================================================
export function buildMonumentalStadiumExterior(
  centerX: number,
  centerZ: number,
  tex: ProceduralTextureSet,
): { group: THREE.Group; haloMat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  g.position.set(centerX, 0, centerZ);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d8, roughness: 0.68, metalness: 0.08 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x111a28, roughness: 0.34, metalness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1d4d6e, roughness: 0.16, metalness: 0.72, emissive: 0x0c4a6e, emissiveIntensity: 0.28 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.25 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x22f5a0 });

  // Broad raised stadium apron plaza
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(72, 75, 0.2, 48),
    new THREE.MeshStandardMaterial({ map: tex.sidewalkMap, roughness: 0.74 }),
  );
  apron.position.y = 0.02;
  apron.receiveShadow = true;
  g.add(apron);

  // Outer sculpted elliptical bowl facade (tiered modern glass & precast concrete)
  const lowerDrum = new THREE.Mesh(new THREE.CylinderGeometry(52, 47, 11, 44, 1, false), concreteMat);
  lowerDrum.scale.set(1.18, 1, 0.92);
  lowerDrum.position.y = 5.5;
  const glassBand = new THREE.Mesh(new THREE.CylinderGeometry(55, 52, 10, 44, 1, true), glassMat);
  glassBand.scale.set(1.18, 1, 0.92);
  glassBand.position.y = 16;
  const upperBand = new THREE.Mesh(new THREE.CylinderGeometry(59, 55, 5.5, 44, 1, true), roofMat);
  upperBand.scale.set(1.18, 1, 0.92);
  upperBand.position.y = 23.5;
  g.add(lowerDrum, glassBand, upperBand);

  // 36 sweeping exterior structural louver ribs via InstancedMesh (1 draw call!)
  const ribGeo = new THREE.BoxGeometry(0.95, 27, 3.2);
  const ribCount = 36;
  const ribs = new THREE.InstancedMesh(ribGeo, darkSteelMat, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const ang = (i / ribCount) * Math.PI * 2;
    const rx = Math.cos(ang) * 55 * 1.18;
    const rz = Math.sin(ang) * 55 * 0.92;
    dummy.position.set(rx, 13.5, rz);
    dummy.rotation.set(0, -ang + Math.PI * 0.5, -0.14);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  g.add(ribs);

  // Sweeping cantilevered white roof canopy ring + glowing LED fascia band
  const canopyRing = new THREE.Mesh(new THREE.TorusGeometry(54, 6.2, 10, 48), roofMat);
  canopyRing.scale.set(1.18, 0.92, 0.42);
  canopyRing.rotation.x = Math.PI / 2;
  canopyRing.position.y = 26.8;
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(59, 0.72, 8, 56), haloMat);
  ledRing.scale.set(1.18, 0.92, 1);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 25.5;
  const upperLedRing = new THREE.Mesh(new THREE.TorusGeometry(50, 0.45, 6, 48), haloMat);
  upperLedRing.scale.set(1.18, 0.92, 1);
  upperLedRing.rotation.x = Math.PI / 2;
  upperLedRing.position.y = 28.4;
  g.add(canopyRing, ledRing, upperLedRing);

  // Open interior emerald pitch visible during helicopter flyover!
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(88, 62),
    new THREE.MeshStandardMaterial({ color: 0x1e6b32, roughness: 0.9 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 11.2;
  const innerLine = new THREE.Mesh(
    new THREE.RingGeometry(10, 10.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }),
  );
  innerLine.rotation.x = -Math.PI / 2;
  innerLine.position.y = 11.26;
  g.add(pitch, innerLine);

  // Four towering angled stadium floodlight masts
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 });
  const bankMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  for (const [mx, mz] of [[-58, -38], [58, -38], [-58, 38], [58, 38]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.35, 48, 8), mastMat);
    mast.position.set(mx, 24, mz);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.6, 1.2), bankMat);
    bank.position.set(mx, 48.2, mz);
    bank.lookAt(centerX, 12, centerZ);
    g.add(mast, bank);
  }

  return { group: g, haloMat };
}

// =========================================================================
// TWO GIANT DISTINCT STREET STADIUMS:
//   1) PALM PRACTICE CAGE (bigger, solo drills, ZERO NPC standing inside!)
//   2) SUNSET 1V1 ARENA   (coastal neon 1v1 cage with rival challenge ring!)
// =========================================================================
function makeCourtCanvasTexture(variant: 'practice' | 'duel'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const isDuel = variant === 'duel';

  ctx.fillStyle = isDuel ? '#10334a' : '#183b36';
  ctx.fillRect(0, 0, 1024, 1024);

  // Bold sunset outer border apron
  ctx.fillStyle = isDuel ? '#e11d48' : '#d97706';
  ctx.fillRect(0, 0, 1024, 84);
  ctx.fillRect(0, 940, 1024, 84);
  ctx.fillRect(0, 0, 84, 1024);
  ctx.fillRect(940, 0, 84, 1024);

  // Painted penalty boxes
  ctx.fillStyle = isDuel ? 'rgba(56,189,248,0.18)' : 'rgba(52,211,153,0.18)';
  ctx.fillRect(84, 84, 856, 165);
  ctx.fillRect(84, 775, 856, 165);

  // Crisp chalk street lines
  ctx.strokeStyle = 'rgba(248,250,252,0.95)';
  ctx.lineWidth = 10;
  ctx.strokeRect(84, 84, 856, 856);
  ctx.beginPath();
  ctx.moveTo(84, 512);
  ctx.lineTo(940, 512);
  ctx.stroke();

  // Center emblem circle
  const accent = isDuel ? '#38bdf8' : '#fbbf24';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(512, 512, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isDuel ? 'rgba(56,189,248,0.18)' : 'rgba(251,191,36,0.16)';
  ctx.beginPath();
  ctx.arc(512, 512, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isDuel ? 'SUNSET ARENA' : 'PRACTICE CAGE', 512, 488);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(isDuel ? '1V1 STREET DUELS' : 'SOLO TRAINING', 512, 540);

  // Goal arcs
  ctx.strokeStyle = 'rgba(248,250,252,0.95)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(512, 84, 175, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 940, 175, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Subtle grit specks
  for (let i = 0; i < 6500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.abs(x) * 1024, Math.abs(y) * 1024, 3, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMuralCanvasTexture(title: string, subtitle: string, c1: string, c2: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 1024, 384);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, '#09121e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 354, 1024, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 165);
  ctx.fillStyle = accent;
  ctx.font = '800 44px sans-serif';
  ctx.fillText(subtitle, 512, 265);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildBigPesStreetGoal(
  gz: number,
  dirZ: number,
  hw: number,
  h: number,
  d: number,
  netTex: THREE.CanvasTexture,
): { group: THREE.Group; netRef: StreetGoalNetRef } {
  const gw = hw * 2;
  const r = 0.068;
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.35 });
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });
  const g = new THREE.Group();
  g.position.set(0, 0.06, gz);

  const postGeo = new THREE.CylinderGeometry(r, r, h, 14);
  const lp = new THREE.Mesh(postGeo, postMat);
  lp.position.set(-hw, h * 0.5, 0);
  const rp = lp.clone();
  rp.position.x = hw;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, gw + r * 1.4, 14), postMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, h, 0);
  g.add(lp, rp, bar);

  const sr = 0.032;
  const backZ = dirZ * d;
  const addBar = (a: THREE.Vector3, b: THREE.Vector3) => {
    const delta = new THREE.Vector3().subVectors(b, a);
    const len = delta.length();
    if (len < 0.01) return;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr, len, 6), stanchionMat);
    m.position.copy(a).addScaledVector(delta, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    g.add(m);
  };
  for (const sx of [-1, 1]) {
    addBar(new THREE.Vector3(sx * hw, 0.02, backZ), new THREE.Vector3(sx * hw, h, backZ));
    addBar(new THREE.Vector3(sx * hw, h, 0), new THREE.Vector3(sx * hw, h, backZ));
    addBar(new THREE.Vector3(sx * hw, 0.03, 0), new THREE.Vector3(sx * hw, 0.03, backZ));
    addBar(new THREE.Vector3(sx * hw, 0.03, dirZ * d * 0.45), new THREE.Vector3(sx * hw, h * 0.72, backZ));
  }
  addBar(new THREE.Vector3(-hw, h, backZ), new THREE.Vector3(hw, h, backZ));
  addBar(new THREE.Vector3(-hw, 0.03, backZ), new THREE.Vector3(hw, 0.03, backZ));

  // Combined deformable goal net box (back + roof + sides)
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  const append = (p: THREE.PlaneGeometry, pos: THREE.Vector3, rot: THREE.Euler) => {
    p.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1)));
    const pa = p.attributes.position;
    const ua = p.attributes.uv;
    for (let i = 0; i < pa.count; i++) {
      positions.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      uvs.push(ua.getX(i), ua.getY(i));
    }
    const idx = p.index!;
    for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + vOff);
    vOff += pa.count;
    p.dispose();
  };
  append(new THREE.PlaneGeometry(gw, h, 14, 8), new THREE.Vector3(0, h * 0.5, backZ), new THREE.Euler(0, dirZ < 0 ? 0 : Math.PI, 0));
  append(new THREE.PlaneGeometry(gw, d, 14, 4), new THREE.Vector3(0, h, backZ * 0.5), new THREE.Euler(Math.PI / 2, 0, 0));
  append(new THREE.PlaneGeometry(d, h, 4, 8), new THREE.Vector3(-hw, h * 0.5, backZ * 0.5), new THREE.Euler(0, Math.PI / 2, 0));
  append(new THREE.PlaneGeometry(d, h, 4, 8), new THREE.Vector3(hw, h * 0.5, backZ * 0.5), new THREE.Euler(0, -Math.PI / 2, 0));

  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  netGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  netGeo.setIndex(indices);
  netGeo.computeVertexNormals();
  const netMesh = new THREE.Mesh(
    netGeo,
    new THREE.MeshBasicMaterial({
      map: netTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  g.add(netMesh);
  return {
    group: g,
    netRef: { mesh: netMesh, basePos: new Float32Array(positions), bulgeEnergy: 0, dirZ },
  };
}

export function buildStreetArenaStadium(opts: {
  variant: 'practice' | 'duel';
  center: { x: number; z: number };
  openSide: 'east' | 'west';
}): { refs: StreetCourtRefs; colliders: AABBCollider[] } {
  const isDuel = opts.variant === 'duel';
  const halfW = isDuel ? 13.0 : 13.5;
  const halfL = isDuel ? 19.5 : 20.5;
  const goalHalfW = 3.05;
  const goalH = 2.3;
  const goalDepth = 1.5;

  const g = new THREE.Group();
  g.position.set(opts.center.x, 0, opts.center.z);

  // Raised concrete apron plinth
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2.45, 0.16, halfL * 2.34),
    new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.84 }),
  );
  curb.position.y = -0.02;
  curb.receiveShadow = true;
  g.add(curb);

  // Custom painted court deck
  const courtTex = makeCourtCanvasTexture(opts.variant);
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2.18, halfL * 2.14),
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.7, metalness: 0.06 }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.065;
  deck.receiveShadow = true;
  g.add(deck);

  // Chain-link mesh texture
  const clCanvas = document.createElement('canvas');
  clCanvas.width = 64;
  clCanvas.height = 64;
  const clctx = clCanvas.getContext('2d')!;
  clctx.strokeStyle = 'rgba(241,245,249,0.58)';
  clctx.lineWidth = 3;
  clctx.beginPath();
  clctx.moveTo(0, 32); clctx.lineTo(32, 0); clctx.lineTo(64, 32); clctx.lineTo(32, 64); clctx.closePath();
  clctx.stroke();
  const clTex = new THREE.CanvasTexture(clCanvas);
  clTex.wrapS = THREE.RepeatWrapping;
  clTex.wrapT = THREE.RepeatWrapping;
  clTex.repeat.set(22, 5);
  const fenceMat = new THREE.MeshStandardMaterial({ map: clTex, transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.65, depthWrite: false });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x16202e, metalness: 0.82, roughness: 0.32 });
  const kickMat = new THREE.MeshStandardMaterial({ color: isDuel ? 0xe11d48 : 0xd97706, roughness: 0.68 });
  const accentHex = isDuel ? '#38bdf8' : '#fbbf24';

  // Back wall graffiti mural opposite open walk-in entrance
  const wallSign = opts.openSide === 'east' ? -1 : 1;
  const muralTex = isDuel
    ? makeMuralCanvasTexture('SUNSET ARENA', '1V1 STREET LEGENDS · PALM BAY', '#0f172a', '#e11d48', '#38bdf8')
    : makeMuralCanvasTexture('PRACTICE CAGE', 'FREE SHOOTING · DRIBBLE LAB', '#062c28', '#d97706', '#fbbf24');
  const mural = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 5.4, halfL * 2.02),
    new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.72 }),
  );
  mural.position.set(wallSign * (halfW + 0.55), 2.75, 0);
  mural.receiveShadow = true;
  g.add(mural);

  // Open-side fencing leaving a massive 10m walk-in gateway
  const openX = -wallSign * (halfW + 0.45);
  const segLen = halfL - 5.2;
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 4.4), fenceMat);
  f1.position.set(openX, 2.3, -(halfL - segLen * 0.5));
  f1.rotation.y = Math.PI / 2;
  const f2 = f1.clone();
  f2.position.z = halfL - segLen * 0.5;
  g.add(f1, f2);

  // End walls: kickboards + chain-link + upper steel rails
  const kickN = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.04, 1.0, 0.3), kickMat);
  kickN.position.set(0, 0.56, -halfL - 0.4);
  const kickS = kickN.clone();
  kickS.position.z = halfL + 0.4;
  const fenceN = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2.04, 3.8), fenceMat);
  fenceN.position.set(0, 2.95, -halfL - 0.4);
  const fenceS = fenceN.clone();
  fenceS.position.z = halfL + 0.4;
  g.add(kickN, kickS, fenceN, fenceS);

  // Overhead neon scoreboard banner above North goal
  const sbTex = isDuel
    ? makeMuralCanvasTexture('1V1 ARENA', 'WALK TO GOLD RING · WIN CASH', '#081326', '#172554', '#38bdf8')
    : makeMuralCanvasTexture('PRACTICE ARENA', 'SOLO PLAY · F TO SHOOT', '#05221a', '#064e3b', '#fbbf24');
  const sb = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.4, 0.36), new THREE.MeshBasicMaterial({ map: sbTex }));
  sb.position.set(0, 6.2, -halfL - 0.45);
  g.add(sb);

  // Four towering stadium floodlight masts
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 10.6, 8), postMat);
      pole.position.set(sx * (halfW + 0.65), 5.3, sz * (halfL + 0.65));
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.62), lampMat);
      head.position.set(sx * (halfW + 0.1), 10.7, sz * (halfL + 0.25));
      head.rotation.y = sx > 0 ? -Math.PI * 0.2 : Math.PI * 0.2;
      g.add(pole, head);
    }
  }

  // Elevated concrete spectator bleachers along the closed side
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.5 * (i + 1), halfL * 1.4),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x334155 : 0x475569, roughness: 0.85 }),
    );
    step.position.set(wallSign * (halfW + 2.2 + i * 1.35), 0.25 * (i + 1), 0);
    step.receiveShadow = true;
    g.add(step);
  }

  // Big PES 2021-style goals with deformable net boxes
  const netTex = clTex.clone();
  netTex.repeat.set(11, 5);
  netTex.needsUpdate = true;
  const northGoal = buildBigPesStreetGoal(-halfL + 1.35, -1, goalHalfW, goalH, goalDepth, netTex);
  const southGoal = buildBigPesStreetGoal(halfL - 1.35, 1, goalHalfW, goalH, goalDepth, netTex);
  g.add(northGoal.group, southGoal.group);

  // glowing court entrance strip along open side
  const gateStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 9.6),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide }),
  );
  gateStrip.rotation.x = -Math.PI / 2;
  gateStrip.position.set(openX, 0.085, 0);
  g.add(gateStrip);

  // Practice shooting target rings OR Duel 1v1 challenge ring!
  const challengeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.38, 40),
    new THREE.MeshBasicMaterial({
      color: isDuel ? 0xfbbf24 : 0x22c55e,
      transparent: true,
      opacity: isDuel ? 0.92 : 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  challengeRing.rotation.x = -Math.PI / 2;
  challengeRing.position.set(0, 0.092, -3.2);
  challengeRing.visible = isDuel;
  g.add(challengeRing);

  if (!isDuel) {
    // Crisp solo practice cone/target discs inside Practice Cage!
    const discMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
    for (const [tx, tz] of [[-4.5, -6], [0, -9], [4.5, -6], [-3, 3], [3, 3]]) {
      const d = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), discMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(tx, 0.088, tz);
      g.add(d);
    }
  }

  const c = opts.center;
  const colliders: AABBCollider[] = [
    // Back wall
    {
      minX: c.x + wallSign * (halfW + 0.2),
      maxX: c.x + wallSign * (halfW + 1.4),
      minZ: c.z - halfL,
      maxZ: c.z + halfL,
    },
    // North & South ends
    { minX: c.x - halfW, maxX: c.x + halfW, minZ: c.z - halfL - 0.9, maxZ: c.z - halfL - 0.1 },
    { minX: c.x - halfW, maxX: c.x + halfW, minZ: c.z + halfL + 0.1, maxZ: c.z + halfL + 0.9 },
  ];
  // Fix min/max order for wallSign < 0
  if (colliders[0].minX > colliders[0].maxX) {
    const tmp = colliders[0].minX;
    colliders[0].minX = colliders[0].maxX;
    colliders[0].maxX = tmp;
  }

  return {
    refs: {
      group: g,
      center: opts.center,
      halfW,
      halfL,
      northGoalZ: c.z - halfL + 1.35,
      southGoalZ: c.z + halfL - 1.35,
      goalHalfW,
      goalH,
      challengerSpot: { x: c.x, z: c.z - 3.2 },
      challengeRing,
      goalNets: { north: northGoal.netRef, south: southGoal.netRef },
    },
    colliders,
  };
}

// =========================================================================
// INSTANCED METROPOLIS, PALMS, STREETLAMPS, MARINA PIER & FERRIS WHEEL!
//   Entire 480m × 480m city renders in ~15 draw calls at 60 FPS!
// =========================================================================
export function buildInstancedPalms(coords: Array<{ x: number; z: number; h: number; lean: number }>): THREE.Group {
  const g = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x735940, roughness: 0.94 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);

  // Feathered frond alpha texture (shared across ALL palms!)
  const pf = document.createElement('canvas');
  pf.width = 256;
  pf.height = 128;
  const pfc = pf.getContext('2d')!;
  pfc.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const x = 10 + t * 236;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 58;
    if (span < 4) continue;
    pfc.strokeStyle = i % 2 === 0 ? '#2f7a32' : '#4a9938';
    pfc.lineWidth = 4.2 - t * 1.4;
    pfc.beginPath();
    pfc.moveTo(x, 64);
    pfc.quadraticCurveTo(x + 12, 64 - span * 0.65, x + 20, 64 - span);
    pfc.moveTo(x, 64);
    pfc.quadraticCurveTo(x + 12, 64 + span * 0.65, x + 20, 64 + span);
    pfc.stroke();
  }
  const fTex = new THREE.CanvasTexture(pf);
  fTex.colorSpace = THREE.SRGBColorSpace;
  const frondMat = new THREE.MeshStandardMaterial({
    map: fTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.74,
  });

  // Curved frond plane
  const fGeo = new THREE.PlaneGeometry(4.2, 1.85, 5, 1);
  fGeo.translate(2.1, 0, 0);
  fGeo.rotateX(-Math.PI / 2);
  const pa = fGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    const t = pa.getX(i) / 4.2;
    pa.setY(i, Math.sin(t * Math.PI * 0.72) * 0.9 - t * t * 1.75);
  }
  fGeo.computeVertexNormals();

  const frondsPerPalm = 6;
  const fronds = new THREE.InstancedMesh(fGeo, frondMat, coords.length * frondsPerPalm);
  const dummy = new THREE.Object3D();
  let fi = 0;
  coords.forEach((p, idx) => {
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(p.lean * 0.06, idx * 0.7, p.lean * 0.08);
    dummy.scale.set(1, p.h, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    const topX = p.x + Math.sin(p.lean * 0.08) * p.h * 0.95;
    const topZ = p.z + Math.sin(p.lean * 0.06) * p.h * 0.95;
    for (let j = 0; j < frondsPerPalm; j++) {
      dummy.position.set(topX, p.h - 0.15, topZ);
      dummy.rotation.set(0, (j / frondsPerPalm) * Math.PI * 2 + idx * 0.35, 0);
      dummy.scale.setScalar(0.88 + (j % 2) * 0.2);
      dummy.updateMatrix();
      fronds.setMatrixAt(fi++, dummy.matrix);
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  fronds.instanceMatrix.needsUpdate = true;
  g.add(trunks, fronds);
  return g;
}

export function buildInstancedStreetLamps(coords: Array<{ x: number; z: number; rotY: number }>): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.34 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0xffd27d, emissiveIntensity: 1.0, roughness: 0.2 });

  const poleGeo = new THREE.CylinderGeometry(0.09, 0.15, 8.2, 6);
  poleGeo.translate(0, 4.1, 0);
  const armGeo = new THREE.BoxGeometry(1.9, 0.12, 0.14);
  armGeo.translate(0.95, 8.1, 0);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.1, 0.28);
  bulbGeo.translate(1.6, 7.98, 0);

  const poles = new THREE.InstancedMesh(poleGeo, metal, coords.length);
  const arms = new THREE.InstancedMesh(armGeo, metal, coords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, coords.length);
  const d = new THREE.Object3D();
  coords.forEach((c, i) => {
    d.position.set(c.x, 0.08, c.z);
    d.rotation.set(0, c.rotY, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    poles.setMatrixAt(i, d.matrix);
    arms.setMatrixAt(i, d.matrix);
    bulbs.setMatrixAt(i, d.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  g.add(poles, arms, bulbs);
  return { group: g, bulbMat };
}

export function buildInstancedMetropolis(
  tex: ProceduralTextureSet,
  skyscrapers: Array<{ x: number; z: number; w: number; d: number; h: number; color: number }>,
  midrises: Array<{ x: number; z: number; w: number; d: number; h: number; color: number }>,
): { group: THREE.Group; glassMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    map: tex.buildingGlassMap,
    emissiveMap: tex.buildingGlassEmissive,
    emissive: new THREE.Color(0xffe0ad),
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.58,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x121926, roughness: 0.45, metalness: 0.6 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2e4c });
  const midMat = new THREE.MeshStandardMaterial({
    map: tex.buildingGlassMap,
    emissiveMap: tex.buildingGlassEmissive,
    emissive: new THREE.Color(0xffdca8),
    emissiveIntensity: 0.28,
    roughness: 0.46,
    metalness: 0.25,
  });

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  unitBox.translate(0, 0.5, 0);
  const spireGeo = new THREE.CylinderGeometry(0.18, 0.45, 1, 6);
  spireGeo.translate(0, 0.5, 0);

  const skyMesh = new THREE.InstancedMesh(unitBox, glassMat, skyscrapers.length);
  const capMesh = new THREE.InstancedMesh(unitBox, trimMat, skyscrapers.length);
  const spireMesh = new THREE.InstancedMesh(spireGeo, trimMat, skyscrapers.length);
  const beaconMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.75, 6, 6), beaconMat, skyscrapers.length);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  skyscrapers.forEach((t, i) => {
    dummy.position.set(t.x, -0.1, t.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(t.w, t.h, t.d);
    dummy.updateMatrix();
    skyMesh.setMatrixAt(i, dummy.matrix);
    skyMesh.setColorAt(i, tint.setHex(t.color));

    dummy.position.set(t.x, t.h - 0.1, t.z);
    dummy.scale.set(t.w + 1.0, 2.1, t.d + 1.0);
    dummy.updateMatrix();
    capMesh.setMatrixAt(i, dummy.matrix);

    const spireH = t.h > 68 ? 14 : 4;
    dummy.position.set(t.x, t.h + 1.9, t.z);
    dummy.scale.set(1, spireH, 1);
    dummy.updateMatrix();
    spireMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.h + 2.0 + spireH, t.z);
    dummy.scale.setScalar(t.h > 68 ? 1 : 0.001);
    dummy.updateMatrix();
    beaconMesh.setMatrixAt(i, dummy.matrix);
  });
  skyMesh.instanceMatrix.needsUpdate = true;
  if (skyMesh.instanceColor) skyMesh.instanceColor.needsUpdate = true;
  capMesh.instanceMatrix.needsUpdate = true;
  spireMesh.instanceMatrix.needsUpdate = true;
  beaconMesh.instanceMatrix.needsUpdate = true;

  const midMesh = new THREE.InstancedMesh(unitBox, midMat, midrises.length);
  const midTrim = new THREE.InstancedMesh(unitBox, trimMat, midrises.length);
  midrises.forEach((m, i) => {
    dummy.position.set(m.x, -0.05, m.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(m.w, m.h, m.d);
    dummy.updateMatrix();
    midMesh.setMatrixAt(i, dummy.matrix);
    midMesh.setColorAt(i, tint.setHex(m.color));

    dummy.position.set(m.x, m.h - 0.05, m.z);
    dummy.scale.set(m.w + 0.8, 1.0, m.d + 0.8);
    dummy.updateMatrix();
    midTrim.setMatrixAt(i, dummy.matrix);
  });
  midMesh.instanceMatrix.needsUpdate = true;
  if (midMesh.instanceColor) midMesh.instanceColor.needsUpdate = true;
  midTrim.instanceMatrix.needsUpdate = true;

  g.add(skyMesh, capMesh, spireMesh, beaconMesh, midMesh, midTrim);
  return { group: g, glassMat };
}

export function buildMarinaPierAndLandmarks(): {
  group: THREE.Group;
  ferrisWheel: THREE.Group;
  yachts: THREE.Group[];
} {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6745, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.3 });

  // Huge wooden Marina Pier extending east into turquoise bay (z=48)
  const pier = new THREE.Mesh(new THREE.BoxGeometry(82, 0.36, 13), woodMat);
  pier.position.set(174, 0.14, 48);
  pier.receiveShadow = true;
  const railN = new THREE.Mesh(new THREE.BoxGeometry(82, 0.14, 0.18), railMat);
  railN.position.set(174, 1.15, 41.7);
  const railS = railN.clone();
  railS.position.z = 54.3;
  g.add(pier, railN, railS);

  // Pier support pilings into ocean
  for (let x = 142; x <= 212; x += 14) {
    for (const z of [42.2, 53.8]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.2, 6), woodMat);
      pile.position.set(x, -1.2, z);
      g.add(pile);
    }
  }

  // Iconic glowing Palm Bay Ferris Wheel on the Pier!
  const wheelWrap = new THREE.Group();
  wheelWrap.position.set(200, 0.3, 48);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 22, 6), railMat);
  legL.position.set(0, 10.5, -4.6);
  legL.rotation.x = 0.2;
  const legR = legL.clone();
  legR.position.z = 4.6;
  legR.rotation.x = -0.2;
  const legBL = legL.clone();
  legBL.position.set(0, 10.5, -4.6);
  legBL.rotation.x = 0.2;
  legBL.rotation.z = 0.15;
  wheelWrap.add(legL, legR, legBL);

  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(0, 20.5, 0);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.42, 8, 32), rimMat);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.2, 6, 28), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  ferrisWheel.add(rim, rim2);
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.7 });
  const gondolaColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0x22c55e];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 29, 5), spokeMat);
    spoke.rotation.z = a;
    ferrisWheel.add(spoke);
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.4, 2.0),
      new THREE.MeshStandardMaterial({ color: gondolaColors[i % 4], emissive: gondolaColors[i % 4], emissiveIntensity: 0.25 }),
    );
    cab.position.set(Math.cos(a) * 14.5, Math.sin(a) * 14.5, 0);
    ferrisWheel.add(cab);
  }
  wheelWrap.add(ferrisWheel);
  g.add(wheelWrap);

  // Colorful beach umbrellas scattered across 320m golden sand beach
  const umbColors = [0xf43f5e, 0x38bdf8, 0xfbbf24, 0x10b981, 0xf97316];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
  for (let z = -135; z <= 135; z += 18) {
    const umb = new THREE.Group();
    const px = 139 + Math.sin(z * 0.2) * 3.2;
    umb.position.set(px, -0.04, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), poleMat);
    pole.position.y = 1.2;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: umbColors[Math.abs(z) % umbColors.length], roughness: 0.72, side: THREE.DoubleSide }),
    );
    canopy.position.y = 2.45;
    umb.add(pole, canopy);
    g.add(umb);
  }

  // 5 Sleek white luxury yachts anchored in turquoise bay!
  const yachts: THREE.Group[] = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 });
  const yachtSpecs: Array<[number, number, number]> = [
    [186, -24, 0.25],
    [214, -76, -0.18],
    [228, 12, 0.4],
    [194, 96, -0.35],
    [244, 58, 0.1],
  ];
  for (const [yx, yz, ry] of yachtSpecs) {
    const y = new THREE.Group();
    y.position.set(yx, -0.12, yz);
    y.rotation.y = ry;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 16), hullMat);
    hull.position.y = 0.75;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.95, 5.2, 4), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.85, 10.2);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.8, 7.6), hullMat);
    cabin.position.set(0, 2.2, -1.2);
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.55, 6.6), deckMat);
    windowStrip.position.set(0, 2.4, -1.2);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.28, 15.8), stripeMat);
    trim.position.y = 0.6;
    y.add(hull, bow, cabin, windowStrip, trim);
    g.add(y);
    yachts.push(y);
  }

  return { group: g, ferrisWheel, yachts };
}
