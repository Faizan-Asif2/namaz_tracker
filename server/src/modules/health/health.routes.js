import { Router } from 'express';

const router = Router();

// Mounted at /api/health so future uptime checks and the frontend can verify the API is alive.
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

export default router;
