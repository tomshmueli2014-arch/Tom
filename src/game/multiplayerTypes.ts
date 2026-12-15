export type FriendSide = 'home' | 'away';

export interface FriendSquadSetup {
  playerName: string;
  squadSource: 'legends' | 'club';
  outfieldIds: [string, string, string];
  gkId: string;
  ovr: number;
}

export interface FriendRoomMember {
  side: FriendSide;
  name: string;
  connected: boolean;
  ready: boolean;
  squad: FriendSquadSetup;
}

export interface FriendRoomSnapshot {
  code: string;
  status: 'waiting' | 'ready' | 'playing' | 'fulltime';
  matchDurationSec: number;
  atmosphere: 'midday' | 'sunset' | 'night';
  difficulty: 'beginner' | 'amateur' | 'pro' | 'worldclass';
  home: FriendRoomMember;
  away: FriendRoomMember | null;
}

export interface MpInputPacket {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  aimX: number;
}

export type MpActionType =
  | 'shoot_start'
  | 'shoot_release'
  | 'finesse_start'
  | 'finesse_release'
  | 'pass'
  | 'through'
  | 'skill'
  | 'tackle'
  | 'switch';

export interface MpActorState {
  slot: number; // 0..2 home outfield, 3..5 away outfield, 6 home gk, 7 away gk
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  stamina: number;
  anim: string;
}

export interface MpMatchSnapshot {
  seq: number;
  clockSeconds: number;
  isGoldenGoal: boolean;
  homeScore: number;
  awayScore: number;
  homeActiveSlot: number;
  awayActiveSlot: number;
  homeCharge: number;
  homeChargeKind: 'none' | 'normal' | 'finesse';
  awayCharge: number;
  awayChargeKind: 'none' | 'normal' | 'finesse';
  ball: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    sx: number;
    sy: number;
    sz: number;
    qx: number;
    qy: number;
    qz: number;
    qw: number;
    lastTouchTeam: FriendSide;
    lastTouchSlot: number;
  };
  setPiece: {
    kind: 'throw_in' | 'corner' | 'goal_kick';
    team: FriendSide;
    spotX: number;
    spotZ: number;
  } | null;
  celebrationTimer: number;
  celebrationScorerSlot: number | null;
  actors: MpActorState[];
  stats: {
    homeShots: number;
    awayShots: number;
    homeOnTarget: number;
    awayOnTarget: number;
    homeSaves: number;
    awaySaves: number;
    homePasses: number;
    awayPasses: number;
    homePossessionFrames: number;
    awayPossessionFrames: number;
    topShotKmh: number;
    lastShotKmh: number;
    lastShotCurveDeg: number;
  };
}

export type MpMatchEvent =
  | {
      type: 'kick';
      slot: number;
      power: number;
      kind: 'pass' | 'through' | 'shot' | 'finesse' | 'throw' | 'tackle' | 'gk_throw';
    }
  | { type: 'skill'; slot: number }
  | { type: 'tackle'; slot: number }
  | { type: 'gk_dive'; side: FriendSide; dir: 'left' | 'right' }
  | { type: 'gk_catch'; side: FriendSide }
  | { type: 'save'; gkSide: FriendSide; kind: 'caught' | 'parried'; shotKmh: number }
  | { type: 'post'; x: number; y: number; z: number }
  | { type: 'net'; defendingSide: FriendSide; x: number; y: number; z: number; speed: number }
  | {
      type: 'goal';
      scoringTeam: FriendSide;
      scorerSlot: number;
      shotKmh: number;
      isTopBins: boolean;
      minuteText: string;
    }
  | { type: 'kickoff' }
  | { type: 'setpiece'; kind: 'throw_in' | 'corner' | 'goal_kick'; team: FriendSide }
  | { type: 'golden_goal' }
  | { type: 'fulltime'; homeScore: number; awayScore: number }
  | { type: 'transient'; text: string };

export type ClientToServerMsg =
  | {
      type: 'room:create';
      squad: FriendSquadSetup;
      matchDurationSec: number;
      atmosphere: 'midday' | 'sunset' | 'night';
      difficulty: 'beginner' | 'amateur' | 'pro' | 'worldclass';
    }
  | {
      type: 'room:join';
      code: string;
      squad: FriendSquadSetup;
    }
  | {
      type: 'room:update_squad';
      squad: FriendSquadSetup;
    }
  | {
      type: 'room:update_settings';
      matchDurationSec?: number;
      atmosphere?: 'midday' | 'sunset' | 'night';
      difficulty?: 'beginner' | 'amateur' | 'pro' | 'worldclass';
    }
  | {
      type: 'room:ready';
      ready: boolean;
    }
  | {
      type: 'room:start_match';
    }
  | {
      type: 'room:rematch';
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'match:input';
      input: MpInputPacket;
    }
  | {
      type: 'match:action';
      action: MpActionType;
      power?: number;
    }
  | {
      type: 'match:goal_replay_done';
    };

export type ServerToClientMsg =
  | {
      type: 'room:joined';
      side: FriendSide;
      room: FriendRoomSnapshot;
    }
  | {
      type: 'room:state';
      room: FriendRoomSnapshot;
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'room:peer_left';
      message: string;
    }
  | {
      type: 'match:started';
      room: FriendRoomSnapshot;
    }
  | {
      type: 'match:snapshot';
      snapshot: MpMatchSnapshot;
    }
  | {
      type: 'match:event';
      event: MpMatchEvent;
    };
