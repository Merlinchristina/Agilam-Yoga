import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiTarget = process.env.VITE_DEV_API_TARGET || 'http://localhost:4000';

export default defineConfig({
  root: path.resolve(__dirname, 'admin'),
  envDir: __dirname,
  cacheDir: path.resolve(__dirname, 'admin/.vite-admin'),
  publicDir: path.resolve(__dirname, 'public'),
  plugins: [react()],
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router-dom',
      'framer-motion',
      'lucide-react',
    ],
  },
  server: {
    port: 5174,
    fs: {
      allow: [__dirname],
    },
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist-admin'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
