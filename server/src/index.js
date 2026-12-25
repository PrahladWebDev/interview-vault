import 'dotenv/config';
import { app } from './app.js';
import { connectDB } from './config/db.js';
import { startReminders } from './services/reminders.js';

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  startReminders();
  app.listen(PORT, () => {
    console.log(`[server] InterviewVault API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
