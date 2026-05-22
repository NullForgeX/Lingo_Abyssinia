import { getDatabaseStatus } from '@lingo/database';

export function getHealthReport() {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
  };
}

export type ReadinessReport = {
  status: 'ready' | 'degraded' | 'not_ready';
  database: ReturnType<typeof getDatabaseStatus>;
  timestamp: string;
};

export function getReadinessReport(): ReadinessReport {
  const database = getDatabaseStatus();
  const databaseConfigured = Boolean(process.env.DATABASE_URL);

  let status: ReadinessReport['status'] = 'ready';

  if (databaseConfigured) {
    if (database.readyState === 1) {
      status = 'ready';
    } else if (database.readyState === 2) {
      status = 'degraded';
    } else {
      status = 'not_ready';
    }
  }

  return {
    status,
    database,
    timestamp: new Date().toISOString(),
  };
}

