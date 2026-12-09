import * as THREE from 'three';
import { PlayerAnimState, ReplayOneShotKind } from './PlayerModel';
import { PITCH, TeamSide } from './types';

export interface ReplayActorSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speed: number;
  anim: PlayerAnimState;
  visible: boolean;
  oneShotSeq: number;
  oneShotKind: ReplayOneShotKind | null;
}

export interface ReplaySnapshot {
  dt: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  ballQx: number;
  ballQy: number;
  ballQz: number;
  ballQw: number;
  netSide: TeamSide | null;
  netStrength: number;
  actorCount: number;
  actors: ReplayActorSnapshot[];
}

export interface InterpolatedReplaySample {
  frameIndexA: number;
  alpha: number;
  ballPos: THREE.Vector3;
  ballVel: THREE.Vector3;
  ballQuat: THREE.Quaternion;
  netSide: TeamSide | null;
  netStrength: number;
  actorCount: number;
  actors: ReplayActorSnapshot[];
}

/**
 * Fixed-capacity Circular Ring Buffer for Instant Replay.
 *
 * Pre-allocates 450 snapshot slots (~15 seconds at 30 snapshots/sec), with 8 pre-allocated
 * actor structs per slot, achieving zero heap allocations during live gameplay and smooth
 * linear/quaternion-slerp interpolation during variable-speed replay & scrubbing.
 */
export class ReplayRingBuffer {
  public readonly capacity: number;
  public readonly maxActorsPerFrame: number;
  public readonly sampleInterval: number; // e.g., 1 / 30 s

  private readonly frames: ReplaySnapshot[];
  private head = 0;
  private count = 0;
  private captureAccum = 0;

  // Frozen playback window bounds
  private readStart = 0;
  private readCount = 0;
  private totalDuration = 0;

  // Pending one-shot net ripple marker for the next snapshot
  private pendingNetSide: TeamSide | null = null;
  private pendingNetStrength = 0;

  // Pre-allocated interpolation scratch objects (zero GC)
  private readonly _qA = new THREE.Quaternion();
  private readonly _qB = new THREE.Quaternion();
  private readonly sampleOut: InterpolatedReplaySample;

  constructor(capacity = 450, maxActorsPerFrame = 8, sampleHz = 30) {
    this.capacity = capacity;
    this.maxActorsPerFrame = maxActorsPerFrame;
    this.sampleInterval = 1 / sampleHz;
    this.frames = new Array<ReplaySnapshot>(capacity);

    const outActors: ReplayActorSnapshot[] = new Array<ReplayActorSnapshot>(maxActorsPerFrame);
    for (let j = 0; j < maxActorsPerFrame; j++) {
      outActors[j] = {
        id: '',
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        yaw: 0,
        speed: 0,
        anim: 'idle',
        visible: false,
        oneShotSeq: 0,
        oneShotKind: null,
      };
    }

    this.sampleOut = {
      frameIndexA: 0,
      alpha: 0,
      ballPos: new THREE.Vector3(0, PITCH.BALL_RADIUS, 0),
      ballVel: new THREE.Vector3(),
      ballQuat: new THREE.Quaternion(),
      netSide: null,
      netStrength: 0,
      actorCount: 0,
      actors: outActors,
    };

    for (let i = 0; i < capacity; i++) {
      const actors: ReplayActorSnapshot[] = new Array<ReplayActorSnapshot>(maxActorsPerFrame);
      for (let j = 0; j < maxActorsPerFrame; j++) {
        actors[j] = {
          id: '',
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vz: 0,
          yaw: 0,
          speed: 0,
          anim: 'idle',
          visible: false,
          oneShotSeq: 0,
          oneShotKind: null,
        };
      }
      this.frames[i] = {
        dt: this.sampleInterval,
        ballX: 0,
        ballY: PITCH.BALL_RADIUS,
        ballZ: 0,
        ballVx: 0,
        ballVy: 0,
        ballVz: 0,
        ballQx: 0,
        ballQy: 0,
        ballQz: 0,
        ballQw: 1,
        netSide: null,
        netStrength: 0,
        actorCount: 0,
        actors,
      };
    }
  }

  public reset(): void {
    this.head = 0;
    this.count = 0;
    this.captureAccum = 0;
    this.readStart = 0;
    this.readCount = 0;
    this.totalDuration = 0;
    this.pendingNetSide = null;
    this.pendingNetStrength = 0;
  }

  public markNetImpact(side: TeamSide, strength: number): void {
    this.pendingNetSide = side;
    this.pendingNetStrength = strength;
  }

  public get recordedFrames(): number {
    return this.count;
  }

  public get playbackDuration(): number {
    return this.totalDuration;
  }

