import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const repo = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));

/** Dev server for the test-only controls fixture. Not used by `vite build`; nothing here reaches dist/. */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: repo('public'),
  cacheDir: repo('node_modules/.vite-controls-fixture'),
  plugins: [react()],
  server: { port: 4174, strictPort: true, fs: { allow: [repo('')] } },
});
