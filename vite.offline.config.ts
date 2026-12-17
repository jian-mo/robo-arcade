import { defineConfig } from 'vite'
import { staticBindings } from './scripts/bindings'
import { fileURLToPath } from 'node:url'
const inline = fileURLToPath(new URL('./src/physics/inline.ts', import.meta.url))
export default defineConfig({
  base: './',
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
