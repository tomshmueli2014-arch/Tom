import * as THREE from 'three';
import { AIDifficulty, PITCH, PitchDimensions, PlayerProfile, TeamSide } from './types';
import { PlayerAnimState, PlayerRig } from './PlayerModel';
import { computeBallAirAccel } from './BallAerodynamics';

export type GKState = 'GUARD' | 'DIVING' | 'RECOVERING' | 'HOLDING' | 'THROWING';

export interface BallSnapshot {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  shotActive?: boolean;
  isControlledByDribbler?: boolean;
}

export class GoalkeeperController {
  public readonly side: TeamSide;
  public readonly rig: PlayerRig;
  public readonly pos = new THREE.Vector3();
  public readonly prevPos = new THREE.Vector3();
  public readonly vel = new THREE.Vector3();
  public facingYaw = 0;
  public prevFacingYaw = 0;

  public state: GKState = 'GUARD';
  public saveCooldown = 0;
  public manualControl = false;
  public manualSaveOnly = false;
  public manualRush = false;
  private diveTimer = 0;
  private recoverTimer = 0;
  private holdTimer = 0;
  private throwTimer = 0;
  private reactionBuffer = 0;
  private guardTargetX = 0;
  private diveAnim: 'gk_dive_left' | 'gk_dive_right' = 'gk_dive_left';
  private lastAnimState: PlayerAnimState = 'gk_crouch';
  private difficulty: AIDifficulty = 'pro';
  private manualMoveX = 0;
  private manualMoveZ = 0;
  private manualPower = 19.5;
  private manualLoftY = 2.2;
  private hasManualTarget = false;
  private readonly manualTargetPos = new THREE.Vector3();

  private goalZ: number;
  private pitch: PitchDimensions = PITCH;
  private readonly forwardSign: number; // +1 for away GK (faces +Z), -1 for home GK (faces -Z)

  // Reusable scratch vectors (zero GC)
  private readonly _simPos = new THREE.Vector3();
  private readonly _simVel = new THREE.Vector3();
  private readonly _simSpin = new THREE.Vector3();
  private readonly _gkAirAcc = new THREE.Vector3();
  private readonly _gkCross = new THREE.Vector3();
  private readonly _closest = new THREE.Vector3();
  private readonly _pushDir = new THREE.Vector3();
  private readonly _throwDir = new THREE.Vector3();

  constructor(side: TeamSide, profile: PlayerProfile, pitch: PitchDimensions = PITCH) {
    this.side = side;
    this.pitch = pitch;
    this.rig = new PlayerRig(profile);
    this.goalZ = side === 'away' ? -pitch.HALF_LENGTH : pitch.HALF_LENGTH;
    this.forwardSign = side === 'away' ? 1 : -1;
    this.reset();
  }

  public setPitch(pitch: PitchDimensions): void {
    this.pitch = pitch;
    this.goalZ = this.side === 'away' ? -pitch.HALF_LENGTH : pitch.HALF_LENGTH;
  }

  public setDifficulty(diff: AIDifficulty): void {
    this.difficulty = diff;
  }

  public reset(): void {
    this.pos.set(0, 0, this.goalZ + this.forwardSign * 1.35);
    this.prevPos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.facingYaw = this.forwardSign > 0 ? 0 : Math.PI;
    this.prevFacingYaw = this.facingYaw;
    this.state = 'GUARD';
    this.saveCooldown = 0;
    this.diveTimer = 0;
    this.recoverTimer = 0;
    this.holdTimer = 0;
    this.throwTimer = 0;
    this.reactionBuffer = 0;
    this.guardTargetX = 0;
    this.manualMoveX = 0;
    this.manualMoveZ = 0;
    this.manualRush = false;
    this.hasManualTarget = false;
    this.rig.joints.root.position.copy(this.pos);
    this.rig.joints.root.rotation.y = this.facingYaw;
  }

  public setManualMove(nx: number, nz: number): void {
    this.manualMoveX = nx;
    this.manualMoveZ = nz;
  }

