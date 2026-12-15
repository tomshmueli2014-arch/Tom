import * as THREE from 'three';
import { PITCH } from './types.ts';

// FIFA regulation aerodynamic constants (diameter 0.22m, air density 1.225 kg/m^3, viscosity 1.81e-5 Pa*s)
const AERO_R = 0.11;
const AERO_DIAM = 0.22;
const AIR_RHO = 1.225;
const AIR_MU = 1.81e-5;
const AERO_AREA = Math.PI * AERO_R * AERO_R;
const AERO_FACTOR = (0.5 * AIR_RHO * AERO_AREA) / PITCH.BALL_MASS; // ~0.05415 m^-1
const RE_FACTOR = (AIR_RHO * AERO_DIAM) / AIR_MU; // ~14890 s/m^2

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes aerodynamic drag coefficient Cd(Re) capturing the real soccer ball
 * Reynolds drag crisis (laminar high drag ~0.44 -> turbulent boundary trough ~0.175 -> ~0.205).
 */
export function computeDragCoeff(speed: number): number {
  const re = RE_FACTOR * speed;
  if (re <= 1.75e5) return 0.44;
  if (re < 3.15e5) {
    return THREE.MathUtils.lerp(0.44, 0.175, smoothstep(1.75e5, 3.15e5, re));
  }
  return THREE.MathUtils.lerp(0.175, 0.205, smoothstep(3.15e5, 4.6e5, re));
}

/**
 * Computes aerodynamic acceleration (gravity + Reynolds drag + spin-ratio-saturated Magnus + knuckleball wake shedding).
 */
export function computeBallAirAccel(
  vel: THREE.Vector3,
  spin: THREE.Vector3,
  out: THREE.Vector3,
  crossScratch: THREE.Vector3,
  flightTime = 0,
  knuckleSeed = 0,
  knuckleActive = false,
): void {
  const speed = vel.length();
  if (speed < 1e-4) {
    out.set(0, -PITCH.GRAVITY, 0);
    return;
  }

  const cd = computeDragCoeff(speed);
  const dragDecel = AERO_FACTOR * cd * speed;
  out.copy(vel).multiplyScalar(-dragDecel);
  out.y -= PITCH.GRAVITY;

  // Spin-parameter-saturated Magnus lift: Cm(S) = Cm_max * (1 - exp(-k * S))
  const omega = spin.length();
  if (omega > 1e-4) {
    const S = (omega * AERO_R) / Math.max(speed, 0.25);
    const cmMax =
      omega > 18
        ? THREE.MathUtils.lerp(0.46, 0.74, THREE.MathUtils.clamp((omega - 18) / 28, 0, 1))
        : 0.46;
    const cmOverS = S < 1e-4 ? cmMax * 2.45 : (cmMax * (1 - Math.exp(-2.45 * S))) / S;
    const magnusGain = AERO_FACTOR * AERO_R * cmOverS;
    crossScratch.crossVectors(spin, vel);
    out.addScaledVector(crossScratch, magnusGain);
  }

  // Unsteady wake vortex shedding (knuckleball flutter) on low-spin power strikes in drag crisis band
  if (knuckleActive && omega < 3.4 && speed > 13.5 && speed < 35.0) {
    const spinFade = 1 - omega / 3.4;
    const speedWeight = smoothstep(13.5, 18.5, speed) * (1 - 0.35 * smoothstep(29.0, 36.0, speed));
    const amp = spinFade * speedWeight;
    if (amp > 0.01) {
      const invHoriz = 1 / Math.max(0.5, Math.hypot(vel.x, vel.z));
      const perpX = -vel.z * invHoriz;
      const perpZ = vel.x * invHoriz;
      const latOsc =
        Math.sin(flightTime * 11.4 + knuckleSeed) * 0.65 +
        Math.cos(flightTime * 18.7 + knuckleSeed * 1.7) * 0.35;
      const vertOsc = Math.sin(flightTime * 14.2 + knuckleSeed * 2.3);
      out.x += perpX * latOsc * 2.35 * amp;
      out.z += perpZ * latOsc * 2.35 * amp;
      out.y += vertOsc * 1.25 * amp;
    }
  }
}

function sampleGaussian(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Applies realistic football finishing & long-shot dispersion based on distance to goal,
 * shot power, and shooter's finishing stat. Returns adjusted target (x, y) on the goal plane.
 */
export function applyShotDistanceDispersion(
  aimX: number,
  aimY: number,
  distMeters: number,
  power: number,
  shootingStat: number,
  out: { x: number; y: number },
  isChip = false,
  ovr = 90,
): void {
  const d = Math.max(3, distMeters);
  const longD = Math.max(0, d - 12);
  const veryLongD = Math.max(0, d - 30);
  const ovrBonus = THREE.MathUtils.clamp((ovr - 85) * 0.0055, -0.14, 0.20);
  const skillFactor = THREE.MathUtils.clamp(1.12 - (shootingStat - 72) * 0.0075 - ovrBonus, 0.72, 1.32);
  const powerError = 1.0 + Math.max(0, power - 0.85) * 1.25;
  const chipFactor = isChip ? 0.88 : 1.0;

  const sigmaX =
    (0.044 * d + 0.0011 * longD * longD + 0.0042 * veryLongD * veryLongD) *
    skillFactor *
    powerError *
    chipFactor;
  const sigmaY =
    (0.018 * d + 0.00048 * longD * longD + 0.0020 * veryLongD * veryLongD) *
    skillFactor *
    powerError *
    chipFactor;

  const centerPull = THREE.MathUtils.clamp((d - 16) / 48, 0, 0.22);
  const pulledAimX = aimX * (1 - centerPull);

  out.x = THREE.MathUtils.clamp(pulledAimX + sampleGaussian() * sigmaX, -11.5, 11.5);
  out.y = THREE.MathUtils.clamp(aimY + sampleGaussian() * sigmaY + Math.max(0, d - 32) * 0.022, 0.24, 6.2);
}

