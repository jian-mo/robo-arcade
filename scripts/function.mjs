// Bundle the same TypeScript graph as the portable release before function tracing.
import { build } from 'vite'
await build({
  configFile: false,
  publicDir: false,
  build: {
    target: 'node22',
    ssr: 'server/entry.ts',
    minify: true,
    outDir: 'server/bundle',
    rolldownOptions: {
      external: ['@mujoco/mujoco', '@vercel/blob'],
      output: { format: 'es', entryFileNames: 'scores.mjs' },
    },
  },
})
const { default: handler } = await import('../api/leaderboard.js')
if (typeof handler !== 'function') throw Error('Missing leaderboard handler')
