import * as THREE from 'three';
import { PITCH, PitchDimensions, PlayerId, TeamSide } from './types';
import { GoalkeeperController } from './GoalkeeperAI';

export type SetPieceKind = 'throw_in' | 'corner' | 'goal_kick' | 'free_kick' | 'penalty';

export interface PhysicsCallbacks {
  enableSetPieces?: boolean;
  onGoalScored: (scoringTeam: TeamSide, shotKmh: number, isTopBins: boolean) => void;
  onPostHit: (pos: THREE.Vector3) => void;
  onNetImpact: (defendingSide: TeamSide, pos: THREE.Vector3, speed: number) => void;
  onGoalkeeperSave: (gkSide: TeamSide, kind: 'caught' | 'parried', shotKmh: number) => void;
  onNearMiss?: (shootingTeam: TeamSide, shotKmh: number, overBar: boolean) => void;
  onOutOfBounds?: (kind: SetPieceKind, awardingTeam: TeamSide, spotX: number, spotZ: number) => void;
  onBounce: (speed: number) => void;
}

import { computeBallAirAccel, computeDragCoeff } from './BallAerodynamics';
export { computeBallAirAccel, computeDragCoeff };

export class PhysicsEngine {
  public readonly ballPos = new THREE.Vector3(0, PITCH.BALL_RADIUS, 0);
  public readonly ballVel = new THREE.Vector3(0, 0, 0);
  public readonly ballSpin = new THREE.Vector3(0, 0, 0); // rad/s
  public readonly ballQuat = new THREE.Quaternion();
  public readonly visualBallPos = new THREE.Vector3(0, PITCH.BALL_RADIUS, 0);
  public readonly visualBallQuat = new THREE.Quaternion();
  private readonly prevBallPos = new THREE.Vector3(0, PITCH.BALL_RADIUS, 0);
  private readonly prevBallQuat = new THREE.Quaternion();

  public lastTouchPlayerId: PlayerId = 'messi';
  public lastTouchTeam: TeamSide = 'home';
  public lastKickSpeedKmh = 0;
  public lastShotCurveDeg = 0;
  public shotActive = false;
  private pitch: PitchDimensions = PITCH;
  private shotStartPos = new THREE.Vector3();
  private flightElapsed = 0;
  private knuckleSeed = 0;
  private goalCooldown = 0;
  private outCooldown = 0;

  public setPitch(pitch: PitchDimensions): void {
    this.pitch = pitch;
  }

  private accumulator = 0;
  private readonly fixedDt = 1 / 240;

  // Scratch vectors (zero GC in 240Hz RK4 loop)
  private readonly _prevSubPos = new THREE.Vector3();
  private readonly _cross = new THREE.Vector3();
  private readonly _k1v = new THREE.Vector3();
  private readonly _k2v = new THREE.Vector3();
  private readonly _k3v = new THREE.Vector3();
  private readonly _k4v = new THREE.Vector3();
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();
  private readonly _v4 = new THREE.Vector3();
  private readonly _deltaQuat = new THREE.Quaternion();
  private readonly _axis = new THREE.Vector3();
  private readonly _segClose = new THREE.Vector3();
  private readonly _ballClose = new THREE.Vector3();
  private readonly _push = new THREE.Vector3();

  public resetBall(x = 0, y: number = PITCH.BALL_RADIUS, z = 0): void {
    this.ballPos.set(x, y, z);
    this.prevBallPos.set(x, y, z);
    this.visualBallPos.set(x, y, z);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.prevBallQuat.copy(this.ballQuat);
    this.visualBallQuat.copy(this.ballQuat);
    this.accumulator = 0;
    this.shotActive = false;
    this.flightElapsed = 0;
    this.goalCooldown = 0;
    this.outCooldown = 0;
  }

  public kickBall(
    impulseVel: THREE.Vector3,
    spinVec: THREE.Vector3,
    playerId: PlayerId,
    team: TeamSide,
    isShot: boolean,
  ): void {
    this.ballVel.copy(impulseVel);
    this.ballSpin.copy(spinVec);
    this.lastTouchPlayerId = playerId;
    this.lastTouchTeam = team;
    this.flightElapsed = 0;
    this.knuckleSeed = (Math.abs(impulseVel.x * 3.17 + impulseVel.z * 5.41) % 6.283) + 0.4;
    if (isShot) {
      this.shotActive = true;
      this.shotStartPos.copy(this.ballPos);
      this.lastKickSpeedKmh = Math.round(impulseVel.length() * 3.6);
      this.lastShotCurveDeg = Math.round(Math.abs(spinVec.y) * 1.45);
    }
  }

