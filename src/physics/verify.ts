import type { MainModule } from '@mujoco/mujoco'
import type { WorldOptions } from './kit.ts'
import { Simulation } from './simulation.ts'
import { parseRecord } from '../core/evidence.ts'
import { ORIGINAL_RULES, RULES, type Frame, type Evidence } from '../core/protocol.ts'

/** The legacy pass must check the original run in full before any attempt
 * to recover a missed delivery. Recovery may only shorten an actual input
 * trace at the new winning tick. No inferred actions or extra wait time. */
function replay(
  mj: MainModule,
  record: Evidence,
  sample?: (f: Frame) => void,
  review = false,
  options?: WorldOptions,
) {
  const sim = new Simulation(mj, record.seed, review ? RULES : record.schema, record.stage, options)
  try {
    if (sample) sim.enableSound()
    let idx = 0
    sample?.(sim.soundFrame())
    while (true) {
      if (review && sim.status === 'won') break
      while (idx < record.commands.length && record.commands[idx].tick === sim.ticks)
        sim.command(record.commands[idx++].command)
      if (sim.ticks === record.ticks) break
      if (sim.status !== 'playing') throw Error('Replay terminated early')
      sim.advance()
      if (sample && sim.ticks % 20 === 0 && sim.ticks < record.ticks && !(review && sim.done))
        sample(sim.soundFrame())
    }
    sim.end()
    if (
      sim.status === 'fault' ||
      (!review &&
        (idx !== record.commands.length ||
          sim.status !== record.status ||
          sim.frame().score !== record.score))
    )
      throw Error('Replay did not match recorded outcome')
    sample?.(sim.soundFrame())
    return sim.evidence(review ? record.elapsedMs : 0)
  } finally {
    sim.dispose()
  }
}
/** Proves physical consistency. Elapsed wall time and agent identity remain untrusted. */
export function verify(mj: MainModule, raw: string, sample?: (f: Frame) => void) {
  return replay(mj, parseRecord(raw), sample)
}

/** Organizer-only. Never accept world options from public score submissions. */
export function verifyTrial(mj: MainModule, raw: string, options: WorldOptions) {
  return replay(mj, parseRecord(raw), undefined, false, options)
}

export function reviewReplay(mj: MainModule, raw: string): { frames: Frame[]; recovered?: Evidence } {
  const record = parseRecord(raw)
  const frames: Frame[] = []
  replay(mj, record, (f) => frames.push(f))
  if (
    record.schema === ORIGINAL_RULES &&
    record.status !== 'won' &&
    frames.some((f) => f.chute === 'settling')
  ) {
    const corrected: Frame[] = []
    const recovered = replay(mj, record, (f) => corrected.push(f), true)
    if (recovered.status === 'won') return { frames: corrected, recovered }
  }
  return { frames }
}
