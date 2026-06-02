import dns from 'node:dns';

import { createApiEnv } from '@lingo/config';
import { connectDatabase } from '@lingo/database';
import { createLogger } from '@lingo/logger';

import { createApp } from './app.js';
import { loadApiEnvFiles } from './load-env.js';
import { registerNotificationListeners } from './modules/notifications/listeners/notifications.listener.js';

loadApiEnvFiles();
const env = createApiEnv(process.env);
const logger = createLogger('api.bootstrap');

if (env.DNS_SERVERS) {
  dns.setServers(env.DNS_SERVERS);
}

async function bootstrap() {
  if (env.DATABASE_URL) {
    await connectDatabase(env.DATABASE_URL);
  }

  const app = createApp();

  registerNotificationListeners();

  app.listen(env.PORT, env.HOST, () => {
    logger.info('API server started', {
      host: env.HOST,
      port: env.PORT,
      appEnv: env.APP_ENV,
    });
  });
}

bootstrap().catch((error: unknown) => {
  logger.error('API bootstrap failed', {
    error,
  });
  process.exit(1);
});
