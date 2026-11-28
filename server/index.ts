import { createApp } from './app.js';
import { initDatabase } from './db/database.js';

const PORT = Number(process.env.PORT) || 3000;

initDatabase();
const app = createApp();

app.listen(PORT, () => {
  console.log(`TRIAGE Helpdesk API & Server running on http://localhost:${PORT}`);
  console.log(`Swagger API Docs available at http://localhost:${PORT}/api-docs`);
});

