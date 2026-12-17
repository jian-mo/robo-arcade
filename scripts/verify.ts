import { statSync, readFileSync } from 'node:fs'
import load from '@mujoco/mujoco'
import { verify } from '../src/physics/verify.ts'
import { REPLAY_BYTES } from '../src/core/evidence.ts'

const path = process.argv[2]
if (!path || !statSync(path).isFile() || statSync(path).size > REPLAY_BYTES)
  throw Error('Supply a run JSON file up to 128 KiB')
const { schema, seed, status, score, ticks, commands } = verify(await load(), readFileSync(path, 'utf8'))
console.log(
  JSON.stringify({
    verified: 'simulation only',
    schema,
    seed,
    status,
    score,
    ticks,
    motions: commands.length,
  }),
)