  public setManualRush(rushing: boolean): void {
    this.manualRush = rushing;
  }

  public triggerManualDistribute(targetPos: THREE.Vector3, isLongKick: boolean): void {
    if (this.state !== 'HOLDING') return;
    this.manualTargetPos.copy(targetPos);
    this.hasManualTarget = true;
    const dist = Math.hypot(targetPos.x - this.pos.x, targetPos.z - this.pos.z);
    if (isLongKick) {
      this.manualPower = THREE.MathUtils.clamp(21.5 + dist * 0.24, 23.0, 33.0);
      this.manualLoftY = THREE.MathUtils.clamp(4.4 + dist * 0.058, 4.6, 7.2);
      this.rig.triggerKick(false);
    } else {
      this.manualPower = THREE.MathUtils.clamp(17.5 + dist * 0.44, 18.0, 29.0);
      this.manualLoftY = THREE.MathUtils.clamp(0.45 + dist * 0.02, 0.5, 1.35);
      this.rig.triggerThrow();
    }
    this.state = 'THROWING';
    this.throwTimer = 0.16;
    this.vel.set(0, 0, 0);
  }

  public triggerManualDive(dirX: number, liftY = 0.45): void {
    if (this.state === 'DIVING' || this.state === 'HOLDING' || this.state === 'THROWING') return;
    const signX = dirX === 0 ? 0 : Math.sign(dirX);
    const magX = THREE.MathUtils.clamp(Math.abs(dirX), 0.35, 1.0);
    const reqVx = signX * (4.1 + magX * 2.4);
    const reqVy = THREE.MathUtils.clamp(0.85 + liftY * 2.6, 0.7, 3.85);
    this.state = 'DIVING';
    this.diveTimer = 0;
    this.reactionBuffer = 0;
    this.vel.set(reqVx, reqVy, 0);
    const dotLocalPlusX = (reqVx || 1) * Math.cos(this.facingYaw);
    const diveLeft = dotLocalPlusX >= 0;
    this.diveAnim = diveLeft ? 'gk_dive_left' : 'gk_dive_right';
    this.rig.triggerDive(diveLeft);
  }

  public snapshotPrev(): void {
    this.prevPos.copy(this.pos);
    this.prevFacingYaw = this.facingYaw;
  }

  public syncVisual(alpha: number, dt: number): void {
    this.rig.joints.root.position.lerpVectors(this.prevPos, this.pos, alpha);
    let diff = this.facingYaw - this.prevFacingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.rig.joints.root.rotation.y = this.prevFacingYaw + diff * alpha;
    this.rig.updateAnimation(dt, Math.hypot(this.vel.x, this.vel.z), this.lastAnimState);
  }

  private getDifficultyTuning() {
    // Balanced FC Mobile shot-stopping: athletic saves on central/mid-range strikes while clinical corners & 1v1s convert cleanly
    const ovrBoost = THREE.MathUtils.clamp(((this.rig.profile.ovr || 90) - 90) * 0.008, 0, 0.28);
    if (this.difficulty === 'amateur') {
      return {
        moveSpeed: 4.8 + ovrBoost * 1.4,
        diveHoriz: 5.9 + ovrBoost * 1.6,
        diveVert: 4.1 + ovrBoost * 0.9,
        reactionDelay: 0.14,
        reachPad: 0.36 + ovrBoost * 0.12,
      };
    }
    if (this.difficulty === 'worldclass') {
      return {
        moveSpeed: 6.8 + ovrBoost * 1.6,
        diveHoriz: 9.2 + ovrBoost * 2.2,
        diveVert: 5.75 + ovrBoost * 1.1,
        reactionDelay: 0.036,
        reachPad: 0.54 + ovrBoost * 0.14,
      };
    }
    return {
      moveSpeed: 6.05 + ovrBoost * 1.5,
      diveHoriz: 8.15 + ovrBoost * 1.9,
      diveVert: 5.15 + ovrBoost * 1.0,
      reactionDelay: 0.065,
      reachPad: 0.47 + ovrBoost * 0.13,
    };
  }

