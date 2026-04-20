import type { AuthSessionData, CurrentUser, UserRole, UserStatus } from '@lingo/contracts';
import { dashboardPathByRole } from '@lingo/contracts';

import type { AuthContext } from '../../types/auth.js';

type CurrentUserSource = {
  _id?: { toString(): string } | string;
  id?: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  status: UserStatus;
};

export function toCurrentUser(user: CurrentUserSource): CurrentUser {
  return {
    id: user.id ?? String(user._id),
    email: user.email,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    status: user.status,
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
  return {
    isAuthenticated: true,
    user,
    recommendedDashboard: dashboardPathByRole[user.role],
    dashboards: dashboardPathByRole,
  };
}
