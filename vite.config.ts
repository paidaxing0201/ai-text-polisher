import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dotenv from 'dotenv'

dotenv.config()

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/polish': {
        target: 'https://api.longcat.chat',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/polish/, '/openai/v1/chat/completions'),
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, _req, _res) => {
            const apiKey = process.env.VITE_LONGCAT_API_KEY
            if (apiKey) {
              proxyReq.setHeader('Authorization', `Bearer ${apiKey}`)
            }
            proxyReq.setHeader('Content-Type', 'application/json')
          })
        },
      },
    },
  },
})
