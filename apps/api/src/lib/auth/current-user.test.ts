import { describe, expect, it } from 'vitest';

import { toCurrentUser, toUserProfile } from './current-user.js';

describe('current-user mappers', () => {
  const sourceUser = {
    _id: '6804d0f4f89d4b82ce0f8b01',
    email: 'learner@example.com',
    displayName: 'Learner One',
    avatarUrl: 'https://cdn.example.com/avatar.png',
    avatarAltText: 'Learner One profile photo',
    bio: 'Learning Amharic.',
    preferredLanguageId: '6804d0f4f89d4b82ce0f8b02',
    dailyLearningGoalMinutes: 20,
    timezone: 'Africa/Addis_Ababa',
    role: 'learner' as const,
    status: 'active' as const,
    passwordHash: 'secret-hash',
    suspensionReason: 'internal only',
  };

  it('keeps current-user responses minimal', () => {
    expect(toCurrentUser(sourceUser)).toEqual({
      id: '6804d0f4f89d4b82ce0f8b01',
      email: 'learner@example.com',
      displayName: 'Learner One',
      avatarUrl: 'https://cdn.example.com/avatar.png',
      role: 'learner',
      status: 'active',
    });
  });

  it('maps full user profiles without internal security fields', () => {
    const profile = toUserProfile(sourceUser);

    expect(profile).toEqual({
      id: '6804d0f4f89d4b82ce0f8b01',
      email: 'learner@example.com',
      displayName: 'Learner One',
      avatarUrl: 'https://cdn.example.com/avatar.png',
      role: 'learner',
      status: 'active',
      bio: 'Learning Amharic.',
      avatar: {
        url: 'https://cdn.example.com/avatar.png',
        altText: 'Learner One profile photo',
      },
      preferences: {
        preferredLanguageId: '6804d0f4f89d4b82ce0f8b02',
        dailyLearningGoalMinutes: 20,
        timezone: 'Africa/Addis_Ababa',
      },
    });
    expect('passwordHash' in profile).toBe(false);
    expect('suspensionReason' in profile).toBe(false);
  });
});
