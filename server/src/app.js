import express from 'express';
import cookieParser from 'cookie-parser';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import prayerRoutes from './modules/prayer/prayer.routes.js';
import trackingRoutes from './modules/tracking/tracking.routes.js';
import streaksRoutes from './modules/streaks/streaks.routes.js';

const app = express();

// Parse incoming JSON request bodies and cookies for API routes.
app.use(express.json());
app.use(cookieParser());

// Feature module routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/prayer', prayerRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/streaks', streaksRoutes);

// Return JSON instead of Express's default HTML page for unknown routes or methods.
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
  });
});

export default app;
