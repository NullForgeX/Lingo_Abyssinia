import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 120_000,
  },
  resolve: {
    alias: {
      '@lingo/database': path.join(monorepoRoot, 'packages/database/src/index.ts'),
      '@lingo/logger': path.join(monorepoRoot, 'packages/logger/src/index.ts'),
      '@lingo/testing': path.join(monorepoRoot, 'packages/testing/src/index.ts'),
    },
  },
});
