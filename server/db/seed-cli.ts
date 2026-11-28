import fs from 'node:fs';
import { getDbPath, initDatabase } from './database.js';

const dbPath = getDbPath();
if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
  try {
    fs.unlinkSync(dbPath);
  } catch {
    // If file is temporarily locked, initDatabase will handle clean table reset
  }
}
initDatabase(dbPath);
console.log(`Database initialized successfully at ${dbPath}`);

