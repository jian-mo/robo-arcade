import { validated } from './commands.ts'
import { isStage } from './stages.ts'
import {
  MAX_COMMANDS,
  MAX_TICKS,
  RULES,
  STAGE_RULES,
  SHOP_RULES,
  legacyWorkspace,
  ORIGINAL_RULES,
  STRIDE,
  validSeed,
  type Evidence,
} from './protocol.ts'

export const REPLAY_BYTES = 128 * 1024
const tick = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= MAX_TICKS && v % STRIDE === 0
export function parseRecord(raw: string): Evidence {
  if (raw.length > REPLAY_BYTES) throw Error('Run file too large')
  const e = JSON.parse(raw) as Evidence
  if (
    (e?.schema === SHOP_RULES
      ? !isStage(e.stage)
      : e?.schema === STAGE_RULES
        ? !isStage(e.stage) || e.stage === 'grab' || e.stage === 'wind'
        : (e?.schema !== RULES && e?.schema !== ORIGINAL_RULES) || e.stage !== undefined) ||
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
