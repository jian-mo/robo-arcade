/** Trusted local experiments only. This entry point never ships in the player. */
import load from '@mujoco/mujoco'
import { parseProgram } from './core/commands.ts'
import { parseRecord } from './core/evidence.ts'
import { validSeed, type Command, type Frame, type Evidence } from './core/protocol.ts'
import { isStage, type Stage } from './core/stages.ts'
import { Simulation } from './physics/simulation.ts'
import { verify } from './physics/verify.ts'
import { branch } from './physics/branch.ts'

export function observe(f: Frame) {
  // Copy sensor arrays. Don't expose the live engine, hidden masses or toy poses.
  return structuredClone({
    stage: f.stage,
    tick: f.tick,
    phase: f.phase,
    tool: f.tool,
    yaw: f.yaw,
    pitch: f.pitch,
    roll: f.roll,
    joints: f.joints,
    grip: f.grip,
    force: f.force,
    pads: f.pads,
    torques: f.torques,
    needle: f.rig?.needle,
    sign: f.rig?.caption,
    contacts: f.contacts,
    lifted: f.lifted,
    message: f.message,
    busy: f.busy,
    gauge: f.launch && {
      power: f.launch.power,
      band: f.launch.band,
      mode: f.launch.mode,
      miss: f.launch.miss,
    },
  })
}
export type Observation = ReturnType<typeof observe>
export interface Trial {
  read(): Observation
  act(command: Command | string): Observation
  step(ticks: number, command?: Command): Observation
}
export type Policy = (trial: Trial) => void | Promise<void>
async function play(sim: Simulation, policy: Policy) {
  let open = true
  function guard() {
    if (!open) throw Error('Trial has ended')
  }
  const read = () => {
    guard()
    return observe(sim.frame())
  }
  const trial: Trial = {
    read,
    act(input) {
      guard()
      for (const cmd of typeof input === 'string' ? parseProgram(input) : [input]) {
        if (sim.done) break
        if (cmd.op === 'drive') throw Error('Use step(ticks, drive) for continuous input')
        sim.command(cmd)
        while (sim.busy && !sim.done) sim.advance()
      }
      return read()
    },
    step(ticks, cmd) {
      guard()
      if (!Number.isSafeInteger(ticks) || ticks < 5 || ticks % 5 || ticks > 90000)
        throw Error('Choose 5–90000 ticks in increments of 5')
      if (cmd) sim.command(cmd)
      if (sim.status === 'ready') throw Error('Start with a command')
      for (let t = 0; t < ticks && !sim.done; t += 5) sim.advance()
      return read()
    },
  }
  try {
    await policy(trial)
  } finally {
    open = false
  }
  if (sim.status === 'ready') throw Error('Policy made no moves')
  sim.end()
  const f = sim.frame()
  return {
    status: f.phase,
    score: f.score,
    ticks: f.tick,
    lifted: f.lifted,
    peak: f.peak,
    travel: f.travel,
    miss: f.launch?.miss,
  }
}
export async function createLab() {
  const mj = await load()
  async function run(stage: Stage, seed: number, policy: Policy) {
    if (!validSeed(seed) || !isStage(stage)) throw Error('Invalid scene or layout')
    const sim = new Simulation(mj, seed, undefined, stage)
    try {
      const result = await play(sim, policy)
      const evidence: Evidence = verify(mj, JSON.stringify(sim.evidence(0)))
      return { ...result, stage, seed, evidence }
    } finally {
      sim.dispose()
    }
  }
  return {
    run,
    async compare(stage: Stage, seeds: number[], policies: Record<string, Policy>) {
      if (!seeds.length || seeds.length > 250 || new Set(seeds).size !== seeds.length)
        throw Error('Choose 1–250 distinct layouts')
      const rows = []
      for (const seed of seeds)
        for (const [name, policy] of Object.entries(policies)) {
          const { evidence, ...result } = await run(stage, seed, policy)
          rows.push({ name, ...result })
        }
      return rows
    },
    practice(raw: string) {
      const run = parseRecord(raw)
      verify(mj, raw)
      return async (tick: number, policy: Policy) => {
        const sim = branch(mj, run, tick)
        try {
          return { practice: true, ...(await play(sim, policy)) }
        } finally {
          sim.dispose()
        }
      }
    },
  }
}
