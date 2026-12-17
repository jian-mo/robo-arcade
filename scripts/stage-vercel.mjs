// Only hashed game assets, required notices, a single server-side function
// and its pinned dependencies enter a freshly created upload directory.
import { build } from 'vite'
import { readFileSync, mkdirSync, mkdtempSync, readdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
const types = /^assets\/[\w.-]+-[A-Za-z0-9_-]{8}\.(js|wasm|bin|woff2|css|webp|m4a|mp3)$/
const required = new Set([
  'index.html',
  'NOTICES.txt',
  'mochi.svg',
  'robo-grab-2027.jpg',
  'licenses/panda.txt',
])
mkdirSync('.cache', { recursive: true })
const path = mkdtempSync(resolve('.cache/release-'))
const deploy = {
  framework: null,
  buildCommand: null,
  outputDirectory: 'public',
  headers: config.headers,
  functions: {
    'api/leaderboard.js': { includeFiles: 'node_modules/@mujoco/mujoco/mujoco.wasm', maxDuration: 30 },
  },
}
const manifest = new Map()
function stage(dir = '') {
  for (const file of readdirSync(join('dist', dir), { withFileTypes: true })) {
    const key = dir + file.name
    if (file.isDirectory() && (key === 'assets' || key === 'licenses')) {
      stage(key + '/')
      continue
    }
    if (file.isFile() && key === '_headers') continue
    if (!file.isFile() || !(required.delete(key) || types.test(key)))
      throw Error('Unexpected release file ' + key)
    const target = join(path, 'public', key)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join('dist', key), target)
    manifest.set(key, createHash('sha256').update(readFileSync(target)).digest('hex'))
  }
}
stage()
if (required.size) throw Error('Missing public file ' + [...required].join(', '))
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    target: 'node22',
    ssr: 'server/entry.ts',
    minify: true,
    outDir: join(path, 'api'),
    rolldownOptions: {
      external: ['@mujoco/mujoco', '@vercel/blob'],
      output: { format: 'es', entryFileNames: 'leaderboard.js' },
    },
  },
})
const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'))
const server = {
  name: 'robo-arcade-api',
  private: true,
  type: 'module',
  engines: { node: '22.x' },
  dependencies: Object.fromEntries(['@mujoco/mujoco', '@vercel/blob'].map((d) => [d, dependencies[d]])),
}
writeFileSync(join(path, 'package.json'), JSON.stringify(server, null, 2) + '\n')
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const packages = { '': server }
function trace(name) {
  const key = 'node_modules/' + name
  if (packages[key]) return
  const item = lock.packages[key]
  if (!item || !item.integrity || !item.resolved.startsWith('https://registry.npmjs.org/'))
    throw Error('Missing pinned dependency ' + name)
  packages[key] = item
  for (const child of Object.keys(item.dependencies || {})) trace(child)
}
Object.keys(server.dependencies).forEach(trace)
writeFileSync(
  join(path, 'package-lock.json'),
  JSON.stringify({ name: server.name, lockfileVersion: 3, requires: true, packages }, null, 2) + '\n',
)
writeFileSync(join(path, 'vercel.json'), JSON.stringify(deploy, null, 2) + '\n')
writeFileSync(join(path, '.vercelignore'), '.env*\n.vercel\nnode_modules\n.git\n')
writeFileSync(path + '-files.json', JSON.stringify(Object.fromEntries(manifest), null, 2) + '\n')
console.log(path)
