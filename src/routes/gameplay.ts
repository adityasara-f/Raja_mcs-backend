import { Router } from 'express';
import { z } from 'zod';

import { guessSchema } from '../schemas/schemas';
import * as store from '../store/store';

export const gameplayRouter = Router();

gameplayRouter.post('/guess/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const body = guessSchema.parse(req.body);

    const out = store.submitGuess(roomId, body.playerId, body.guessedPlayerId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});

gameplayRouter.get('/result/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const out = store.getResult(roomId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});

gameplayRouter.get('/leaderboard/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const out = store.getLeaderboard(roomId);
    res.json({ roomId, leaderboard: out });
  } catch (err) {
    next(err);
  }
});
