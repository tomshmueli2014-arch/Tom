import * as THREE from 'three';
import { PITCH } from '../src/game/types.ts';
import type { AIDifficulty } from '../src/game/types.ts';
import { computeBallAirAccel } from '../src/game/BallAerodynamics.ts';
import type {
  FriendRoomSnapshot,
  FriendSide,
  MpActionType,
  MpActorState,
  MpInputPacket,
  MpMatchEvent,
  MpMatchSnapshot,
} from '../src/game/multiplayerTypes.ts';

interface SimPlayer {
  slot: number; // 0..2 home, 3..5 away
  team: FriendSide;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  stamina: number;
  laneX: number;
  kickCooldown: number;
  tackleTimer: number;
  tackleCooldown: number;
  tackleDirX: number;
  tackleDirZ: number;
  anim: string;
  pace: number;
  shooting: number;
  dribbling: number;
  curve: number;
  physical: number;
}

type GKState = 'GUARD' | 'DIVING' | 'RECOVERING' | 'HOLDING' | 'THROWING';

interface SimGK {
  side: FriendSide;
  slot: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  state: GKState;
  saveCooldown: number;
  diveTimer: number;
  recoverTimer: number;
  holdTimer: number;
  throwTimer: number;
  reactionBuffer: number;
  guardTargetX: number;
  diveAnim: 'gk_dive_left' | 'gk_dive_right';
  goalZ: number;
  forwardSign: number;
  anim: string;
}

interface TeamControlState {
  activeSlot: number;
  input: MpInputPacket;
  chargingKind: 'none' | 'normal' | 'finesse';
  chargeLevel: number;
  bufferedAction: 'none' | 'pass' | 'through' | 'shoot' | 'finesse' | 'skill';
  bufferedActionTimer: number;
  bufferedShotPower: number;
}

export class FriendMatchSim {
  public readonly roomCode: string;
  public readonly totalDurationSeconds: number;
  public readonly difficulty: AIDifficulty;
  public clockSeconds: number;
  public isGoldenGoal = false;
  public fullTime = false;
  public homeScore = 0;
  public awayScore = 0;

  private seq = 0;
  private elapsed = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 240;

  private readonly players: SimPlayer[] = [];
  private readonly gks: SimGK[] = [];
  private readonly controls: Record<FriendSide, TeamControlState>;

  private readonly ballPos = new THREE.Vector3(0, PITCH.BALL_RADIUS, 0);
  private readonly ballVel = new THREE.Vector3(0, 0, 0);
  private readonly ballSpin = new THREE.Vector3(0, 0, 0);
  private readonly ballQuat = new THREE.Quaternion();
  private lastTouchTeam: FriendSide = 'home';
  private lastTouchSlot = 0;
  private lastKickSpeedKmh = 0;
  private lastShotCurveDeg = 0;
  private shotActive = false;
  private flightElapsed = 0;
  private knuckleSeed = 0;
  private goalCooldown = 0;
  private outCooldown = 0;

  private pendingRainbowSlot: number | null = null;
  private pendingRainbowTimer = 0;
  private incomingPassSlot: number | null = null;
  private incomingPassTimer = 0;
  private incomingPassIsThrough = false;

  private goalCelebrationTimer = 0;
  private celebrationScorerSlot: number | null = null;
  private goalReplayPauseTimer = 0;
  private replayDoneHome = false;
  private replayDoneAway = false;

  private setPiece: {
    kind: 'throw_in' | 'corner' | 'goal_kick';
    team: FriendSide;
    spotX: number;
    spotZ: number;
    takerSlot: number;
    timer: number;
  } | null = null;

  private stats = {
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeSaves: 0,
    awaySaves: 0,
    homePasses: 0,
    awayPasses: 0,
    homePossessionFrames: 1,
    awayPossessionFrames: 1,
    topShotKmh: 0,
    lastShotKmh: 0,
    lastShotCurveDeg: 0,
  };

  private readonly eventQueue: MpMatchEvent[] = [];

  // Reusable math scratch (zero GC in 240Hz RK4 loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();
  private readonly _v4 = new THREE.Vector3();
  private readonly _rkV1 = new THREE.Vector3();
  private readonly _rkV2 = new THREE.Vector3();
  private readonly _rkV3 = new THREE.Vector3();
  private readonly _rkV4 = new THREE.Vector3();
  private readonly _k1v = new THREE.Vector3();
  private readonly _k2v = new THREE.Vector3();
  private readonly _k3v = new THREE.Vector3();
  private readonly _k4v = new THREE.Vector3();
  private readonly _cross = new THREE.Vector3();
  private readonly _prevSubPos = new THREE.Vector3();
  private readonly _segClose = new THREE.Vector3();
  private readonly _ballClose = new THREE.Vector3();
  private readonly _push = new THREE.Vector3();
  private readonly _spin = new THREE.Vector3();
  private readonly _axis = new THREE.Vector3();
  private readonly _dq = new THREE.Quaternion();
  private readonly _simPos = new THREE.Vector3();
  private readonly _simVel = new THREE.Vector3();
  private readonly _simSpin = new THREE.Vector3();
  private readonly _gkAirAcc = new THREE.Vector3();

  constructor(room: FriendRoomSnapshot) {
    this.roomCode = room.code;
    this.totalDurationSeconds = room.matchDurationSec || 180;
    this.clockSeconds = this.totalDurationSeconds;
    this.difficulty = room.difficulty || 'pro';

    const homeOvr = room.home.squad.ovr || 92;
    const awayOvr = room.away?.squad.ovr || 91;

    const lanes = [-12.5, 0, 12.5];
    for (let i = 0; i < 3; i++) {
      const base = Math.max(75, Math.min(97, homeOvr));
      this.players.push({
        slot: i,
        team: 'home',
        pos: new THREE.Vector3(lanes[i], 0, 10),
        vel: new THREE.Vector3(),
        yaw: Math.PI,
        stamina: 100,
        laneX: lanes[i],
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleDirX: 0,
        tackleDirZ: -1,
        anim: 'idle',
        pace: base,
        shooting: base,
        dribbling: base,
        curve: base - 2,
        physical: base - 3,
      });
    }
    for (let i = 0; i < 3; i++) {
      const base = Math.max(75, Math.min(97, awayOvr));
      this.players.push({
        slot: 3 + i,
        team: 'away',
        pos: new THREE.Vector3(lanes[i], 0, -10),
        vel: new THREE.Vector3(),
        yaw: 0,
        stamina: 100,
        laneX: lanes[i],
        kickCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleDirX: 0,
        tackleDirZ: 1,
        anim: 'idle',
        pace: base,
        shooting: base,
        dribbling: base,
        curve: base - 2,
        physical: base - 3,
      });
    }

    this.gks.push(this.createGK('home', 6));
    this.gks.push(this.createGK('away', 7));

    this.controls = {
      home: {
        activeSlot: 1,
        input: { moveX: 0, moveZ: 0, sprint: false, aimX: 0 },
        chargingKind: 'none',
        chargeLevel: 0,
        bufferedAction: 'none',
        bufferedActionTimer: 0,
        bufferedShotPower: 0.45,
      },
      away: {
        activeSlot: 4,
        input: { moveX: 0, moveZ: 0, sprint: false, aimX: 0 },
        chargingKind: 'none',
        chargeLevel: 0,
        bufferedAction: 'none',
        bufferedActionTimer: 0,
        bufferedShotPower: 0.45,
      },
    };

    this.resetKickoffFormation();
    this.eventQueue.push({ type: 'kickoff' });
  }

  private createGK(side: FriendSide, slot: number): SimGK {
    const goalZ = side === 'away' ? -PITCH.HALF_LENGTH : PITCH.HALF_LENGTH;
    const forwardSign = side === 'away' ? 1 : -1;
    return {
      side,
      slot,
      pos: new THREE.Vector3(0, 0, goalZ + forwardSign * 1.35),
      vel: new THREE.Vector3(),
      yaw: forwardSign > 0 ? 0 : Math.PI,
      state: 'GUARD',
      saveCooldown: 0,
      diveTimer: 0,
      recoverTimer: 0,
      holdTimer: 0,
      throwTimer: 0,
      reactionBuffer: 0,
      guardTargetX: 0,
      diveAnim: 'gk_dive_left',
      goalZ,
      forwardSign,
      anim: 'gk_crouch',
    };
  }

  public drainEvents(): MpMatchEvent[] {
    if (this.eventQueue.length === 0) return [];
    return this.eventQueue.splice(0, this.eventQueue.length);
  }

  public setPlayerInput(side: FriendSide, input: MpInputPacket): void {
    const ctrl = this.controls[side];
    const mx = Math.max(-1, Math.min(1, Number(input.moveX) || 0));
    const mz = Math.max(-1, Math.min(1, Number(input.moveZ) || 0));
    const len = Math.hypot(mx, mz);
    ctrl.input.moveX = len > 1 ? mx / len : mx;
    ctrl.input.moveZ = len > 1 ? mz / len : mz;
    ctrl.input.sprint = Boolean(input.sprint);
    ctrl.input.aimX = Math.max(-1, Math.min(1, Number(input.aimX) || 0));
  }

  public markReplayDone(side: FriendSide): void {
    if (this.goalReplayPauseTimer <= 0) return;
    if (side === 'home') this.replayDoneHome = true;
    else this.replayDoneAway = true;

    if (this.replayDoneHome && this.replayDoneAway && this.goalCelebrationTimer <= 0) {
      this.finishGoalCycle();
    }
  }

