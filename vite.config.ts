import { defineConfig } from 'vite';
// itch.io serves games from a sub-folder: every path must be relative.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
  server: { watch: { ignored: ['**/.work/**', '**/release/**', '**/docs/**'] } },
});