  /**
   * Predicts where a genuine incoming shot will cross the goalkeeper's defensive Z-plane,
   * accounting for gravity AND Magnus spin curve. Ignores controlled dribbles & slow passes.
   */
  private predictShotIntersection(ball: BallSnapshot): {
    incoming: boolean;
    hitX: number;
    hitY: number;
    timeToHit: number;
    ballSpeed: number;
  } {
    if (ball.isControlledByDribbler) {
      return { incoming: false, hitX: 0, hitY: 0, timeToHit: 99, ballSpeed: 0 };
    }

    const vzToward = this.side === 'away' ? -ball.vel.z : ball.vel.z;
    const totalSpeed = ball.vel.length();
    if (vzToward < (ball.shotActive ? 4.6 : 6.2) || (!ball.shotActive && totalSpeed < 9.5)) {
      return { incoming: false, hitX: 0, hitY: 0, timeToHit: 99, ballSpeed: totalSpeed };
    }

    const distToPlane = Math.abs(this.pos.z - ball.pos.z);
    if (distToPlane > 84) {
      return { incoming: false, hitX: 0, hitY: 0, timeToHit: 99, ballSpeed: totalSpeed };
    }

    this._simPos.copy(ball.pos);
    this._simVel.copy(ball.vel);
    this._simSpin.copy(ball.spin);

    const R = PITCH.BALL_RADIUS;
    const step = 0.016;
    const maxTime = 1.75;
    let flightTime = 0;

    for (let t = step; t <= maxTime; t += step) {
      const airborne = this._simPos.y > R + 0.018;
      if (airborne) flightTime += step;

      computeBallAirAccel(this._simVel, this._simSpin, this._gkAirAcc, this._gkCross, flightTime, 0, false);
      this._simPos.addScaledVector(this._simVel, step);
      this._simPos.addScaledVector(this._gkAirAcc, 0.5 * step * step);
      this._simVel.addScaledVector(this._gkAirAcc, step);

      if (airborne) {
        const spinMag = this._simSpin.length();
        this._simSpin.multiplyScalar(Math.max(0, 1 - (0.24 + 0.008 * spinMag) * step));
      }

      if (this._simPos.y < R) {
        this._simPos.y = R;
        if (this._simVel.y < -0.55) {
          const impactSpeed = -this._simVel.y;
          const restitution = THREE.MathUtils.clamp(0.58 - 0.009 * impactSpeed, 0.46, 0.59);
          this._simVel.y = impactSpeed * restitution;

          const vcx = this._simVel.x - R * this._simSpin.z;
          const vcz = this._simVel.z + R * this._simSpin.x;
          let jtx = -0.4 * vcx;
          let jtz = -0.4 * vcz;
          const jtMag = Math.hypot(jtx, jtz);
          const maxJt = 0.48 * (1 + restitution) * impactSpeed;
          if (jtMag > maxJt && jtMag > 1e-6) {
            const scale = maxJt / jtMag;
            jtx *= scale;
            jtz *= scale;
          }
          this._simVel.x += jtx;
          this._simVel.z += jtz;
          this._simSpin.z -= (1.5 / R) * jtx;
          this._simSpin.x += (1.5 / R) * jtz;
          this._simSpin.y *= 0.86;
        } else {
          this._simVel.y = 0;
          const hSpd = Math.hypot(this._simVel.x, this._simVel.z);
          const rollFric = (1.18 + hSpd * 0.21) * step;
          if (hSpd > rollFric) {
            const ratio = (hSpd - rollFric) / hSpd;
            this._simVel.x *= ratio;
            this._simVel.z *= ratio;
          } else {
            this._simVel.set(0, 0, 0);
          }
        }
      }

      const crossed =
        this.side === 'away'
          ? this._simPos.z <= this.pos.z
          : this._simPos.z >= this.pos.z;

      if (crossed) {
        return {
          incoming: true,
          hitX: this._simPos.x,
          hitY: this._simPos.y,
          timeToHit: t,
          ballSpeed: totalSpeed,
        };
      }
    }

    return { incoming: false, hitX: 0, hitY: 0, timeToHit: 99, ballSpeed: totalSpeed };
  }