  /**
   * Accumulates frame dt and writes at fixed sampleInterval (default 30Hz -> 15s history).
   * Returns true if a snapshot was written.
   */
  public stepCapture(
    dt: number,
    writer: (frame: ReplaySnapshot, fixedDt: number) => void,
    forceImmediate = false,
  ): boolean {
    this.captureAccum += Math.min(dt, 0.06);
    if (!forceImmediate && this.captureAccum < this.sampleInterval) {
      return false;
    }

    const stepDt = forceImmediate ? Math.max(0.008, dt) : this.sampleInterval;
    if (this.captureAccum >= this.sampleInterval) {
      this.captureAccum -= this.sampleInterval;
      if (this.captureAccum > this.sampleInterval * 2) {
        this.captureAccum = 0;
      }
    }

    const slot = this.frames[this.head];
    slot.dt = stepDt;
    slot.netSide = this.pendingNetSide;
    slot.netStrength = this.pendingNetStrength;
    this.pendingNetSide = null;
    this.pendingNetStrength = 0;

    writer(slot, stepDt);

    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
    return true;
  }

  /**
   * Locks the most recent `maxSeconds` window from the ring buffer for playback.
   */
  public freezeWindow(maxSeconds = 7.5): ReplaySnapshot | null {
    if (this.count < 4) {
      this.readCount = 0;
      this.totalDuration = 0;
      return null;
    }

    const maxFrames = Math.min(this.count, Math.max(6, Math.round(maxSeconds / this.sampleInterval)));
    this.readStart = (this.head - maxFrames + this.capacity) % this.capacity;
    this.readCount = maxFrames;

    let dur = 0;
    for (let i = 0; i < maxFrames; i++) {
      dur += this.frames[(this.readStart + i) % this.capacity].dt;
    }
    this.totalDuration = dur;
    return this.frames[this.readStart];
  }

  /**
   * Interpolates ball and all actor transforms at `timeCursor` inside the frozen replay window.
   */
  public sampleAtTime(timeCursor: number): InterpolatedReplaySample | null {
    if (this.readCount < 2 || this.totalDuration <= 0.01) return null;

    const clampedTime = THREE.MathUtils.clamp(timeCursor, 0, this.totalDuration);
    let acc = 0;
    let idxA = 0;
    for (let i = 0; i < this.readCount - 1; i++) {
      const fdt = this.frames[(this.readStart + i) % this.capacity].dt;
      if (acc + fdt >= clampedTime) {
        idxA = i;
        break;
      }
      acc += fdt;
      idxA = i;
    }

    const idxB = Math.min(this.readCount - 1, idxA + 1);
    const frameA = this.frames[(this.readStart + idxA) % this.capacity];
    const frameB = this.frames[(this.readStart + idxB) % this.capacity];
    const alpha = THREE.MathUtils.clamp((clampedTime - acc) / Math.max(0.004, frameA.dt), 0, 1);

    const out = this.sampleOut;
    out.frameIndexA = idxA;
    out.alpha = alpha;

    out.ballPos.set(
      THREE.MathUtils.lerp(frameA.ballX, frameB.ballX, alpha),
      THREE.MathUtils.lerp(frameA.ballY, frameB.ballY, alpha),
      THREE.MathUtils.lerp(frameA.ballZ, frameB.ballZ, alpha),
    );
    out.ballVel.set(
      THREE.MathUtils.lerp(frameA.ballVx, frameB.ballVx, alpha),
      THREE.MathUtils.lerp(frameA.ballVy, frameB.ballVy, alpha),
      THREE.MathUtils.lerp(frameA.ballVz, frameB.ballVz, alpha),
    );
    this._qA.set(frameA.ballQx, frameA.ballQy, frameA.ballQz, frameA.ballQw);
    this._qB.set(frameB.ballQx, frameB.ballQy, frameB.ballQz, frameB.ballQw);
    out.ballQuat.slerpQuaternions(this._qA, this._qB, alpha);

    out.netSide = frameA.netSide;
    out.netStrength = frameA.netStrength;
    out.actorCount = frameA.actorCount;

    for (let i = 0; i < frameA.actorCount; i++) {
      const a = frameA.actors[i];
      const b = i < frameB.actorCount ? frameB.actors[i] : a;
      const dst = out.actors[i];
      dst.id = a.id;
      dst.x = THREE.MathUtils.lerp(a.x, b.x, alpha);
      dst.y = THREE.MathUtils.lerp(a.y, b.y, alpha);
      dst.z = THREE.MathUtils.lerp(a.z, b.z, alpha);
      dst.vx = THREE.MathUtils.lerp(a.vx, b.vx, alpha);
      dst.vz = THREE.MathUtils.lerp(a.vz, b.vz, alpha);

      let yawDiff = b.yaw - a.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      dst.yaw = a.yaw + yawDiff * alpha;

      dst.speed = THREE.MathUtils.lerp(a.speed, b.speed, alpha);
      dst.anim = a.anim;
      dst.visible = a.visible;
      dst.oneShotSeq = a.oneShotSeq;
      dst.oneShotKind = a.oneShotKind;
    }

    return out;
  }
}
