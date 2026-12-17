import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const dir = '.cache/standalone'
const read = (path) => readFileSync(join(dir, path), 'utf8')
const html = read('index.html')
const js = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)
const css = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/)
if (!js || !css) throw Error('Missing offline entry point')
const extra = readdirSync(join(dir, 'assets')).filter((v) => !js[1].endsWith(v) && !css[1].endsWith(v))
if (extra.length) throw Error('Unbundled assets: ' + extra.join(', '))
const logo = 'data:image/svg+xml;base64,' + readFileSync('public/mochi.svg').toString('base64')
const jsCode = read(js[1])
  .replaceAll('./mochi.svg', logo)
  .replaceAll(/<\/script/gi, '<\\/script')
const notices = read('NOTICES.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const doc = html
  .replaceAll('./mochi.svg', logo)
  .replace(css[0], () => '<style>' + read(css[1]) + '</style>')
  .replace(js[0], () => '<script type="module">' + jsCode + '</script>')
  .replace(
    /<\/body>\s*<\/html>\s*$/,
    () => '<template id="third-party-notices">' + notices + '</template></body></html>',
  )
writeFileSync('.cache/Robo-Grab.html', doc)
console.log('Standalone browser build', Buffer.byteLength(doc), 'bytes')
