import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

import { createApiEnv } from '@lingo/config';

import { attachAuthContext } from './middleware/auth-context.middleware.js';
import { errorHandler } from './middleware/error-handler.middleware.js';
import { notFoundHandler } from './middleware/not-found.middleware.js';
import { attachRequestContext } from './middleware/request-context.middleware.js';
import { requestLogger } from './middleware/request-logger.middleware.js';
import { healthRouter } from './routes/health.routes.js';
import { createOpenApiRouter } from './routes/openapi.routes.js';
import { v1Router } from './routes/v1.routes.js';
import { loadApiEnvFiles } from './load-env.js';
import { registerNotificationListeners } from './modules/notifications/listeners/notifications.listener.js';

export function createApp(): Express {
  loadApiEnvFiles();
  registerNotificationListeners();
  const env = createApiEnv(process.env);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.APP_ENV === 'local' ? false : 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: env.OPENAPI_ENABLED
          ? {
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
            }
          : {
              scriptSrc: ["'self'"],
              styleSrc: ["'self'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
      },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 120,
      skip: () => env.NODE_ENV === 'test',
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(attachRequestContext);
  app.use(requestLogger);
  app.use(attachAuthContext);

  app.use(healthRouter);
  app.use('/api/v1', v1Router);
  if (env.OPENAPI_ENABLED) {
    app.use(createOpenApiRouter());
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
