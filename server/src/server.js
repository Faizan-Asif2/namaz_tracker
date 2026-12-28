import app from './app.js';
import { startNotificationScheduler } from './modules/notifications/scheduler.service.js';

const port = Number(process.env.PORT) || 5000;

// Kept separate from app.js so tests can import the app without binding a real port or cron job.
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  startNotificationScheduler();
});
