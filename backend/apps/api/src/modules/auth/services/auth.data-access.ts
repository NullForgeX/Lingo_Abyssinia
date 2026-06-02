import { SessionModel } from '@lingo/database';

export type SessionRevokeReason =
  | 'logout'
  | 'admin_revoked'
  | 'password_changed'
  | 'user_suspended';

export function findSessionByRefreshTokenHash(refreshTokenHash: string) {
  return SessionModel.findOne({
    refreshTokenHash,
  });
}

export async function revokeSessionById(
  sessionId: string,
  reason: SessionRevokeReason,
  revokedByUserId?: string | null,
) {
  return SessionModel.findByIdAndUpdate(sessionId, {
    $set: {
      revokedAt: new Date(),
      revokedByUserId: revokedByUserId ?? null,
      revokeReason: reason,
    },
  });
}

export async function revokeUserSessions(
  userId: string,
  reason: SessionRevokeReason,
  revokedByUserId?: string | null,
) {
  return SessionModel.updateMany(
    {
      userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
        revokedByUserId: revokedByUserId ?? null,
        revokeReason: reason,
      },
    },
  );
}
