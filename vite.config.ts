import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  base: '/wingstats/', // ghpages hosting subpath
  server: {
      port: 3033,
      host: true // allows local network & docker container access
  },
  preview: {
    port: 3033
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
