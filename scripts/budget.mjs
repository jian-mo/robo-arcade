import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
function walk(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? walk(join(root, f.name)) : join(root, f.name),
  )
}
const files = walk('dist')
const totals = { bytes: 0, gzip: 0, onDemandAudio: 0, albumArt: 0 }
const digests = {}
for (const f of files) {
  const data = readFileSync(f)
  if (f.endsWith('.map') || f.includes('.env')) throw Error('Unexpected release artifact ' + f)
  if (
    !/\.(bin|wasm|woff2|webp|m4a|mp3)$/.test(f) &&
    /([A-Z]:[\\/]+Users[\\/]|192\.168\.\d+\.\d+|localhost:|127\.0\.0\.1:)/i.test(data.toString())
  )
    throw Error('Local machine reference in ' + f)
  if (/worker-.*\.js$/.test(f) && /\b(?:eval|Function)\s*\(/.test(data.toString()))
    throw Error('Unexpected dynamic JS in physics worker')
  if (/\.(m4a|mp3)$/.test(f)) totals.onDemandAudio += data.length
  else if (/(?:customer|december)-[\w-]+\.webp$/.test(f)) totals.albumArt += data.length
  else {
    totals.bytes += data.length
    totals.gzip += gzipSync(data, { level: 9 }).length
  }
  digests[f] = createHash('sha256').update(data).digest('hex')
}
const offline = statSync('.cache/Robo-Grab.html').size
const wasm = files.filter((f) => f.endsWith('.wasm'))
if (wasm.length !== 1 || !files.some((f) => f.endsWith('.bin')))
  throw Error('Missing or duplicated engine resources')
if (
  totals.bytes > 10500000 ||
  totals.gzip > 4500000 ||
  totals.onDemandAudio > 8000000 ||
  totals.albumArt > 90000 ||
  offline > 13000000 + Math.ceil(((totals.onDemandAudio + totals.albumArt) * 4) / 3)
)
  throw Error('Release size budget exceeded ' + JSON.stringify({ totals, offline }))
if (!files.includes(join('dist', 'NOTICES.txt'))) throw Error('Missing third-party notices')
console.log(JSON.stringify({ totals, offline, digests }, null, 2))
