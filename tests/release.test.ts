import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gameHome } from '../src/core/challenge.ts'

test('deployment and local smoke tests enforce the same headers', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const policy = readFileSync('public/_headers', 'utf8')
  const rules = config.headers as { source: string; headers: { key: string; value: string }[] }[]
  for (const { headers } of rules) {
    for (const { key, value } of headers) assert.ok(policy.includes(key + ': ' + value))
  }
  const csp = rules
    .find((h) => h.source === '/(.*)')
    ?.headers.find((header) => header.key === 'Content-Security-Policy')
  assert.ok(csp?.value.includes("'wasm-unsafe-eval'"))
  assert.ok(!csp?.value.includes("'unsafe-eval'"))
  assert.ok(csp?.value.includes("worker-src 'self'"))
  assert.equal(config.outputDirectory, 'dist')
})
test('the link preview and portable challenge point to the same public game', () => {
  assert.ok(readFileSync('index.html', 'utf8').includes(gameHome + 'robo-grab-2027.jpg'))
  assert.ok(readFileSync('public/robo-grab-2027.jpg').length > 15000)
})
