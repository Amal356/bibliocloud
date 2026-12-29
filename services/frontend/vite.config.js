// BiblioCloud — configuration Vite (build + tests Vitest)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // En développement local, /api est envoyé vers l'Ingress du cluster
    proxy: { '/api': { target: 'http://192.168.56.10', changeOrigin: false, headers: { Host: 'bibliocloud.local' } } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
});
