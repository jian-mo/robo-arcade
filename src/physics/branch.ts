import type { MainModule } from '@mujoco/mujoco'
import { STRIDE, MAX_COMMANDS, type Evidence } from '../core/protocol.ts'
import { Simulation } from './simulation.ts'

/** Reconstruct the command prefix, including hidden controller, spring and latch
 * state. Never restore an interpolated display pose. Caller owns the result. */
export function branch(mj: MainModule, run: Evidence, tick: number) {
  if (!Number.isSafeInteger(tick) || tick < 0 || tick >= run.ticks || tick % STRIDE)
    throw Error('Pick a control tick before the end')
  const sim = new Simulation(mj, run.seed, run.schema, run.stage)
  try {
    let i = 0
    while (sim.ticks < tick) {
      while (i < run.commands.length && run.commands[i].tick === sim.ticks)
        sim.command(run.commands[i++].command)
      if (sim.status !== 'playing') throw Error('Replay ended before the selected time')
      sim.advance()
    }
    if (sim.done || i + Number(sim.busy) >= MAX_COMMANDS)
      throw Error('Choose an earlier point in the replay')
    // The new driver takes over at rest in command space. Momentum is retained.
    if (sim.busy) sim.command({ op: 'stop' })
    return sim
  } catch (error) {
    sim.dispose()
    throw error
  }
}
