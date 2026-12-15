import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { FriendMatchSim } from './server/FriendMatchSim.ts';
import type {
  ClientToServerMsg,
  FriendRoomMember,
  FriendRoomSnapshot,
  FriendSide,
  FriendSquadSetup,
  ServerToClientMsg,
} from './src/game/multiplayerTypes.ts';

interface InternalRoom {
  code: string;
  status: 'waiting' | 'ready' | 'playing' | 'fulltime';
  matchDurationSec: number;
  atmosphere: 'midday' | 'sunset' | 'night';
  difficulty: 'beginner' | 'amateur' | 'pro' | 'worldclass';
  home: FriendRoomMember;
  away: FriendRoomMember | null;
  homeWs: WebSocket | null;
  awayWs: WebSocket | null;
  sim: FriendMatchSim | null;
  lastActivityAt: number;
  tickCount: number;
}

interface SocketSession {
  roomCode: string | null;
  side: FriendSide | null;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 500;
const ROOM_TTL_MS = 30 * 60 * 1000;

const rooms = new Map<string, InternalRoom>();
const sessions = new WeakMap<WebSocket, SocketSession>();

function generateInviteCode(): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeSquad(raw: unknown, fallbackName: string): FriendSquadSetup {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawIds = Array.isArray(obj.outfieldIds) ? obj.outfieldIds : [];
  const outfieldIds: [string, string, string] = [
    sanitizeId(rawIds[0], 'messi'),
    sanitizeId(rawIds[1], 'ronaldo'),
    sanitizeId(rawIds[2], 'pele'),
  ];
  const ovrNum = typeof obj.ovr === 'number' && Number.isFinite(obj.ovr) ? Math.round(obj.ovr) : 92;
  return {
    playerName: sanitizeName(obj.playerName, fallbackName),
    squadSource: obj.squadSource === 'club' ? 'club' : 'legends',
    outfieldIds,
    gkId: sanitizeId(obj.gkId, 'gk_home'),
    ovr: Math.max(60, Math.min(99, ovrNum)),
  };
}

function sanitizeDuration(raw: unknown): number {
  if (raw === 120 || raw === 180 || raw === 300) return raw;
  return 180;
}

function sanitizeAtmo(raw: unknown): 'midday' | 'sunset' | 'night' {
  if (raw === 'midday' || raw === 'sunset' || raw === 'night') return raw;
  return 'night';
}

function sanitizeDiff(raw: unknown): 'beginner' | 'amateur' | 'pro' | 'worldclass' {
  if (raw === 'beginner' || raw === 'amateur' || raw === 'pro' || raw === 'worldclass') return raw;
  return 'pro';
}

function toPublicRoom(room: InternalRoom): FriendRoomSnapshot {
  return {
    code: room.code,
    status: room.status,
    matchDurationSec: room.matchDurationSec,
    atmosphere: room.atmosphere,
    difficulty: room.difficulty,
    home: room.home,
    away: room.away,
  };
}

function sendMsg(ws: WebSocket | null, msg: ServerToClientMsg): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore transient closed socket write
  }
}

function broadcastRoom(room: InternalRoom, msg: ServerToClientMsg): void {
  sendMsg(room.homeWs, msg);
  sendMsg(room.awayWs, msg);
}

