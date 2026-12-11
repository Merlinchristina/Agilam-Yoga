import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, isOriginAllowed } from './config/env.js';
import { getDb } from './db/database.js';
import { ensureUploadDirectories } from './services/storage.js';
import { startBackupScheduler } from './services/backup.js';
import { logError, logInfo, notifyCriticalAlert, recordApiTiming } from './services/logger.js';
import { publicRouter } from './routes/public.js';
import { adminRouter, authRouter } from './routes/admin.js';

async function startServer() {
  await ensureUploadDirectories();
  const db = getDb();
  startBackupScheduler();

  const app = express();
  app.set('trust proxy', 1);

  if (env.isProd && env.forceHttps) {
    app.use((req, res, next) => {
      if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
        next();
        return;
      }
      const host = req.headers.host;
      if (host) {
        res.redirect(301, `https://${host}${req.originalUrl}`);
        return;
      }
      next();
    });
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        callback(null, isOriginAllowed(origin));
      },
      credentials: true,
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  // Lightweight response-time monitoring (no PII or credentials logged)
  app.use('/api', (req, res, next) => {
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      recordApiTiming(durationMs, res.statusCode);
      if (durationMs >= 500) {
        logInfo('SLOW_API_REQUEST', {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          durationMs: Math.round(durationMs),
        });
      }
    });
    next();
  });

  // Global API rate limit to protect against abusive traffic spikes
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down and try again shortly.' },
    }),
  );

  // Prevent search indexing of authentication and admin API responses
  app.use(['/api/auth', '/api/admin'], (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Serve dynamic uploaded & seeded media files with long browser/CDN caching
  app.use('/uploads', express.static(env.uploadsDir, { maxAge: '7d', etag: true }));

  app.get('/api/health', (_req, res) => {
    try {
      const row = db.prepare('SELECT 1 as ok').get() as { ok?: number } | undefined;
      if (row?.ok !== 1) throw new Error('Database ping failed');
      res.json({
        ok: true,
        service: 'agilam-yoga-centre-api',
        db: 'connected',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      logError('HEALTH_CHECK_FAILED', err);
      void notifyCriticalAlert('HEALTH_CHECK_FAILED', {
        error: err instanceof Error ? err.message : 'Database unreachable',
      });
      res.status(503).json({ ok: false, service: 'agilam-yoga-centre-api', db: 'error' });
    }
  });

  app.use('/api/public', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  // Optionally serve the public customer website build (admin portal stays separate)
  const distDir = path.join(env.rootDir, 'frontend', 'dist');
  if (env.servePublicApp && fs.existsSync(distDir)) {
    const assetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true }));
    }
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Error handler (including Multer upload size/type errors)
  app.use(
    (
      err: Error & { status?: number },
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const status = err.status && err.status >= 400 ? err.status : 400;
      logError('EXPRESS_REQUEST_ERROR', err, { method: req.method, path: req.path, status });
      if (status >= 500) {
        void notifyCriticalAlert('API_SERVER_ERROR', { method: req.method, path: req.path, status });
      }
      res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message || 'Request error' });
    },
  );

  app.listen(env.port, () => {
    console.log(`Agilam Yoga Centre API listening on http://localhost:${env.port}`);
  });

  // In local dev, ensure the separate Admin Portal (port 5174) is running when Vite is available
  if (!env.isProd && process.env.AUTO_START_ADMIN_DEV !== 'false') {
    const adminConfigPath = path.join(env.rootDir, 'frontend', 'vite.admin.config.ts');
    const adminPortBusy = await new Promise<boolean>((resolve) => {
      const socket = net.createConnection({ port: 5174, host: 'localhost' });
      const finish = (inUse: boolean) => {
        socket.removeAllListeners();
        socket.destroy();
        resolve(inUse);
      };
      socket.setTimeout(300);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
    });
    if (!adminPortBusy && fs.existsSync(adminConfigPath)) {
      try {
        const { createServer } = await import('vite');
        const adminVite = await createServer({
          configFile: adminConfigPath,
          server: { port: 5174, strictPort: true },
        });
        await adminVite.listen();
        console.log('Agilam Admin Portal listening on http://localhost:5174');

        const closeAdmin = () => {
          void adminVite.close().catch(() => undefined);
        };
        process.once('SIGTERM', closeAdmin);
        process.once('SIGINT', closeAdmin);
      } catch {
        // Port 5174 is already bound by `npm run dev:admin` or Vite is unavailable in prod-only installs
      }
    }
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
