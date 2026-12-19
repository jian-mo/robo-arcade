import { validated } from './commands.ts'
import { isStage, isMechanism } from './stages.ts'
import {
  VILLAGE_RULES,
  SOFT_RULES,
  hasStuffing,
  MAX_COMMANDS,
  MAX_TICKS,
  RULES,
  STAGE_RULES,
  SHOP_RULES,
  CHIME_RULES,
  LAUNCH_RULES,
  FIRST_LAUNCH,
  legacyWorkspace,
  ORIGINAL_RULES,
  STRIDE,
  validSeed,
  type Evidence,
} from './protocol.ts'

export const REPLAY_BYTES = 128 * 1024
const tick = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= MAX_TICKS && v % STRIDE === 0
function validScene(e: Evidence) {
  if (e?.schema === VILLAGE_RULES || isMechanism(e?.stage))
    return e?.schema === VILLAGE_RULES && isMechanism(e.stage)
  if (e?.schema === SOFT_RULES) return hasStuffing(e.stage)
  if (e?.schema === LAUNCH_RULES || e?.schema === FIRST_LAUNCH) return e.stage === 'launch'
  if (e?.stage === 'launch') return false
  if (e?.schema === CHIME_RULES) return e.stage === 'chimes'
  if (e?.stage === 'chimes') return false
  if (e?.schema === SHOP_RULES) return isStage(e.stage)
  if (e?.schema === STAGE_RULES) return isStage(e.stage) && e.stage !== 'grab' && e.stage !== 'wind'
  return (e?.schema === RULES || e?.schema === ORIGINAL_RULES) && e.stage === undefined
}
export function parseRecord(raw: string): Evidence {
  if (raw.length > REPLAY_BYTES) throw Error('Run file too large')
  const e = JSON.parse(raw) as Evidence
  if (
    !validScene(e) ||
    !validSeed(e.seed) ||
    !tick(e.ticks) ||
    !Array.isArray(e.commands) ||
    !e.commands.length ||
    e.commands.length > MAX_COMMANDS ||
    !Number.isSafeInteger(e.elapsedMs) ||
    e.elapsedMs < 0 ||
    !Number.isInteger(e.score) ||
    e.score < 0 ||
    e.score > 1000 ||
    !['won', 'ended', 'timeout', 'limit', 'fault'].includes(e.status)
  )
    throw Error('Incompatible run file')
  let last = -1
  const commands = e.commands.map((item, i) => {
    if (!item || !tick(item.tick) || item.tick < last || item.tick > e.ticks || (!i && item.tick !== 0))
      throw Error('Invalid action timing')
    last = item.tick
    const command = validated(item.command)
    if (
      e.schema !== VILLAGE_RULES &&
      e.schema !== SOFT_RULES &&
      e.schema !== FIRST_LAUNCH &&
      e.schema !== LAUNCH_RULES &&
      e.schema !== CHIME_RULES &&
      e.schema !== SHOP_RULES &&
      command.op === 'move' &&
      command.xyz.some((v, i) => v < legacyWorkspace[i][0] || v > legacyWorkspace[i][1])
    )
      throw Error('Outside original cabinet')
    return { tick: last, command }
  })
  return {
    schema: e.schema,
    ...(e.stage ? { stage: e.stage } : {}),
    commands,
    status: e.status,
    ticks: e.ticks,
    seed: e.seed,
    score: e.score,
    elapsedMs: e.elapsedMs,
  }
}