function detachSocketFromRoom(ws: WebSocket, reasonMessage?: string): void {
  const sess = sessions.get(ws);
  if (!sess || !sess.roomCode || !sess.side) return;

  const room = rooms.get(sess.roomCode);
  const oldSide = sess.side;
  sess.roomCode = null;
  sess.side = null;

  if (!room) return;

  if (oldSide === 'home') {
    room.homeWs = null;
    room.home.connected = false;
    room.sim = null;
    if (room.awayWs) {
      sendMsg(room.awayWs, {
        type: 'room:peer_left',
        message: reasonMessage || 'Host left the match room.',
      });
      const awaySess = sessions.get(room.awayWs);
      if (awaySess) {
        awaySess.roomCode = null;
        awaySess.side = null;
      }
    }
    rooms.delete(room.code);
  } else {
    room.awayWs = null;
    room.away = null;
    room.sim = null;
    room.status = 'waiting';
    room.lastActivityAt = Date.now();
    if (room.homeWs) {
      sendMsg(room.homeWs, {
        type: 'room:peer_left',
        message: reasonMessage || 'Your friend disconnected from the room.',
      });
      sendMsg(room.homeWs, { type: 'room:state', room: toPublicRoom(room) });
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      status: room.status,
      hostName: room.home.name,
      spotsOpen: room.away ? 0 : 1,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    sessions.set(ws, { roomCode: null, side: null });

    ws.on('message', (raw) => {
      let msg: ClientToServerMsg;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMsg;
      } catch {
        sendMsg(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      const sess = sessions.get(ws);
      if (!sess) return;

      if (msg.type === 'room:create') {
        detachSocketFromRoom(ws);
        if (rooms.size >= MAX_ROOMS) {
          sendMsg(ws, { type: 'room:error', message: 'Server rooms are full. Try again shortly.' });
          return;
        }
        const squad = sanitizeSquad(msg.squad, 'Host Captain');
        const code = generateInviteCode();
        const room: InternalRoom = {
          code,
          status: 'waiting',
          matchDurationSec: sanitizeDuration(msg.matchDurationSec),
          atmosphere: sanitizeAtmo(msg.atmosphere),
          difficulty: sanitizeDiff(msg.difficulty),
          home: {
            side: 'home',
            name: squad.playerName,
            connected: true,
            ready: true,
            squad,
          },
          away: null,
          homeWs: ws,
          awayWs: null,
          sim: null,
          lastActivityAt: Date.now(),
          tickCount: 0,
        };
        rooms.set(code, room);
        sess.roomCode = code;
        sess.side = 'home';
        sendMsg(ws, { type: 'room:joined', side: 'home', room: toPublicRoom(room) });
        return;
      }

      if (msg.type === 'room:join') {
        detachSocketFromRoom(ws);
        const code = String(msg.code || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8);
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, {
            type: 'room:error',
            message: 'Invitation code not found or match expired.',
          });
          return;
        }
        if (room.away !== null || room.status === 'playing') {
          sendMsg(ws, {
            type: 'room:error',
            message: 'This match room already has two players.',
          });
          return;
        }
        const squad = sanitizeSquad(msg.squad, 'Challenger');
        room.away = {
          side: 'away',
          name: squad.playerName,
          connected: true,
          ready: true,
          squad,
        };
        room.awayWs = ws;
        room.status = 'ready';
        room.lastActivityAt = Date.now();
        sess.roomCode = code;
        sess.side = 'away';

        const snap = toPublicRoom(room);
        sendMsg(ws, { type: 'room:joined', side: 'away', room: snap });
        sendMsg(room.homeWs, { type: 'room:state', room: snap });
        return;
      }

      if (msg.type === 'room:leave') {
        detachSocketFromRoom(ws);
        return;
      }

      if (!sess.roomCode || !sess.side) return;
      const room = rooms.get(sess.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      if (msg.type === 'room:update_squad') {
        if (room.status === 'playing') return;
        const squad = sanitizeSquad(msg.squad, sess.side === 'home' ? 'Host Captain' : 'Challenger');
        if (sess.side === 'home') {
          room.home.squad = squad;
          room.home.name = squad.playerName;
        } else if (room.away) {
          room.away.squad = squad;
          room.away.name = squad.playerName;
        }
        broadcastRoom(room, { type: 'room:state', room: toPublicRoom(room) });
        return;
      }

      if (msg.type === 'room:update_settings') {
        if (sess.side !== 'home' || room.status === 'playing') return;
        if (msg.matchDurationSec !== undefined) {
          room.matchDurationSec = sanitizeDuration(msg.matchDurationSec);
        }
        if (msg.atmosphere !== undefined) {
          room.atmosphere = sanitizeAtmo(msg.atmosphere);
        }
        if (msg.difficulty !== undefined) {
          room.difficulty = sanitizeDiff(msg.difficulty);
        }
        broadcastRoom(room, { type: 'room:state', room: toPublicRoom(room) });
        return;
      }

      if (msg.type === 'room:ready') {
        if (room.status === 'playing') return;
        if (sess.side === 'home') room.home.ready = Boolean(msg.ready);
        else if (room.away) room.away.ready = Boolean(msg.ready);
        broadcastRoom(room, { type: 'room:state', room: toPublicRoom(room) });
        return;
      }

      if (msg.type === 'room:start_match' || msg.type === 'room:rematch') {
        if (msg.type === 'room:start_match' && sess.side !== 'home') return;
        if (!room.away || !room.awayWs) {
          sendMsg(ws, {
            type: 'room:error',
            message: 'Share your invitation code and wait for your friend to join first.',
          });
          return;
        }
        room.status = 'playing';
        room.tickCount = 0;
        const publicRoom = toPublicRoom(room);
        room.sim = new FriendMatchSim(publicRoom);
        broadcastRoom(room, { type: 'match:started', room: publicRoom });
        const initEvents = room.sim.drainEvents();
        for (const ev of initEvents) {
          broadcastRoom(room, { type: 'match:event', event: ev });
        }
        broadcastRoom(room, { type: 'match:snapshot', snapshot: room.sim.getSnapshot() });
        return;
      }

      if (msg.type === 'match:input' && room.sim && msg.input) {
        room.sim.setPlayerInput(sess.side, msg.input);
        return;
      }

      if (msg.type === 'match:action' && room.sim && typeof msg.action === 'string') {
        room.sim.handleAction(sess.side, msg.action, msg.power);
        return;
      }

      if (msg.type === 'match:goal_replay_done' && room.sim) {
        room.sim.markReplayDone(sess.side);
      }
    });

    ws.on('close', () => {
      detachSocketFromRoom(ws);
    });

    ws.on('error', () => {
      detachSocketFromRoom(ws);
    });
  });

  // Authoritative 60Hz Simulation Loop + 30Hz Snapshot Broadcast
  const simDt = 1 / 60;
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.status !== 'playing' || !room.sim) continue;
      room.sim.step(simDt);
      room.tickCount++;

      const events = room.sim.drainEvents();
      for (const ev of events) {
        broadcastRoom(room, { type: 'match:event', event: ev });
        if (ev.type === 'fulltime') {
          room.status = 'fulltime';
          broadcastRoom(room, { type: 'match:snapshot', snapshot: room.sim.getSnapshot() });
          broadcastRoom(room, { type: 'room:state', room: toPublicRoom(room) });
        }
      }

      if (room.status === 'playing' && room.tickCount % 2 === 0) {
        broadcastRoom(room, { type: 'match:snapshot', snapshot: room.sim.getSnapshot() });
      }
    }
  }, 1000 / 60);

  // Stale Room Garbage Collection
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_TTL_MS) {
        if (room.homeWs) sendMsg(room.homeWs, { type: 'room:peer_left', message: 'Room timed out.' });
        if (room.awayWs) sendMsg(room.awayWs, { type: 'room:peer_left', message: 'Room timed out.' });
        rooms.delete(code);
      }
    }
  }, 60 * 1000);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FC Legends 27 Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FC Legends 27 server:', err);
  process.exit(1);
});
