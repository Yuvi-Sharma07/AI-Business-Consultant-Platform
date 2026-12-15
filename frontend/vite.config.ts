import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // The GitHub Pages demo is served from /<repo>/; everything else from the root.
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    // Forward API calls to the FastAPI backend during `npm run dev`
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
