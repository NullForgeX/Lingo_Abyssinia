export const authFixture = {
  learner: {
    id: 'learner-1',
    email: 'learner@example.com',
    role: 'learner',
  },
  contentManager: {
    id: 'manager-1',
    email: 'manager@example.com',
    role: 'content_manager',
  },
  systemAdmin: {
    id: 'admin-1',
    email: 'admin@example.com',
    role: 'system_admin',
  },
} as const;

