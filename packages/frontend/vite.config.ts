import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'fm-local.com',
    port: 443,
    https: {
      key: fs.readFileSync('./fm-local.com-key.pem'),
      cert: fs.readFileSync('./fm-local.com.pem'),
    },
    allowedHosts: ["fm-local.com"]
  }
})