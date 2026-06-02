import { createHash, createHmac, randomBytes } from 'node:crypto';

export function createOpaqueToken(size = 32) {
  return randomBytes(size).toString('base64url');
}

export function hashToken(token: string, secret?: string) {
  if (secret) {
    return createHmac('sha256', secret).update(token).digest('hex');
  }

  return createHash('sha256').update(token).digest('hex');
}
