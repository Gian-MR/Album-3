import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    license: { fileName: 'assets/notices.md' },
    outDir: 'public/reader',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1100,
    rollupOptions: { input: 'reader.html' },
  },
})
