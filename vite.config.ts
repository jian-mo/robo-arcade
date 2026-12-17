import { defineConfig, type Plugin, type Connect } from 'vite'
import { staticBindings } from './scripts/bindings'

// Local scores disappear when the dev server stops. This plugin never imports
// the production store or reads its credentials.
function localScores(): Plugin {
  async function install(server: { middlewares: Connect.Server }) {
    const [{ api }, { memoryStores }] = await Promise.all([
      import('./server/http.ts'),
      import('./tests/support/store.ts'),
    ])
    const handle = api(memoryStores())
    server.middlewares.use('/api/leaderboard', (req, res) => void handle(req, res))
  }
  return {
    name: 'local-practice-scores',
    configureServer: install,
    configurePreviewServer: install,
  }
}
export default defineConfig({
  base: './',
  plugins: [staticBindings(), localScores()],
  worker: { format: 'es', plugins: () => [staticBindings()] },
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  define: {
    'import.meta.env.ARCADE_PREVIEW': JSON.stringify(process.env.VERCEL_ENV === 'preview'),
  },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
  server: { fs: { strict: true } },
})
