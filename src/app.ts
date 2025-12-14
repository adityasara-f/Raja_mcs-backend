import express from 'express';
import cors from 'cors';
import morgan from 'morgan';

import { notFound, errorHandler } from './middleware/errors';
import { roomRouter } from './routes/room';
import { roleRouter } from './routes/role';
import { gameplayRouter } from './routes/gameplay';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(morgan('dev'));

  app.get('/', (_req, res) => {
    res.json({
      name: 'RMCS backend',
      ok: true,
      endpoints: {
        health: 'GET /health',
        createRoom: 'POST /room/create',
        joinRoom: 'POST /room/join',
        listPlayers: 'GET /room/players/:roomId',
        roomState: 'GET /room/state/:roomId',
        assignRoles: 'POST /room/assign/:roomId',
        nextRound: 'POST /room/next-round/:roomId',
        myRole: 'GET /role/me/:roomId/:playerId',
        guess: 'POST /guess/:roomId',
        result: 'GET /result/:roomId',
        leaderboard: 'GET /leaderboard/:roomId',
        websocket: 'WS /ws?roomId=...&playerId=... (playerId optional)',
      },
    });
  });

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.use('/room', roomRouter);
  app.use('/role', roleRouter);
  app.use('/', gameplayRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
