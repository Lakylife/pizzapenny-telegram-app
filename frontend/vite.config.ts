import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react()],
  base: '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    cors: true,
    hmr: {
      port: 24678,
      host: 'localhost'
    },
    proxy: {
      '/api/blockchain': {
        target: 'http://localhost:2524',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/blockchain/, '/api/blockchain')
      },
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
        secure: false
      }
    }
  },
  build: {
    outDir: 'build',
    sourcemap: true,
    rollupOptions: {
      output: {
        entryFileNames: `assets/[name]-1749405578.js`,
        chunkFileNames: `assets/[name]-1749405578.js`,
        assetFileNames: `assets/[name]-1749405578.[ext]`
      }
    }
  }
})
