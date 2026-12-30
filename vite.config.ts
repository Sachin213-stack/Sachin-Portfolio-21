import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/matter-js')) return 'vendor-matter';
          if (id.includes('node_modules/ogl')) return 'vendor-ogl';
          if (id.includes('node_modules/react') || id.includes('node_modules/lenis')) return 'vendor-core';
          return undefined;
        }
      }
    }
  }
});
