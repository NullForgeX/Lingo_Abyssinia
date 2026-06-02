type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'newPassword',
  'currentPassword',
  'refreshToken',
  'refreshTokenHash',
  'accessToken',
  'token',
  'tokenHash',
  'cookie',
  'authorization',
  'secret',
  'apiKey',
]);

function redactValue(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }

  if (Array.isArray(value)) {
    return value.map(redactValue);
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      SENSITIVE_KEYS.has(key) ? '[REDACTED]' : redactValue(item),
    ]);

    return Object.fromEntries(entries);
  }

  return value;
}

function writeLog(level: LogLevel, scope: string, message: string, meta?: unknown) {
  const payload = {
    level,
    scope,
    message,
    timestamp: new Date().toISOString(),
    ...(meta ? { meta: redactValue(meta) } : {}),
  };

  const serialized = JSON.stringify(payload);

  if (level === 'error') {
    console.error(serialized);
    return;
  }

  if (level === 'warn') {
    console.warn(serialized);
    return;
  }

  console.log(serialized);
}

export function createLogger(scope: string) {
  return {
    debug(message: string, meta?: unknown) {
      writeLog('debug', scope, message, meta);
    },
    info(message: string, meta?: unknown) {
      writeLog('info', scope, message, meta);
    },
    warn(message: string, meta?: unknown) {
      writeLog('warn', scope, message, meta);
    },
    error(message: string, meta?: unknown) {
      writeLog('error', scope, message, meta);
    },
  };
}
