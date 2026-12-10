import * as THREE from 'three';
import { PITCH, PitchDimensions, PlayerId, TeamSide } from './types';

export type FoulSeverityLevel = 'minor' | 'moderate' | 'severe';
export type CardOutcome = 'none' | 'yellow' | 'second_yellow_red' | 'red';

export interface TackleFoulInput {
  tacklerId: PlayerId;
  tacklerTeam: TeamSide;
  tacklerPos: THREE.Vector3;
  tacklerVel: THREE.Vector3;
  tacklerYaw: number;
  victimId: PlayerId;
  victimTeam: TeamSide;
  victimPos: THREE.Vector3;
  victimYaw: number;
  ballPos: THREE.Vector3;
  ballLastTouchTeam: TeamSide;
  /** Number of defending outfield players closer to victim's target goal than the victim */
  defendersAheadCount: number;
}

export interface FoulDecision {
  isFoul: boolean;
  hitBallFirst: boolean;
  fromBehindDot: number;
  impactSpeed: number;
  severityScore: number;
  severity: FoulSeverityLevel;
  card: CardOutcome;
  inPenaltyBox: boolean;
  isDogso: boolean;
  restartKind: 'free_kick' | 'penalty';
  awardingTeam: TeamSide;
  spotX: number;
  spotZ: number;
  sentOff: boolean;
}

export interface PlayerDisciplineRecord {
  yellowCards: number;
  redCard: boolean;
  sentOff: boolean;
}

/**
 * Evaluates tackle collisions for fouls & manages per-player Yellow/Red Card state machine.
 */
export class RefereeSystem {
  private readonly records = new Map<PlayerId, PlayerDisciplineRecord>();
  private pitch: PitchDimensions = PITCH;
  private homeSentOffCount = 0;
  private awaySentOffCount = 0;
  private homeYellowCount = 0;
  private awayYellowCount = 0;

  public setPitch(pitch: PitchDimensions): void {
    this.pitch = pitch;
  }

  public reset(): void {
    this.records.clear();
    this.homeSentOffCount = 0;
    this.awaySentOffCount = 0;
    this.homeYellowCount = 0;
    this.awayYellowCount = 0;
  }

  public getRecord(playerId: PlayerId): PlayerDisciplineRecord {
    let rec = this.records.get(playerId);
    if (!rec) {
      rec = { yellowCards: 0, redCard: false, sentOff: false };
      this.records.set(playerId, rec);
    }
    return rec;
  }

  public isSentOff(playerId: PlayerId): boolean {
    return this.records.get(playerId)?.sentOff === true;
  }

  public getTeamCounts(team: TeamSide): { yellows: number; reds: number } {
    return team === 'home'
      ? { yellows: this.homeYellowCount, reds: this.homeSentOffCount }
      : { yellows: this.awayYellowCount, reds: this.awaySentOffCount };
  }

