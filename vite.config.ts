import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the build work from any sub-path (GitHub Pages project sites included).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1300 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
} as any);