  public update(
    dt: number,
    ball: BallSnapshot,
    onDistribute: (gkSide: TeamSide, targetDir: THREE.Vector3, power: number, loftY: number) => void,
    distTarget: THREE.Vector3,
  ): void {
    if (this.saveCooldown > 0) this.saveCooldown = Math.max(0, this.saveCooldown - dt);

    const tuning = this.getDifficultyTuning();
    let anim: PlayerAnimState = 'gk_crouch';

    if (this.state === 'HOLDING') {
      this.holdTimer -= dt;
      if (this.side === 'home' && this.manualControl) {
        const moveMag = Math.hypot(this.manualMoveX, this.manualMoveZ);
        if (moveMag > 0.06) {
          const walkSpd = 5.0;
          this.vel.x = THREE.MathUtils.damp(this.vel.x, this.manualMoveX * walkSpd, 18, dt);
          this.vel.z = THREE.MathUtils.damp(this.vel.z, this.manualMoveZ * walkSpd, 18, dt);
          const targetYaw = Math.atan2(this.vel.x, this.vel.z);
          let yd = targetYaw - this.facingYaw;
          while (yd > Math.PI) yd -= Math.PI * 2;
          while (yd < -Math.PI) yd += Math.PI * 2;
          this.facingYaw += yd * Math.min(1, dt * 14);
        } else {
          this.vel.x = THREE.MathUtils.damp(this.vel.x, 0, 18, dt);
          this.vel.z = THREE.MathUtils.damp(this.vel.z, 0, 18, dt);
          // Default face upfield toward attackers
          let yd = Math.PI - this.facingYaw;
          while (yd > Math.PI) yd -= Math.PI * 2;
          while (yd < -Math.PI) yd += Math.PI * 2;
          this.facingYaw += yd * Math.min(1, dt * 10);
        }
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
      } else {
        // Settle cleanly upright for the first 0.24s, then step gently forward inside the box
        const targetTrotZ = this.holdTimer > 0.71 ? 0 : this.forwardSign * 1.05;
        this.vel.x = THREE.MathUtils.damp(this.vel.x, 0, 14, dt);
        this.vel.z = THREE.MathUtils.damp(this.vel.z, targetTrotZ, 8, dt);
        this.pos.z += this.vel.z * dt;
      }
      anim = 'gk_catch';

      // Lock ball tightly 1:1 inside GK's gloved hands with zero lag/clipping
      const fwdX = Math.sin(this.facingYaw);
      const fwdZ = Math.cos(this.facingYaw);
      ball.pos.set(this.pos.x + fwdX * 0.36, 1.12, this.pos.z + fwdZ * 0.36);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);

      if (this.holdTimer <= 0) {
        this.hasManualTarget = false;
        this.manualPower = 18.5;
        this.manualLoftY = 2.8;
        this.state = 'THROWING';
        this.throwTimer = 0.26;
        this.vel.set(0, 0, 0);
        this.rig.triggerThrow();
      }
    } else if (this.state === 'THROWING') {
      this.throwTimer -= dt;
      anim = 'gk_throw';

      const throwDest = this.hasManualTarget ? this.manualTargetPos : distTarget;
      const dir = this._throwDir.subVectors(throwDest, this.pos);
      dir.y = 0;
      if (dir.lengthSq() < 0.01) dir.set(0, 0, this.forwardSign);
      dir.normalize();
      const targetYaw = Math.atan2(dir.x, dir.z);
      let yawDiff = targetYaw - this.facingYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.facingYaw += yawDiff * Math.min(1, dt * 18);

      const rightX = Math.cos(this.facingYaw);
      const rightZ = -Math.sin(this.facingYaw);
      const progress = 1 - Math.max(0, this.throwTimer / 0.26);
      const handX = this.pos.x + rightX * 0.24 + dir.x * (0.2 + progress * 0.28);
      const handY = 1.24 + progress * 0.26;
      const handZ = this.pos.z + rightZ * 0.24 + dir.z * (0.2 + progress * 0.28);
      ball.pos.set(handX, handY, handZ);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);

