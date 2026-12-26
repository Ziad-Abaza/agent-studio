import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3847',
      '/projects': 'http://localhost:3847',
      '/exports': 'http://localhost:3847',
      '/raw': 'http://localhost:3847',
    },
  },
  build: {
    outDir: 'dist',
  },
});
