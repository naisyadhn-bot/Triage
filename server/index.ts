import { createApp } from './app.js';
import { initDatabase } from './db/database.js';

const PORT = Number(process.env.PORT) || 3000;

initDatabase();
const app = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TRIAGE Helpdesk API & Server running on http://0.0.0.0:${PORT}`);
  console.log(`Swagger API Docs available at http://0.0.0.0:${PORT}/api-docs`);
});

