import type {
  AuthSessionData,
  CurrentUser,
  UserProfile,
  UserRole,
  UserStatus,
} from '@lingo/contracts';

import type { AuthContext } from '../../types/auth.js';

type CurrentUserSource = {
  _id?: { toString(): string } | string;
  avatarAltText?: string | null;
  id?: string;
  bio?: string | null;
  dailyLearningGoalMinutes?: number | null;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  preferredLanguageId?: { toString(): string } | string | null;
  role: UserRole;
  status: UserStatus;
  timezone?: string | null;
};

function getUserId(user: CurrentUserSource) {
  return user.id ?? String(user._id);
}

export function toCurrentUser(user: CurrentUserSource): CurrentUser {
  return {
    id: getUserId(user),
    email: user.email,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    status: user.status,
  };
}

export function toUserProfile(user: CurrentUserSource): UserProfile {
  return {
    ...toCurrentUser(user),
    bio: user.bio ?? null,
    avatar: {
      url: user.avatarUrl ?? null,
      altText: user.avatarAltText ?? null,
    },
    preferences: {
      preferredLanguageId: user.preferredLanguageId
        ? String(user.preferredLanguageId)
        : null,
      dailyLearningGoalMinutes: user.dailyLearningGoalMinutes ?? null,
      timezone: user.timezone ?? null,
    },
  };
}

export function toCurrentUserFromAuth(auth: AuthContext): CurrentUser {
  return {
    id: auth.userId,
    email: auth.email,
    displayName: auth.displayName,
    avatarUrl: auth.avatarUrl,
    role: auth.role,
    status: auth.status,
  };
}

export function buildAuthenticatedSessionPayload(user: CurrentUser): AuthSessionData {
  return user;
}
