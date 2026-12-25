import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' — приложение можно открыть и из подпапки (GitHub Pages /game/),
// и как обычный корень домена. Всё остальное (manifest, sw, иконки) использует относительные пути.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('node_modules/react')) return 'vendor';
          return undefined;
        },
      },
    },
  },
});
