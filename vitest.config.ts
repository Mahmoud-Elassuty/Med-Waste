import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: { alias: { '@medwaste/shared': path.resolve(root, 'shared/src/index.ts') } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'browser', environment: 'jsdom', setupFiles: ['./client/src/test/setup.ts'],
          include: ['**/*.test.ts', '**/*.test.tsx'],
          exclude: ['**/node_modules/**', '**/dist/**', 'server/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'server', environment: 'node', include: ['server/**/*.test.ts'],
          exclude: ['**/node_modules/**', '**/dist/**'],
        },
      },
    ],
  },
});
