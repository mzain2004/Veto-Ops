import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // The proxy serves the built dashboard at /app
  base: '/app/',
  plugins: [react()],
  server: {
    port: 5173,
    // In development, /api goes to the proxy
    proxy: {
      '/api': {
        target: process.env.VETO_OPS_URL ?? 'http://localhost:9000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
