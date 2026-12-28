import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import prayerRoutes from './modules/prayer/prayer.routes.js';
import trackingRoutes from './modules/tracking/tracking.routes.js';
import streaksRoutes from './modules/streaks/streaks.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import insightsRoutes from './modules/insights/insights.routes.js';
import accountRoutes from './modules/account/account.routes.js';

const app = express();

// Trust first reverse proxy (Render/Railway/Fly) so rate limiting & secure cookies work accurately.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers tuned for both the API and the served React app (Google Fonts + Open-Meteo search).
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://geocoding-api.open-meteo.com'],
      },
    },
  })
);

// Explicit CORS limited to CLIENT_URL with credentials enabled for httpOnly session cookies.
const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

// Limit JSON body size to protect against oversized payload abuse.
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Skip strict throttling during automated test runs unless explicitly enabled.
const isTest = process.env.NODE_ENV === 'test';
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes and try again.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 5000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// Feature module routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/prayer', prayerRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/streaks', streaksRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/account', accountRoutes);

// Return JSON instead of Express's default HTML page for unknown API routes or methods.
app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
  });
});

// Serve the built React frontend from the same origin in production (keeps HttpOnly cookies simple).
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(currentDir, '../../client/dist');

if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    }
    return next();
  });
}

// Fallback JSON 404 for anything else (non-GET or dev/test mode).
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
  });
});

export default app;
