/** A loopback-only release check, intentionally mounted below the domain root.
 * The deployed artifact is dist/ and needs no server-side application code. */
import { createServer } from 'node:http'
import { api } from '../server/http.ts'
import { memoryStores } from '../tests/support/store.ts'
const leaderboard = api(memoryStores())
import { readFile, realpath } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'

const dist = await realpath(resolve('dist'))
const rules = await readFile(resolve(dist, '_headers'), 'utf8')
const globalHeaders = {},
  assetHeaders = {}
let rule
for (const line of rules.split(/\r?\n/)) {
  if (!line.trim()) continue
  if (line === '/*') {
    rule = globalHeaders
    continue
  }
  if (line === '/assets/*') {
    rule = assetHeaders
    continue
  }
  const i = line.indexOf(':')
  if (!rule || i <= 0) throw Error('Invalid response headers')
  rule[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const types = {
  '.wasm': 'application/wasm',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}
const root = '/arcade/'
const server = createServer(async (req, res) => {
  if (req.url.split('?')[0] === root + 'api/leaderboard') return leaderboard(req, res)
  const fail = (code) => {
    res.writeHead(code, globalHeaders)
    res.end()
  }
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405)
  try {
    const { pathname } = new URL(req.url, 'http://127.0.0.1')
    if (!pathname.startsWith(root)) return fail(404)
    const name = pathname.slice(root.length) || 'index.html'
    if (!/^(assets\/)?[a-z0-9_.-]+$/i.test(name) || !Object.hasOwn(types, extname(name)))
      return fail(404)
    const path = await realpath(resolve(dist, name))
    if (!path.startsWith(dist + sep)) return fail(404)
    const data = await readFile(path)
    res.writeHead(200, {
      ...globalHeaders,
      ...(name.startsWith('assets/') ? assetHeaders : {}),
      'Content-Type': types[extname(name)],
      'Content-Length': data.length,
    })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch {
    fail(404)
  }
})
server.listen(4772, '127.0.0.1', () => console.log('Static test at http://127.0.0.1:4772/arcade/'))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    server.close()
    server.closeAllConnections()
  })
