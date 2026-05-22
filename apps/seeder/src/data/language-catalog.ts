export const launchLanguageSlugs = ['amharic', 'oromo', 'tigrinya'] as const;

export type LaunchLanguageSlug = (typeof launchLanguageSlugs)[number];

export const proficiencyLevels = [
  { code: 'beginner', label: 'Beginner', order: 1 },
  { code: 'intermediate', label: 'Intermediate', order: 2 },
  { code: 'advanced', label: 'Advanced', order: 3 },
] as const;

export const languageCatalog: Record<
  LaunchLanguageSlug,
  {
    slug: LaunchLanguageSlug;
    name: string;
    nativeName: string;
    summary: string;
    description: string;
    script: string;
  }
> = {
  amharic: {
    slug: 'amharic',
    name: 'Amharic',
    nativeName: 'Amarigna',
    summary: 'Foundational Amharic for everyday communication.',
    description:
      'Structured beginner-to-mastery Amharic curriculum with greetings, daily life, and cultural context.',
    script: 'Ethiopic',
  },
  oromo: {
    slug: 'oromo',
    name: 'Afan Oromoo',
    nativeName: 'Afaan Oromoo',
    summary: 'Foundational Afan Oromoo for everyday communication.',
    description:
      'Structured beginner-to-mastery Afan Oromoo curriculum with practical vocabulary and dialogues.',
    script: 'Latin',
  },
  tigrinya: {
    slug: 'tigrinya',
    name: 'Tigrinya',
    nativeName: 'Tigrinya',
    summary: 'Foundational Tigrinya for everyday communication.',
    description:
      'Structured beginner-to-mastery Tigrinya curriculum with greetings, travel, and community topics.',
    script: 'Ethiopic',
  },
};
