import { get, put, BlobPreconditionFailedError } from '@vercel/blob'
import { gzipSync, gunzipSync } from 'node:zlib'
import type { Store, Row } from './board.ts'
import { perPilot, pilots, validId } from '../src/core/leaderboard.ts'
import type { Stage } from '../src/core/stages.ts'
import { REPLAY_BYTES } from '../src/core/evidence.ts'
const cap = pilots.length * perPilot
const maxBytes = cap * (REPLAY_BYTES + 2048)
// A single compressed object per scene and layout. A successful compare-and-swap
// commits the sorted rows and their replay evidence in the same operation.
export function privateStore(stage: Stage): Store {
  const path = (seed: number) => 'workshop/v1/' + stage + '/' + seed + '.json.gz'
  return {
    async read(seed) {
      const result = await get(path(seed), { access: 'private', useCache: false })
      if (!result) return { rows: [] }
      if (result.statusCode !== 200 || !result.blob.etag || result.blob.size > maxBytes)
        throw Error('Invalid board snapshot')
      const body = Buffer.from(await new Response(result.stream).arrayBuffer())
      const rows = JSON.parse(gunzipSync(body, { maxOutputLength: maxBytes }).toString('utf8')) as Row[]
      if (
        !Array.isArray(rows) ||
        rows.length > cap ||
        !rows.every(
          (r) =>
            r.entry.stage === stage &&
            r.entry.seed === seed &&
            validId(r.entry.id) &&
            r.run?.status === 'won',
        )
      )
        throw Error('Inconsistent board snapshot')
      return { rows, version: result.blob.etag }
    },
    async commit(seed, version, rows) {
      try {
        await put(path(seed), gzipSync(JSON.stringify(rows), { level: 5 }), {
          access: 'private',
          contentType: 'application/gzip',
          addRandomSuffix: false,
          cacheControlMaxAge: 60,
          ...(version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false }),
        })
        return true
      } catch (err) {
        if (err instanceof BlobPreconditionFailedError) return false
        // Create-only writes may conflict before an initial ETag exists.
        if (
          !version &&
          err instanceof Error &&
          /already exists|already in use|conflict/i.test(err.message)
        )
          return false
        throw err
      }
    },
  }
}
