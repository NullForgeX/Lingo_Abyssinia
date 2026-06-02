import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  test: {
    environment: 'node',
  },
  resolve: {
    alias: {
      '@lingo/testing': path.join(monorepoRoot, 'packages/testing/src/index.ts'),
      '@lingo/contracts': path.join(monorepoRoot, 'packages/contracts/src/index.ts'),
    },
  },
});
