import { getDatabaseStatus } from '@lingo/database';

export function getHealthReport() {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
  };
}

export function getReadinessReport() {
  return {
    status: 'ready',
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  };
}

