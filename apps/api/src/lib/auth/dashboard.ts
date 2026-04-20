import { dashboardPathByRole } from '@lingo/contracts';

import type { AuthContext } from '../../types/auth.js';

export function getRecommendedDashboard(auth: AuthContext | null) {
  if (!auth) {
    return '/login';
  }

  return dashboardPathByRole[auth.role];
}

