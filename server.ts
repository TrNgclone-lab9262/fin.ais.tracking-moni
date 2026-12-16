import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServerApp } from './server/app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.basename(__dirname) === 'dist' ? path.resolve(__dirname, '..') : __dirname;

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const httpServer = http.createServer();
  const { app } = await createServerApp({
    projectRoot: PROJECT_ROOT,
    httpServer,
    enableFrontendMiddleware: true,
  });

  httpServer.on('request', app);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HOME MONI server listening on http://0.0.0.0:${PORT}`);
  });

  // Graceful Shutdown chuẩn Container (Cloud Run / Docker) với closeIdleConnections & timer cưỡng bức 5s (.unref)
  let shuttingDown = false;
  const gracefulShutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[HOME MONI] Nhận tín hiệu ${signal}, đang đóng kết nối an toàn...`);

    const forceExitTimer = setTimeout(() => {
      console.error('[HOME MONI] Quá thời gian đóng kết nối (5s), buộc thoát tiến trình.');
      process.exit(1);
    }, 5_000);
    forceExitTimer.unref();

    const serverWithIdle = httpServer as http.Server & {
      closeIdleConnections?: () => void;
    };
    serverWithIdle.closeIdleConnections?.();

    httpServer.close((closeErr) => {
      clearTimeout(forceExitTimer);
      if (closeErr) {
        console.error('[HOME MONI] Lỗi khi đóng HTTP server:', closeErr);
        process.exit(1);
      }
      process.exit(0);
    });
  };

  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
