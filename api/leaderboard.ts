import type { IncomingMessage, ServerResponse } from 'node:http'
import { api } from '../server/http.ts'
import { privateStore } from '../server/blob.ts'
const handle = api(privateStore)

// Only the production deployment serves shared scores. Preview builds play
// locally, even if a store is accidentally attached to their environment.
export default function leaderboard(req: IncomingMessage, res: ServerResponse) {
  if (process.env.VERCEL_ENV !== 'production') {
    res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ error: 'Practice build. Public scores are offline.' }))
    return
  }
  return handle(req, res)
}
