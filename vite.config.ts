import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { publishVercel } from './scripts/publish-vercel.mjs'

export default defineConfig({
  base: './',
  plugins: [react(), publishVercel()],
  build: { license: { fileName: 'assets/notices.md' }, chunkSizeWarningLimit: 1100 },
  server: { port: 5173, strictPort: true },
})
