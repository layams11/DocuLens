import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./frontend/src/__tests__/setup.ts'],
    include: ['frontend/src/__tests__/**/*.test.{ts,tsx}'],
  },
});
