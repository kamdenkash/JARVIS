import { defineConfig } from 'vite'

export default defineConfig({
  base: '/JARVIS/',
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
})
