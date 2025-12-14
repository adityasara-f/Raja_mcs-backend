import { randomUUID } from 'crypto';
import type { Player, PlayerPublic, Room } from '../types/game';
import { ApiError } from '../middleware/errors';
import { randomRoles } from '../logic/roles';
import { computeRoundResult } from '../logic/scoring';
import { bus } from '../events/bus';

const MAX_PLAYERS = 4;

const rooms = new Map<string, Room>();

function toPublicPlayer(p: Player): PlayerPublic {
  return { playerId: p.playerId, name: p.name };
}

export function createRoom(playerName: string) {
  const roomId = randomUUID();
  const playerId = randomUUID();

  const player: Player = {
    playerId,
    name: playerName,
    role: null,
    totalScore: 0,
  };

  const room: Room = {
    roomId,
    status: 'waiting',
    round: 1,
    players: [player],
    activePlayerIds: [playerId],
    waitlistPlayerIds: [],
    guess: null,
    lastResult: null,
  };

  rooms.set(roomId, room);

  bus.emit('room:player_joined', {
    roomId,
    playerId,
    name: playerName,
    queued: false,
    activeCount: room.activePlayerIds.length,
    waitlistCount: room.waitlistPlayerIds.length,
  });

  return { roomId, playerId, queued: false };
}

export function joinRoom(roomId: string, playerName: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');

  const playerId = randomUUID();
  const player: Player = {
    playerId,
    name: playerName,
    role: null,
    totalScore: 0,
  };

  // Always track the player for leaderboard purposes.
  room.players.push(player);

  const canJoinActive = room.status === 'waiting' && room.activePlayerIds.length < MAX_PLAYERS;
  if (canJoinActive) {
    room.activePlayerIds.push(playerId);

    bus.emit('room:player_joined', {
      roomId,
      playerId,
      name: playerName,
      queued: false,
      activeCount: room.activePlayerIds.length,
      waitlistCount: room.waitlistPlayerIds.length,
    });

    return { roomId, playerId, queued: false };
  }

  room.waitlistPlayerIds.push(playerId);
  const position = room.waitlistPlayerIds.length;

  bus.emit('room:player_joined', {
    roomId,
    playerId,
    name: playerName,
    queued: true,
    position,
    activeCount: room.activePlayerIds.length,
    waitlistCount: room.waitlistPlayerIds.length,
  });

  return { roomId, playerId, queued: true, position };
}

export function listPlayers(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');

  const byId = new Map(room.players.map((p) => [p.playerId, p] as const));
  const active = room.activePlayerIds.map((id) => {
    const p = byId.get(id);
    if (!p) throw new ApiError(500, 'CORRUPT_STATE', 'Active player missing');
    return toPublicPlayer(p);
  });

  const waitlist = room.waitlistPlayerIds.map((id) => {
    const p = byId.get(id);
    if (!p) throw new ApiError(500, 'CORRUPT_STATE', 'Waitlist player missing');
    return toPublicPlayer(p);
  });

  return { roomId, active, waitlist };
}

export function assignRoles(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');
  if (room.status !== 'waiting') throw new ApiError(409, 'BAD_STATE', 'Room is not in waiting state');
  if (room.activePlayerIds.length !== MAX_PLAYERS) {
    throw new ApiError(409, 'NOT_READY', `Need exactly ${MAX_PLAYERS} active players to assign roles`);
  }

  const byId = new Map(room.players.map((p) => [p.playerId, p] as const));
  const activePlayers = room.activePlayerIds.map((id) => {
    const p = byId.get(id);
    if (!p) throw new ApiError(500, 'CORRUPT_STATE', 'Active player missing');
    return p;
  });

  // Clear any previous roles for these players (multi-round)
  for (const p of activePlayers) p.role = null;

  const roles = randomRoles();
  for (let i = 0; i < activePlayers.length; i++) activePlayers[i].role = roles[i];

  room.status = 'active';
  room.guess = null;
  room.lastResult = null;

  const activePublic = activePlayers.map(toPublicPlayer);
  bus.emit('room:roles_assigned', { roomId, round: room.round, activePlayers: activePublic });
  for (const p of activePlayers) {
    if (!p.role) continue;
    bus.emit('player:role_assigned', { roomId, round: room.round, playerId: p.playerId, role: p.role });
  }

  return { roomId, status: room.status, round: room.round };
}

export function getMyRole(roomId: string, playerId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');

  const player = room.players.find((p) => p.playerId === playerId);
  if (!player) throw new ApiError(404, 'PLAYER_NOT_FOUND', 'Player not found in room');

  if (!room.activePlayerIds.includes(playerId)) {
    throw new ApiError(409, 'NOT_IN_ROUND', 'Player is not in the active set for this round (likely waitlisted)');
  }

  if (player.role === null) throw new ApiError(409, 'ROLES_NOT_ASSIGNED', 'Roles have not been assigned yet');

  return { roomId, playerId, role: player.role, round: room.round, status: room.status };
}

