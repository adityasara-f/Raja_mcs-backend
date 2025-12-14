import { Router } from 'express';
import { z } from 'zod';

import { createRoomSchema, joinRoomSchema } from '../schemas/schemas';
import { ApiError } from '../middleware/errors';
import * as store from '../store/store';

export const roomRouter = Router();

roomRouter.post('/create', (req, res, next) => {
  try {
    const body = createRoomSchema.parse(req.body);
    const out = store.createRoom(body.playerName);
    res.status(201).json(out);
  } catch (err) {
    next(err);
  }
});

roomRouter.post('/join', (req, res, next) => {
  try {
    const body = joinRoomSchema.parse(req.body);
    const out = store.joinRoom(body.roomId, body.playerName);
    res.status(200).json(out);
  } catch (err) {
    next(err);
  }
});

roomRouter.get('/players/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const out = store.listPlayers(roomId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});

roomRouter.get('/state/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const out = store.getRoomState(roomId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});

roomRouter.post('/next-round/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);
    const out = store.nextRound(roomId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});

roomRouter.post('/assign/:roomId', (req, res, next) => {
  try {
    const roomId = z.string().min(1).parse(req.params.roomId);

    // This endpoint is intended as "system"; in a real system you'd restrict it.
    if (req.headers['x-system-token'] && typeof req.headers['x-system-token'] !== 'string') {
      throw new ApiError(400, 'BAD_HEADER', 'x-system-token must be a string');
    }

    const out = store.assignRoles(roomId);
    res.json(out);
  } catch (err) {
    next(err);
  }
});
