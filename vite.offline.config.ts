import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { defineConfig } from 'vite'
import { staticBindings } from './scripts/bindings'
import { fileURLToPath } from 'node:url'
const inline = fileURLToPath(new URL('./src/physics/inline.ts', import.meta.url))
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'compact-offline-arm',
      enforce: 'pre',
      load(id) {
        if (id.replaceAll('\\', '/').endsWith('/assets/panda.bin?url')) {
          const bytes = gzipSync(readFileSync(id.split('?')[0]), { level: 9 })
          return (
            'export default ' +
            JSON.stringify('data:application/gzip;base64,' + bytes.toString('base64'))
          )
        }
      },
    },
  ],
  resolve: { alias: [{ find: './physics/spawn', replacement: inline }] },
  worker: {
    format: 'iife',
    plugins: () => [staticBindings()],
    rolldownOptions: { output: { codeSplitting: false } },
  },
  build: {
    outDir: '.cache/standalone',
    assetsInlineLimit: () => true,
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 23000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