  public step(
    frameDt: number,
    goalkeepers: GoalkeeperController[],
    callbacks: PhysicsCallbacks,
  ): void {
    if (this.goalCooldown > 0) {
      this.goalCooldown = Math.max(0, this.goalCooldown - frameDt);
    }
    if (this.outCooldown > 0) {
      this.outCooldown = Math.max(0, this.outCooldown - frameDt);
    }

    this.accumulator += Math.min(frameDt, 0.04);
    let substeps = 0;

    while (this.accumulator >= this.fixedDt && substeps < 10) {
      this.prevBallPos.copy(this.ballPos);
      this.prevBallQuat.copy(this.ballQuat);
      this.substep(this.fixedDt, goalkeepers, callbacks);
      this.accumulator -= this.fixedDt;
      substeps++;
    }

    // Sub-frame interpolation eliminates temporal micro-judder between 240Hz physics & display refresh
    const heldByGK = goalkeepers.some((gk) => gk.state === 'HOLDING' || gk.state === 'THROWING');
    if (heldByGK || substeps === 0) {
      this.visualBallPos.copy(this.ballPos);
      this.visualBallQuat.copy(this.ballQuat);
    } else {
      const alpha = THREE.MathUtils.clamp(this.accumulator / this.fixedDt, 0, 1);
      this.visualBallPos.lerpVectors(this.prevBallPos, this.ballPos, alpha);
      this.visualBallQuat.slerpQuaternions(this.prevBallQuat, this.ballQuat, alpha);
    }

    // Hard NaN/Infinity safeguard so physics can never corrupt camera or renderer state
    if (
      !Number.isFinite(this.ballPos.x) ||
      !Number.isFinite(this.ballPos.y) ||
      !Number.isFinite(this.ballPos.z) ||
      !Number.isFinite(this.ballVel.x) ||
      !Number.isFinite(this.ballVel.y) ||
      !Number.isFinite(this.ballVel.z)
    ) {
      this.resetBall(0, PITCH.BALL_RADIUS, 0);
    }
    if (
      !Number.isFinite(this.ballSpin.x) ||
      !Number.isFinite(this.ballSpin.y) ||
      !Number.isFinite(this.ballSpin.z)
    ) {
      this.ballSpin.set(0, 0, 0);
    }
    if (
      !Number.isFinite(this.ballQuat.x) ||
      !Number.isFinite(this.ballQuat.y) ||
      !Number.isFinite(this.ballQuat.z) ||
      !Number.isFinite(this.ballQuat.w)
    ) {
      this.ballQuat.identity();
      this.visualBallQuat.identity();
    }
  }

