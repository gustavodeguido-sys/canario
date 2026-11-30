import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Em dev, /api vai para o FastAPI: o navegador vê tudo na mesma origem,
    // então não há CORS e o stream SSE funciona sem configuração extra.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