      if (this.throwTimer <= 0) {
        this.state = 'GUARD';
        this.saveCooldown = 0.5;
        const pwr = this.hasManualTarget ? this.manualPower : 18.2;
        const loft = this.hasManualTarget ? this.manualLoftY : 2.8;
        this.hasManualTarget = false;
        onDistribute(this.side, dir, pwr, loft);
      }
    } else if (this.state === 'DIVING') {
      this.diveTimer += dt;
      this.vel.y -= PITCH.GRAVITY * 0.96 * dt;
      // Preserve athletic horizontal dive carry in mid-air; apply turf slide friction once grounded
      const horizDrag = this.pos.y > 0.02 ? 0.36 : 2.1;
      this.vel.x *= Math.max(0, 1 - horizDrag * dt);
      this.vel.z *= Math.max(0, 1 - 2.2 * dt);

      this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        this.vel.y = 0;
      }

      anim = this.diveAnim;
      if (this.diveTimer >= 0.40 && this.pos.y <= 0.02) {
        this.state = 'RECOVERING';
        this.recoverTimer = 0.085;
        this.vel.set(0, 0, 0);
      }
    } else if (this.state === 'RECOVERING') {
      this.recoverTimer -= dt;
      const scrambleVx = THREE.MathUtils.clamp(
        (this.guardTargetX - this.pos.x) * 5.8,
        -tuning.moveSpeed * 0.85,
        tuning.moveSpeed * 0.85,
      );
      this.vel.x = THREE.MathUtils.damp(this.vel.x, scrambleVx, 18, dt);
      this.vel.z = 0;
      this.pos.x += this.vel.x * dt;
      anim = 'gk_crouch';
      if (this.recoverTimer <= 0) {
        this.state = 'GUARD';
        this.reactionBuffer = 0;
      }
    } else {
      // GUARD state: Disciplined goal-line angle bisector + crisp athletic dive reactions
      const pred = this.predictShotIntersection(ball);
      const distFromGoal = Math.abs(ball.pos.z - this.goalZ);
      const baseDiveWindow = pred.ballSpeed > 20 ? 0.68 : 0.58;
      const diveWindow = distFromGoal > 20 ? Math.max(baseDiveWindow, 0.74) : baseDiveWindow;
      const effectiveDelay =
        distFromGoal < 15
          ? tuning.reactionDelay * 0.45
          : distFromGoal > 24
          ? tuning.reactionDelay * 0.35
          : tuning.reactionDelay;

      const p = this.pitch;
      const is11v11 = p.HALF_LENGTH > 50;

      if (
        !this.manualSaveOnly &&
        pred.incoming &&
        pred.timeToHit < 1.65 &&
        Math.abs(pred.hitX) <= p.GOAL_HALF_WIDTH + 0.55 &&
        pred.hitY <= p.GOAL_HEIGHT + 0.45
      ) {
        this.reactionBuffer += dt;
        const dx = pred.hitX - this.pos.x;
        const insideFrame =
          Math.abs(pred.hitX) <= p.GOAL_HALF_WIDTH + 0.38 &&
          pred.hitY <= p.GOAL_HEIGHT + 0.38;
        const needDive = insideFrame && (Math.abs(dx) > 0.44 || pred.hitY > 1.38);

        if (
          needDive &&
          pred.timeToHit <= diveWindow &&
          this.reactionBuffer >= effectiveDelay
        ) {
          this.state = 'DIVING';
          this.diveTimer = 0;
          this.reactionBuffer = 0;

          const timeAvail = Math.max(0.18, pred.timeToHit);
          const reqVx = THREE.MathUtils.clamp((dx * 1.08) / timeAvail, -tuning.diveHoriz, tuning.diveHoriz);
          const reqVy =
            pred.hitY > 0.92
              ? THREE.MathUtils.clamp((pred.hitY - 0.78) / timeAvail + 2.0, 1.55, tuning.diveVert)
              : THREE.MathUtils.clamp(1.48 + Math.abs(dx) * 0.25, 1.42, 2.55);

          this.vel.set(reqVx, reqVy, 0);
          const dotLocalPlusX = reqVx * Math.cos(this.facingYaw);
          const diveLeft = dotLocalPlusX >= 0;
          this.diveAnim = diveLeft ? 'gk_dive_left' : 'gk_dive_right';
          this.rig.triggerDive(diveLeft);
          anim = this.diveAnim;
        } else {
          // Stay agile on feet and shuffle fast across the 6-yard line to get set before diving
          const clampTargetX = THREE.MathUtils.clamp(
            pred.hitX,
            -(p.GOAL_HALF_WIDTH + 0.15),
            p.GOAL_HALF_WIDTH + 0.15,
          );
          const stepVx = THREE.MathUtils.clamp(
            (clampTargetX - this.pos.x) * 10.5,
            -tuning.moveSpeed * 1.48,
            tuning.moveSpeed * 1.48,
          );
          this.vel.x = THREE.MathUtils.damp(this.vel.x, stepVx, 22, dt);
          this.vel.z = THREE.MathUtils.damp(this.vel.z, 0, 16, dt);
          this.pos.addScaledVector(this.vel, dt);
          anim = Math.abs(this.vel.x) > 0.75 ? 'run' : 'gk_crouch';
        }
      } else {
        this.reactionBuffer = Math.max(0, this.reactionBuffer - dt * 2.5);

        const isManualRush = this.side === 'home' && this.manualControl && this.manualRush;
        const auto1v1Close =
          !this.manualSaveOnly &&
          !ball.shotActive &&
          (is11v11
            ? distFromGoal < 6.8 && Math.abs(ball.pos.x) < 5.0
            : distFromGoal < 9.2 && Math.abs(ball.pos.x) < 7.2);

        let targetX: number;
        let targetZ: number;
        let maxGuardSpd = tuning.moveSpeed;

        if (isManualRush) {
          // Aggressive manual GK Rush toward attacker/ball to smother 1v1 breakaway
          targetX = THREE.MathUtils.clamp(
            ball.pos.x * 0.82,
            -(p.PENALTY_AREA_WIDTH * 0.42),
            p.PENALTY_AREA_WIDTH * 0.42,
          );
          const maxOutZ = this.goalZ + this.forwardSign * (is11v11 ? 10.5 : 11.5);
          const ballTargetZ = ball.pos.z - this.forwardSign * 0.9;
          targetZ =
            this.forwardSign > 0
              ? Math.min(maxOutZ, Math.max(this.goalZ + 1.4, ballTargetZ))
              : Math.max(maxOutZ, Math.min(this.goalZ - 1.4, ballTargetZ));
          maxGuardSpd = tuning.moveSpeed * 1.38;
        } else if (is11v11) {
          // 11v11 Full-Pitch GK Discipline: anchor near the goal line so saves and dives cover both corners
          const rushStepOut = auto1v1Close
            ? THREE.MathUtils.clamp((6.8 - distFromGoal) * 0.16, 0, 0.85)
            : 0;
          const depthOut = THREE.MathUtils.clamp(
            1.02 - distFromGoal * 0.008 + rushStepOut,
            0.55,
            1.95,
          );
          targetZ = this.goalZ + this.forwardSign * depthOut;

          const bisectorX = THREE.MathUtils.clamp(
            (ball.pos.x / Math.max(6.2, distFromGoal)) * (auto1v1Close ? 1.45 : 1.15),
            -1.35,
            1.35,
          );
          const desiredGuardX = THREE.MathUtils.clamp(
            bisectorX + ball.pos.x * 0.10,
            -(p.GOAL_HALF_WIDTH - 1.25),
            p.GOAL_HALF_WIDTH - 1.25,
          );
          this.guardTargetX = THREE.MathUtils.damp(this.guardTargetX, desiredGuardX, 7.2, dt);
          targetX = this.guardTargetX;
        } else {
          const rushStepOut = auto1v1Close
            ? THREE.MathUtils.clamp((9.2 - distFromGoal) * 0.16, 0, 1.15)
            : 0;
          const depthOut = THREE.MathUtils.clamp(
            1.28 - distFromGoal * 0.015 + rushStepOut,
            0.65,
            2.35,
          );
          targetZ = this.goalZ + this.forwardSign * depthOut;

          // True angle bisector narrowing near post while keeping goal line protected
          const bisectorX = THREE.MathUtils.clamp(
            (ball.pos.x / Math.max(5.5, distFromGoal)) * (auto1v1Close ? 1.75 : 1.35),
            -1.55,
            1.55,
          );
          const desiredGuardX = THREE.MathUtils.clamp(
            bisectorX + ball.pos.x * 0.11,
            -(p.GOAL_HALF_WIDTH - 1.30),
            p.GOAL_HALF_WIDTH - 1.30,
          );
          this.guardTargetX = THREE.MathUtils.damp(this.guardTargetX, desiredGuardX, 6.8, dt);
          targetX = this.guardTargetX;
        }

        const dx = targetX - this.pos.x;
        const dz = targetZ - this.pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.05) {
          const speed = Math.min(maxGuardSpd, dist * 5.2);
          this.vel.x = THREE.MathUtils.damp(this.vel.x, (dx / dist) * speed, 13, dt);
          this.vel.z = THREE.MathUtils.damp(this.vel.z, (dz / dist) * speed, 13, dt);
          this.pos.addScaledVector(this.vel, dt);
        } else {
          this.vel.x = THREE.MathUtils.damp(this.vel.x, 0, 16, dt);
          this.vel.z = THREE.MathUtils.damp(this.vel.z, 0, 16, dt);
        }

        const horizSpd = Math.hypot(this.vel.x, this.vel.z);
        anim = horizSpd > 0.45 ? 'run' : 'gk_crouch';
      }
    }

    // Containment: allow user-controlled GK inside the full penalty box when holding ball or rushing; otherwise tight goal-line guard box
    const p = this.pitch;
    const is11v11Clamp = p.HALF_LENGTH > 50;
    if (this.side === 'home' && this.manualControl && (this.state === 'HOLDING' || this.state === 'THROWING' || this.manualRush)) {
      const boxHalfW = p.PENALTY_AREA_WIDTH * 0.46;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -boxHalfW, boxHalfW);
      this.pos.z = THREE.MathUtils.clamp(
        this.pos.z,
        p.HALF_LENGTH - p.PENALTY_AREA_DEPTH + 0.6,
        p.HALF_LENGTH - 0.45,
      );
    } else {
      const maxGuardDepth = is11v11Clamp ? 2.15 : 2.75;
      this.pos.x = THREE.MathUtils.clamp(
        this.pos.x,
        -(p.GOAL_HALF_WIDTH + 0.45),
        p.GOAL_HALF_WIDTH + 0.45,
      );
      if (this.side === 'away') {
        this.pos.z = THREE.MathUtils.clamp(this.pos.z, -p.HALF_LENGTH + 0.4, -p.HALF_LENGTH + maxGuardDepth);
      } else {
        this.pos.z = THREE.MathUtils.clamp(this.pos.z, p.HALF_LENGTH - maxGuardDepth, p.HALF_LENGTH - 0.4);
      }
    }

    if (this.state !== 'THROWING' && !(this.side === 'home' && this.manualControl && this.state === 'HOLDING')) {
      // Face toward the ball when guarding, but clamp yaw gently toward pitch center so back stays to goal
      const targetYaw = Math.atan2(ball.pos.x - this.pos.x, ball.pos.z - this.pos.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 10);
    }

    this.lastAnimState = anim;
    this.rig.joints.root.position.copy(this.pos);
    this.rig.joints.root.rotation.y = this.facingYaw;
  }

  /**
   * Swept capsule collision run at 120 Hz inside PhysicsEngine.
   * Immediately locks caught ball into gloved hands with zero pop/glitch.
   */
  public resolveBallCollision(ball: BallSnapshot): 'caught' | 'parried' | 'none' {
    if (this.saveCooldown > 0 || this.state === 'HOLDING' || this.state === 'THROWING') return 'none';

    const tuning = this.getDifficultyTuning();
    const isDiving = this.state === 'DIVING';

    const diveSign = Math.sign(this.vel.x || 1);
    const segA = this._simPos.set(
      this.pos.x - (isDiving ? diveSign * 0.22 : 0),
      this.pos.y + (isDiving ? 0.36 : 0.24),
      this.pos.z,
    );
    const segB = this._simVel.set(
      this.pos.x + (isDiving ? diveSign * 1.42 : 0),
      this.pos.y + (isDiving ? 1.44 : 2.08),
      this.pos.z,
    );

    const abX = segB.x - segA.x;
    const abY = segB.y - segA.y;
    const abZ = segB.z - segA.z;
    const abLenSq = abX * abX + abY * abY + abZ * abZ;
    let t = 0;
    if (abLenSq > 1e-5) {
      t =
        ((ball.pos.x - segA.x) * abX + (ball.pos.y - segA.y) * abY + (ball.pos.z - segA.z) * abZ) /
        abLenSq;
      t = THREE.MathUtils.clamp(t, 0, 1);
    }
    this._closest.set(segA.x + abX * t, segA.y + abY * t, segA.z + abZ * t);

    const dist = this._closest.distanceTo(ball.pos);
    const hitRadius =
      PITCH.BALL_RADIUS + (isDiving ? tuning.reachPad * 1.15 : tuning.reachPad * 0.85);

    if (dist > hitRadius) return 'none';

    const incomingSpeed = ball.vel.length();
    const movingTowardGoal =
      this.side === 'away' ? ball.vel.z < -0.6 : ball.vel.z > 0.6;

    if (!movingTowardGoal && incomingSpeed > 5.0) return 'none';

    // Immediate crisp ball-hold in gloved hands on clean catch (also allows rushing GK to scoop loose balls)
    if ((incomingSpeed < 14.8 && !isDiving) || incomingSpeed < 9.5) {
      this.state = 'HOLDING';
      this.holdTimer = this.side === 'home' && this.manualControl ? 6.5 : 0.95;
      this.manualRush = false;
      this.hasManualTarget = false;
      this.vel.set(0, 0, 0);
      this.rig.triggerCatch();
      ball.pos.set(
        this.pos.x + Math.sin(this.facingYaw) * 0.36,
        1.12,
        this.pos.z + Math.cos(this.facingYaw) * 0.36,
      );
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);
      return 'caught';
    }

    // Contact hand parry: push ball firmly wide toward the flanks/corners away from rebound danger zone
    if (!isDiving) {
      this.rig.triggerHandParry();
    }
    this.saveCooldown = 0.24;
    const awayZ = this.forwardSign;
    const sideSign =
      Math.abs(ball.pos.x - this.pos.x) > 0.10
        ? Math.sign(ball.pos.x - this.pos.x)
        : ball.pos.x >= 0
        ? 1
        : -1;
    const deflectX = sideSign * THREE.MathUtils.clamp(incomingSpeed * 0.30, 4.2, 8.2);
    const parryForwardZ = THREE.MathUtils.clamp(incomingSpeed * 0.14, 1.4, 4.2);
    const parryVy = THREE.MathUtils.clamp(1.6 + Math.abs(ball.vel.y) * 0.28, 1.6, 3.2);

    ball.vel.set(deflectX, parryVy, awayZ * parryForwardZ);
    ball.spin.multiplyScalar(0.18);

    this._pushDir.subVectors(ball.pos, this._closest);
    if (this._pushDir.lengthSq() < 1e-4) this._pushDir.set(sideSign * 0.45, 0.25, awayZ);
    this._pushDir.normalize();
    ball.pos.copy(this._closest).addScaledVector(this._pushDir, PITCH.BALL_RADIUS + 0.18);
    if (!isDiving && ball.pos.y < 0.72) {
      ball.pos.y = 0.78;
    }

    return 'parried';
  }
}
