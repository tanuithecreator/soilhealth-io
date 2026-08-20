import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.test.ts'],
    exclude: ['node_modules', '.next', 'frontend/.next'],
  },
  resolve: {
    alias: {
      '@soilhealth/shared': path.resolve(__dirname, 'shared'),
      '@soilhealth/backend': path.resolve(__dirname, 'backend'),
      '@/': path.resolve(__dirname, 'frontend/'),
    },
  },
});
