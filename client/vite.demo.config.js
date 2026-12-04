import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds a single self-contained HTML file of Hangr running on in-browser demo data.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify('1') },
  build: { assetsInlineLimit: 100000000, outDir: 'dist-demo', emptyOutDir: true, copyPublicDir: false },
});
