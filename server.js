// server.js — Dracula vs Van Helsing
// Serves the client, manages rooms over WebSocket, and runs the
// authoritative game engine so each player only ever sees what
// they're allowed to see.

const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const engine = require('./game-engine.js');

const PORT = process.env.PORT || 3000;

// ---- Static file server ----
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(__dirname, 'public', reqPath);

  if (!filePath.startsWith(path.join(__dirname, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });

// rooms: Map<roomCode, { sockets: Map<connId, ws>, game: GameState }>
const rooms = new Map();
let connCounter = 0;

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

function send(ws, obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function broadcastGameState(room) {
  for (const [connId, ws] of room.sockets) {
    if (!ws.slot) continue; // not yet assigned host/guest
    const gameRole = ws.slot === room.game.dracula ? 'dracula' : 'helsing';
    if (room.game.dracula) {
      const view = engine.getVisibleState(room.game, gameRole);
      send(ws, { type: 'state', state: view });
    } else {
      // pre-role-assignment: send minimal lobby info
      send(ws, { type: 'lobby', slot: ws.slot, roomSize: room.sockets.size });
    }
  }
}

wss.on('connection', (ws) => {
  connCounter += 1;
  ws.connId = connCounter;
  ws.roomCode = null;
  ws.slot = null; // 'host' or 'guest'

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }

    // ---- Join room ----
    if (msg.type === 'join') {
      const code = String(msg.room || '').trim().toUpperCase();
      if (!code || code.length < 3) {
        send(ws, { type: 'error', message: 'Invalid room code' });
        return;
      }

      if (!rooms.has(code)) {
        rooms.set(code, { sockets: new Map(), game: engine.createGame(code), slotsTaken: new Set() });
      }
      const room = rooms.get(code);
      if (!room.slotsTaken) room.slotsTaken = new Set();

      if (room.sockets.size >= 2) {
        send(ws, { type: 'error', message: 'Room is full' });
        return;
      }

      ws.roomCode = code;
      // Reconnect support: if a slot is free (its previous occupant disconnected),
      // and the other slot is still occupied, give the rejoining player whichever
      // slot is actually free, preferring 'host' first-come.
      if (!room.slotsTaken.has('host')) {
        ws.slot = 'host';
      } else if (!room.slotsTaken.has('guest')) {
        ws.slot = 'guest';
      }
      room.slotsTaken.add(ws.slot);
      room.sockets.set(ws.connId, ws);

      log(`conn ${ws.connId} joined room ${code} as ${ws.slot}`);

      send(ws, { type: 'joined', slot: ws.slot, roomSize: room.sockets.size });
      broadcastGameState(room);
      return;
    }

    const room = rooms.get(ws.roomCode);
    if (!room) {
      send(ws, { type: 'error', message: 'Not in a room' });
      return;
    }
    const game = room.game;

    // ---- Lobby: choose who plays Dracula ----
    if (msg.type === 'choose-role') {
      // msg.draculaIs: 'host' or 'guest'
      if (room.sockets.size < 2) {
        send(ws, { type: 'error', message: 'Waiting for both players' });
        return;
      }
      if (game.dracula) {
        send(ws, { type: 'error', message: 'Roles already assigned' });
        return;
      }
      engine.assignRoles(game, msg.draculaIs === 'host' ? 'host' : 'guest');
      engine.startGame(game);
      broadcastGameState(room);
      return;
    }

    // From here on, all actions need roles assigned
    if (!game.dracula) {
      send(ws, { type: 'error', message: 'Game has not started' });
      return;
    }
    const myRole = ws.slot === game.dracula ? 'dracula' : 'helsing';

    // ---- Trump setup ----
    if (msg.type === 'set-trump') {
      const res = engine.setTrumpOrder(game, msg.order, myRole);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    // ---- New game / rematch ----
    if (msg.type === 'new-game') {
      engine.startGame(game);
      broadcastGameState(room);
      return;
    }

    // ---- Turn actions ----
    if (msg.type === 'draw-card') {
      const res = engine.drawCard(game, myRole);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'discard-drawn') {
      const res = engine.discardDrawn(game, myRole);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'swap-into-rack') {
      const res = engine.swapIntoRack(game, myRole, msg.laneIndex);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'call-end-round') {
      const res = engine.callEndRound(game, myRole);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    // ---- Resolve pending powers ----
    if (msg.type === 'resolve-reveal-own') {
      const res = engine.resolveRevealOwn(game, myRole, msg.laneIndex);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'resolve-reveal-opponent') {
      const res = engine.resolveRevealOpponent(game, myRole, msg.laneIndex);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'resolve-swap-own') {
      const res = engine.resolveSwapOwn(game, myRole, msg.laneA, msg.laneB);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'resolve-swap-opponent') {
      const res = engine.resolveSwapWithOpponent(game, myRole, msg.laneIndex);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }

    if (msg.type === 'resolve-reorder-trump') {
      const res = engine.resolveReorderTrump(game, myRole, msg.order);
      if (!res.ok) { send(ws, { type: 'error', message: res.error }); return; }
      broadcastGameState(room);
      return;
    }
  });

  ws.on('close', () => {
    if (!ws.roomCode) return;
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    room.sockets.delete(ws.connId);
    if (room.slotsTaken) room.slotsTaken.delete(ws.slot);
    for (const [, peer] of room.sockets) {
      send(peer, { type: 'peer-left' });
    }
    if (room.sockets.size === 0) {
      rooms.delete(ws.roomCode);
      log(`Room ${ws.roomCode} closed (empty)`);
    }
  });
});

server.listen(PORT, () => {
  log(`Server listening on port ${PORT}`);
});
