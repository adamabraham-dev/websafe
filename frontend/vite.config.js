import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// Both are optional. The defaults run everything on one computer.
// BACKEND_URL: where the API is (docker-compose sets this)
// PUBLIC_HOST: domain name, if the dev server sits behind an HTTPS proxy
const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:3001'
const publicHost = process.env.PUBLIC_HOST

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    setupFiles: './src/test/setup.js',
    globals: true,
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    ...(publicHost && {
      allowedHosts: [publicHost, 'localhost'],
      hmr: { clientPort: 443, host: publicHost },
    }),
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
})
