import { defineConfig } from 'vite';
export default defineConfig({build:{ssr:'server/index.mjs',outDir:'gateway-dist',rollupOptions:{output:{entryFileNames:'index.mjs'}}}});
