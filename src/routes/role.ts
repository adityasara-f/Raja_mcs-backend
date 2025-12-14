import { Router } from 'express';
import { z } from 'zod';

import * as store from '../store/store';

export const roleRouter = Router();

roleRouter.get('/me/:roomId/:playerId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const playerId = z.string().min(1).parse(req.params.playerId);

    const out = store.getMyRole(roomId, playerId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});
