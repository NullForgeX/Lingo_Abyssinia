export const demoUsers = [
  {
    email: 'learner@lingoabyssinia.com',
    displayName: 'Launch Learner',
    role: 'learner' as const,
  },
  {
    email: 'manager@lingoabyssinia.com',
    displayName: 'Launch Content Manager',
    role: 'content_manager' as const,
  },
  {
    email: 'admin@lingoabyssinia.com',
    displayName: 'Launch System Admin',
    role: 'system_admin' as const,
  },
] as const;
