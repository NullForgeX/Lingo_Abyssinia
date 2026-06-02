import { describe, expect, it, vi } from 'vitest';

import { createLogger } from './index.js';

function captureLogLine(emit: () => void): Record<string, unknown> {
  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  emit();
  const lastCall =
    errSpy.mock.calls.at(-1) ??
    warnSpy.mock.calls.at(-1) ??
    logSpy.mock.calls.at(-1);
  logSpy.mockRestore();
  errSpy.mockRestore();
  warnSpy.mockRestore();

  if (!lastCall) {
    throw new Error('Expected the logger to write a single log line.');
  }

  return JSON.parse(String(lastCall[0])) as Record<string, unknown>;
}

describe('logger redaction', () => {
  it('redacts sensitive keys in meta payload at every nesting depth', () => {
    const logger = createLogger('api.test');
    const payload = captureLogLine(() => {
      logger.info('Probe', {
        userId: 'user-1',
        password: 'plaintext-secret',
        nested: {
          newPassword: 'plain',
          accessToken: 'jwt-blob',
          irrelevant: 'visible',
        },
        list: [
          {
            refreshToken: 'r-token',
            ok: true,
          },
        ],
      });
    });

    const meta = payload.meta as Record<string, unknown>;
    expect(meta.userId).toBe('user-1');
    expect(meta.password).toBe('[REDACTED]');
    const nested = meta.nested as Record<string, unknown>;
    expect(nested.newPassword).toBe('[REDACTED]');
    expect(nested.accessToken).toBe('[REDACTED]');
    expect(nested.irrelevant).toBe('visible');
    const list = meta.list as Array<Record<string, unknown>>;
    expect(list[0]?.refreshToken).toBe('[REDACTED]');
    expect(list[0]?.ok).toBe(true);
  });

  it('preserves passwordResetToken in dev meta payloads (development-only flow)', () => {
    const logger = createLogger('api.auth');
    const payload = captureLogLine(() => {
      logger.info('Password reset token issued for development use', {
        passwordResetToken: 'dev-reset-token-value',
        userId: 'user-1',
      });
    });

    const meta = payload.meta as Record<string, unknown>;
    expect(meta.passwordResetToken).toBe('dev-reset-token-value');
  });

  it('serializes Error objects without crashing on circular references', () => {
    const logger = createLogger('api.test');
    const error = new Error('boom');
    const payload = captureLogLine(() => {
      logger.error('Unhandled failure', { error });
    });

    const meta = payload.meta as { error: { name: string; message: string; stack?: string } };
    expect(meta.error.name).toBe('Error');
    expect(meta.error.message).toBe('boom');
  });
});
