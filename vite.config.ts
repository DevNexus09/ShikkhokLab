import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig(({ mode }) => {
  // VITE_API_MODE=http uses the real backend; anything else keeps the offline mock (the default).
  const apiMode = loadEnv(mode, process.cwd()).VITE_API_MODE === 'http' ? 'httpApi' : 'mockApi'
  return {
    plugins: [react(), tailwindcss()],
    define: { __APP_VERSION__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev') },
    resolve: {
      alias: [
        {
          find: '@/services/api',
          replacement: fileURLToPath(new URL(`./src/services/${apiMode}.ts`, import.meta.url)),
        },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      ],
    },
    server: {
      // In http mode the dev server forwards API calls, and live lessons, to the local backend.
      proxy: {
        '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? '8000'}`, ws: true },
      },
    },
    // `vite preview` sends the same security headers as production, so the e2e tests run with them.
    preview: {
      headers: Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value])),
    },
    build: {
      rolldownOptions: {
        output: {
          // Long-lived vendor code in its own cacheable chunks, away from app code and mock data.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              },
              {
                name: 'charts',
                test: /node_modules[\\/](recharts|d3-.*|victory-vendor|es-toolkit|@reduxjs|redux|immer|reselect)[\\/]/,
              },
              { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
            ],
          },
        },
      },
    },
  }
})
