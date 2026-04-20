import { createHmac, timingSafeEqual } from 'node:crypto';

import type { UserRole, UserStatus } from '@lingo/contracts';

type AccessTokenPayload = {
  sub: string;
  sid: string;
  role: UserRole;
  status: UserStatus;
  iat: number;
  exp: number;
};

const JWT_HEADER = {
  alg: 'HS256',
  typ: 'JWT',
};

function encodeBase64Url(value: string) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function signSegment(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function signAccessToken(
  payload: Omit<AccessTokenPayload, 'iat' | 'exp'>,
  secret: string,
  ttlMinutes: number,
) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const body: AccessTokenPayload = {
    ...payload,
    iat: issuedAt,
    exp: issuedAt + ttlMinutes * 60,
  };

  const headerSegment = encodeBase64Url(JSON.stringify(JWT_HEADER));
  const payloadSegment = encodeBase64Url(JSON.stringify(body));
  const unsigned = `${headerSegment}.${payloadSegment}`;
  const signature = signSegment(unsigned, secret);

  return `${unsigned}.${signature}`;
}

export function verifyAccessToken(token: string, secret: string) {
  const [headerSegment, payloadSegment, signatureSegment] = token.split('.');

  if (!headerSegment || !payloadSegment || !signatureSegment) {
    throw new Error('Malformed access token.');
  }

  const expectedSignature = signSegment(`${headerSegment}.${payloadSegment}`, secret);

  if (
    expectedSignature.length !== signatureSegment.length ||
    !timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signatureSegment))
  ) {
    throw new Error('Access token signature mismatch.');
  }

  const header = JSON.parse(decodeBase64Url(headerSegment)) as typeof JWT_HEADER;

  if (header.alg !== 'HS256' || header.typ !== 'JWT') {
    throw new Error('Unsupported access token header.');
  }

  const payload = JSON.parse(decodeBase64Url(payloadSegment)) as AccessTokenPayload;

  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error('Access token expired.');
  }

  return payload;
}