  private substep(
    dt: number,
    goalkeepers: GoalkeeperController[],
    callbacks: PhysicsCallbacks,
  ): void {
    const R = PITCH.BALL_RADIUS;

    // Skip free-flight integration while goalkeeper holds or winds up to throw
    const heldByGK = goalkeepers.some((gk) => gk.state === 'HOLDING' || gk.state === 'THROWING');
    if (heldByGK) return;

    this._prevSubPos.copy(this.ballPos);
    const airborne = this.ballPos.y > R + 0.018;
    if (airborne) this.flightElapsed += dt;
    else this.flightElapsed = 0;

    // 1. 4th-Order Runge-Kutta (RK4) Integration of Reynolds Drag Crisis + Saturated Magnus + Knuckleball
    const useKnuckle = this.shotActive && airborne;
    this._v1.copy(this.ballVel);
    computeBallAirAccel(this._v1, this.ballSpin, this._k1v, this._cross, this.flightElapsed, this.knuckleSeed, useKnuckle);

    this._v2.copy(this.ballVel).addScaledVector(this._k1v, 0.5 * dt);
    computeBallAirAccel(this._v2, this.ballSpin, this._k2v, this._cross, this.flightElapsed + 0.5 * dt, this.knuckleSeed, useKnuckle);

    this._v3.copy(this.ballVel).addScaledVector(this._k2v, 0.5 * dt);
    computeBallAirAccel(this._v3, this.ballSpin, this._k3v, this._cross, this.flightElapsed + 0.5 * dt, this.knuckleSeed, useKnuckle);

    this._v4.copy(this.ballVel).addScaledVector(this._k3v, dt);
    computeBallAirAccel(this._v4, this.ballSpin, this._k4v, this._cross, this.flightElapsed + dt, this.knuckleSeed, useKnuckle);

    this.ballPos.x += (dt / 6) * (this._v1.x + 2 * this._v2.x + 2 * this._v3.x + this._v4.x);
    this.ballPos.y += (dt / 6) * (this._v1.y + 2 * this._v2.y + 2 * this._v3.y + this._v4.y);
    this.ballPos.z += (dt / 6) * (this._v1.z + 2 * this._v2.z + 2 * this._v3.z + this._v4.z);

    this.ballVel.x += (dt / 6) * (this._k1v.x + 2 * this._k2v.x + 2 * this._k3v.x + this._k4v.x);
    this.ballVel.y += (dt / 6) * (this._k1v.y + 2 * this._k2v.y + 2 * this._k3v.y + this._k4v.y);
    this.ballVel.z += (dt / 6) * (this._k1v.z + 2 * this._k2v.z + 2 * this._k3v.z + this._k4v.z);

    // 2. Aerodynamic spin decay & orientation update
    const spinMag0 = this.ballSpin.length();
    if (airborne) {
      const airSpinDecay = 0.24 + 0.008 * spinMag0;
      this.ballSpin.multiplyScalar(Math.max(0, 1 - airSpinDecay * dt));
    }

    const speed = this.ballVel.length();
    const spinMag = this.ballSpin.length();
    if (spinMag > 0.05) {
      this._axis.copy(this.ballSpin).divideScalar(spinMag);
      this._deltaQuat.setFromAxisAngle(this._axis, spinMag * dt);
      this.ballQuat.premultiply(this._deltaQuat).normalize();
    } else if (!airborne && speed > 0.05) {
      this._axis.set(this.ballVel.z, 0, -this.ballVel.x);
      if (this._axis.lengthSq() > 1e-6) {
        this._axis.normalize();
        this._deltaQuat.setFromAxisAngle(this._axis, (speed / R) * dt);
        this.ballQuat.premultiply(this._deltaQuat).normalize();
      }
    }

    // 3. Impulse-Momentum Turf Bounce & Hollow-Sphere Coulomb Friction (I = 2/3 m R^2)
    if (this.ballPos.y < R) {
      this.ballPos.y = R;
      if (this.ballVel.y < -0.55) {
        const impactSpeed = -this.ballVel.y;
        const restitution = THREE.MathUtils.clamp(0.58 - 0.009 * impactSpeed, 0.46, 0.59);
        this.ballVel.y = impactSpeed * restitution;

        // Contact patch slip velocity v_c = v + omega x (0, -R, 0)
        const vcx = this.ballVel.x - R * this.ballSpin.z;
        const vcz = this.ballVel.z + R * this.ballSpin.x;
        // Hollow shell stopping impulse: J_t = -(2/5) * m * v_c; Coulomb limit: mu * m * (1 + e) * |vy|
        let jtx = -0.4 * vcx;
        let jtz = -0.4 * vcz;
        const jtMag = Math.hypot(jtx, jtz);
        const maxJt = 0.48 * (1 + restitution) * impactSpeed;
        if (jtMag > maxJt && jtMag > 1e-6) {
          const scale = maxJt / jtMag;
          jtx *= scale;
          jtz *= scale;
        }
        this.ballVel.x += jtx;
        this.ballVel.z += jtz;
        // Angular impulse: delta_omega = (r x J) / I, with I = (2/3) m R^2 -> factor 3/(2*R)
        this.ballSpin.z -= (1.5 / R) * jtx;
        this.ballSpin.x += (1.5 / R) * jtz;
        this.ballSpin.y *= 0.86;

        if (impactSpeed > 2.4) callbacks.onBounce(impactSpeed);
      } else {
        this.ballVel.y = 0;
        // Watered pro-stadium grass rolling resistance for crisp, realistic ground passes
        const horizSpeed = Math.hypot(this.ballVel.x, this.ballVel.z);
        const rollFriction = (0.94 + horizSpeed * 0.135) * dt;
        if (horizSpeed > rollFriction) {
          const ratio = (horizSpeed - rollFriction) / horizSpeed;
          this.ballVel.x *= ratio;
          this.ballVel.z *= ratio;
        } else {
          this.ballVel.x = 0;
          this.ballVel.z = 0;
        }

        const targetSpinX = this.ballVel.z / R;
        const targetSpinZ = -this.ballVel.x / R;
        const tractionAlpha = Math.min(1, 18 * dt);
        this.ballSpin.x += (targetSpinX - this.ballSpin.x) * tractionAlpha;
        this.ballSpin.z += (targetSpinZ - this.ballSpin.z) * tractionAlpha;
        this.ballSpin.y *= Math.max(0, 1 - 5.5 * dt);
      }
    }

    // 4. Goalkeeper swept-capsule save resolution (only if not already scored)
    const p = this.pitch;
    if (this.goalCooldown <= 0 && Math.abs(this.ballPos.z) < p.HALF_LENGTH + 0.2) {
      for (let i = 0; i < goalkeepers.length; i++) {
        const gk = goalkeepers[i];
        const res = gk.resolveBallCollision({
          pos: this.ballPos,
          vel: this.ballVel,
          spin: this.ballSpin,
        });
        if (res !== 'none') {
          const saveSpeed = Math.max(this.lastKickSpeedKmh, Math.round(speed * 3.6));
          this.lastTouchTeam = gk.side;
          this.lastTouchPlayerId = gk.rig.profile.id;
          this.shotActive = false;
          callbacks.onGoalkeeperSave(gk.side, res, saveSpeed);
          break;
        }
      }
    }

    // 5. Continuous swept sphere-vs-capsule collisions for Goalposts & Crossbars
    this.collideGoalFrame(-p.HALF_LENGTH, callbacks);
    this.collideGoalFrame(p.HALF_LENGTH, callbacks);

    // 6. Goal Scoring & Dynamic Net Containment
    const inGoalX = Math.abs(this.ballPos.x) < p.GOAL_HALF_WIDTH - R * 0.2;
    const inGoalY = this.ballPos.y < p.GOAL_HEIGHT - R * 0.15;

    if (this.goalCooldown <= 0 && inGoalX && inGoalY) {
      if (this.ballPos.z < -p.HALF_LENGTH - R * 0.7) {
        this.goalCooldown = 3.2;
        this.shotActive = false;
        const isTopBins =
          this.ballPos.y > p.GOAL_HEIGHT * 0.58 &&
          Math.abs(this.ballPos.x) > p.GOAL_HALF_WIDTH * 0.54;
        callbacks.onGoalScored('home', Math.max(this.lastKickSpeedKmh, Math.round(speed * 3.6)), isTopBins);
      } else if (this.ballPos.z > p.HALF_LENGTH + R * 0.7) {
        this.goalCooldown = 3.2;
        this.shotActive = false;
        const isTopBins =
          this.ballPos.y > p.GOAL_HEIGHT * 0.58 &&
          Math.abs(this.ballPos.x) > p.GOAL_HALF_WIDTH * 0.54;
        callbacks.onGoalScored('away', Math.max(this.lastKickSpeedKmh, Math.round(speed * 3.6)), isTopBins);
      }
    }

    // Inside goal box: soft net damping & containment
    if (Math.abs(this.ballPos.z) > p.HALF_LENGTH && inGoalX && this.ballPos.y < p.GOAL_HEIGHT + R) {
      const side: TeamSide = this.ballPos.z < 0 ? 'away' : 'home';
      const maxZ = p.HALF_LENGTH + p.GOAL_DEPTH - R;
      const sideX = p.GOAL_HALF_WIDTH - R;

      let hitNet = false;
      if (Math.abs(this.ballPos.z) > maxZ) {
        this.ballPos.z = Math.sign(this.ballPos.z) * maxZ;
        this.ballVel.z *= -0.22;
        this.ballVel.x *= 0.45;
        this.ballVel.y *= 0.45;
        hitNet = true;
      }
      if (Math.abs(this.ballPos.x) > sideX) {
        this.ballPos.x = Math.sign(this.ballPos.x) * sideX;
        this.ballVel.x *= -0.25;
        hitNet = true;
      }
      if (this.ballPos.y > p.GOAL_HEIGHT - R) {
        this.ballPos.y = p.GOAL_HEIGHT - R;
        this.ballVel.y *= -0.25;
        hitNet = true;
      }
      if (hitNet && speed > 2.2) {
        callbacks.onNetImpact(side, this.ballPos, speed * 0.08);
      }
    } else {
      // Near-miss commentary detection when an active shot passes close to goal frame without scoring
      if (this.shotActive && this.goalCooldown <= 0 && Math.abs(this.ballPos.z) > p.HALF_LENGTH + R) {
        const wasNear =
          Math.abs(this.ballPos.x) < p.GOAL_HALF_WIDTH + 3.6 &&
          this.ballPos.y < p.GOAL_HEIGHT + 2.4;
        const overBar =
          Math.abs(this.ballPos.x) < p.GOAL_HALF_WIDTH + 0.55 &&
          this.ballPos.y >= p.GOAL_HEIGHT - R * 0.25;
        this.shotActive = false;
        if (wasNear) {
          callbacks.onNearMiss?.(
            this.lastTouchTeam,
            Math.max(this.lastKickSpeedKmh, Math.round(speed * 3.6)),
            overBar,
          );
        }
      }

      // 7. Set Pieces: Throw-ins (Outs), Corners & Goal Kicks
      if (callbacks.enableSetPieces && callbacks.onOutOfBounds && this.goalCooldown <= 0 && this.outCooldown <= 0) {
        if (this.ballPos.z < -p.HALF_LENGTH - R) {
          this.outCooldown = 0.5;
          this.shotActive = false;
          if (this.lastTouchTeam === 'away') {
            const cornerX = this.ballPos.x >= 0 ? p.HALF_WIDTH - 0.55 : -p.HALF_WIDTH + 0.55;
            callbacks.onOutOfBounds('corner', 'home', cornerX, -p.HALF_LENGTH + 0.55);
          } else {
            const gkX = this.ballPos.x >= 0 ? 3.4 : -3.4;
            callbacks.onOutOfBounds('goal_kick', 'away', gkX, -p.HALF_LENGTH + 4.2);
          }
          return;
        }

        if (this.ballPos.z > p.HALF_LENGTH + R) {
          this.outCooldown = 0.5;
          this.shotActive = false;
          if (this.lastTouchTeam === 'home') {
            const cornerX = this.ballPos.x >= 0 ? p.HALF_WIDTH - 0.55 : -p.HALF_WIDTH + 0.55;
            callbacks.onOutOfBounds('corner', 'away', cornerX, p.HALF_LENGTH - 0.55);
          } else {
            const gkX = this.ballPos.x >= 0 ? 3.4 : -3.4;
            callbacks.onOutOfBounds('goal_kick', 'home', gkX, p.HALF_LENGTH - 4.2);
          }
          return;
        }

        if (Math.abs(this.ballPos.x) > p.HALF_WIDTH + R) {
          this.outCooldown = 0.5;
          this.shotActive = false;
          const awarding: TeamSide = this.lastTouchTeam === 'home' ? 'away' : 'home';
          const spotX = Math.sign(this.ballPos.x) * (p.HALF_WIDTH - 0.3);
          const spotZ = THREE.MathUtils.clamp(
            this.ballPos.z,
            -p.HALF_LENGTH + 1.4,
            p.HALF_LENGTH - 1.4,
          );
          callbacks.onOutOfBounds('throw_in', awarding, spotX, spotZ);
          return;
        }
      }

      // 8. Arena perimeter LED board cushioned rebound (Practice Arena / fallback boundary)
      const wallX = p.HALF_WIDTH + 4.0 - R;
      const wallZ = p.HALF_LENGTH + 5.2 - R;

      if (this.ballPos.x > wallX) {
        this.ballPos.x = wallX;
        this.ballVel.x = -Math.abs(this.ballVel.x) * 0.68;
      } else if (this.ballPos.x < -wallX) {
        this.ballPos.x = -wallX;
        this.ballVel.x = Math.abs(this.ballVel.x) * 0.68;
      }

      if (this.ballPos.z > wallZ) {
        this.ballPos.z = wallZ;
        this.ballVel.z = -Math.abs(this.ballVel.z) * 0.68;
      } else if (this.ballPos.z < -wallZ) {
        this.ballPos.z = -wallZ;
        this.ballVel.z = Math.abs(this.ballVel.z) * 0.68;
      }
    }
  }

