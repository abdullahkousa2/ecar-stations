import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// In development every /api request is forwarded to Laravel (php artisan serve),
// so the browser sees one origin and no CORS setup is needed.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // API_PROXY lets a second copy point at another Laravel port (e.g. for testing).
      '/api': process.env.API_PROXY || 'http://localhost:8000',
    },
  },
})
