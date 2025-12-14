import http from 'http';

import { createApp } from './app';
import { initWebSockets } from './ws/hub';

const port = Number(process.env.PORT ?? 3000);

const app = createApp();
const server = http.createServer(app);

initWebSockets(server);

server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`RMCS backend listening on http://localhost:${port}`);
  // eslint-disable-next-line no-console
  console.log(`WebSocket endpoint: ws://localhost:${port}/ws?roomId=...&playerId=...`);
});
