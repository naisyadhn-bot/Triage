import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './openapi.js';
import analyticsRoutes from './routes/analytics.js';
import authRoutes from './routes/auth.js';
import crmRoutes from './routes/crm.js';
import healthRoutes from './routes/health.js';
import kbRoutes from './routes/kb.js';
import notificationRoutes from './routes/notifications.js';
import serviceRoutes from './routes/services.js';
import ticketRoutes from './routes/tickets.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  // OpenAPI & Swagger UI
  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Core API routes
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/crm', crmRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/kb', kbRoutes);
  app.use('/api/notifications', notificationRoutes);

  // Serve built frontend in production if dist/ exists
  const clientDist = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