  private collideGoalFrame(goalZ: number, callbacks: PhysicsCallbacks): void {
    const hw = this.pitch.GOAL_HALF_WIDTH;
    const h = this.pitch.GOAL_HEIGHT;
    const hitR = this.pitch.BALL_RADIUS + this.pitch.POST_RADIUS;

    if (
      Math.abs(this.ballPos.z - goalZ) > 1.8 &&
      Math.abs(this._prevSubPos.z - goalZ) > 1.8
    ) {
      return;
    }

    // Left post, Right post, Crossbar (swept segment-vs-segment closest point prevents high-speed tunneling)
    this.collideSweptSegment(-hw, 0, goalZ, -hw, h, goalZ, hitR, callbacks);
    this.collideSweptSegment(hw, 0, goalZ, hw, h, goalZ, hitR, callbacks);
    this.collideSweptSegment(-hw, h, goalZ, hw, h, goalZ, hitR, callbacks);
  }

  private collideSweptSegment(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    hitR: number,
    callbacks: PhysicsCallbacks,
  ): void {
    // Segment P (ball sweep: _prevSubPos -> ballPos) vs Segment Q (goal frame: A -> B)
    const ux = this.ballPos.x - this._prevSubPos.x;
    const uy = this.ballPos.y - this._prevSubPos.y;
    const uz = this.ballPos.z - this._prevSubPos.z;
    const vx = bx - ax;
    const vy = by - ay;
    const vz = bz - az;
    const wx = this._prevSubPos.x - ax;
    const wy = this._prevSubPos.y - ay;
    const wz = this._prevSubPos.z - az;

    const a = ux * ux + uy * uy + uz * uz;
    const b = ux * vx + uy * vy + uz * vz;
    const c = vx * vx + vy * vy + vz * vz;
    const d = ux * wx + uy * wy + uz * wz;
    const e = vx * wx + vy * wy + vz * wz;
    const D = a * c - b * b;

    let sN = 0;
    let sD = D;
    let tN = 0;
    let tD = D;

    if (D < 1e-6) {
      sN = 1.0;
      sD = 1.0;
      tN = e + b;
      tD = c;
    } else {
      sN = b * e - c * d;
      tN = a * e - b * d;
      if (sN < 0) {
        sN = 0;
        tN = e;
        tD = c;
      } else if (sN > sD) {
        sN = sD;
        tN = e + b;
        tD = c;
      }
    }

    if (tN < 0) {
      tN = 0;
      if (-d < 0) sN = 0;
      else if (-d > a) sN = sD;
      else {
        sN = -d;
        sD = a;
      }
    } else if (tN > tD) {
      tN = tD;
      if (-d + b < 0) sN = 0;
      else if (-d + b > a) sN = sD;
      else {
        sN = -d + b;
        sD = a;
      }
    }

    const sc = Math.abs(sN) < 1e-6 || Math.abs(sD) < 1e-9 ? 0 : THREE.MathUtils.clamp(sN / sD, 0, 1);
    const tc = Math.abs(tN) < 1e-6 || Math.abs(tD) < 1e-9 ? 0 : THREE.MathUtils.clamp(tN / tD, 0, 1);

    this._ballClose.set(
      this._prevSubPos.x + ux * sc,
      this._prevSubPos.y + uy * sc,
      this._prevSubPos.z + uz * sc,
    );
    this._segClose.set(ax + vx * tc, ay + vy * tc, az + vz * tc);

    this._push.subVectors(this._ballClose, this._segClose);
    const dist = this._push.length();
    if (dist < hitR && dist > 1e-5) {
      this._push.divideScalar(dist);
      this.ballPos.copy(this._segClose).addScaledVector(this._push, hitR + 0.005);
      const vn = this.ballVel.dot(this._push);
      if (vn < 0) {
        // Metallic goalpost restitution (~0.78) + tangential surface friction
        this.ballVel.addScaledVector(this._push, -1.78 * vn);
        const postVn = this.ballVel.dot(this._push);
        this.ballVel.addScaledVector(this._push, -postVn);
        this.ballVel.multiplyScalar(0.92);
        this.ballVel.addScaledVector(this._push, postVn);
        this.ballSpin.multiplyScalar(0.62);
        if (Math.abs(vn) > 3.2) {
          callbacks.onPostHit(this._segClose);
        }
      }
    }
  }
}
