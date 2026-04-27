import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@skillet/core': path.join(root, 'packages/core/src/index.ts'),
      '@skillet/install-script': path.join(root, 'packages/install-script/src/index.ts'),
      '@skillet/compiler': path.join(root, 'packages/compiler/src/index.ts'),
    },
  },
  test: {
    passWithNoTests: true,
    include: [
      'packages/**/src/**/*.test.ts',
      'packages/**/__tests__/**/*.test.ts',
      'tests/**/*.test.ts',
    ],
  },
});
