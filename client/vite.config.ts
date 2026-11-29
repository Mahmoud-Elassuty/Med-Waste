import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(root, 'src'), '@medwaste/shared': path.resolve(root, '../shared/src/index.ts') } },
  server: { port: 5173, proxy: { '/api': process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:4000' } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/');
          if (!normalizedId.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)(\/|$)/.test(normalizedId)) return 'vendor-react';
          if (/\/node_modules\/react-router/.test(normalizedId)) return 'vendor-router';
          if (/\/node_modules\/@tanstack\//.test(normalizedId)) return 'vendor-query';
          if (/\/node_modules\/@radix-ui\/|\/node_modules\/@floating-ui\//.test(normalizedId)) return 'vendor-primitives';
          if (/\/node_modules\/@fortawesome\//.test(normalizedId)) return 'vendor-icons';
          if (/\/node_modules\/(motion|framer-motion)\//.test(normalizedId)) return 'vendor-motion';
          if (/\/node_modules\/(react-hook-form|zod)\//.test(normalizedId)) return 'vendor-forms';
          return undefined;
        },
      },
    },
  },
});
