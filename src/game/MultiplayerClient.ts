import type {
  ClientToServerMsg,
  FriendRoomSnapshot,
  FriendSide,
  FriendSquadSetup,
  MpActionType,
  MpInputPacket,
  MpMatchEvent,
  MpMatchSnapshot,
  ServerToClientMsg,
} from './multiplayerTypes';

export interface MultiplayerUIListeners {
  onConnectionChange?: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onRoomJoined?: (side: FriendSide, room: FriendRoomSnapshot) => void;
  onRoomUpdate?: (room: FriendRoomSnapshot) => void;
  onMatchStarted?: (room: FriendRoomSnapshot, side: FriendSide) => void;
  onPeerLeft?: (message: string) => void;
  onError?: (message: string) => void;
}

export interface MultiplayerMatchListeners {
  onSnapshot: (snapshot: MpMatchSnapshot) => void;
  onEvent: (event: MpMatchEvent) => void;
  onDisconnected: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private connectPromise: Promise<void> | null = null;
  private status: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
  public mySide: FriendSide | null = null;
  public currentRoom: FriendRoomSnapshot | null = null;

  private uiListeners: MultiplayerUIListeners = {};
  private matchListeners: MultiplayerMatchListeners | null = null;
  private matchStartedHandler: ((room: FriendRoomSnapshot, side: FriendSide) => void) | null = null;

  public setUIListeners(listeners: MultiplayerUIListeners): void {
    this.uiListeners = listeners;
  }

  public setMatchStartedHandler(
    handler: ((room: FriendRoomSnapshot, side: FriendSide) => void) | null,
  ): void {
    this.matchStartedHandler = handler;
  }

  public setMatchListeners(listeners: MultiplayerMatchListeners | null): void {
    this.matchListeners = listeners;
  }

  private setStatus(next: 'disconnected' | 'connecting' | 'connected'): void {
    this.status = next;
    this.uiListeners.onConnectionChange?.(next);
  }

  public async ensureConnected(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.setStatus('connecting');
    this.connectPromise = new Promise<void>((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      let settled = false;

      ws.onopen = () => {
        settled = true;
        this.connectPromise = null;
        this.setStatus('connected');
        resolve();
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMsg;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMsg;
        } catch {
          return;
        }
        this.handleServerMessage(msg);
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          this.setStatus('disconnected');
          reject(new Error('Could not connect to multiplayer server.'));
        }
      };

      ws.onclose = () => {
        const wasPlaying = this.currentRoom?.status === 'playing';
        this.ws = null;
        this.connectPromise = null;
        this.setStatus('disconnected');
        if (wasPlaying) {
          this.matchListeners?.onDisconnected('Connection to match server lost.');
        }
      };
    });

    return this.connectPromise;
  }

  private handleServerMessage(msg: ServerToClientMsg): void {
    switch (msg.type) {
      case 'room:joined':
        this.mySide = msg.side;
        this.currentRoom = msg.room;
        this.uiListeners.onRoomJoined?.(msg.side, msg.room);
        break;
      case 'room:state':
        this.currentRoom = msg.room;
        this.uiListeners.onRoomUpdate?.(msg.room);
        break;
      case 'room:error':
        this.uiListeners.onError?.(msg.message);
        break;
      case 'room:peer_left':
        if (this.currentRoom && this.mySide === 'away') {
          this.currentRoom = null;
          this.mySide = null;
        }
        this.uiListeners.onPeerLeft?.(msg.message);
        this.matchListeners?.onDisconnected(msg.message);
        break;
      case 'match:started':
        this.currentRoom = msg.room;
        if (this.mySide) {
          this.uiListeners.onMatchStarted?.(msg.room, this.mySide);
          this.matchStartedHandler?.(msg.room, this.mySide);
        }
        break;
      case 'match:snapshot':
        this.matchListeners?.onSnapshot(msg.snapshot);
        break;
      case 'match:event':
        this.matchListeners?.onEvent(msg.event);
        break;
    }
  }

  private send(msg: ClientToServerMsg): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(msg));
  }

  public async createRoom(
    squad: FriendSquadSetup,
    matchDurationSec: number,
    atmosphere: 'midday' | 'sunset' | 'night',
    difficulty: 'beginner' | 'amateur' | 'pro' | 'worldclass',
  ): Promise<void> {
    await this.ensureConnected();
    this.send({
      type: 'room:create',
      squad,
      matchDurationSec,
      atmosphere,
      difficulty,
    });
  }

  public async joinRoom(code: string, squad: FriendSquadSetup): Promise<void> {
    await this.ensureConnected();
    this.send({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      squad,
    });
  }

  public updateSquad(squad: FriendSquadSetup): void {
    this.send({ type: 'room:update_squad', squad });
  }

  public updateSettings(settings: {
    matchDurationSec?: number;
    atmosphere?: 'midday' | 'sunset' | 'night';
    difficulty?: 'beginner' | 'amateur' | 'pro' | 'worldclass';
  }): void {
    this.send({ type: 'room:update_settings', ...settings });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public startMatch(): void {
    this.send({ type: 'room:start_match' });
  }

  public requestRematch(): void {
    this.send({ type: 'room:rematch' });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.mySide = null;
    this.currentRoom = null;
    this.matchListeners = null;
  }

  public sendInput(input: MpInputPacket): void {
    this.send({ type: 'match:input', input });
  }

  public sendAction(action: MpActionType, power?: number): void {
    this.send({ type: 'match:action', action, power });
  }

  public sendGoalReplayDone(): void {
    this.send({ type: 'match:goal_replay_done' });
  }

  public disconnect(): void {
    this.leaveRoom();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  public isConnected(): boolean {
    return this.status === 'connected';
  }
}
