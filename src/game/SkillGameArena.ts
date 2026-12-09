import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { SkillArenaAssetTemplates } from './AssetLoader';
import { computeBallAirAccel } from './BallAerodynamics';
import { PITCH, PracticeDrill } from './types';

export interface WallMannequin {
  group: THREE.Group;
  x: number;
  z: number;
  wobble: number;
  hitCooldown: number;
}

export interface GoalTarget {
  id: number;
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  radius: number;
  points: number;
  isBonus: boolean;
  hit: boolean;
  flipAnim: number;
}

export interface SlalomCone {
  group: THREE.Group;
  x: number;
  z: number;
  tiltX: number;
  tiltZ: number;
  hitCooldown: number;
}

export interface SlalomGate {
  index: number;
  group: THREE.Group;
  stripMat: THREE.MeshBasicMaterial;
  leftCapMat: THREE.MeshStandardMaterial;
  rightCapMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  width: number;
  cleared: boolean;
}

export interface MovingDefender {
  group: THREE.Group;
  centerX: number;
  z: number;
  amplitude: number;
  speed: number;
  phase: number;
  x: number;
  hitCooldown: number;
}

export interface PassingZone {
  id: number;
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  centerX: number;
  centerZ: number;
  ampX: number;
  ampZ: number;
  speed: number;
  phase: number;
  x: number;
  z: number;
  radius: number;
  hitFlash: number;
  hitCooldown: number;
}

export interface CardboardCutout {
  id: number;
  pivot: THREE.Group;
  panelMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  ampX: number;
  speed: number;
  phase: number;
  curX: number;
  tipAngle: number;
  recoverTimer: number;
  hitCooldown: number;
  points: number;
}

const MAX_TRAJ_POINTS = 44;
const TRAJ_DOT_COUNT = 16;

