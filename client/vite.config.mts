import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fontsCss } from './fontsCss'
import { pwaOptions } from './src/utils/pwa/pwaConfig'

export default defineConfig(({ mode }) => {
  // .env, .env.[mode] (e.g. .env.test), then the real environment, which wins
  const env: Record<string, string | undefined> = {
    ...loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_'),
    ...process.env
  }
  return {
    /* A.11: service worker + offline shell (src/utils/pwa/pwaConfig.ts) */
    plugins: [react(), fontsCss(), VitePWA(pwaOptions)],
    // Exposes Vite's mode as a typed compile-time constant (see src/appMode.ts).
    define: {
      __APP_MODE__: JSON.stringify(mode),
      // optional API URL override, e.g. the e2e server (see automation/)
      __GRAPHQL_URL__: JSON.stringify(env['VITE_GRAPHQL_URL'] ?? ''),
      // Firebase Auth (src/utils/auth/firebase.ts); unset keeps the legacy login
      __FIREBASE_CONFIG__: JSON.stringify(
        JSON.stringify({
          apiKey: env['VITE_FIREBASE_API_KEY'] ?? '',
          authDomain: env['VITE_FIREBASE_AUTH_DOMAIN'] ?? '',
          projectId: env['VITE_FIREBASE_PROJECT_ID'] ?? '',
          appId: env['VITE_FIREBASE_APP_ID'] ?? ''
        })
      ),
      // #320: the Auth Emulator's host:port (e2e only); unset uses real Firebase
      __FIREBASE_AUTH_EMULATOR_HOST__: JSON.stringify(
        env['VITE_FIREBASE_AUTH_EMULATOR_HOST'] ?? ''
      )
    },
    server: {
      port: 3000,
      proxy: {
        '/graphql': 'http://localhost:3001'
      }
    },
    /* the speech model's worker (#207) loads transformers.js lazily, which needs ES workers */
    worker: { format: 'es' },
    build: {
      outDir: 'build',
      target: 'es2022'
    }
  }
})