  public handleAction(side: FriendSide, action: MpActionType, power?: number): void {
    if (this.fullTime) return;
    if (this.goalCelebrationTimer > 0 || this.goalReplayPauseTimer > 0) return;

    const ctrl = this.controls[side];

    if (this.setPiece) {
      if (this.setPiece.team === side) {
        if (action === 'shoot_start' || action === 'finesse_start') {
          this.executeSetPieceRestart('whip');
        } else if (action === 'pass') {
          this.executeSetPieceRestart('pass');
        } else if (action === 'through') {
          this.executeSetPieceRestart('through');
        }
      }
      return;
    }

    if (action === 'switch') {
      this.switchActiveSlot(side);
      return;
    }

    const active = this.players[ctrl.activeSlot];
    if (!active) return;

    const dist = active.pos.distanceTo(this.ballPos);
    const oppHasBall = this.isOpponentControllingBall(side, active);
    const nearBall = dist < 2.45 && active.kickCooldown <= 0 && !oppHasBall;
    const contested = this.isOpponentContestingBall(side);

    if (action === 'shoot_start') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackle(active);
      } else if (nearBall && ctrl.chargingKind === 'none') {
        ctrl.chargingKind = 'normal';
        ctrl.chargeLevel = 0.38;
      } else if (dist < 4.0 && (!contested || dist < 2.85)) {
        ctrl.bufferedAction = 'shoot';
        ctrl.bufferedShotPower = 0.48;
        ctrl.bufferedActionTimer = 0.18;
      } else if (!nearBall && active.tackleTimer <= 0) {
        this.triggerTackle(active);
      }
    } else if (action === 'shoot_release') {
      if (ctrl.chargingKind === 'normal') {
        if (typeof power === 'number' && Number.isFinite(power)) {
          ctrl.chargeLevel = Math.max(ctrl.chargeLevel, Math.min(1, Math.max(0.28, power)));
        }
        this.releaseShot(active, side, false);
      }
    } else if (action === 'finesse_start') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackle(active);
      } else if (nearBall && ctrl.chargingKind === 'none') {
        ctrl.chargingKind = 'finesse';
        ctrl.chargeLevel = 0.38;
      } else if (dist < 4.0) {
        ctrl.bufferedAction = 'finesse';
        ctrl.bufferedShotPower = 0.50;
        ctrl.bufferedActionTimer = 0.18;
      }
    } else if (action === 'finesse_release') {
      if (ctrl.chargingKind === 'finesse') {
        if (typeof power === 'number' && Number.isFinite(power)) {
          ctrl.chargeLevel = Math.max(ctrl.chargeLevel, Math.min(1, Math.max(0.28, power)));
        }
        this.releaseShot(active, side, true);
      }
    } else if (action === 'pass') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackle(active);
      } else if (nearBall) {
        this.executePass(active, side, false);
      } else if (dist < 4.0 && (!contested || dist < 2.85)) {
        ctrl.bufferedAction = 'pass';
        ctrl.bufferedActionTimer = 0.18;
      } else if (active.tackleTimer <= 0) {
        this.triggerTackle(active);
      }
    } else if (action === 'through') {
      if (oppHasBall) {
        if (active.tackleTimer <= 0) this.triggerTackle(active);
      } else if (nearBall) {
        this.executePass(active, side, true);
      } else if (dist < 4.0) {
        ctrl.bufferedAction = 'through';
        ctrl.bufferedActionTimer = 0.18;
      }
    } else if (action === 'skill') {
      if (nearBall) {
        this.executeRainbowFlick(active, side);
      } else if (!oppHasBall && dist < 3.8) {
        ctrl.bufferedAction = 'skill';
        ctrl.bufferedActionTimer = 0.18;
      }
    } else if (action === 'tackle') {
      if (active.tackleTimer <= 0) {
        this.triggerTackle(active);
      }
    }
  }

  public step(dt: number): void {
    if (this.fullTime) return;
    this.elapsed += dt;

    // Handle post-goal celebration + replay wait
    if (this.goalCelebrationTimer > 0) {
      this.goalCelebrationTimer = Math.max(0, this.goalCelebrationTimer - dt);
      this.stepPhysics(dt);
      if (this.goalCelebrationTimer <= 0 && this.replayDoneHome && this.replayDoneAway) {
        this.finishGoalCycle();
      }
      return;
    }

    if (this.goalReplayPauseTimer > 0) {
      this.goalReplayPauseTimer = Math.max(0, this.goalReplayPauseTimer - dt);
      if (this.goalReplayPauseTimer <= 0 || (this.replayDoneHome && this.replayDoneAway)) {
        this.finishGoalCycle();
      }
      return;
    }

    // Charge shot meters
    for (const side of ['home', 'away'] as const) {
      const ctrl = this.controls[side];
      if (ctrl.chargingKind !== 'none') {
        ctrl.chargeLevel = Math.min(1, ctrl.chargeLevel + dt * 2.1);
        if (ctrl.chargeLevel >= 1) {
          this.releaseShot(this.players[ctrl.activeSlot], side, ctrl.chargingKind === 'finesse');
        }
      }
    }

    // Match Clock
    if (!this.isGoldenGoal && !this.setPiece) {
      this.clockSeconds = Math.max(0, this.clockSeconds - dt);
      if (this.clockSeconds <= 0) {
        if (this.homeScore === this.awayScore) {
          this.isGoldenGoal = true;
          this.eventQueue.push({ type: 'golden_goal' });
          this.eventQueue.push({ type: 'transient', text: 'GOLDEN GOAL OVERTIME' });
        } else {
          this.triggerFullTime();
          return;
        }
      }
    }

    if (this.setPiece) {
      this.setPiece.timer -= dt;
      if (this.setPiece.timer <= 0) {
        this.executeSetPieceRestart('pass');
      }
      return;
    }

    if (this.incomingPassTimer > 0) {
      this.incomingPassTimer = Math.max(0, this.incomingPassTimer - dt);
      if (this.incomingPassTimer <= 0) {
        this.incomingPassSlot = null;
        this.incomingPassIsThrough = false;
      } else if (
        this.incomingPassSlot !== null &&
        !this.incomingPassIsThrough &&
        !this.shotActive &&
        this.ballPos.y < 0.75
      ) {
        const recv = this.players[this.incomingPassSlot];
        if (recv && recv.team === this.lastTouchTeam) {
          const bSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
          const toRx = recv.pos.x - this.ballPos.x;
          const toRz = recv.pos.z - this.ballPos.z;
          const distR = Math.hypot(toRx, toRz);
          if (bSpd > 2.2 && distR > 0.75 && distR < 42) {
            const desiredVx = (toRx / distR) * bSpd;
            const desiredVz = (toRz / distR) * bSpd;
            const steer = Math.min(1, dt * 11.5);
            this.ballVel.x = THREE.MathUtils.lerp(this.ballVel.x, desiredVx, steer);
            this.ballVel.z = THREE.MathUtils.lerp(this.ballVel.z, desiredVz, steer);
          }
        }
      }
    }

    this.updatePlayers(dt);
    this.updatePendingRainbowFlick(dt);
    this.updateGoalkeepers(dt);
    this.stepPhysics(dt);
  }

  private finishGoalCycle(): void {
    this.goalCelebrationTimer = 0;
    this.goalReplayPauseTimer = 0;
    this.celebrationScorerSlot = null;
    this.replayDoneHome = false;
    this.replayDoneAway = false;
    if (this.isGoldenGoal && this.homeScore !== this.awayScore) {
      this.triggerFullTime();
    } else {
      this.resetKickoffFormation();
      this.eventQueue.push({ type: 'kickoff' });
    }
  }

  private triggerFullTime(): void {
    this.fullTime = true;
    this.controls.home.chargingKind = 'none';
    this.controls.away.chargingKind = 'none';
    this.eventQueue.push({
      type: 'fulltime',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
    });
  }

  private resetKickoffFormation(): void {
    this.ballPos.set(0, PITCH.BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.shotActive = false;
    this.goalCooldown = 0;
    this.outCooldown = 0;
    this.setPiece = null;
    this.pendingRainbowSlot = null;
    this.pendingRainbowTimer = 0;
    this.incomingPassSlot = null;
    this.incomingPassTimer = 0;
    this.incomingPassIsThrough = false;

    const homeSpots: [number, number][] = [
      [-11.5, 8.0],
      [0, 1.8],
      [11.5, 8.0],
    ];
    const awaySpots: [number, number][] = [
      [-11.5, -8.0],
      [0, -1.8],
      [11.5, -8.0],
    ];

    for (let i = 0; i < 3; i++) {
      const hp = this.players[i];
      hp.pos.set(homeSpots[i][0], 0, homeSpots[i][1]);
      hp.vel.set(0, 0, 0);
      hp.yaw = Math.PI;
      hp.kickCooldown = 0;
      hp.tackleTimer = 0;
      hp.tackleCooldown = 0;
      hp.anim = 'idle';

      const ap = this.players[3 + i];
      ap.pos.set(awaySpots[i][0], 0, awaySpots[i][1]);
      ap.vel.set(0, 0, 0);
      ap.yaw = 0;
      ap.kickCooldown = 0;
      ap.tackleTimer = 0;
      ap.tackleCooldown = 0;
      ap.anim = 'idle';
    }

    this.controls.home.activeSlot = 1;
    this.controls.away.activeSlot = 4;

    for (const gk of this.gks) {
      gk.pos.set(0, 0, gk.goalZ + gk.forwardSign * 1.35);
      gk.vel.set(0, 0, 0);
      gk.yaw = gk.forwardSign > 0 ? 0 : Math.PI;
      gk.state = 'GUARD';
      gk.saveCooldown = 0;
      gk.diveTimer = 0;
      gk.recoverTimer = 0;
      gk.holdTimer = 0;
      gk.throwTimer = 0;
      gk.reactionBuffer = 0;
      gk.guardTargetX = 0;
      gk.anim = 'gk_crouch';
    }
  }

  private switchActiveSlot(side: FriendSide): void {
    const start = side === 'home' ? 0 : 3;
    const ctrl = this.controls[side];
    let bestSlot = ctrl.activeSlot;
    let bestDist = Infinity;
    for (let i = 0; i < 3; i++) {
      const slot = start + i;
      if (slot === ctrl.activeSlot) continue;
      const d = this.players[slot].pos.distanceToSquared(this.ballPos);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = slot;
      }
    }
    ctrl.activeSlot = bestSlot;
    ctrl.chargingKind = 'none';
    ctrl.chargeLevel = 0;
  }

  private isOpponentControllingBall(side: FriendSide, active: SimPlayer): boolean {
    if (this.ballPos.y > 1.35) return false;
    const activeDist = active.pos.distanceTo(this.ballPos);
    if (this.incomingPassSlot === active.slot && activeDist < 1.05) return false;
    const opp: FriendSide = side === 'home' ? 'away' : 'home';
    const start = opp === 'home' ? 0 : 3;
    for (let i = 0; i < 3; i++) {
      const oppDist = this.players[start + i].pos.distanceTo(this.ballPos);
      if (oppDist < 1.48 && (this.lastTouchTeam === opp || oppDist < activeDist + 0.14)) {
        return true;
      }
    }
    return false;
  }

  private isOpponentContestingBall(side: FriendSide): boolean {
    const opp: FriendSide = side === 'home' ? 'away' : 'home';
    if (this.lastTouchTeam === opp) return true;
    const start = opp === 'home' ? 0 : 3;
    for (let i = 0; i < 3; i++) {
      if (this.players[start + i].pos.distanceToSquared(this.ballPos) < 5.3) return true;
    }
    return false;
  }

  private triggerTackle(fp: SimPlayer): void {
    if (fp.tackleTimer > 0 || fp.tackleCooldown > 0) return;
    let dirX = Math.sin(fp.yaw);
    let dirZ = Math.cos(fp.yaw);
    const predBallX = this.ballPos.x + this.ballVel.x * 0.07;
    const predBallZ = this.ballPos.z + this.ballVel.z * 0.07;
    const toBallX = predBallX - fp.pos.x;
    const toBallZ = predBallZ - fp.pos.z;
    const ballDist = Math.hypot(toBallX, toBallZ);
    if (ballDist > 0.14 && ballDist < 5.2) {
      dirX = toBallX / ballDist;
      dirZ = toBallZ / ballDist;
      fp.yaw = Math.atan2(dirX, dirZ);
    }
    fp.tackleDirX = dirX;
    fp.tackleDirZ = dirZ;
    fp.tackleTimer = 0.32;
    fp.tackleCooldown = 0.44;
    fp.anim = 'tackle';
    this.eventQueue.push({ type: 'tackle', slot: fp.slot });
  }

  private executeRainbowFlick(fp: SimPlayer, side: FriendSide): void {
    const inp = this.controls[side].input;
    let fwdX = Math.sin(fp.yaw);
    let fwdZ = Math.cos(fp.yaw);
    if (Math.hypot(inp.moveX, inp.moveZ) > 0.12) {
      const len = Math.hypot(inp.moveX, inp.moveZ);
      fwdX = inp.moveX / len;
      fwdZ = inp.moveZ / len;
      fp.yaw = Math.atan2(fwdX, fwdZ);
    }

    const curSpeed = Math.hypot(fp.vel.x, fp.vel.z);
    const burstSpeed = THREE.MathUtils.clamp(curSpeed + 1.0, 4.8, 8.2);
    fp.vel.set(fwdX * burstSpeed, 0, fwdZ * burstSpeed);

    this.ballPos.set(
      THREE.MathUtils.lerp(this.ballPos.x, fp.pos.x - fwdX * 0.14, 0.72),
      PITCH.BALL_RADIUS + 0.08,
      THREE.MathUtils.lerp(this.ballPos.z, fp.pos.z - fwdZ * 0.14, 0.72),
    );
    this.ballVel.set(fp.vel.x, 1.4, fp.vel.z);
    this.lastTouchSlot = fp.slot;
    this.lastTouchTeam = fp.team;
    this.shotActive = false;

    this.pendingRainbowSlot = fp.slot;
    this.pendingRainbowTimer = 0.11;
    fp.kickCooldown = 0.5;
    this.eventQueue.push({ type: 'skill', slot: fp.slot });
  }

  private updatePendingRainbowFlick(dt: number): void {
    if (this.pendingRainbowSlot === null) return;
    const fp = this.players[this.pendingRainbowSlot];
    if (!fp) {
      this.pendingRainbowSlot = null;
      this.pendingRainbowTimer = 0;
      return;
    }

    const fwdX = Math.sin(fp.yaw);
    const fwdZ = Math.cos(fp.yaw);
    this.pendingRainbowTimer -= dt;

    if (this.pendingRainbowTimer > 0) {
      const t = 1 - this.pendingRainbowTimer / 0.11;
      this.ballPos.set(
        fp.pos.x - fwdX * (0.14 - t * 0.08),
        PITCH.BALL_RADIUS + 0.08 + t * 0.18,
        fp.pos.z - fwdZ * (0.14 - t * 0.08),
      );
      this.ballVel.set(fp.vel.x, 1.8, fp.vel.z);
      return;
    }

    this.pendingRainbowSlot = null;
    this.pendingRainbowTimer = 0;

    const curSpeed = Math.hypot(fp.vel.x, fp.vel.z);
    const horizSpeed = THREE.MathUtils.clamp(curSpeed * 0.85 + 2.85, 4.4, 6.8);
    const vel = this._v1.set(fwdX * horizSpeed, 6.75, fwdZ * horizSpeed);
    this._spin.set(fwdZ * 8.5, 0, -fwdX * 8.5);

    this.kickBall(vel, this._spin, fp.slot, fp.team, false);
    this.eventQueue.push({ type: 'kick', slot: fp.slot, power: 0.35, kind: 'pass' });
  }

  private releaseShot(fp: SimPlayer, side: FriendSide, finesse: boolean): void {
    const ctrl = this.controls[side];
    const power = THREE.MathUtils.clamp(ctrl.chargeLevel, 0.28, 1.0);
    ctrl.chargingKind = 'none';
    ctrl.chargeLevel = 0;

    if (fp.pos.distanceTo(this.ballPos) > 2.95 || this.ballPos.y > 1.85) return;

    const shootFactor = fp.shooting / 95;
    const curveFactor = fp.curve / 95;
    const targetGoalZ = side === 'home' ? -PITCH.HALF_LENGTH : PITCH.HALF_LENGTH;

    const inp = ctrl.input;
    const maxSteer = PITCH.GOAL_HALF_WIDTH * 0.90;
    const autoCorner = PITCH.GOAL_HALF_WIDTH * 0.44;
    const hasAim = Math.abs(inp.moveX) > 0.08 || Math.abs(inp.aimX) > 0.08;
    const steerX =
      Math.abs(inp.moveX) > 0.08
        ? inp.moveX * maxSteer
        : Math.abs(inp.aimX) > 0.08
        ? inp.aimX * maxSteer
        : fp.pos.x >= 0
        ? -autoCorner
        : autoCorner;

    const shotDist2D = Math.hypot(steerX - this.ballPos.x, targetGoalZ - this.ballPos.z);
    const longRange = THREE.MathUtils.clamp((shotDist2D - 22) / 30, 0, 1);

    const farPostSign = fp.pos.x >= 0 ? -1 : 1;
    const goalTargetX = THREE.MathUtils.clamp(
      (steerX + (finesse && !hasAim ? farPostSign * 0.68 : 0)) * (1 - longRange * 0.28),
      -PITCH.GOAL_HALF_WIDTH + 0.30,
      PITCH.GOAL_HALF_WIDTH - 0.30,
    );
    const goalTargetY = THREE.MathUtils.clamp(
      0.42 + power * 1.92,
      0.32,
      PITCH.GOAL_HEIGHT - 0.28,
    );

    const target = this._v1.set(goalTargetX, goalTargetY, targetGoalZ);
    const dir = target.sub(this.ballPos);
    const dist = Math.max(3.2, dir.length());
    dir.normalize();

    const kickYaw = Math.atan2(dir.x, dir.z);
    fp.yaw = this.dampAngle(fp.yaw, kickYaw, 32, 0.05);
    fp.vel.multiplyScalar(0.86);
    this.ballPos.set(
      THREE.MathUtils.lerp(this.ballPos.x, fp.pos.x + dir.x * 0.36, 0.52),
      Math.max(PITCH.BALL_RADIUS, this.ballPos.y),
      THREE.MathUtils.lerp(this.ballPos.z, fp.pos.z + dir.z * 0.36, 0.52),
    );

    const speed =
      (23.8 + power * 15.6) *
      (finesse ? 0.96 : 1.07) *
      (0.94 + 0.08 * shootFactor) *
      (1 - longRange * 0.11);
    const vel = dir.multiplyScalar(speed);
    const flightTime = dist / speed;
    vel.y += 0.5 * PITCH.GRAVITY * flightTime * 0.72;

    const spin = this._spin;
    if (finesse) {
      const targetSideSign = Math.abs(goalTargetX) > 0.35 ? Math.sign(goalTargetX) : farPostSign;
      const bendDir = (side === 'home' ? 1 : -1) * targetSideSign;
      vel.x -= targetSideSign * (2.6 + power * 1.2) * curveFactor;
      spin.set(vel.z * 0.26, bendDir * (18.0 + power * 9.0) * curveFactor, -vel.x * 0.22);
    } else if (power > 0.86) {
      spin.set(side === 'home' ? -0.9 : 0.9, 0, 0);
    } else {
      const top = 3.4 + power * 3.0;
      spin.set(side === 'home' ? -top : top, 0, 0);
    }

    fp.kickCooldown = 0.22;
    this.kickBall(vel, spin, fp.slot, side, true);
    this.eventQueue.push({
      type: 'kick',
      slot: fp.slot,
      power,
      kind: finesse ? 'finesse' : 'shot',
    });

    if (side === 'home') {
      this.stats.homeShots++;
      if (Math.abs(goalTargetX) < PITCH.GOAL_HALF_WIDTH) this.stats.homeOnTarget++;
    } else {
      this.stats.awayShots++;
      if (Math.abs(goalTargetX) < PITCH.GOAL_HALF_WIDTH) this.stats.awayOnTarget++;
    }
    this.stats.lastShotKmh = this.lastKickSpeedKmh;
    this.stats.lastShotCurveDeg = this.lastShotCurveDeg;
    if (this.lastKickSpeedKmh > this.stats.topShotKmh) {
      this.stats.topShotKmh = this.lastKickSpeedKmh;
    }
  }

  private executePass(fp: SimPlayer, side: FriendSide, isThrough: boolean): void {
    const start = side === 'home' ? 0 : 3;
    const oppStart = side === 'home' ? 3 : 0;
    const inp = this.controls[side].input;
    const hasInputAim = Math.hypot(inp.moveX, inp.moveZ) > 0.14;
    const aimDir = this._v1.set(
      hasInputAim ? inp.moveX : Math.sin(fp.yaw),
      0,
      hasInputAim ? inp.moveZ : Math.cos(fp.yaw),
    );
    if (aimDir.lengthSq() > 1e-4) aimDir.normalize();

    let bestMate: SimPlayer | null = null;
    let bestScore = -999;

    for (let i = 0; i < 3; i++) {
      const m = this.players[start + i];
      if (m.slot === fp.slot) continue;
      const toMate = this._v2.subVectors(m.pos, fp.pos);
      const dist = toMate.length();
      if (dist < 0.8 || dist > 80) continue;
      toMate.divideScalar(dist);
      const align = aimDir.dot(toMate);
      const inConeBonus = align > 0.42 ? 0.72 : 0;
      const atkProgress = (side === 'home' ? -toMate.z : toMate.z) * (isThrough ? 0.95 : 0.35);

      // Penalize passing straight through a close defender blocking the lane
      let laneClearBonus = 0.25;
      for (let oi = 0; oi < 3; oi++) {
        const opp = this.players[oppStart + oi];
        const ox = opp.pos.x - fp.pos.x;
        const oz = opp.pos.z - fp.pos.z;
        const proj = ox * toMate.x + oz * toMate.z;
        if (proj > 0.6 && proj < dist - 0.5) {
          const perp = Math.abs(ox * toMate.z - oz * toMate.x);
          if (perp < 1.35) {
            laneClearBonus -= (1.35 - perp) * 0.45;
          }
        }
      }

      const score = align * 3.35 + inConeBonus + atkProgress + laneClearBonus - dist * 0.012;
      if (score > bestScore) {
        bestScore = score;
        bestMate = m;
      }
    }

    const targetPos = this._v3.copy(fp.pos).addScaledVector(aimDir, isThrough ? 16 : 11);
    if (bestMate) {
      const rawDist = bestMate.pos.distanceTo(this.ballPos);
      if (isThrough) {
        const estSpeed = THREE.MathUtils.clamp(Math.sqrt(112 + 22.0 * rawDist), 17.8, 31.0);
        const estTime = THREE.MathUtils.clamp(rawDist / estSpeed, 0.08, 0.75);
        const leadScale = THREE.MathUtils.clamp(estTime * 0.85, 0.16, 0.72);
        targetPos.copy(bestMate.pos).addScaledVector(bestMate.vel, leadScale);
        targetPos.z += side === 'home' ? -5.5 : 5.5;
      } else {
        const estSpeed = THREE.MathUtils.clamp(Math.sqrt(128 + 27.0 * rawDist), 19.2, 33.5);
        const estTime = THREE.MathUtils.clamp(rawDist / estSpeed, 0.04, 0.55);
        const microLead = Math.min(0.24, estTime * 0.34);
        targetPos.copy(bestMate.pos).addScaledVector(bestMate.vel, microLead);
      }
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -PITCH.HALF_WIDTH + 1.5, PITCH.HALF_WIDTH - 1.5);
      targetPos.z = THREE.MathUtils.clamp(targetPos.z, -PITCH.HALF_LENGTH + 2.0, PITCH.HALF_LENGTH - 2.0);
    }

    const dir = targetPos.sub(this.ballPos);
    dir.y = 0;
    const dist = Math.max(1.8, dir.length());
    dir.normalize();

    fp.yaw = this.dampAngle(fp.yaw, Math.atan2(dir.x, dir.z), 30, 0.08);
    this.ballPos.set(
      THREE.MathUtils.lerp(this.ballPos.x, fp.pos.x + dir.x * 0.34, 0.68),
      Math.max(PITCH.BALL_RADIUS, this.ballPos.y),
      THREE.MathUtils.lerp(this.ballPos.z, fp.pos.z + dir.z * 0.34, 0.68),
    );

    const speed = isThrough
      ? THREE.MathUtils.clamp(Math.sqrt(112 + 22.0 * dist), 17.8, 31.0)
      : THREE.MathUtils.clamp(Math.sqrt(128 + 27.0 * dist), 19.2, 33.5);
    const vel = dir.multiplyScalar(speed);
    if (isThrough) vel.y = THREE.MathUtils.clamp(2.4 + dist * 0.055, 2.4, 4.2);

    fp.kickCooldown = 0.16;
    this.kickBall(vel, this._spin.set(0, 0, 0), fp.slot, side, false);
    this.eventQueue.push({
      type: 'kick',
      slot: fp.slot,
      power: 0.4,
      kind: isThrough ? 'through' : 'pass',
    });

    if (side === 'home') this.stats.homePasses++;
    else this.stats.awayPasses++;

    if (bestMate) {
      this.incomingPassSlot = bestMate.slot;
      this.incomingPassIsThrough = isThrough;
      this.incomingPassTimer = THREE.MathUtils.clamp(dist / speed + 0.45, 0.85, 2.0);
      this.controls[side].activeSlot = bestMate.slot;
    }
  }

  private kickBall(
    vel: THREE.Vector3,
    spin: THREE.Vector3,
    slot: number,
    team: FriendSide,
    isShot: boolean,
  ): void {
    this.ballVel.copy(vel);
    this.ballSpin.copy(spin);
    this.lastTouchSlot = slot;
    this.lastTouchTeam = team;
    this.flightElapsed = 0;
    this.knuckleSeed = (Math.abs(vel.x * 3.17 + vel.z * 5.41) % 6.283) + 0.4;
    if (isShot) {
      this.shotActive = true;
      this.lastKickSpeedKmh = Math.round(vel.length() * 3.6);
      this.lastShotCurveDeg = Math.round(Math.abs(spin.y) * 1.45);
    }
  }

  private updatePlayers(dt: number): void {
    if (this.lastTouchTeam === 'home') this.stats.homePossessionFrames++;
    else this.stats.awayPossessionFrames++;

    const homeActive = this.players[this.controls.home.activeSlot];
    const awayActive = this.players[this.controls.away.activeSlot];

    for (let i = 0; i < this.players.length; i++) {
      const fp = this.players[i];
      if (fp.kickCooldown > 0) fp.kickCooldown = Math.max(0, fp.kickCooldown - dt);
      if (fp.tackleCooldown > 0) fp.tackleCooldown = Math.max(0, fp.tackleCooldown - dt);

      const paceScale = 0.90 + (fp.pace / 100) * 0.24;
      const walkSpeed = 6.6 * paceScale;
      const sprintSpeed = 9.5 * paceScale;

      if (fp.tackleTimer > 0) {
        fp.tackleTimer = Math.max(0, fp.tackleTimer - dt);
        const targetSpd = fp.tackleTimer > 0.14 ? 8.6 : 1.6;
        fp.vel.x = THREE.MathUtils.damp(fp.vel.x, fp.tackleDirX * targetSpd, 19, dt);
        fp.vel.z = THREE.MathUtils.damp(fp.vel.z, fp.tackleDirZ * targetSpd, 19, dt);
        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayer(fp);
        this.checkDribbleOrSteal(fp, dt, true);
        fp.anim = 'tackle';
        continue;
      }

      const isUserControlled =
        fp.slot === this.controls.home.activeSlot || fp.slot === this.controls.away.activeSlot;

      if (isUserControlled) {
        const side = fp.team;
        const ctrl = this.controls[side];
        const inp = ctrl.input;
        const sprinting = inp.sprint && fp.stamina > 6;
        const mag = Math.hypot(inp.moveX, inp.moveZ);

        if (mag > 0.04) {
          fp.stamina = sprinting
            ? Math.max(0, fp.stamina - 16 * dt)
            : Math.min(100, fp.stamina + 11 * dt);
          const stickMag = Math.min(1, mag);
          const spd = (sprinting ? sprintSpeed : walkSpeed) * (0.35 + 0.65 * stickMag);
          const curHoriz = Math.hypot(fp.vel.x, fp.vel.z);
          const inX = inp.moveX / mag;
          const inZ = inp.moveZ / mag;
          const alignDot = curHoriz > 0.5 ? (fp.vel.x * inX + fp.vel.z * inZ) / curHoriz : 1;
          const accelRate =
            curHoriz > 2.8 && alignDot < 0.45
              ? (sprinting ? 18.5 : 24.5) + Math.max(0, alignDot) * 8.0
              : sprinting
              ? 22.0
              : 28.0;
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, inX * spd, accelRate, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, inZ * spd, accelRate, dt);
          fp.yaw = this.dampAngle(fp.yaw, Math.atan2(inX, inZ), sprinting ? 28 : 34, dt);
        } else if (
          this.incomingPassSlot === fp.slot &&
          this.incomingPassTimer > 0 &&
          !this.incomingPassIsThrough &&
          !this.shotActive
        ) {
          const rx = this.ballPos.x - fp.pos.x;
          const rz = this.ballPos.z - fp.pos.z;
          const rd = Math.hypot(rx, rz);
          if (rd > 0.75 && rd < 14) {
            const meetSpd = Math.min(walkSpeed * 0.82, rd * 2.8);
            fp.vel.x = THREE.MathUtils.damp(fp.vel.x, (rx / rd) * meetSpd, 13, dt);
            fp.vel.z = THREE.MathUtils.damp(fp.vel.z, (rz / rd) * meetSpd, 13, dt);
            fp.yaw = this.dampAngle(fp.yaw, Math.atan2(rx, rz), 18, dt);
          } else {
            fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, 28, dt);
            fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, 28, dt);
          }
        } else {
          fp.stamina = Math.min(100, fp.stamina + 18 * dt);
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, 28, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, 28, dt);
        }

        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayer(fp);

        // Flush buffered action
        if (ctrl.bufferedAction !== 'none') {
          ctrl.bufferedActionTimer = Math.max(0, ctrl.bufferedActionTimer - dt);
          if (ctrl.bufferedActionTimer <= 0) {
            ctrl.bufferedAction = 'none';
          } else if (fp.kickCooldown <= 0 && fp.pos.distanceTo(this.ballPos) < 2.45) {
            const act = ctrl.bufferedAction;
            ctrl.bufferedAction = 'none';
            ctrl.bufferedActionTimer = 0;
            if (act === 'pass') this.executePass(fp, side, false);
            else if (act === 'through') this.executePass(fp, side, true);
            else if (act === 'skill') this.executeRainbowFlick(fp, side);
            else if (act === 'shoot' || act === 'finesse') {
              ctrl.chargeLevel = ctrl.bufferedShotPower;
              this.releaseShot(fp, side, act === 'finesse');
            }
          }
        }

        const spd = Math.hypot(fp.vel.x, fp.vel.z);
        const hasBall = this.checkDribbleOrSteal(fp, dt, false);
        fp.anim = spd < 0.35 ? 'idle' : hasBall ? 'dribble' : sprinting ? 'sprint' : 'run';
      } else {
        // AI Support Teammate for either Home or Away
        const myLeader = fp.team === 'home' ? homeActive : awayActive;
        const atkSign = fp.team === 'home' ? -1 : 1; // home attacks -Z, away attacks +Z
        const weHaveBall = this.lastTouchTeam === fp.team;

        let tx = fp.laneX;
        let tz = myLeader.pos.z + atkSign * 5.0;

        if (this.incomingPassSlot === fp.slot && this.incomingPassTimer > 0) {
          tx = THREE.MathUtils.clamp(this.ballPos.x + this.ballVel.x * 0.22, -PITCH.HALF_WIDTH + 1.5, PITCH.HALF_WIDTH - 1.5);
          tz = THREE.MathUtils.clamp(this.ballPos.z + this.ballVel.z * 0.22, -PITCH.HALF_LENGTH + 2.0, PITCH.HALF_LENGTH - 2.0);
        } else if (weHaveBall) {
          // Spread wide/forward and stay clear of ball carrier's lane
          const laneDelta = fp.laneX - myLeader.pos.x;
          const antiCrowd = Math.abs(laneDelta) < 5.5 ? (fp.laneX >= 0 ? 5.0 : -5.0) : 0;
          tx = THREE.MathUtils.clamp(fp.laneX + this.ballPos.x * 0.2 + antiCrowd, -PITCH.HALF_WIDTH + 3.2, PITCH.HALF_WIDTH - 3.2);
          tz = THREE.MathUtils.clamp(
            myLeader.pos.z + atkSign * 11.0,
            -PITCH.HALF_LENGTH + 5,
            PITCH.HALF_LENGTH - 5,
          );
        } else {
          // Compact defensive support zone between ball and own goal
          const ownGoalZ = fp.team === 'home' ? PITCH.HALF_LENGTH : -PITCH.HALF_LENGTH;
          tz = THREE.MathUtils.lerp(this.ballPos.z, ownGoalZ, 0.38);
          tx = THREE.MathUtils.clamp(fp.laneX * 0.72 + this.ballPos.x * 0.28, -(PITCH.HALF_WIDTH - 3.5), PITCH.HALF_WIDTH - 3.5);
        }

        const dx = tx - fp.pos.x;
        const dz = tz - fp.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const spd = dist > 5.0 ? sprintSpeed * 0.94 : Math.min(walkSpeed, dist * 3.8);
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, (dx / dist) * spd, 10, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, (dz / dist) * spd, 10, dt);
          fp.yaw = this.dampAngle(fp.yaw, Math.atan2(fp.vel.x, fp.vel.z), 12, dt);
        } else {
          fp.vel.x = THREE.MathUtils.damp(fp.vel.x, 0, 12, dt);
          fp.vel.z = THREE.MathUtils.damp(fp.vel.z, 0, 12, dt);
        }

        fp.pos.addScaledVector(fp.vel, dt);
        this.clampPlayer(fp);
        const hasBall = this.checkDribbleOrSteal(fp, dt, false);
        const spd = Math.hypot(fp.vel.x, fp.vel.z);
        fp.anim = spd < 0.35 ? 'idle' : hasBall ? 'dribble' : spd > 7.1 ? 'sprint' : 'run';
      }
    }

    // Tight shoulder-to-shoulder contact without elastic repulsion or magnetic shoving
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      const physA = Math.max(40, a.physical);
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        const minD = 0.66;
        if (dSq > 1e-5 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const overlap = minD - d;
          const nx = dx / d;
          const nz = dz / d;
          const physB = Math.max(40, b.physical);
          const invTotal = 1 / (physA + physB);
          const shareA = physB * invTotal;
          const shareB = physA * invTotal;

          const posSep = overlap * 0.42;
          a.pos.x -= nx * posSep * shareA;
          a.pos.z -= nz * posSep * shareA;
          b.pos.x += nx * posSep * shareB;
          b.pos.z += nz * posSep * shareB;

          // Cancel only each player's own inward closing velocity (zero elastic push onto the other)
          const inA = a.vel.x * nx + a.vel.z * nz;
          if (inA > 0) {
            const dampA = inA * 0.82;
            a.vel.x -= nx * dampA;
            a.vel.z -= nz * dampA;
          }
          const inB = -(b.vel.x * nx + b.vel.z * nz);
          if (inB > 0) {
            const dampB = inB * 0.82;
            b.vel.x += nx * dampB;
            b.vel.z += nz * dampB;
          }
        }
      }
    }
  }

  private checkDribbleOrSteal(fp: SimPlayer, dt: number, isTackling: boolean): boolean {
    const heldByGK = this.gks.some((gk) => gk.state === 'HOLDING' || gk.state === 'THROWING');
    if (heldByGK || fp.kickCooldown > 0 || this.ballPos.y > 1.35) return false;

    const dx = this.ballPos.x - fp.pos.x;
    const dz = this.ballPos.z - fp.pos.z;
    const dist = Math.hypot(dx, dz);
    const isPassTarget = this.incomingPassSlot === fp.slot;
    const controlRadius = isTackling ? 1.60 : isPassTarget ? 1.18 : 0.98;
    if (dist > controlRadius) return false;

    const fwdX = Math.sin(fp.yaw);
    const fwdZ = Math.cos(fp.yaw);

    if (isTackling) {
      // Clean FC Mobile tackle: win possession cleanly onto tackler stride and briefly stagger carrier
      this.ballPos.set(fp.pos.x + fwdX * 0.45, PITCH.BALL_RADIUS, fp.pos.z + fwdZ * 0.45);
      this.ballVel.set(fp.vel.x * 0.85 + fwdX * 2.2, 0, fp.vel.z * 0.85 + fwdZ * 2.2);
      this.ballSpin.set(0, 0, 0);
      this.lastTouchSlot = fp.slot;
      this.lastTouchTeam = fp.team;
      this.shotActive = false;
      fp.kickCooldown = 0.08;
      this.incomingPassSlot = null;
      this.incomingPassTimer = 0;
      this.incomingPassIsThrough = false;

      const oppStart = fp.team === 'home' ? 3 : 0;
      for (let oi = 0; oi < 3; oi++) {
        const opp = this.players[oppStart + oi];
        if (opp.pos.distanceTo(fp.pos) < 2.15) {
          opp.tackleCooldown = Math.max(opp.tackleCooldown, 0.35);
          opp.kickCooldown = Math.max(opp.kickCooldown, 0.32);
          opp.vel.multiplyScalar(0.45);
        }
      }

      this.eventQueue.push({ type: 'kick', slot: fp.slot, power: 0.3, kind: 'tackle' });
      return true;
    }

    if (isPassTarget) {
      this.incomingPassSlot = null;
      this.incomingPassTimer = 0;
      this.incomingPassIsThrough = false;
    }

    const dribRating = THREE.MathUtils.clamp(fp.dribbling / 100, 0.55, 1.0);
    const moveSpeed = Math.hypot(fp.vel.x, fp.vel.z);
    const relVx = this.ballVel.x - fp.vel.x;
    const relVz = this.ballVel.z - fp.vel.z;
    const relSpeed = Math.hypot(relVx, relVz);

    if (relSpeed > 2.2) {
      const trapRetain = (1 - dribRating) * 0.10;
      this.ballVel.x = fp.vel.x + relVx * trapRetain;
      this.ballVel.z = fp.vel.z + relVz * trapRetain;
      this.ballVel.y = Math.min(this.ballVel.y * 0.12, 0);
    }

    const strideAmp = 0.045 - dribRating * 0.018;
    const strideTap = moveSpeed > 0.6 ? Math.sin(this.elapsed * 12.0) * strideAmp : 0;
    const idealDist = 0.28 + Math.min(0.12, moveSpeed * 0.013) + strideTap;
    const targetX = fp.pos.x + fwdX * idealDist;
    const targetZ = fp.pos.z + fwdZ * idealDist;

    const posBlend = Math.min(1, dt * (24 + dribRating * 12));
    this.ballPos.x = THREE.MathUtils.lerp(this.ballPos.x, targetX, posBlend);
    this.ballPos.z = THREE.MathUtils.lerp(this.ballPos.z, targetZ, posBlend);
    this.ballPos.y = THREE.MathUtils.lerp(this.ballPos.y, PITCH.BALL_RADIUS, Math.min(1, dt * 20));

    const errX = targetX - this.ballPos.x;
    const errZ = targetZ - this.ballPos.z;
    const errDist = Math.hypot(errX, errZ);
    const pullMag = errDist > 1e-4 ? Math.min(errDist * 8.0, 2.2) : 0;
    const pullVx = errDist > 1e-4 ? (errX / errDist) * pullMag : 0;
    const pullVz = errDist > 1e-4 ? (errZ / errDist) * pullMag : 0;

    this.ballVel.x = THREE.MathUtils.lerp(this.ballVel.x, fp.vel.x * 1.02 + pullVx, Math.min(1, dt * 24));
    this.ballVel.z = THREE.MathUtils.lerp(this.ballVel.z, fp.vel.z * 1.02 + pullVz, Math.min(1, dt * 24));
    this.ballVel.y = Math.min(this.ballVel.y, 0);

    const spinAlpha = Math.min(1, dt * 18);
    this.ballSpin.x = THREE.MathUtils.lerp(this.ballSpin.x, this.ballVel.z / PITCH.BALL_RADIUS, spinAlpha);
    this.ballSpin.z = THREE.MathUtils.lerp(this.ballSpin.z, -this.ballVel.x / PITCH.BALL_RADIUS, spinAlpha);
    this.ballSpin.y *= Math.max(0, 1 - 9 * dt);

    this.lastTouchSlot = fp.slot;
    this.lastTouchTeam = fp.team;
    this.shotActive = false;
    return true;
  }

  private clampPlayer(fp: SimPlayer): void {
    fp.pos.x = THREE.MathUtils.clamp(fp.pos.x, -PITCH.HALF_WIDTH - 1.8, PITCH.HALF_WIDTH + 1.8);
    fp.pos.z = THREE.MathUtils.clamp(fp.pos.z, -PITCH.HALF_LENGTH - 1.5, PITCH.HALF_LENGTH + 1.5);
  }

  private updateGoalkeepers(dt: number): void {
    const tuning =
      this.difficulty === 'beginner'
        ? { moveSpeed: 3.1, diveHoriz: 3.6, diveVert: 2.8, reactionDelay: 0.34 }
        : this.difficulty === 'amateur'
        ? { moveSpeed: 4.6, diveHoriz: 5.8, diveVert: 4.1, reactionDelay: 0.14 }
        : this.difficulty === 'worldclass'
        ? { moveSpeed: 6.8, diveHoriz: 9.0, diveVert: 5.8, reactionDelay: 0.036 }
        : { moveSpeed: 5.9, diveHoriz: 7.8, diveVert: 5.1, reactionDelay: 0.072 };

    let controlledByDribbler = false;
    if (!this.shotActive && this.ballPos.y < 0.55) {
      for (let i = 0; i < this.players.length; i++) {
        if (this.players[i].pos.distanceToSquared(this.ballPos) < 1.32) {
          controlledByDribbler = true;
          break;
        }
      }
    }

    for (const gk of this.gks) {
      if (gk.saveCooldown > 0) gk.saveCooldown = Math.max(0, gk.saveCooldown - dt);

      if (gk.state === 'HOLDING') {
        gk.holdTimer -= dt;
        const fx = Math.sin(gk.yaw);
        const fz = Math.cos(gk.yaw);
        this.ballPos.set(gk.pos.x + fx * 0.36, 1.12, gk.pos.z + fz * 0.36);
        this.ballVel.set(0, 0, 0);
        this.ballSpin.set(0, 0, 0);
        gk.anim = 'gk_catch';

        if (gk.holdTimer <= 0) {
          gk.state = 'THROWING';
          gk.throwTimer = 0.20;
          gk.anim = 'gk_throw';
        }
        continue;
      }

      if (gk.state === 'THROWING') {
        gk.throwTimer -= dt;
        gk.anim = 'gk_throw';
        if (gk.throwTimer <= 0) {
          const mate = this.players[gk.side === 'home' ? this.controls.home.activeSlot : this.controls.away.activeSlot];
          const dir = this._v1.subVectors(mate.pos, gk.pos);
          dir.y = 0;
          const dist = Math.max(3, dir.length());
          dir.normalize();
          const vel = dir.multiplyScalar(THREE.MathUtils.clamp(dist * 0.98, 12.5, 22.0));
          vel.y = 3.2;
          this.kickBall(vel, this._spin.set(0, 0, 0), gk.slot, gk.side, false);
          this.eventQueue.push({ type: 'kick', slot: gk.slot, power: 0.45, kind: 'gk_throw' });
          gk.state = 'GUARD';
          gk.saveCooldown = 0.35;
        }
        continue;
      }

      if (gk.state === 'DIVING') {
        gk.diveTimer -= dt;
        gk.vel.y -= PITCH.GRAVITY * 1.05 * dt;
        const horizDrag = gk.pos.y > 0.02 ? 0.58 : 2.4;
        gk.vel.x *= Math.max(0, 1 - horizDrag * dt);
        gk.vel.z *= Math.max(0, 1 - 2.4 * dt);
        gk.pos.addScaledVector(gk.vel, dt);
        if (gk.pos.y <= 0) {
          gk.pos.y = 0;
          gk.vel.y = 0;
        }
        gk.pos.x = THREE.MathUtils.clamp(gk.pos.x, -PITCH.GOAL_HALF_WIDTH - 0.8, PITCH.GOAL_HALF_WIDTH + 0.8);
        gk.pos.z = THREE.MathUtils.clamp(gk.pos.z, -PITCH.HALF_LENGTH - 0.4, PITCH.HALF_LENGTH + 0.4);
        gk.anim = gk.diveAnim;
        if (gk.diveTimer <= 0 && gk.pos.y <= 0.02) {
          gk.state = 'RECOVERING';
          gk.recoverTimer = 0.085;
          gk.pos.y = 0;
          gk.vel.set(0, 0, 0);
        }
        continue;
      }

      if (gk.state === 'RECOVERING') {
        gk.recoverTimer -= dt;
        gk.pos.y = 0;
        const scrambleVx = THREE.MathUtils.clamp(
          (gk.guardTargetX - gk.pos.x) * 6.5,
          -tuning.moveSpeed * 0.85,
          tuning.moveSpeed * 0.85,
        );
        gk.pos.x += scrambleVx * dt;
        gk.anim = 'gk_crouch';
        if (gk.recoverTimer <= 0) {
          gk.state = 'GUARD';
          gk.reactionBuffer = 0;
        }
        continue;
      }

      // GUARD: smart 1v1 angle-closing inside box + disciplined angle bisector
      const distFromGoal = Math.abs(this.ballPos.z - gk.goalZ);
      const is1v1Danger =
        controlledByDribbler &&
        this.lastTouchTeam !== gk.side &&
        distFromGoal < 16.5 &&
        Math.abs(this.ballPos.x) < 11.5;
      const depthOut = is1v1Danger
        ? THREE.MathUtils.clamp(distFromGoal * 0.34, 1.4, 5.2)
        : THREE.MathUtils.clamp(2.1 - distFromGoal * 0.04, 1.0, 2.0);
      const desiredZ = gk.goalZ + gk.forwardSign * depthOut;
      const bisectorScale = is1v1Danger ? 2.1 : 1.55;
      const bisectorX = THREE.MathUtils.clamp(
        (this.ballPos.x / Math.max(4.5, distFromGoal)) * bisectorScale,
        -1.65,
        1.65,
      );
      const desiredGuardX = THREE.MathUtils.clamp(
        bisectorX + this.ballPos.x * 0.16,
        -(PITCH.GOAL_HALF_WIDTH - 1.55),
        PITCH.GOAL_HALF_WIDTH - 1.55,
      );
      gk.guardTargetX = THREE.MathUtils.damp(gk.guardTargetX, desiredGuardX, is1v1Danger ? 5.8 : 4.4, dt);

      // Predict genuine incoming shot crossing plane across the entire pitch (ignore controlled dribbles)
      const vzToGoal = this.ballVel.z * -gk.forwardSign;
      const totalSpeed = this.ballVel.length();
      const baseDiveWindow = totalSpeed > 22 ? 0.62 : 0.52;
      const diveWindow = distFromGoal > 22 ? Math.max(baseDiveWindow, 0.68) : baseDiveWindow;
      let trackingShot = false;

      if (!controlledByDribbler && vzToGoal > 6.8 && (this.shotActive || totalSpeed > 10.5) && distFromGoal < 84) {
        this._simPos.copy(this.ballPos);
        this._simVel.copy(this.ballVel);
        this._simSpin.copy(this.ballSpin);
        let hitX = this.ballPos.x;
        let hitY = this.ballPos.y;
        let timeToHit = 99;
        const R = PITCH.BALL_RADIUS;
        const sdt = 0.016;
        let predFlight = 0;

        for (let s = 1; s <= 110; s++) {
          const airborne = this._simPos.y > R + 0.018;
          if (airborne) predFlight += sdt;
          computeBallAirAccel(this._simVel, this._simSpin, this._gkAirAcc, this._cross, predFlight, 0, false);
          this._simPos.addScaledVector(this._simVel, sdt);
          this._simPos.addScaledVector(this._gkAirAcc, 0.5 * sdt * sdt);
          this._simVel.addScaledVector(this._gkAirAcc, sdt);
          if (airborne) {
            const sm = this._simSpin.length();
            this._simSpin.multiplyScalar(Math.max(0, 1 - (0.24 + 0.008 * sm) * sdt));
          }
          if (this._simPos.y < R) {
            this._simPos.y = R;
            if (this._simVel.y < -0.55) {
              const imp = -this._simVel.y;
              const e = THREE.MathUtils.clamp(0.58 - 0.009 * imp, 0.46, 0.59);
              this._simVel.y = imp * e;
              const vcx = this._simVel.x - R * this._simSpin.z;
              const vcz = this._simVel.z + R * this._simSpin.x;
              let jtx = -0.4 * vcx;
              let jtz = -0.4 * vcz;
              const jMag = Math.hypot(jtx, jtz);
              const maxJ = 0.48 * (1 + e) * imp;
              if (jMag > maxJ && jMag > 1e-6) {
                jtx *= maxJ / jMag;
                jtz *= maxJ / jMag;
              }
              this._simVel.x += jtx;
              this._simVel.z += jtz;
              this._simSpin.z -= (1.5 / R) * jtx;
              this._simSpin.x += (1.5 / R) * jtz;
              this._simSpin.y *= 0.86;
            } else {
              this._simVel.y = 0;
              const hSpd = Math.hypot(this._simVel.x, this._simVel.z);
              const rollFric = (1.18 + hSpd * 0.21) * sdt;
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
            gk.forwardSign > 0 ? this._simPos.z <= gk.pos.z : this._simPos.z >= gk.pos.z;
          if (crossed) {
            hitX = this._simPos.x;
            hitY = this._simPos.y;
            timeToHit = s * sdt;
            break;
          }
        }

        if (timeToHit < 1.65 && Math.abs(hitX) <= PITCH.GOAL_HALF_WIDTH + 0.46 && hitY <= PITCH.GOAL_HEIGHT + 0.40) {
          trackingShot = true;
          gk.reactionBuffer += dt;
          const offset = hitX - gk.pos.x;
          const insideFrame = Math.abs(hitX) <= PITCH.GOAL_HALF_WIDTH + 0.28 && hitY <= PITCH.GOAL_HEIGHT + 0.34;
          const needDive = insideFrame && (Math.abs(offset) > 0.58 || hitY > 1.45);

          const reqDelay =
            distFromGoal < 15
              ? tuning.reactionDelay * 0.55
              : distFromGoal > 24
              ? tuning.reactionDelay * 0.4
              : tuning.reactionDelay;
          if (needDive && timeToHit <= diveWindow && gk.reactionBuffer >= reqDelay) {
            gk.state = 'DIVING';
            gk.diveTimer = 0.40;
            gk.reactionBuffer = 0;
            const sideSign = Math.sign(offset || 1);
            const diveRight = gk.forwardSign > 0 ? sideSign < 0 : sideSign > 0;
            gk.diveAnim = diveRight ? 'gk_dive_right' : 'gk_dive_left';
            const tAvail = Math.max(0.18, timeToHit);
            gk.vel.set(
              THREE.MathUtils.clamp(offset / tAvail, -tuning.diveHoriz, tuning.diveHoriz),
              hitY > 0.95
                ? THREE.MathUtils.clamp((hitY - 0.85) / tAvail + 1.85, 1.45, tuning.diveVert)
                : THREE.MathUtils.clamp(1.42 + Math.abs(offset) * 0.24, 1.38, 2.45),
              0,
            );
            this.eventQueue.push({
              type: 'gk_dive',
              side: gk.side,
              dir: diveRight ? 'right' : 'left',
            });
          } else {
            // Agile upright shuffle toward shot trajectory to get set before diving
            const clampTargetX = THREE.MathUtils.clamp(hitX, -(PITCH.GOAL_HALF_WIDTH + 0.15), PITCH.GOAL_HALF_WIDTH + 0.15);
            const stepVx = THREE.MathUtils.clamp((clampTargetX - gk.pos.x) * 10.5, -tuning.moveSpeed * 1.48, tuning.moveSpeed * 1.48);
            gk.vel.x = THREE.MathUtils.damp(gk.vel.x, stepVx, 22, dt);
            gk.vel.z = THREE.MathUtils.damp(gk.vel.z, 0, 16, dt);
            gk.pos.addScaledVector(gk.vel, dt);
            gk.yaw = Math.atan2(this.ballPos.x - gk.pos.x, this.ballPos.z - gk.pos.z);
            gk.anim = Math.abs(gk.vel.x) > 0.7 ? 'run' : 'gk_crouch';
          }
        } else {
          gk.reactionBuffer = Math.max(0, gk.reactionBuffer - dt * 2.5);
        }
      } else {
        gk.reactionBuffer = Math.max(0, gk.reactionBuffer - dt * 2.5);
      }

      if (!trackingShot && gk.state === 'GUARD') {
        const dx = gk.guardTargetX - gk.pos.x;
        const dz = desiredZ - gk.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.06) {
          const spd = Math.min(tuning.moveSpeed, dist * 4.5);
          gk.vel.x = THREE.MathUtils.damp(gk.vel.x, (dx / dist) * spd, 10, dt);
          gk.vel.z = THREE.MathUtils.damp(gk.vel.z, (dz / dist) * spd, 10, dt);
        } else {
          gk.vel.x = THREE.MathUtils.damp(gk.vel.x, 0, 14, dt);
          gk.vel.z = THREE.MathUtils.damp(gk.vel.z, 0, 14, dt);
        }
        gk.pos.addScaledVector(gk.vel, dt);
        gk.yaw = Math.atan2(this.ballPos.x - gk.pos.x, this.ballPos.z - gk.pos.z);
        gk.anim = Math.hypot(gk.vel.x, gk.vel.z) > 0.45 ? 'run' : 'gk_crouch';
      }
    }
  }

  private stepPhysics(frameDt: number): void {
    if (this.goalCooldown > 0) this.goalCooldown = Math.max(0, this.goalCooldown - frameDt);
    if (this.outCooldown > 0) this.outCooldown = Math.max(0, this.outCooldown - frameDt);

    this.accumulator += Math.min(frameDt, 0.04);
    let substeps = 0;
    while (this.accumulator >= this.fixedDt && substeps < 10) {
      this.substep(this.fixedDt);
      this.accumulator -= this.fixedDt;
      substeps++;
    }
  }

  private substep(dt: number): void {
    const R = PITCH.BALL_RADIUS;
    const held = this.gks.some((gk) => gk.state === 'HOLDING' || gk.state === 'THROWING');
    if (held) return;

    this._prevSubPos.copy(this.ballPos);
    const airborne = this.ballPos.y > R + 0.018;
    if (airborne) this.flightElapsed += dt;
    else this.flightElapsed = 0;

    // 4th-Order Runge-Kutta (RK4) Aerodynamics: Reynolds Drag Crisis + Saturated Magnus + Knuckleball
    const useKnuckle = this.shotActive && airborne;
    this._rkV1.copy(this.ballVel);
    computeBallAirAccel(this._rkV1, this.ballSpin, this._k1v, this._cross, this.flightElapsed, this.knuckleSeed, useKnuckle);

    this._rkV2.copy(this.ballVel).addScaledVector(this._k1v, 0.5 * dt);
    computeBallAirAccel(this._rkV2, this.ballSpin, this._k2v, this._cross, this.flightElapsed + 0.5 * dt, this.knuckleSeed, useKnuckle);

    this._rkV3.copy(this.ballVel).addScaledVector(this._k2v, 0.5 * dt);
    computeBallAirAccel(this._rkV3, this.ballSpin, this._k3v, this._cross, this.flightElapsed + 0.5 * dt, this.knuckleSeed, useKnuckle);

    this._rkV4.copy(this.ballVel).addScaledVector(this._k3v, dt);
    computeBallAirAccel(this._rkV4, this.ballSpin, this._k4v, this._cross, this.flightElapsed + dt, this.knuckleSeed, useKnuckle);

    this.ballPos.x += (dt / 6) * (this._rkV1.x + 2 * this._rkV2.x + 2 * this._rkV3.x + this._rkV4.x);
    this.ballPos.y += (dt / 6) * (this._rkV1.y + 2 * this._rkV2.y + 2 * this._rkV3.y + this._rkV4.y);
    this.ballPos.z += (dt / 6) * (this._rkV1.z + 2 * this._rkV2.z + 2 * this._rkV3.z + this._rkV4.z);

    this.ballVel.x += (dt / 6) * (this._k1v.x + 2 * this._k2v.x + 2 * this._k3v.x + this._k4v.x);
    this.ballVel.y += (dt / 6) * (this._k1v.y + 2 * this._k2v.y + 2 * this._k3v.y + this._k4v.y);
    this.ballVel.z += (dt / 6) * (this._k1v.z + 2 * this._k2v.z + 2 * this._k3v.z + this._k4v.z);

    if (airborne) {
      const spinMag0 = this.ballSpin.length();
      this.ballSpin.multiplyScalar(Math.max(0, 1 - (0.24 + 0.008 * spinMag0) * dt));
    }

    const speed = this.ballVel.length();
    const spinMag = this.ballSpin.length();
    if (spinMag > 0.05) {
      this._axis.copy(this.ballSpin).divideScalar(spinMag);
      this._dq.setFromAxisAngle(this._axis, spinMag * dt);
      this.ballQuat.premultiply(this._dq).normalize();
    } else if (!airborne && speed > 0.05) {
      this._axis.set(this.ballVel.z, 0, -this.ballVel.x);
      if (this._axis.lengthSq() > 1e-6) {
        this._axis.normalize();
        this._dq.setFromAxisAngle(this._axis, (speed / R) * dt);
        this.ballQuat.premultiply(this._dq).normalize();
      }
    }

    // Hollow-Sphere (I = 2/3 m R^2) Impulse-Momentum Turf Bounce & Coulomb Friction
    if (this.ballPos.y <= R) {
      this.ballPos.y = R;
      if (this.ballVel.y < -0.55) {
        const impactSpeed = -this.ballVel.y;
        const restitution = THREE.MathUtils.clamp(0.58 - 0.009 * impactSpeed, 0.46, 0.59);
        this.ballVel.y = impactSpeed * restitution;

        const vcx = this.ballVel.x - R * this.ballSpin.z;
        const vcz = this.ballVel.z + R * this.ballSpin.x;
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
        this.ballSpin.z -= (1.5 / R) * jtx;
        this.ballSpin.x += (1.5 / R) * jtz;
        this.ballSpin.y *= 0.86;
      } else {
        this.ballVel.y = 0;
        const hSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
        const rollFriction = (1.18 + hSpd * 0.21) * dt;
        if (hSpd > rollFriction) {
          const ratio = (hSpd - rollFriction) / hSpd;
          this.ballVel.x *= ratio;
          this.ballVel.z *= ratio;
        } else {
          this.ballVel.x = 0;
          this.ballVel.z = 0;
        }
        const tractionAlpha = Math.min(1, 18 * dt);
        this.ballSpin.x += (this.ballVel.z / R - this.ballSpin.x) * tractionAlpha;
        this.ballSpin.z += (-this.ballVel.x / R - this.ballSpin.z) * tractionAlpha;
        this.ballSpin.y *= Math.max(0, 1 - 5.5 * dt);
      }
    }

    // GK collision (swept outstretched glove capsule matching GoalkeeperAI)
    for (const gk of this.gks) {
      if (gk.saveCooldown > 0) continue;
      const isDiving = gk.state === 'DIVING';
      const diveSign = Math.sign(gk.vel.x || 1);
      const ax = gk.pos.x - (isDiving ? diveSign * 0.15 : 0);
      const ay = gk.pos.y + (isDiving ? 0.42 : 0.40);
      const az = gk.pos.z;
      const bx = gk.pos.x + (isDiving ? diveSign * 1.18 : 0);
      const by = gk.pos.y + (isDiving ? 1.32 : 1.98);
      const bz = gk.pos.z;
      const abX = bx - ax;
      const abY = by - ay;
      const abZ = bz - az;
      const abLenSq = abX * abX + abY * abY + abZ * abZ;
      const t =
        abLenSq > 1e-5
          ? THREE.MathUtils.clamp(
              ((this.ballPos.x - ax) * abX + (this.ballPos.y - ay) * abY + (this.ballPos.z - az) * abZ) / abLenSq,
              0,
              1,
            )
          : 0;
      const cx = ax + abX * t;
      const cy = ay + abY * t;
      const cz = az + abZ * t;
      const dx = this.ballPos.x - cx;
      const dy = this.ballPos.y - cy;
      const dz = this.ballPos.z - cz;
      const reach = R + (isDiving ? 0.46 : 0.34);
      if (dx * dx + dy * dy + dz * dz <= reach * reach) {
        const incomingSpeed = this.ballVel.length();
        const shotKmh = Math.round(incomingSpeed * 3.6);
        this.lastTouchTeam = gk.side;
        this.lastTouchSlot = gk.slot;

        if ((incomingSpeed < 16.5 && gk.state !== 'DIVING') || incomingSpeed < 10.0) {
          gk.state = 'HOLDING';
          gk.holdTimer = 0.85;
          gk.saveCooldown = 0.38;
          gk.vel.set(0, 0, 0);
          gk.anim = 'gk_catch';
          this.ballPos.set(
            gk.pos.x + Math.sin(gk.yaw) * 0.36,
            1.12,
            gk.pos.z + Math.cos(gk.yaw) * 0.36,
          );
          this.ballVel.set(0, 0, 0);
          this.ballSpin.set(0, 0, 0);
          this.eventQueue.push({ type: 'gk_catch', side: gk.side });
          if (this.shotActive) {
            this.shotActive = false;
            if (gk.side === 'home') this.stats.homeSaves++;
            else this.stats.awaySaves++;
            this.eventQueue.push({ type: 'save', gkSide: gk.side, kind: 'caught', shotKmh });
          }
        } else {
          // Firm parry pushed wide toward flanks/corners rather than soft rebound into danger
          const sideSign =
            Math.abs(dx) > 0.08 ? Math.sign(dx) : this.ballPos.x >= 0 ? 1 : -1;
          const deflectX = sideSign * THREE.MathUtils.clamp(incomingSpeed * 0.32, 4.2, 8.2);
          const forwardZ = gk.forwardSign * THREE.MathUtils.clamp(incomingSpeed * 0.16, 1.8, 4.8);
          this.ballPos.x += sideSign * 0.22;
          this.ballPos.z += gk.forwardSign * 0.36;
          this.ballVel.set(deflectX, THREE.MathUtils.clamp(1.6 + incomingSpeed * 0.07, 1.6, 3.2), forwardZ);
          this.ballSpin.multiplyScalar(0.15);
          gk.saveCooldown = 0.26;
          if (this.shotActive) {
            this.shotActive = false;
            if (gk.side === 'home') this.stats.homeSaves++;
            else this.stats.awaySaves++;
            this.eventQueue.push({ type: 'save', gkSide: gk.side, kind: 'parried', shotKmh });
          }
        }
        break;
      }
    }

    // Continuous swept sphere-vs-capsule collisions for Goalposts & Crossbars
    this.collideGoalFrame(-PITCH.HALF_LENGTH);
    this.collideGoalFrame(PITCH.HALF_LENGTH);

    // Goal Detection
    if (this.goalCooldown <= 0 && this.goalCelebrationTimer <= 0) {
      const inGoalX = Math.abs(this.ballPos.x) < PITCH.GOAL_HALF_WIDTH - R * 0.35;
      const inGoalY = this.ballPos.y < PITCH.GOAL_HEIGHT - R * 0.25;
      if (inGoalX && inGoalY) {
        if (this.ballPos.z < -PITCH.HALF_LENGTH - R * 0.85) {
          this.onGoalScored('home');
          return;
        }
        if (this.ballPos.z > PITCH.HALF_LENGTH + R * 0.85) {
          this.onGoalScored('away');
          return;
        }
      }
    }

    // Net cage backstop inside goal
    const inAnyNet =
      Math.abs(this.ballPos.x) < PITCH.GOAL_HALF_WIDTH &&
      this.ballPos.y < PITCH.GOAL_HEIGHT &&
      (this.ballPos.z < -PITCH.HALF_LENGTH || this.ballPos.z > PITCH.HALF_LENGTH);

    if (inAnyNet) {
      const defendingSide: FriendSide = this.ballPos.z < 0 ? 'away' : 'home';
      const backZ = defendingSide === 'away' ? -PITCH.HALF_LENGTH - PITCH.GOAL_DEPTH : PITCH.HALF_LENGTH + PITCH.GOAL_DEPTH;
      if (
        (defendingSide === 'away' && this.ballPos.z < backZ + R) ||
        (defendingSide === 'home' && this.ballPos.z > backZ - R)
      ) {
        this.ballPos.z = defendingSide === 'away' ? backZ + R : backZ - R;
        this.eventQueue.push({
          type: 'net',
          defendingSide,
          x: this.ballPos.x,
          y: this.ballPos.y,
          z: this.ballPos.z,
          speed: this.ballVel.length(),
        });
        this.ballVel.multiplyScalar(0.28);
        this.ballVel.z *= -0.15;
      }
      return;
    }

    // Out of bounds -> Set pieces (Throw-ins, Corners, Goal Kicks)
    if (this.outCooldown <= 0 && this.goalCelebrationTimer <= 0) {
      if (Math.abs(this.ballPos.x) > PITCH.HALF_WIDTH + R) {
        const sideSign = Math.sign(this.ballPos.x);
        const spotX = sideSign * (PITCH.HALF_WIDTH - 0.15);
        const spotZ = THREE.MathUtils.clamp(this.ballPos.z, -PITCH.HALF_LENGTH + 1.5, PITCH.HALF_LENGTH - 1.5);
        const awarding: FriendSide = this.lastTouchTeam === 'home' ? 'away' : 'home';
        this.startSetPiece('throw_in', awarding, spotX, spotZ);
        return;
      }
      if (Math.abs(this.ballPos.z) > PITCH.HALF_LENGTH + R) {
        const defending: FriendSide = this.ballPos.z < 0 ? 'away' : 'home';
        const attacking: FriendSide = defending === 'home' ? 'away' : 'home';
        const endZ = defending === 'away' ? -PITCH.HALF_LENGTH : PITCH.HALF_LENGTH;
        if (this.lastTouchTeam === defending) {
          const cornerX = (this.ballPos.x >= 0 ? 1 : -1) * (PITCH.HALF_WIDTH - 0.45);
          const cornerZ = endZ + (defending === 'away' ? 0.45 : -0.45);
          this.startSetPiece('corner', attacking, cornerX, cornerZ);
        } else {
          const gkX = this.ballPos.x >= 0 ? 3.4 : -3.4;
          const gkZ = endZ + (defending === 'away' ? 4.2 : -4.2);
          this.startSetPiece('goal_kick', defending, gkX, gkZ);
        }
        return;
      }
    }
  }

  private collideGoalFrame(goalZ: number): void {
    const hw = PITCH.GOAL_HALF_WIDTH;
    const h = PITCH.GOAL_HEIGHT;
    const hitR = PITCH.BALL_RADIUS + PITCH.POST_RADIUS;
    if (Math.abs(this.ballPos.z - goalZ) > 1.8 && Math.abs(this._prevSubPos.z - goalZ) > 1.8) {
      return;
    }
    this.collideSweptSegment(-hw, 0, goalZ, -hw, h, goalZ, hitR);
    this.collideSweptSegment(hw, 0, goalZ, hw, h, goalZ, hitR);
    this.collideSweptSegment(-hw, h, goalZ, hw, h, goalZ, hitR);
  }

  private collideSweptSegment(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    hitR: number,
  ): void {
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

    const sc = Math.abs(sN) < 1e-6 ? 0 : sN / sD;
    const tc = Math.abs(tN) < 1e-6 ? 0 : tN / tD;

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
        this.ballVel.addScaledVector(this._push, -1.78 * vn);
        const postVn = this.ballVel.dot(this._push);
        this.ballVel.addScaledVector(this._push, -postVn);
        this.ballVel.multiplyScalar(0.92);
        this.ballVel.addScaledVector(this._push, postVn);
        this.ballSpin.multiplyScalar(0.62);
        if (Math.abs(vn) > 3.2) {
          this.eventQueue.push({
            type: 'post',
            x: this._segClose.x,
            y: this._segClose.y,
            z: this._segClose.z,
          });
        }
      }
    }
  }

  private onGoalScored(scoringTeam: FriendSide): void {
    this.goalCooldown = 3.0;
    this.shotActive = false;
    if (scoringTeam === 'home') this.homeScore++;
    else this.awayScore++;

    const scorerSlot =
      this.lastTouchTeam === scoringTeam
        ? this.lastTouchSlot >= 6
          ? scoringTeam === 'home'
            ? 1
            : 4
          : this.lastTouchSlot
        : scoringTeam === 'home'
        ? this.controls.home.activeSlot
        : this.controls.away.activeSlot;

    const shotKmh = Math.max(48, this.lastKickSpeedKmh || 86);
    const isTopBins =
      this.ballPos.y > PITCH.GOAL_HEIGHT * 0.58 &&
      Math.abs(this.ballPos.x) > PITCH.GOAL_HALF_WIDTH * 0.54;
    const elapsedSec = Math.max(1, this.totalDurationSeconds - this.clockSeconds);
    const minute = Math.min(90, Math.max(1, Math.round((elapsedSec / this.totalDurationSeconds) * 90)));

    this.celebrationScorerSlot = scorerSlot;
    this.goalCelebrationTimer = 2.65;
    this.goalReplayPauseTimer = 3.6;
    this.replayDoneHome = false;
    this.replayDoneAway = false;

    this.eventQueue.push({
      type: 'goal',
      scoringTeam,
      scorerSlot,
      shotKmh,
      isTopBins,
      minuteText: `${minute}'`,
    });
  }

  private startSetPiece(
    kind: 'throw_in' | 'corner' | 'goal_kick',
    team: FriendSide,
    spotX: number,
    spotZ: number,
  ): void {
    if (this.setPiece) return;
    this.outCooldown = 0.65;
    this.shotActive = false;
    this.controls.home.chargingKind = 'none';
    this.controls.away.chargingKind = 'none';

    const start = team === 'home' ? 0 : 3;
    const gkTaker = kind === 'goal_kick' ? this.gks.find((g) => g.side === team) : undefined;
    let taker: SimPlayer | undefined;
    if (!gkTaker) {
      let bestD = Infinity;
      for (let i = 0; i < 3; i++) {
        const p = this.players[start + i];
        const d = Math.hypot(p.pos.x - spotX, p.pos.z - spotZ);
        if (d < bestD) {
          bestD = d;
          taker = p;
        }
      }
      if (taker) this.controls[team].activeSlot = taker.slot;
    } else {
      this.controls[team].activeSlot = start;
    }

    const takerSlot = gkTaker ? gkTaker.slot : taker!.slot;
    this.ballPos.set(spotX, kind === 'throw_in' ? 1.55 : PITCH.BALL_RADIUS, spotZ);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.lastTouchSlot = takerSlot;
    this.lastTouchTeam = team;

    const inwardX = kind === 'throw_in' ? -Math.sign(spotX) : -spotX;
    const inwardZ =
      kind === 'throw_in'
        ? team === 'home'
          ? -0.35
          : 0.35
        : kind === 'corner'
        ? -spotZ
        : team === 'home'
        ? -1
        : 1;
    const baseYaw = Math.atan2(inwardX, inwardZ);

    if (gkTaker) {
      gkTaker.vel.set(0, 0, 0);
      gkTaker.yaw = baseYaw;
      gkTaker.pos.set(spotX, 0, spotZ + (team === 'home' ? 0.85 : -0.85));
      gkTaker.anim = 'idle';
      gkTaker.state = 'GUARD';
    } else if (taker) {
      taker.vel.set(0, 0, 0);
      taker.tackleTimer = 0;
      taker.kickCooldown = 0;
      taker.yaw = baseYaw;
      if (kind === 'throw_in') {
        taker.pos.set(spotX + Math.sign(spotX) * 0.45, 0, spotZ);
      } else {
        taker.pos.set(spotX + Math.sign(spotX) * 0.45, 0, spotZ + Math.sign(spotZ) * 0.45);
      }
      taker.anim = 'idle';
    }

    // Spread teammates upfield & push opponents back
    let mateIdx = 0;
    const gkSlots = [-10.5, 10.5, 0];
    for (const p of this.players) {
      if (taker && p.slot === taker.slot) continue;
      p.vel.set(0, 0, 0);
      p.tackleTimer = 0;
      p.anim = 'idle';
      if (p.team === team) {
        const atkSign = team === 'home' ? -1 : 1;
        if (kind === 'corner') {
          p.pos.set(mateIdx === 0 ? -2.2 : 2.6, 0, spotZ + (spotZ < 0 ? 5.2 : -5.2));
        } else if (kind === 'throw_in') {
          p.pos.set(
            THREE.MathUtils.clamp(spotX - Math.sign(spotX) * (5.2 + mateIdx * 5.0), -PITCH.HALF_WIDTH + 2, PITCH.HALF_WIDTH - 2),
            0,
            THREE.MathUtils.clamp(spotZ + atkSign * (mateIdx === 0 ? 3.5 : 8.5), -PITCH.HALF_LENGTH + 3, PITCH.HALF_LENGTH - 3),
          );
        } else {
          const fwdZ = THREE.MathUtils.clamp(spotZ + atkSign * (15.0 + (mateIdx === 2 ? 7.0 : 0)), -PITCH.HALF_LENGTH + 8, PITCH.HALF_LENGTH - 8);
          p.pos.set(gkSlots[mateIdx % gkSlots.length], 0, fwdZ);
        }
        p.yaw = Math.atan2(spotX - p.pos.x, spotZ - p.pos.z);
        mateIdx++;
      } else {
        const dx = p.pos.x - spotX;
        const dz = p.pos.z - spotZ;
        const d = Math.hypot(dx, dz);
        const minOppDist = kind === 'goal_kick' ? 11.5 : 5.5;
        if (d < minOppDist) {
          p.pos.x = THREE.MathUtils.clamp(spotX + (d > 0.1 ? (dx / d) * minOppDist : -Math.sign(spotX) * minOppDist), -PITCH.HALF_WIDTH + 1.5, PITCH.HALF_WIDTH - 1.5);
          p.pos.z = THREE.MathUtils.clamp(spotZ + (d > 0.1 ? (dz / d) * minOppDist : 0), -PITCH.HALF_LENGTH + 2.5, PITCH.HALF_LENGTH - 2.5);
        }
      }
    }

    this.setPiece = {
      kind,
      team,
      spotX,
      spotZ,
      takerSlot,
      timer: 6.5,
    };
    this.eventQueue.push({ type: 'setpiece', kind, team });
  }

  private executeSetPieceRestart(mode: 'pass' | 'through' | 'whip'): void {
    const sp = this.setPiece;
    if (!sp) return;
    this.setPiece = null;
    this.outCooldown = 0.55;

    const gkTaker = sp.takerSlot >= 6 ? this.gks.find((g) => g.slot === sp.takerSlot) : undefined;
    const outfieldTaker = sp.takerSlot < 6 ? this.players[sp.takerSlot] : undefined;
    const takerPos = gkTaker ? gkTaker.pos : outfieldTaker!.pos;
    const takerYaw = gkTaker ? gkTaker.yaw : outfieldTaker!.yaw;
    const start = sp.team === 'home' ? 0 : 3;
    const inp = this.controls[sp.team].input;

    let aimX = Math.sin(takerYaw);
    let aimZ = Math.cos(takerYaw);
    if (Math.hypot(inp.moveX, inp.moveZ) > 0.18) {
      const l = Math.hypot(inp.moveX, inp.moveZ);
      aimX = inp.moveX / l;
      aimZ = inp.moveZ / l;
    }

    let targetMate: SimPlayer | null = null;
    let bestScore = -999;
    for (let i = 0; i < 3; i++) {
      const m = this.players[start + i];
      if (m.slot === sp.takerSlot) continue;
      const toM = this._v2.subVectors(m.pos, takerPos);
      const d = toM.length();
      if (d < 0.5) continue;
      toM.divideScalar(d);
      const score = toM.x * aimX + toM.z * aimZ;
      if (score > bestScore) {
        bestScore = score;
        targetMate = m;
      }
    }

    const targetPos = this._v3.set(sp.spotX + aimX * 9, 0, sp.spotZ + aimZ * 9);
    if (sp.kind === 'corner' && mode === 'whip') {
      targetPos.set(0, 0, sp.spotZ < 0 ? -PITCH.HALF_LENGTH + 4.8 : PITCH.HALF_LENGTH - 4.8);
    } else if (targetMate) {
      targetPos.copy(targetMate.pos);
    }

    const dir = targetPos.sub(this.ballPos);
    dir.y = 0;
    const dist = Math.max(2.5, dir.length());
    dir.normalize();
    if (gkTaker) {
      gkTaker.yaw = Math.atan2(dir.x, dir.z);
      gkTaker.saveCooldown = 0.45;
    } else if (outfieldTaker) {
      outfieldTaker.yaw = Math.atan2(dir.x, dir.z);
      outfieldTaker.kickCooldown = 0.45;
    }

    let speed = THREE.MathUtils.clamp(dist * 0.95, 9.5, 16.5);
    let vy = 1.6;
    const spin = this._spin.set(0, 0, 0);

    if (sp.kind === 'throw_in') {
      speed = THREE.MathUtils.clamp(dist * 0.92, 8.8, 13.5);
      vy = 3.5;
      this.ballPos.set(sp.spotX, 1.65, sp.spotZ);
    } else if (sp.kind === 'corner') {
      speed = mode === 'whip' ? 15.8 : 13.8;
      vy = mode === 'through' || mode === 'whip' ? 5.6 : 3.2;
      const curlSign = sp.spotX >= 0 ? -1 : 1;
      spin.set(dir.z * 2.5, curlSign * 11.5, -dir.x * 2.5);
      this.ballPos.set(sp.spotX, PITCH.BALL_RADIUS, sp.spotZ);
    } else {
      speed = THREE.MathUtils.clamp(dist * 0.85, 14.0, 21.0);
      vy = 4.6;
      this.ballPos.set(sp.spotX, PITCH.BALL_RADIUS, sp.spotZ);
    }

    const vel = dir.multiplyScalar(speed);
    vel.y = vy;
    this.kickBall(vel, spin, sp.takerSlot, sp.team, false);
    if (targetMate) {
      this.controls[sp.team].activeSlot = targetMate.slot;
    }
    this.eventQueue.push({
      type: 'kick',
      slot: sp.takerSlot,
      power: sp.kind === 'throw_in' ? 0.28 : 0.65,
      kind: sp.kind === 'throw_in' ? 'throw' : 'pass',
    });

    if (targetMate) {
      this.controls[sp.team].activeSlot = targetMate.slot;
    }
  }

  private dampAngle(current: number, target: number, lambda: number, dt: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  public getSnapshot(): MpMatchSnapshot {
    this.seq++;
    const actors: MpActorState[] = [];
    for (const p of this.players) {
      actors.push({
        slot: p.slot,
        x: Math.round(p.pos.x * 100) / 100,
        y: Math.round(p.pos.y * 100) / 100,
        z: Math.round(p.pos.z * 100) / 100,
        yaw: Math.round(p.yaw * 1000) / 1000,
        vx: Math.round(p.vel.x * 100) / 100,
        vz: Math.round(p.vel.z * 100) / 100,
        stamina: Math.round(p.stamina),
        anim: p.anim,
      });
    }
    for (const gk of this.gks) {
      actors.push({
        slot: gk.slot,
        x: Math.round(gk.pos.x * 100) / 100,
        y: Math.round(gk.pos.y * 100) / 100,
        z: Math.round(gk.pos.z * 100) / 100,
        yaw: Math.round(gk.yaw * 1000) / 1000,
        vx: Math.round(gk.vel.x * 100) / 100,
        vz: Math.round(gk.vel.z * 100) / 100,
        stamina: 100,
        anim: gk.anim,
      });
    }

    return {
      seq: this.seq,
      clockSeconds: Math.round(this.clockSeconds * 10) / 10,
      isGoldenGoal: this.isGoldenGoal,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      homeActiveSlot: this.controls.home.activeSlot,
      awayActiveSlot: this.controls.away.activeSlot,
      homeCharge: Math.round(this.controls.home.chargeLevel * 100) / 100,
      homeChargeKind: this.controls.home.chargingKind,
      awayCharge: Math.round(this.controls.away.chargeLevel * 100) / 100,
      awayChargeKind: this.controls.away.chargingKind,
      ball: {
        x: Math.round(this.ballPos.x * 1000) / 1000,
        y: Math.round(this.ballPos.y * 1000) / 1000,
        z: Math.round(this.ballPos.z * 1000) / 1000,
        vx: Math.round(this.ballVel.x * 100) / 100,
        vy: Math.round(this.ballVel.y * 100) / 100,
        vz: Math.round(this.ballVel.z * 100) / 100,
        sx: Math.round(this.ballSpin.x * 100) / 100,
        sy: Math.round(this.ballSpin.y * 100) / 100,
        sz: Math.round(this.ballSpin.z * 100) / 100,
        qx: Math.round(this.ballQuat.x * 1000) / 1000,
        qy: Math.round(this.ballQuat.y * 1000) / 1000,
        qz: Math.round(this.ballQuat.z * 1000) / 1000,
        qw: Math.round(this.ballQuat.w * 1000) / 1000,
        lastTouchTeam: this.lastTouchTeam,
        lastTouchSlot: this.lastTouchSlot,
      },
      setPiece: this.setPiece
        ? {
            kind: this.setPiece.kind,
            team: this.setPiece.team,
            spotX: this.setPiece.spotX,
            spotZ: this.setPiece.spotZ,
          }
        : null,
      celebrationTimer: this.goalCelebrationTimer,
      celebrationScorerSlot: this.celebrationScorerSlot,
      actors,
      stats: { ...this.stats },
    };
  }
}
