import express from 'express';
import healthRoutes from './modules/health/health.routes.js';

const app = express();

// Parse incoming JSON request bodies for future API routes.
app.use(express.json());

// Feature module routes
app.use('/api/health', healthRoutes);

// Return JSON instead of Express's default HTML page for unknown routes or methods.
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
  });
});

export default app;
