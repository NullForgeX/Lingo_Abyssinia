import {
  dashboardPathByRole,
  type AuthBootstrapData,
} from '@lingo/contracts';

import { toCurrentUserFromAuth } from '../../../lib/auth/current-user.js';
import { getRecommendedDashboard } from '../../../lib/auth/dashboard.js';
import type { AuthContext } from '../../../types/auth.js';

export function buildBootstrapPayload(auth: AuthContext | null): AuthBootstrapData {
  if (auth) {
    const user = toCurrentUserFromAuth(auth);

    return {
      isAuthenticated: true,
      user,
      recommendedDashboard: dashboardPathByRole[user.role],
      dashboards: dashboardPathByRole,
    };
  }

  return {
    isAuthenticated: false,
    user: null,
    recommendedDashboard: getRecommendedDashboard(auth),
    dashboards: dashboardPathByRole,
  };
}