  /**
   * Computes whether a tackle collision constitutes a foul, calculates its severity score,
   * checks penalty area & DOGSO (Denying Obvious Goal-Scoring Opportunity), and advances the
   * card state machine (`none` -> `yellow` -> `second_yellow_red` or direct `red`).
   */
  public evaluateTackleCollision(input: TackleFoulInput): FoulDecision | null {
    const dxV = input.victimPos.x - input.tacklerPos.x;
    const dzV = input.victimPos.z - input.tacklerPos.z;
    const victimDist = Math.hypot(dxV, dzV);

    // Must actually make real physical tackle contact inside the inner body hitbox
    if (victimDist > 0.94) return null;

    // 1. Check whether tackler won/hit the ball cleanly BEFORE body contact
    const bootX = input.tacklerPos.x + Math.sin(input.tacklerYaw) * 0.48;
    const bootZ = input.tacklerPos.z + Math.cos(input.tacklerYaw) * 0.48;
    const ballDistToBoot = Math.hypot(input.ballPos.x - bootX, input.ballPos.z - bootZ);
    const ballDistToCenter = Math.hypot(
      input.ballPos.x - input.tacklerPos.x,
      input.ballPos.z - input.tacklerPos.z,
    );
    const hitBallFirst =
      input.ballPos.y < 1.2 &&
      (input.ballLastTouchTeam === input.tacklerTeam ||
        ballDistToBoot < 0.88 ||
        (ballDistToCenter < victimDist + 0.05 && ballDistToCenter < 1.22));

    // 2. Tackler speed / momentum at impact
    const impactSpeed = Math.hypot(input.tacklerVel.x, input.tacklerVel.z);

    // 3. Approach angle relative to victim's facing direction (+1 = straight from behind)
    const vFwdX = Math.sin(input.victimYaw);
    const vFwdZ = Math.cos(input.victimYaw);
    const invD = victimDist > 1e-4 ? 1 / victimDist : 1;
    const dirToVictimX = dxV * invD;
    const dirToVictimZ = dzV * invD;
    const fromBehindDot = dirToVictimX * vFwdX + dirToVictimZ * vFwdZ;
    const rearFactor = THREE.MathUtils.clamp((fromBehindDot - 0.18) / 0.82, 0, 1);

    // Clean ball-winning tackles or light shoulder brushes from front/side are always legal
    if (hitBallFirst && rearFactor < 0.78 && impactSpeed < 9.6) {
      return null;
    }
    if (victimDist > 0.74 && rearFactor < 0.42 && impactSpeed < 7.0) {
      return null;
    }

    // Only call fouls when opponent has/contested possession or tackle is genuinely reckless from behind
    const victimHasPossession =
      input.ballLastTouchTeam === input.victimTeam &&
      Math.hypot(input.ballPos.x - input.victimPos.x, input.ballPos.z - input.victimPos.z) < 1.95;

    if (!victimHasPossession && impactSpeed < 6.8 && rearFactor < 0.60) {
      return null;
    }

    // 4. Pitch location: check if foul occurs inside the defending team's penalty area
    const p = this.pitch;
    const victimGoalZ = input.victimTeam === 'home' ? -p.HALF_LENGTH : p.HALF_LENGTH;
    const inPenaltyBox =
      Math.abs(input.victimPos.x) <= p.PENALTY_AREA_WIDTH * 0.5 + 0.15 &&
      (input.victimTeam === 'home'
        ? input.victimPos.z <= victimGoalZ + p.PENALTY_AREA_DEPTH
        : input.victimPos.z >= victimGoalZ - p.PENALTY_AREA_DEPTH);

    // 5. DOGSO: Denying an Obvious Goal-Scoring Opportunity (clear through on goal with 0 defenders ahead)
    const distToTargetGoal = Math.abs(victimGoalZ - input.victimPos.z);
    const isDogso =
      victimHasPossession &&
      !hitBallFirst &&
      distToTargetGoal < 22.0 &&
      Math.abs(input.victimPos.x) < 15.0 &&
      input.defendersAheadCount === 0 &&
      fromBehindDot > 0.05;

    // 6. Compute continuous Severity Score (0..100+):
    //    < 38 = play on; 38..67 = Minor Foul (Free Kick); 68..91 = Yellow Card; >= 92 or DOGSO = Red Card
    const speedFactor = THREE.MathUtils.clamp((impactSpeed - 3.0) / 5.8, 0, 1);
    const severityScore = Math.round(
      12 +
        speedFactor * 30 +
        rearFactor * 38 +
        (hitBallFirst ? -22 : 16) +
        (isDogso ? 34 : 0),
    );

    if (severityScore < 38 && !isDogso) {
      return null;
    }

    let severity: FoulSeverityLevel = 'minor';
    if (severityScore >= 92 || isDogso) {
      severity = 'severe';
    } else if (severityScore >= 68) {
      severity = 'moderate';
    }

    // 7. Advance per-player Card State Machine
    const rec = this.getRecord(input.tacklerId);
    let card: CardOutcome = 'none';
    if (severity === 'severe') {
      card = 'red';
      rec.redCard = true;
      rec.sentOff = true;
    } else if (severity === 'moderate') {
      rec.yellowCards += 1;
      if (input.tacklerTeam === 'home') this.homeYellowCount++;
      else this.awayYellowCount++;

      if (rec.yellowCards >= 2) {
        card = 'second_yellow_red';
        rec.redCard = true;
        rec.sentOff = true;
      } else {
        card = 'yellow';
      }
    }

    if (rec.sentOff) {
      if (input.tacklerTeam === 'home') this.homeSentOffCount++;
      else this.awaySentOffCount++;
    }

    const spotX = inPenaltyBox
      ? 0
      : THREE.MathUtils.clamp(input.victimPos.x, -p.HALF_WIDTH + 1.5, p.HALF_WIDTH - 1.5);
    const spotZ = inPenaltyBox
      ? input.victimTeam === 'home'
        ? -p.HALF_LENGTH + p.PENALTY_SPOT_DIST
        : p.HALF_LENGTH - p.PENALTY_SPOT_DIST
      : THREE.MathUtils.clamp(input.victimPos.z, -p.HALF_LENGTH + 2.2, p.HALF_LENGTH - 2.2);

    return {
      isFoul: true,
      hitBallFirst,
      fromBehindDot,
      impactSpeed,
      severityScore,
      severity,
      card,
      inPenaltyBox,
      isDogso,
      restartKind: inPenaltyBox ? 'penalty' : 'free_kick',
      awardingTeam: input.victimTeam,
      spotX,
      spotZ,
      sentOff: rec.sentOff,
    };
  }
}
