import type { UserRole, UserStatus } from '@lingo/contracts';

export type AuthContext = {
  userId: string;
  sessionId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  isAuthenticated: true;
};

export type RequestContext = {
  requestId: string;
  startedAt: string;
  method: string;
  path: string;
};
