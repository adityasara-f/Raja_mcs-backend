import type http from 'http';
import { WebSocket, WebSocketServer } from 'ws';

import { bus } from '../events/bus';

type ClientMeta = {
  roomId: string;
  playerId?: string;
};

function safeJsonSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

export function initWebSockets(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const roomClients = new Map<string, Set<WebSocket>>();
  const roomPlayerClients = new Map<string, Set<WebSocket>>(); // key: roomId:playerId
  const clientMeta = new Map<WebSocket, ClientMeta>();

  function roomKey(roomId: string, playerId: string) {
    return `${roomId}:${playerId}`;
  }

  function addToSetMap<K>(map: Map<K, Set<WebSocket>>, key: K, ws: WebSocket) {
    const set = map.get(key) ?? new Set<WebSocket>();
    set.add(ws);
    map.set(key, set);
  }

  function removeFromSetMap<K>(map: Map<K, Set<WebSocket>>, key: K, ws: WebSocket) {
    const set = map.get(key);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) map.delete(key);
  }

  function broadcastToRoom(roomId: string, payload: unknown) {
    const set = roomClients.get(roomId);
    if (!set) return;
    for (const ws of set) safeJsonSend(ws, payload);
  }

  function sendToPlayer(roomId: string, playerId: string, payload: unknown) {
    const set = roomPlayerClients.get(roomKey(roomId, playerId));
    if (!set) return;
    for (const ws of set) safeJsonSend(ws, payload);
  }

  // Wire bus -> websocket
  bus.on('room:player_joined', (p) => {
    broadcastToRoom(p.roomId, { type: 'player_joined', ...p });
  });
  bus.on('room:roles_assigned', (p) => {
    broadcastToRoom(p.roomId, { type: 'roles_assigned', ...p });
  });
  bus.on('player:role_assigned', (p) => {
    sendToPlayer(p.roomId, p.playerId, { type: 'role_assigned', ...p });
  });
  bus.on('room:guess_submitted', (p) => {
    broadcastToRoom(p.roomId, { type: 'guess_submitted', ...p });
  });
  bus.on('room:result_ready', (p) => {
    broadcastToRoom(p.roomId, { type: 'result_ready', ...p });
  });
  bus.on('room:round_started', (p) => {
    broadcastToRoom(p.roomId, { type: 'round_started', ...p });
  });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '', 'http://localhost');
    const roomId = url.searchParams.get('roomId') ?? '';
    const playerId = url.searchParams.get('playerId') ?? undefined;

    if (!roomId) {
      safeJsonSend(ws, { type: 'error', code: 'MISSING_ROOM_ID', message: 'roomId query param is required' });
      ws.close(1008);
      return;
    }

    clientMeta.set(ws, { roomId, playerId });
    addToSetMap(roomClients, roomId, ws);
    if (playerId) addToSetMap(roomPlayerClients, roomKey(roomId, playerId), ws);

    safeJsonSend(ws, { type: 'connected', roomId, playerId });

    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      if (!meta) return;

      removeFromSetMap(roomClients, meta.roomId, ws);
      if (meta.playerId) removeFromSetMap(roomPlayerClients, roomKey(meta.roomId, meta.playerId), ws);
      clientMeta.delete(ws);
    });
  });

  return wss;
}
