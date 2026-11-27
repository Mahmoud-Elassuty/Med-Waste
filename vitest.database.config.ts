import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@medwaste/shared': path.resolve('shared/src/index.ts') } },
  test: {
    environment: 'node', include: ['server/**/*.db-test.ts'],
    fileParallelism: false, testTimeout: 15_000, hookTimeout: 60_000,
  },
});