export function submitGuess(roomId: string, mantriPlayerId: string, guessedPlayerId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');
  if (room.status !== 'active') throw new ApiError(409, 'BAD_STATE', 'Guessing is not allowed right now');
  if (room.guess) throw new ApiError(409, 'ALREADY_GUESSED', 'Guess already submitted for this round');

  if (!room.activePlayerIds.includes(mantriPlayerId)) {
    throw new ApiError(409, 'NOT_IN_ROUND', 'Guessing player is not in the active set for this round');
  }
  if (!room.activePlayerIds.includes(guessedPlayerId)) {
    throw new ApiError(409, 'NOT_IN_ROUND', 'Guessed player is not in the active set for this round');
  }

  const byId = new Map(room.players.map((p) => [p.playerId, p] as const));
  const activePlayers = room.activePlayerIds.map((id) => {
    const p = byId.get(id);
    if (!p) throw new ApiError(500, 'CORRUPT_STATE', 'Active player missing');
    return p;
  });

  const mantri = byId.get(mantriPlayerId);
  if (!mantri) throw new ApiError(404, 'PLAYER_NOT_FOUND', 'Player not found in room');
  if (mantri.role !== 'Mantri') throw new ApiError(403, 'NOT_MANTRI', 'Only Mantri can submit a guess');

  // Compute + apply scoring (active players only)
  const result = computeRoundResult({
    round: room.round,
    players: activePlayers,
    mantriPlayerId,
    guessedPlayerId,
  });

  // Persist totals
  for (const rp of result.players) {
    const p = byId.get(rp.playerId);
    if (!p) continue;
    p.totalScore = rp.totalScore;
  }

  room.guess = {
    mantriPlayerId,
    guessedPlayerId,
    at: new Date().toISOString(),
  };
  room.lastResult = result;
  room.status = 'completed';

  bus.emit('room:guess_submitted', {
    roomId,
    round: room.round,
    mantriPlayerId,
    guessedPlayerId,
  });
  bus.emit('room:result_ready', { roomId, round: room.round, correct: result.correct });

  return { roomId, correct: result.correct, round: room.round };
}

export function getResult(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');
  if (room.status !== 'completed' || !room.lastResult) {
    throw new ApiError(409, 'RESULT_NOT_READY', 'Result is not available yet');
  }

  return room.lastResult;
}

export function getLeaderboard(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');

  return room.players
    .map((p) => ({ playerId: p.playerId, name: p.name, totalScore: p.totalScore }))
    .sort((a, b) => b.totalScore - a.totalScore);
}

export function getRoomState(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');

  const { active, waitlist } = listPlayers(roomId);

  return {
    roomId: room.roomId,
    status: room.status,
    round: room.round,
    active,
    waitlist,
    activeCount: room.activePlayerIds.length,
    waitlistCount: room.waitlistPlayerIds.length,
  };
}

export function nextRound(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', 'Room not found');
  if (room.status !== 'completed') {
    throw new ApiError(409, 'BAD_STATE', 'Can only advance rounds after the result is completed');
  }
  if (room.activePlayerIds.length !== MAX_PLAYERS) {
    throw new ApiError(409, 'BAD_STATE', `Room must have exactly ${MAX_PLAYERS} active players to advance rounds`);
  }

  const byId = new Map(room.players.map((p) => [p.playerId, p] as const));
  const prevActive = room.activePlayerIds.slice();

  // Clear roles of previous round players
  for (const id of prevActive) {
    const p = byId.get(id);
    if (p) p.role = null;
  }

  // Rotate if we have enough waitlisted players for a full next round
  if (room.waitlistPlayerIds.length >= MAX_PLAYERS) {
    room.waitlistPlayerIds.push(...prevActive);
    room.activePlayerIds = room.waitlistPlayerIds.splice(0, MAX_PLAYERS);
  }

  room.round += 1;
  room.status = 'waiting';
  room.guess = null;
  room.lastResult = null;

  const activePublic = room.activePlayerIds.map((id) => {
    const p = byId.get(id);
    if (!p) throw new ApiError(500, 'CORRUPT_STATE', 'Active player missing');
    return toPublicPlayer(p);
  });

  bus.emit('room:round_started', {
    roomId,
    round: room.round,
    activePlayers: activePublic,
    waitlistCount: room.waitlistPlayerIds.length,
  });

  return {
    roomId,
    status: room.status,
    round: room.round,
    activePlayers: activePublic,
    waitlistCount: room.waitlistPlayerIds.length,
  };
}