function makeTargetTexture(label: string, subLabel: string, primaryHex: string, ringHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Outer bullseye
  ctx.fillStyle = '#0B1220';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringHex;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.arc(128, 128, 80, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#070B14';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 64, 0, Math.PI * 2);
  ctx.stroke();

  // Score text
  ctx.fillStyle = '#070B14';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, subLabel ? 116 : 128);

  if (subLabel) {
    ctx.fillStyle = '#070B14';
    ctx.font = '900 22px sans-serif';
    ctx.fillText(subLabel, 128, 158);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCutoutTexture(pointsLabel: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 512);

  // Outer cardboard rim
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 502);

  // Painted defender silhouette
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(128, 72, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.roundRect(44, 118, 168, 196, 26);
  ctx.fill();

  // Shorts & legs
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(62, 314, 54, 180);
  ctx.fillRect(140, 314, 54, 180);

  // Chest Bullseye
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(128, 212, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F5B82E';
  ctx.beginPath();
  ctx.arc(128, 212, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#07090E';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pointsLabel, 128, 202);

  ctx.font = '800 18px sans-serif';
  ctx.fillText('LOFT / HIT', 128, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeMannequinNumberTexture(num: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E11D48';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 128, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class SkillGameArena {
  public readonly root = new THREE.Group();

  // Drill sub-groups
  private readonly freeKickGroup = new THREE.Group();
  private readonly freeKickPropsGroup = new THREE.Group();
  private readonly dribblingGroup = new THREE.Group();
  private readonly passingGroup = new THREE.Group();
  private readonly trajectoryGroup = new THREE.Group();

  public readonly mannequins: WallMannequin[] = [];
  public readonly goalTargets: GoalTarget[] = [];
  public readonly cones: SlalomCone[] = [];
  public readonly gates: SlalomGate[] = [];
  public readonly defenders: MovingDefender[] = [];
  public readonly passingZones: PassingZone[] = [];
  public readonly cutouts: CardboardCutout[] = [];
  private readonly freeKickSpotCones: THREE.Group[] = [];
  private readonly freeKickFlags: THREE.Group[] = [];
  private readonly passingPylonAnchors: THREE.Group[] = [];
  private readonly gateFlagAnchors: { left: THREE.Group; right: THREE.Group }[] = [];

  private readonly finishZoneGroup = new THREE.Group();
  private readonly finishRingMat: THREE.MeshBasicMaterial;
  private webAssetsAttached = false;

  // 3D curve preview trajectory
  private readonly trajLine: THREE.Line;
  private readonly trajLinePositions = new Float32Array(MAX_TRAJ_POINTS * 3);
  private readonly trajDots: THREE.InstancedMesh;
  private readonly trajReticle: THREE.Group;
  private readonly _trajPos = new THREE.Vector3();
  private readonly _trajVel = new THREE.Vector3();
  private readonly _trajSpin = new THREE.Vector3();
  private readonly _trajAcc = new THREE.Vector3();
  private readonly _trajCross = new THREE.Vector3();
  private readonly _dotDummy = new THREE.Object3D();

  // Track resources for clean disposal
  private readonly disposables: { dispose: () => void }[] = [];
  private wallJumpTimer = 0;

  constructor() {
    this.root.name = 'SkillGameArena';

    this.root.add(this.freeKickGroup);
    this.freeKickGroup.add(this.freeKickPropsGroup);
    this.root.add(this.dribblingGroup);
    this.root.add(this.passingGroup);
    this.root.add(this.trajectoryGroup);

    this.buildFreeKickWall();
    this.buildGoalTargets();
    this.finishRingMat = this.buildDribblingCourse();
    this.buildPassingCourse();

    const trajGeo = new THREE.BufferGeometry();
    trajGeo.setAttribute('position', new THREE.BufferAttribute(this.trajLinePositions, 3));
    const trajMat = new THREE.LineBasicMaterial({
      color: 0xc8ff29,
      transparent: true,
      opacity: 0.92,
    });
    this.trajLine = new THREE.Line(trajGeo, trajMat);
    this.trajLine.frustumCulled = false;
    this.trajectoryGroup.add(this.trajLine);
    this.disposables.push(trajGeo, trajMat);

    const dotGeo = new THREE.SphereGeometry(0.085, 10, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    });
    this.trajDots = new THREE.InstancedMesh(dotGeo, dotMat, TRAJ_DOT_COUNT);
    this.trajDots.frustumCulled = false;
    this.trajectoryGroup.add(this.trajDots);
    this.disposables.push(dotGeo, dotMat);

    this.trajReticle = new THREE.Group();
    const retRingGeo = new THREE.TorusGeometry(0.36, 0.045, 10, 24);
    const retRingMat = new THREE.MeshBasicMaterial({ color: 0xc8ff29 });
    const retRing = new THREE.Mesh(retRingGeo, retRingMat);
    const retCoreGeo = new THREE.SphereGeometry(0.08, 10, 8);
    const retCore = new THREE.Mesh(retCoreGeo, retRingMat);
    this.trajReticle.add(retRing, retCore);
    this.trajectoryGroup.add(this.trajReticle);
    this.disposables.push(retRingGeo, retRingMat, retCoreGeo);

    this.setActiveDrill('freeplay');
  }

  private buildFreeKickWall(): void {
    const baseGeo = new THREE.CylinderGeometry(0.26, 0.30, 0.06, 18);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.12 });
    const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.68, 0.12);
    const shoulderGeo = new THREE.BoxGeometry(0.48, 0.14, 0.13);
    const headGeo = new THREE.SphereGeometry(0.115, 14, 12);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.52, metalness: 0.08 });
    const armGeo = new THREE.BoxGeometry(0.085, 0.48, 0.09);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.58, metalness: 0.08 });

    // Flanking Free Kick training cones & flags (populated with real web GLBs once loaded)
    const coneBaseGeo = new THREE.BoxGeometry(0.36, 0.04, 0.36);
    const coneBodyGeo = new THREE.CylinderGeometry(0.055, 0.16, 0.44, 14);
    const coneBodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.05 });
    const flagPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8);
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.35 });

    this.disposables.push(
      baseGeo,
      baseMat,
      poleGeo,
      poleMat,
      torsoGeo,
      shoulderGeo,
      headGeo,
      headMat,
      armGeo,
      bodyMat,
      coneBaseGeo,
      coneBodyGeo,
      coneBodyMat,
      flagPoleGeo,
      flagPoleMat,
    );

    // Compact 3-man wall (~1.32m tall, tighter span so curved shots can whip around & over)
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();

      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.03;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      const visual = new THREE.Group();
      visual.name = 'mannequin_visual';

      const poleL = new THREE.Mesh(poleGeo, poleMat);
      poleL.position.set(-0.1, 0.25, 0);
      const poleR = new THREE.Mesh(poleGeo, poleMat);
      poleR.position.set(0.1, 0.25, 0);
      visual.add(poleL, poleR);

      const chestTex = makeMannequinNumberTexture(9 + i);
      const chestMat = new THREE.MeshStandardMaterial({ map: chestTex, roughness: 0.55, metalness: 0.06 });
      this.disposables.push(chestTex, chestMat);

      const torso = new THREE.Mesh(torsoGeo, [bodyMat, bodyMat, bodyMat, bodyMat, chestMat, chestMat]);
      torso.position.y = 0.78;
      torso.castShadow = true;
      visual.add(torso);

      const shoulders = new THREE.Mesh(shoulderGeo, bodyMat);
      shoulders.position.y = 1.07;
      shoulders.castShadow = true;
      visual.add(shoulders);

      const armL = new THREE.Mesh(armGeo, bodyMat);
      armL.position.set(-0.26, 0.80, 0.03);
      armL.rotation.z = -0.06;
      const armR = new THREE.Mesh(armGeo, bodyMat);
      armR.position.set(0.26, 0.80, 0.03);
      armR.rotation.z = 0.06;
      visual.add(armL, armR);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.24;
      head.castShadow = true;
      visual.add(head);

      g.add(visual);
      this.freeKickGroup.add(g);
      this.mannequins.push({
        group: g,
        x: (i - 1) * 0.56,
        z: -PITCH.HALF_LENGTH + 11.2,
        wobble: 0,
        hitCooldown: 0,
      });
    }

    // 4 Free Kick coaching cones (flanking spot & wall yardage line, clear of ball flight)
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.Group();
      const b = new THREE.Mesh(coneBaseGeo, baseMat);
      b.position.y = 0.02;
      const c = new THREE.Mesh(coneBodyGeo, coneBodyMat);
      c.position.y = 0.24;
      c.castShadow = true;
      cg.add(b, c);
      this.freeKickPropsGroup.add(cg);
      this.freeKickSpotCones.push(cg);
    }

    // 2 Free Kick corner slalom flags outside penalty box edges
    for (let i = 0; i < 2; i++) {
      const fg = new THREE.Group();
      const p = new THREE.Mesh(flagPoleGeo, flagPoleMat);
      p.position.y = 0.7;
      fg.add(p);
      fg.position.set(i === 0 ? -15.5 : 15.5, 0, -PITCH.HALF_LENGTH + 13.8);
      this.freeKickPropsGroup.add(fg);
      this.freeKickFlags.push(fg);
    }
  }

  private buildGoalTargets(): void {
    const goalZ = -PITCH.HALF_LENGTH + 0.32;
    const hw = PITCH.GOAL_HALF_WIDTH;
    const h = PITCH.GOAL_HEIGHT;

    const specs = [
      { id: 0, x: -hw + 0.92, y: h - 0.68, radius: 0.56, points: 500, isBonus: true, label: '500', sub: 'BONUS', color: '#F5B82E', ring: '#FDE047' },
      { id: 1, x: hw - 0.92, y: h - 0.68, radius: 0.56, points: 500, isBonus: true, label: '500', sub: 'BONUS', color: '#F5B82E', ring: '#FDE047' },
      { id: 2, x: -hw + 1.02, y: 0.76, radius: 0.58, points: 250, isBonus: false, label: '250', sub: 'CORNER', color: '#38BDF8', ring: '#7DD3FC' },
      { id: 3, x: hw - 1.02, y: 0.76, radius: 0.58, points: 250, isBonus: false, label: '250', sub: 'CORNER', color: '#38BDF8', ring: '#7DD3FC' },
      { id: 4, x: 0, y: h - 0.85, radius: 0.54, points: 150, isBonus: false, label: '150', sub: 'CENTER', color: '#C8FF29', ring: '#ECFCCB' },
    ];

    const strutGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8);
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
    this.disposables.push(strutGeo, strutMat);

    specs.forEach((s) => {
      const g = new THREE.Group();
      g.position.set(s.x, s.y, goalZ);

      const ringGeo = new THREE.TorusGeometry(s.radius, 0.045, 10, 28);
      const ringMat = new THREE.MeshStandardMaterial({
        color: s.isBonus ? 0xf5b82e : 0x38bdf8,
        emissive: s.isBonus ? 0x78350f : 0x0c4a6e,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.7,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      g.add(ring);

      const tex = makeTargetTexture(s.label, s.sub, s.color, s.ring);
      const faceGeo = new THREE.CircleGeometry(s.radius - 0.03, 28);
      const faceMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      const face = new THREE.Mesh(faceGeo, faceMat);
      g.add(face);

      const strut = new THREE.Mesh(strutGeo, strutMat);
      strut.rotation.x = Math.PI / 2;
      strut.position.z = -0.38;
      g.add(strut);

      this.disposables.push(ringGeo, ringMat, tex, faceGeo, faceMat);
      this.freeKickGroup.add(g);

      this.goalTargets.push({
        id: s.id,
        group: g,
        ringMat,
        faceMat,
        x: s.x,
        y: s.y,
        z: goalZ,
        radius: s.radius,
        points: s.points,
        isBonus: s.isBonus,
        hit: false,
        flipAnim: 0,
      });
    });
  }

  private buildDribblingCourse(): THREE.MeshBasicMaterial {
    // 6 slalom gates down -Z toward the away penalty area
    const gateCoords: [number, number][] = [
      [-3.1, -9.0],
      [3.2, -13.0],
      [-3.4, -17.0],
      [3.3, -21.0],
      [-2.6, -25.0],
      [0.0, -29.0],
    ];

    const coneBaseGeo = new THREE.BoxGeometry(0.36, 0.04, 0.36);
    const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.86, metalness: 0.1 });
    const coneBodyGeo = new THREE.CylinderGeometry(0.055, 0.16, 0.44, 14);
    const coneBodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.05 });
    const coneBandGeo = new THREE.CylinderGeometry(0.095, 0.125, 0.11, 14);
    const coneBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });

    const poleGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.45, 10);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 });
    const capGeo = new THREE.SphereGeometry(0.09, 12, 10);
    const stripGeo = new THREE.PlaneGeometry(2.6, 0.24);
    this.disposables.push(
      coneBaseGeo,
      coneBaseMat,
      coneBodyGeo,
      coneBodyMat,
      coneBandGeo,
      coneBandMat,
      poleGeo,
      poleMat,
      capGeo,
      stripGeo,
    );

    const addCone = (cx: number, cz: number) => {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      const b = new THREE.Mesh(coneBaseGeo, coneBaseMat);
      b.position.y = 0.02;
      b.castShadow = true;
      const c = new THREE.Mesh(coneBodyGeo, coneBodyMat);
      c.position.y = 0.24;
      c.castShadow = true;
      const band = new THREE.Mesh(coneBandGeo, coneBandMat);
      band.position.y = 0.27;
      g.add(b, c, band);
      this.dribblingGroup.add(g);
      this.cones.push({ group: g, x: cx, z: cz, tiltX: 0, tiltZ: 0, hitCooldown: 0 });
    };

    gateCoords.forEach(([gx, gz], idx) => {
      const gateW = 2.8;
      const g = new THREE.Group();
      g.position.set(gx, 0, gz);

      const leftCapMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 });
      const rightCapMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 });
      const stripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
      this.disposables.push(leftCapMat, rightCapMat, stripMat);

      const poleL = new THREE.Mesh(poleGeo, poleMat);
      poleL.position.set(-gateW * 0.5, 0.725, 0);
      poleL.castShadow = true;
      const capL = new THREE.Mesh(capGeo, leftCapMat);
      capL.position.set(-gateW * 0.5, 1.48, 0);
      const flagLAnchor = new THREE.Group();
      flagLAnchor.position.set(-gateW * 0.5, 0, 0);
      flagLAnchor.add(poleL);

      const poleR = new THREE.Mesh(poleGeo, poleMat);
      poleR.position.set(gateW * 0.5, 0.725, 0);
      poleR.castShadow = true;
      const capR = new THREE.Mesh(capGeo, rightCapMat);
      capR.position.set(gateW * 0.5, 1.48, 0);
      const flagRAnchor = new THREE.Group();
      flagRAnchor.position.set(gateW * 0.5, 0, 0);
      flagRAnchor.add(poleR);

      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.y = 0.025;

      g.add(flagLAnchor, capL, flagRAnchor, capR, strip);
      this.gateFlagAnchors.push({ left: flagLAnchor, right: flagRAnchor });
      this.dribblingGroup.add(g);

      this.gates.push({
        index: idx,
        group: g,
        stripMat,
        leftCapMat,
        rightCapMat,
        x: gx,
        z: gz,
        width: gateW,
        cleared: false,
      });

      // Flanking boundary cones creating crisp weaving hazards
      addCone(gx - gateW * 0.5 - 0.65, gz);
      addCone(gx + gateW * 0.5 + 0.65, gz);
      if (idx < gateCoords.length - 1) {
        const next = gateCoords[idx + 1];
        const midX = (gx + next[0]) * 0.5;
        const midZ = (gz + next[1]) * 0.5;
        addCone(midX, midZ);
      }
    });

    // 3 moving patrol training defenders between gates
    const defSledGeo = new THREE.BoxGeometry(0.68, 0.08, 0.42);
    const defSledMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75, metalness: 0.35 });
    const defTorsoGeo = new THREE.BoxGeometry(0.46, 0.74, 0.14);
    const defHeadGeo = new THREE.SphereGeometry(0.12, 12, 10);
    const defMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5, metalness: 0.1 });
    this.disposables.push(defSledGeo, defSledMat, defTorsoGeo, defHeadGeo, defMat);

    const patrolDefs = [
      { z: -11.0, centerX: 0, amp: 3.4, speed: 2.1, phase: 0.2 },
      { z: -19.0, centerX: 0, amp: 3.8, speed: 2.5, phase: 2.1 },
      { z: -27.0, centerX: 0, amp: 3.1, speed: 2.8, phase: 4.0 },
    ];
    patrolDefs.forEach((pd) => {
      const g = new THREE.Group();
      g.position.set(pd.centerX, 0, pd.z);
      const sled = new THREE.Mesh(defSledGeo, defSledMat);
      sled.position.y = 0.04;
      sled.castShadow = true;

      const visual = new THREE.Group();
      visual.name = 'defender_visual';
      const torso = new THREE.Mesh(defTorsoGeo, defMat);
      torso.position.y = 0.80;
      torso.castShadow = true;
      const head = new THREE.Mesh(defHeadGeo, defMat);
      head.position.y = 1.32;
      head.castShadow = true;
      visual.add(torso, head);

      g.add(sled, visual);
      this.dribblingGroup.add(g);
      this.defenders.push({
        group: g,
        centerX: pd.centerX,
        z: pd.z,
        amplitude: pd.amp,
        speed: pd.speed,
        phase: pd.phase,
        x: pd.centerX,
        hitCooldown: 0,
      });
    });

    // Finish Shot Zone Pad at Z = -32.2
    const finGeo = new THREE.RingGeometry(1.75, 2.15, 32);
    const finMat = new THREE.MeshBasicMaterial({ color: 0xf5b82e, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.rotation.x = -Math.PI / 2;
    finMesh.position.y = 0.025;
    this.finishZoneGroup.position.set(0, 0, -32.2);
    this.finishZoneGroup.add(finMesh);
    this.dribblingGroup.add(this.finishZoneGroup);
    this.disposables.push(finGeo, finMat);

    return finMat;
  }

  private buildPassingCourse(): void {
    // 3 moving glowing ground target zones
    const outerGeo = new THREE.RingGeometry(1.18, 1.48, 32);
    const innerGeo = new THREE.CircleGeometry(1.08, 32);
    const pylonGeo = new THREE.ConeGeometry(0.12, 0.34, 8);
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 });
    this.disposables.push(outerGeo, innerGeo, pylonGeo, pylonMat);

    const zoneSpecs = [
      { id: 0, cx: -6.5, cz: -17.5, ampX: 3.4, ampZ: 1.4, speed: 1.35, phase: 0.0 },
      { id: 1, cx: 6.5, cz: -21.5, ampX: 3.6, ampZ: 1.6, speed: 1.55, phase: 2.1 },
      { id: 2, cx: 0.0, cz: -26.5, ampX: 5.2, ampZ: 1.1, speed: 1.75, phase: 4.1 },
    ];

    zoneSpecs.forEach((zs) => {
      const g = new THREE.Group();
      g.position.set(zs.cx, 0, zs.cz);

      const outerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const innerMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
      this.disposables.push(outerMat, innerMat);

      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = 0.025;
      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.022;
      g.add(outer, inner);

      for (let p = 0; p < 4; p++) {
        const ang = (p * Math.PI) / 2;
        const anchor = new THREE.Group();
        anchor.position.set(Math.cos(ang) * 1.38, 0, Math.sin(ang) * 1.38);
        const py = new THREE.Mesh(pylonGeo, pylonMat);
        py.position.y = 0.17;
        anchor.add(py);
        g.add(anchor);
        this.passingPylonAnchors.push(anchor);
      }

      this.passingGroup.add(g);
      this.passingZones.push({
        id: zs.id,
        group: g,
        outerMat,
        innerMat,
        centerX: zs.cx,
        centerZ: zs.cz,
        ampX: zs.ampX,
        ampZ: zs.ampZ,
        speed: zs.speed,
        phase: zs.phase,
        x: zs.cx,
        z: zs.cz,
        radius: 1.48,
        hitFlash: 0,
        hitCooldown: 0,
      });
    });

    // 3 spring-hinged cardboard cutouts (lofted / precision targets)
    const easelGeo = new THREE.BoxGeometry(0.84, 0.08, 0.48);
    const easelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.25 });
    const panelGeo = new THREE.BoxGeometry(0.86, 1.78, 0.05);
    const backMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, metalness: 0.02 });
    this.disposables.push(easelGeo, easelMat, panelGeo, backMat);

    const cutoutSpecs = [
      { id: 0, x: -7.8, z: -29.5, ampX: 2.2, speed: 1.1, phase: 0.4, points: 300 },
      { id: 1, x: 0.0, z: -33.5, ampX: 3.4, speed: 1.45, phase: 1.9, points: 350 },
      { id: 2, x: 7.8, z: -29.5, ampX: 2.2, speed: 1.2, phase: 3.5, points: 300 },
    ];

    cutoutSpecs.forEach((cs) => {
      const container = new THREE.Group();
      container.position.set(cs.x, 0, cs.z);

      const easel = new THREE.Mesh(easelGeo, easelMat);
      easel.position.y = 0.04;
      easel.castShadow = true;
      container.add(easel);

      const pivot = new THREE.Group();
      pivot.position.y = 0.06;
      const tex = makeCutoutTexture(String(cs.points));
      const panelMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.04 });
      this.disposables.push(tex, panelMat);

      const panel = new THREE.Mesh(panelGeo, [backMat, backMat, backMat, backMat, panelMat, backMat]);
      panel.position.y = 0.89;
      panel.castShadow = true;
      pivot.add(panel);

      container.add(pivot);
      this.passingGroup.add(container);

      this.cutouts.push({
        id: cs.id,
        pivot,
        panelMat,
        x: cs.x,
        z: cs.z,
        ampX: cs.ampX,
        speed: cs.speed,
        phase: cs.phase,
        curX: cs.x,
        tipAngle: 0,
        recoverTimer: 0,
        hitCooldown: 0,
        points: cs.points,
      });
    });
  }

  public setActiveDrill(drill: PracticeDrill): void {
    this.freeKickGroup.visible = drill === 'freekick';
    this.dribblingGroup.visible = drill === 'dribbling';
    this.passingGroup.visible = drill === 'passing';
    this.trajectoryGroup.visible = drill === 'freekick' || drill === 'penalty';
    if (!this.trajectoryGroup.visible) {
      this.clearTrajectoryPreview();
    }
  }

  private buildNormalizedGlbProp(
    template: THREE.Group,
    targetHeight: number,
    useSkeleton: boolean,
    tintHex?: number,
    rotateStandUpright = false,
  ): THREE.Group {
    const cloned = useSkeleton ? cloneSkeleton(template) : template.clone(true);
    if (rotateStandUpright) {
      cloned.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(cloned);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      if (rawSize.y < rawSize.z * 0.7) {
        cloned.rotation.x = Math.PI / 2;
      }
    }
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(0.05, size.y);
    const scale = targetHeight / h;
    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (tintHex !== undefined && mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const nextMats = mats.map((m) => {
            const clonedMat = m.clone();
            if ((clonedMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const sm = clonedMat as THREE.MeshStandardMaterial;
              const isJoint = mesh.name.toLowerCase().includes('joint');
              sm.color.setHex(isJoint ? 0x1e293b : tintHex);
              sm.roughness = isJoint ? 0.35 : 0.44;
              sm.metalness = isJoint ? 0.65 : 0.22;
              sm.envMapIntensity = 1.25;
            }
            this.disposables.push(clonedMat);
            return clonedMat;
          });
          mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
        }
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(cloned);
    return wrapper;
  }

  public attachWebAssets(assets: SkillArenaAssetTemplates): void {
    if (this.webAssetsAttached) return;
    this.webAssetsAttached = true;

    // 1. Real Khronos PBR TrafficCone GLB for all Dribbling & Free Kick cones
    if (assets.cone) {
      this.cones.forEach((cone) => {
        cone.group.clear();
        cone.group.add(this.buildNormalizedGlbProp(assets.cone!, 0.50, false));
      });
      this.freeKickSpotCones.forEach((cg) => {
        cg.clear();
        cg.add(this.buildNormalizedGlbProp(assets.cone!, 0.50, false));
      });
    }

    // 2. Real Three.js Mannequin GLB for Free Kick Wall (compact 1.32m height) & Dribbling Patrols
    if (assets.mannequin) {
      this.mannequins.forEach((m, idx) => {
        const oldVis = m.group.getObjectByName('mannequin_visual');
        if (oldVis) m.group.remove(oldVis);
        const mannequinMesh = this.buildNormalizedGlbProp(assets.mannequin!, 1.32, true, 0xdc2626);
        mannequinMesh.position.y = 0.05;
        mannequinMesh.name = 'mannequin_visual';
        // Subtle jersey number plate on chest
        const badgeTex = makeMannequinNumberTexture(9 + idx);
        const badgeGeo = new THREE.PlaneGeometry(0.24, 0.24);
        const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, side: THREE.DoubleSide });
        const badge = new THREE.Mesh(badgeGeo, badgeMat);
        badge.position.set(0, 0.95, 0.14);
        mannequinMesh.add(badge);
        this.disposables.push(badgeTex, badgeGeo, badgeMat);
        m.group.add(mannequinMesh);
      });

      this.defenders.forEach((d) => {
        const oldVis = d.group.getObjectByName('defender_visual');
        if (oldVis) d.group.remove(oldVis);
        const defMesh = this.buildNormalizedGlbProp(assets.mannequin!, 1.34, true, 0xef4444);
        defMesh.position.y = 0.06;
        defMesh.name = 'defender_visual';
        d.group.add(defMesh);
      });
    }

    // 3. Real Kenney Target GLB backing for Goal Targets & Passing Cutouts
    if (assets.target) {
      this.goalTargets.forEach((t) => {
        const targetFrame = this.buildNormalizedGlbProp(assets.target!, t.radius * 2.15, false, undefined, true);
        targetFrame.position.set(0, -t.radius * 1.07, -0.06);
        t.group.add(targetFrame);
      });
      this.cutouts.forEach((c) => {
        const targetBadge = this.buildNormalizedGlbProp(assets.target!, 0.72, false, undefined, true);
        targetBadge.position.set(0, 1.48, 0.04);
        c.pivot.add(targetBadge);
      });
    }

    // 4. Real Kenney Pylon GLB for Passing Target Zone corners
    if (assets.pylon) {
      this.passingPylonAnchors.forEach((anchor) => {
        anchor.clear();
        anchor.add(this.buildNormalizedGlbProp(assets.pylon!, 0.36, false));
      });
    }

    // 5. Real Kenney Flag Pole GLB for Dribbling Gate Posts & Free Kick Arena Corners
    if (assets.flag) {
      this.gateFlagAnchors.forEach((pair) => {
        pair.left.clear();
        pair.left.add(this.buildNormalizedGlbProp(assets.flag!, 1.42, false));
        pair.right.clear();
        pair.right.add(this.buildNormalizedGlbProp(assets.flag!, 1.42, false));
      });
      this.freeKickFlags.forEach((fg) => {
        fg.clear();
        fg.add(this.buildNormalizedGlbProp(assets.flag!, 1.45, false));
      });
    }
  }

  public resetFreeKickWall(ballX: number, ballZ: number): void {
    const goalX = 0;
    const goalZ = -PITCH.HALF_LENGTH;
    const dx = goalX - ballX;
    const dz = goalZ - ballZ;
    const len = Math.max(1, Math.hypot(dx, dz));
    const ux = dx / len;
    const uz = dz / len;
    const wallDist = Math.min(8.8, len * 0.44);
    const wallCenterX = ballX + ux * wallDist;
    const wallCenterZ = ballZ + uz * wallDist;
    const perpX = -uz;
    const perpZ = ux;
    const wallYaw = Math.atan2(-ux, -uz);

    this.wallJumpTimer = 0;
    this.mannequins.forEach((m, i) => {
      const offset = (i - 1) * 0.56;
      m.x = wallCenterX + perpX * offset;
      m.z = wallCenterZ + perpZ * offset;
      m.wobble = 0;
      m.hitCooldown = 0;
      m.group.position.set(m.x, 0, m.z);
      m.group.rotation.set(0, wallYaw, 0);
    });

    // Position coaching cones cleanly along the outside edges of the free-kick lane
    const coneOffsets: [number, number][] = [
      [-2.3, 0.2],
      [2.3, 0.2],
      [-3.4, wallDist],
      [3.4, wallDist],
    ];
    this.freeKickSpotCones.forEach((cg, idx) => {
      const [sideOff, fwdOff] = coneOffsets[idx] || [2.5, 0];
      cg.position.set(
        ballX + ux * fwdOff + perpX * sideOff,
        0,
        ballZ + uz * fwdOff + perpZ * sideOff,
      );
    });
  }

  public resetGoalTargets(): void {
    this.goalTargets.forEach((t) => {
      t.hit = false;
      t.flipAnim = 0;
      t.group.visible = true;
      t.group.rotation.set(0, 0, 0);
      t.group.scale.setScalar(1);
      t.ringMat.emissiveIntensity = 0.45;
    });
  }

  public resetDribblingCourse(): void {
    this.cones.forEach((c) => {
      c.tiltX = 0;
      c.tiltZ = 0;
      c.hitCooldown = 0;
      c.group.rotation.set(0, 0, 0);
    });
    this.gates.forEach((g, idx) => {
      g.cleared = false;
      const isNext = idx === 0;
      g.stripMat.color.setHex(isNext ? 0xc8ff29 : 0x38bdf8);
      g.stripMat.opacity = isNext ? 0.88 : 0.42;
      g.leftCapMat.color.setHex(isNext ? 0xc8ff29 : 0x38bdf8);
      g.rightCapMat.color.setHex(isNext ? 0xc8ff29 : 0x38bdf8);
    });
    this.defenders.forEach((d) => {
      d.hitCooldown = 0;
      d.x = d.centerX;
      d.group.position.set(d.x, 0, d.z);
    });
    this.finishRingMat.color.setHex(0xf5b82e);
    this.finishRingMat.opacity = 0.45;
  }

  public resetPassingCourse(): void {
    this.passingZones.forEach((z) => {
      z.hitFlash = 0;
      z.hitCooldown = 0;
      z.outerMat.color.setHex(0x38bdf8);
      z.innerMat.color.setHex(0x0ea5e9);
    });
    this.cutouts.forEach((c) => {
      c.tipAngle = 0;
      c.recoverTimer = 0;
      c.hitCooldown = 0;
      c.pivot.rotation.x = 0;
    });
  }

  public triggerWallJump(): void {
    this.wallJumpTimer = 0.52;
  }

  public clearTrajectoryPreview(): void {
    this.trajLine.visible = false;
    this.trajDots.visible = false;
    this.trajReticle.visible = false;
  }

  public updateTrajectoryPreview(
    startPos: THREE.Vector3,
    vel: THREE.Vector3,
    spin: THREE.Vector3,
  ): void {
    this.trajectoryGroup.visible = true;
    this.trajLine.visible = true;
    this.trajDots.visible = true;
    this.trajReticle.visible = true;

    this._trajPos.copy(startPos);
    this._trajVel.copy(vel);
    this._trajSpin.copy(spin);

    const stepDt = 0.022;
    let flightT = 0;
    let reticleSet = false;

    for (let i = 0; i < MAX_TRAJ_POINTS; i++) {
      const i3 = i * 3;
      this.trajLinePositions[i3] = this._trajPos.x;
      this.trajLinePositions[i3 + 1] = Math.max(0.06, this._trajPos.y);
      this.trajLinePositions[i3 + 2] = this._trajPos.z;

      if (!reticleSet && this._trajPos.z <= -PITCH.HALF_LENGTH + 0.15) {
        this.trajReticle.position.set(
          THREE.MathUtils.clamp(this._trajPos.x, -PITCH.GOAL_HALF_WIDTH - 1.5, PITCH.GOAL_HALF_WIDTH + 1.5),
          THREE.MathUtils.clamp(this._trajPos.y, 0.25, PITCH.GOAL_HEIGHT + 1.2),
          -PITCH.HALF_LENGTH + 0.08,
        );
        reticleSet = true;
      }

      if (i % 2 === 0 && i / 2 < TRAJ_DOT_COUNT) {
        const dotIdx = (i / 2) | 0;
        const fade = 1 - dotIdx / TRAJ_DOT_COUNT;
        this._dotDummy.position.set(
          this._trajPos.x,
          Math.max(0.06, this._trajPos.y),
          this._trajPos.z,
        );
        this._dotDummy.scale.setScalar(0.55 + fade * 0.65);
        this._dotDummy.updateMatrix();
        this.trajDots.setMatrixAt(dotIdx, this._dotDummy.matrix);
      }

      flightT += stepDt;
      computeBallAirAccel(this._trajVel, this._trajSpin, this._trajAcc, this._trajCross, flightT, 0, false);
      this._trajPos.addScaledVector(this._trajVel, stepDt);
      this._trajVel.addScaledVector(this._trajAcc, stepDt);
      if (this._trajPos.y < PITCH.BALL_RADIUS) {
        this._trajPos.y = PITCH.BALL_RADIUS;
        this._trajVel.y = Math.abs(this._trajVel.y) * 0.45;
      }
    }

    if (!reticleSet) {
      this.trajReticle.position.set(
        THREE.MathUtils.clamp(this._trajPos.x, -PITCH.GOAL_HALF_WIDTH - 1.5, PITCH.GOAL_HALF_WIDTH + 1.5),
        THREE.MathUtils.clamp(this._trajPos.y, 0.25, PITCH.GOAL_HEIGHT + 1.2),
        -PITCH.HALF_LENGTH + 0.08,
      );
    }

    (this.trajLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.trajDots.instanceMatrix.needsUpdate = true;
  }

  public update(
    dt: number,
    elapsed: number,
    drill: PracticeDrill,
    activeNextGateIndex: number,
    finishReady: boolean,
    passingRequiredKind: 'ground' | 'lofted',
  ): void {
    if (drill === 'freekick') {
      if (this.wallJumpTimer > 0) {
        this.wallJumpTimer = Math.max(0, this.wallJumpTimer - dt);
      }
      const jumpNorm = this.wallJumpTimer > 0 ? Math.sin((this.wallJumpTimer / 0.52) * Math.PI) : 0;
      for (let i = 0; i < this.mannequins.length; i++) {
        const m = this.mannequins[i];
        if (m.hitCooldown > 0) m.hitCooldown = Math.max(0, m.hitCooldown - dt);
        m.wobble *= Math.max(0, 1 - 6.5 * dt);
        m.group.position.y = jumpNorm * 0.18;
        m.group.rotation.x = Math.sin(elapsed * 22 + i) * m.wobble * 0.28;
      }

      for (let i = 0; i < this.goalTargets.length; i++) {
        const t = this.goalTargets[i];
        if (t.flipAnim > 0) {
          t.flipAnim = Math.max(0, t.flipAnim - dt * 2.4);
          t.group.rotation.y = (1 - t.flipAnim) * Math.PI * 2;
          t.group.scale.setScalar(Math.max(0.01, t.flipAnim));
          if (t.flipAnim <= 0.02) {
            t.group.visible = false;
          }
        } else if (!t.hit) {
          const pulse = 1 + Math.sin(elapsed * 4.2 + i * 1.1) * 0.04;
          t.group.scale.setScalar(pulse);
        }
      }
    }

    if (drill === 'dribbling') {
      for (let i = 0; i < this.cones.length; i++) {
        const c = this.cones[i];
        if (c.hitCooldown > 0) c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        c.tiltX *= Math.max(0, 1 - 4.8 * dt);
        c.tiltZ *= Math.max(0, 1 - 4.8 * dt);
        c.group.rotation.set(c.tiltX, 0, c.tiltZ);
      }
      for (let i = 0; i < this.gates.length; i++) {
        const g = this.gates[i];
        const isNext = !g.cleared && i === activeNextGateIndex;
        if (g.cleared) {
          g.stripMat.color.setHex(0x10b981);
          g.stripMat.opacity = 0.55;
          g.leftCapMat.color.setHex(0x10b981);
          g.rightCapMat.color.setHex(0x10b981);
        } else if (isNext) {
          g.stripMat.color.setHex(0xc8ff29);
          g.stripMat.opacity = 0.72 + Math.sin(elapsed * 7) * 0.2;
          g.leftCapMat.color.setHex(0xc8ff29);
          g.rightCapMat.color.setHex(0xc8ff29);
        } else {
          g.stripMat.color.setHex(0x38bdf8);
          g.stripMat.opacity = 0.35;
          g.leftCapMat.color.setHex(0x38bdf8);
          g.rightCapMat.color.setHex(0x38bdf8);
        }
      }
      for (let i = 0; i < this.defenders.length; i++) {
        const d = this.defenders[i];
        if (d.hitCooldown > 0) d.hitCooldown = Math.max(0, d.hitCooldown - dt);
        d.x = d.centerX + Math.sin(elapsed * d.speed + d.phase) * d.amplitude;
        d.group.position.x = d.x;
      }
      this.finishRingMat.color.setHex(finishReady ? 0xc8ff29 : 0xf5b82e);
      this.finishRingMat.opacity = finishReady ? 0.75 + Math.sin(elapsed * 8) * 0.2 : 0.28;
    }

    if (drill === 'passing') {
      for (let i = 0; i < this.passingZones.length; i++) {
        const z = this.passingZones[i];
        if (z.hitCooldown > 0) z.hitCooldown = Math.max(0, z.hitCooldown - dt);
        if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt * 2.2);
        z.x = z.centerX + Math.sin(elapsed * z.speed + z.phase) * z.ampX;
        z.z = z.centerZ + Math.cos(elapsed * z.speed * 0.8 + z.phase) * z.ampZ;
        z.group.position.set(z.x, 0, z.z);
        if (z.hitFlash > 0) {
          z.outerMat.color.setHex(0xc8ff29);
          z.innerMat.color.setHex(0xc8ff29);
          z.innerMat.opacity = 0.45 + z.hitFlash * 0.4;
        } else {
          const highlight = passingRequiredKind === 'ground';
          z.outerMat.color.setHex(highlight ? 0x38bdf8 : 0x64748b);
          z.innerMat.color.setHex(highlight ? 0x0ea5e9 : 0x334155);
          z.innerMat.opacity = highlight ? 0.34 : 0.18;
        }
      }

      for (let i = 0; i < this.cutouts.length; i++) {
        const c = this.cutouts[i];
        if (c.hitCooldown > 0) c.hitCooldown = Math.max(0, c.hitCooldown - dt);
        c.curX = c.x + Math.sin(elapsed * c.speed + c.phase) * c.ampX;
        c.pivot.parent!.position.x = c.curX;

        if (c.recoverTimer > 0) {
          c.recoverTimer = Math.max(0, c.recoverTimer - dt);
          c.tipAngle = THREE.MathUtils.damp(c.tipAngle, -1.38, 16, dt);
        } else {
          c.tipAngle = THREE.MathUtils.damp(c.tipAngle, 0, 8.5, dt);
        }
        c.pivot.rotation.x = c.tipAngle;
        c.panelMat.emissive.setHex(passingRequiredKind === 'lofted' ? 0x422006 : 0x000000);
        c.panelMat.emissiveIntensity = passingRequiredKind === 'lofted' ? 0.35 : 0;
      }
    }
  }

  public checkWallCollision(ballPos: THREE.Vector3, ballVel: THREE.Vector3): boolean {
    const r = PITCH.BALL_RADIUS;
    for (let i = 0; i < this.mannequins.length; i++) {
      const m = this.mannequins[i];
      if (m.hitCooldown > 0) continue;
      const dx = ballPos.x - m.x;
      const dz = ballPos.z - m.z;
      const jumpY = this.wallJumpTimer > 0 ? Math.sin((this.wallJumpTimer / 0.52) * Math.PI) * 0.18 : 0;
      if (Math.abs(dx) < 0.25 + r && Math.abs(dz) < 0.20 + r && ballPos.y >= jumpY && ballPos.y <= jumpY + 1.34 + r) {
        m.hitCooldown = 0.45;
        m.wobble = 1.0;
        ballVel.z = Math.abs(ballVel.z) * 0.42;
        ballVel.x = ballVel.x * 0.45 + Math.sign(dx || 1) * 2.2;
        ballVel.y = Math.max(0.8, ballVel.y * 0.35);
        ballPos.z = m.z + (0.22 + r);
        return true;
      }
    }
    return false;
  }

  public checkGoalTargetsHit(ballPos: THREE.Vector3): GoalTarget | null {
    if (ballPos.z > -PITCH.HALF_LENGTH + 0.95 || ballPos.z < -PITCH.HALF_LENGTH - 1.8) return null;
    for (let i = 0; i < this.goalTargets.length; i++) {
      const t = this.goalTargets[i];
      if (t.hit) continue;
      const dxy = Math.hypot(ballPos.x - t.x, ballPos.y - t.y);
      if (dxy <= t.radius + PITCH.BALL_RADIUS + 0.24) {
        t.hit = true;
        t.flipAnim = 1.0;
        t.ringMat.emissiveIntensity = 1.2;
        return t;
      }
    }
    return null;
  }

  public checkPassingZoneHit(ballPos: THREE.Vector3, ballVel: THREE.Vector3): PassingZone | null {
    if (ballPos.y > 0.92 || Math.hypot(ballVel.x, ballVel.z) < 3.2) return null;
    for (let i = 0; i < this.passingZones.length; i++) {
      const z = this.passingZones[i];
      if (z.hitCooldown > 0) continue;
      const d = Math.hypot(ballPos.x - z.x, ballPos.z - z.z);
      if (d <= z.radius + PITCH.BALL_RADIUS) {
        z.hitCooldown = 0.95;
        z.hitFlash = 1.0;
        return z;
      }
    }
    return null;
  }

  public checkCutoutHit(ballPos: THREE.Vector3, ballVel: THREE.Vector3): CardboardCutout | null {
    if (ballVel.length() < 3.0) return null;
    for (let i = 0; i < this.cutouts.length; i++) {
      const c = this.cutouts[i];
      if (c.hitCooldown > 0 || c.recoverTimer > 0) continue;
      if (
        Math.abs(ballPos.x - c.curX) < 0.56 + PITCH.BALL_RADIUS &&
        Math.abs(ballPos.z - c.z) < 0.36 + PITCH.BALL_RADIUS &&
        ballPos.y < 2.05
      ) {
        c.hitCooldown = 1.3;
        c.recoverTimer = 1.15;
        ballVel.z = Math.abs(ballVel.z) * 0.35;
        ballVel.x *= 0.4;
        return c;
      }
    }
    return null;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }
}
