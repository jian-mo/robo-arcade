import { campaign } from './totals.ts'
import { createHash, randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import load from '@mujoco/mujoco'
import { isStage, type Stage } from '../src/core/stages.ts'
import { validSeed } from '../src/core/protocol.ts'
import { REPLAY_BYTES } from '../src/core/evidence.ts'
import { board, Problem, type Store } from './board.ts'

const limit = REPLAY_BYTES + 1024
type Req = IncomingMessage & { body?: unknown }
const tooBig = () => new Problem(413, 'Run file too large.')
async function read(req: Req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
    throw new Problem(415, 'Send JSON.')
  if (req.headers['content-encoding'] || Number(req.headers['content-length']) > limit) throw tooBig()
  try {
    // Accommodate both the Vercel Node body helper and streamed loopback tests.
    if ('body' in req && req.body !== undefined) {
      const raw =
        typeof req.body === 'string'
          ? req.body
          : Buffer.isBuffer(req.body)
            ? req.body.toString('utf8')
            : JSON.stringify(req.body)
      if (Buffer.byteLength(raw) > limit) throw tooBig()
      return JSON.parse(raw)
    }
    let size = 0
    const chunks: Buffer[] = []
    for await (const c of req) {
      size += c.length
      if (size > limit) throw tooBig()
      chunks.push(c)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (e) {
    if (e instanceof Problem) throw e
    throw new Problem(400, 'Invalid JSON.')
  }
}
// Deliberately instance-local. The salt and counters vanish with the instance.
// No IP, player key, HTTP headers or user agent is written to the score store.
export function rateGate() {
  let epoch = -1,
    total = 0
  const buckets = new Map<string, number>()
  const salt = randomBytes(16)
  return (ip: string, method: string, now = Date.now()) => {
    const minute = Math.floor(now / 60000)
    if (minute !== epoch) {
      buckets.clear()
      epoch = minute
      total = 0
    }
    const key = createHash('sha256').update(salt).update(ip).update(method).digest('hex')
    const count = (buckets.get(key) || 0) + 1
    if (buckets.size >= 4096 && !buckets.has(key)) return false
    buckets.set(key, count)
    if (count > (method === 'GET' ? 90 : method === 'POST' ? 6 : 12)) return false
    if (method === 'POST' && ++total > 30) return false
    return true
  }
}

export function api(stores: (stage: Stage) => Store) {
  let runtime: ReturnType<typeof load> | undefined
  const physics = () =>
    (runtime ??= load().catch((e) => {
      runtime = undefined
      throw e
    }))
  const admit = rateGate()
  const teams = campaign(stores)
  return async function handle(req: Req, res: ServerResponse) {
    const reply = (status: number, data: object) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      })
      res.end(JSON.stringify(data))
    }
    try {
      const method = req.method || ''
      if (!['GET', 'POST', 'DELETE'].includes(method)) {
        res.setHeader('Allow', 'GET, POST, DELETE')
        throw new Problem(405, 'Unsupported request.')
      }
      const { origin, host } = req.headers
      if (
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (method !== 'GET' &&
          (!origin ||
            (origin !== 'https://' + host &&
              !(host?.startsWith('127.0.0.1:') && origin === 'http://' + host))))
      )
        throw new Problem(403, 'Use the same game tab to post your run.')
      const source = String(
        req.headers['x-vercel-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown',
      )
        .split(',')[0]
        .trim()
      if (!admit(source, method)) {
        res.setHeader('Retry-After', '60')
        throw new Problem(429, 'Too many requests. Wait a minute and try again.')
      }
      const params = new URL(req.url || '/', 'http://game.invalid').searchParams
      const stage = params.get('stage')
      const layout = params.get('layout') || ''
      const seed = Number(layout)
      const id = params.get('id') ?? undefined
      if (
        !isStage(stage) ||
        !validSeed(seed) ||
        String(seed) !== layout ||
        params.getAll('stage').length !== 1 ||
        params.getAll('layout').length !== 1 ||
        params.getAll('id').length > 1 ||
        (method !== 'GET' && id !== undefined)
      )
        throw new Problem(400, 'Choose a valid scene and layout.')
      if (method === 'GET' && params.get('teams') === '1' && id === undefined)
        return reply(200, await teams.get(seed))
      const current = board(stores(stage), physics, stage)
      if (method === 'GET') return reply(200, await current.get(seed, id))
      const body = await read(req)
      const result =
        method === 'DELETE' ? await current.remove(seed, body) : await current.submit(seed, body)
      teams.clear(seed)
      return reply(200, result)
    } catch (e) {
      if (e instanceof Problem) return reply(e.status, { error: e.message })
      // Never forward credentials, blob paths, stack traces, or user input.
      console.error('Arcade service unavailable', e instanceof Error ? e.constructor.name : 'Unknown')
      return reply(503, {
        error: 'Leaderboard unavailable. Your local run is safe. Please retry later.',
      })
    }
  }
}
