import { Router } from 'express';
import prisma from '../../db/prisma.js';

const router = Router();

// Mounted at /api/health so uptime checks and the frontend can verify the API is alive.
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Mounted at /api/health/db to prove our server can reach PostgreSQL.
router.get('/db', async (req, res) => {
  try {
    // SELECT 1 is the simplest, fastest query to check that Postgres answers.
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    // Log the problem for developers, but keep the HTTP response safe and generic.
    console.error('Database health check failed:', error.message);

    res.status(503).json({
      status: 'error',
      database: 'disconnected',
    });
  }
});

export default router;
