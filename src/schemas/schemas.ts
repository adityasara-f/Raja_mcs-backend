import { z } from 'zod';

export const createRoomSchema = z.object({
  playerName: z.string().trim().min(1).max(40),
});

export const joinRoomSchema = z.object({
  roomId: z.string().trim().min(1),
  playerName: z.string().trim().min(1).max(40),
});

export const guessSchema = z.object({
  playerId: z.string().trim().min(1),
  guessedPlayerId: z.string().trim().min(1),
});
