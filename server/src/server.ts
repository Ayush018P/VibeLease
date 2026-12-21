import http from 'node:http';
import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { ensureDemoEnvironment } from './modules/demo/demo.seed.js';
import { initSocketServer } from './modules/messages/socket.js';

async function start() {
  await connectDb(env.MONGODB_URI);
  await ensureDemoEnvironment();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);
  app.set('io', io);

  httpServer.listen(env.PORT, () => {
    console.log(`VibeLease API listening on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

