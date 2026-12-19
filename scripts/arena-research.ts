import { createHash, createHmac } from 'node:crypto'
import type { MainModule } from '@mujoco/mujoco'
import type { Decision, Input, Profile, Agent } from '../src/agent.ts'
import { observe } from '../src/lab.ts'
import { gameInfo, stages, type Stage } from '../src/core/stages.ts'
import { type Frame, MAX_TICKS, STRIDE } from '../src/core/protocol.ts'
import { experiment, conditions, type Condition } from '../src/physics/experiments.ts'
import { Simulation } from '../src/physics/simulation.ts'
import { verifyTrial } from '../src/physics/verify.ts'
export const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export type Trial = { stage: Stage; condition: Condition; pair: number; base: number; other: number }
export function schedule(key: string, n = 50): Trial[] {
  if (key.length < 32 || !Number.isInteger(n) || n < 1 || n > 50)
    throw Error('Choose 1–50 pairs and a private key of at least 32 characters')
  return stages.flatMap((stage) => {
    const used = new Set<number>()
    return Array.from({ length: n }, (_, pair) => {
      const seed = (channel: string) => {
        let i = 0,
          x = 1
        while (x === 1 || used.has(x))
          x =
            1 +
            (createHmac('sha256', key)
              .update([stage, pair, channel, i++].join('/'))
              .digest()
              .readUInt32LE() %
              999999)
        used.add(x)
        return x
      }
      const base = seed('reference'),
        other = seed('variant')
      return conditions.map((condition) => ({ stage, condition, pair, base, other }))
    }).flat()
  })
}
export function input(f: Frame, profile: Profile): Input {
  const o: Input = { ...observe(f), objective: gameInfo[f.stage].objective }
  if (profile === 'no-touch') {
    delete o.force
    delete o.contacts
    delete o.torques
    delete o.pads
    if (f.stage === 'hook') delete o.needle
  }
  if (profile === 'memoryless') {
    o.message = ''
  }
  if (profile === 'no-dial') {
    delete o.gauge
    delete o.needle
  }
  return o
}
export async function evaluate(mj: MainModule, t: Trial, profile: Profile, act: Agent) {
  const { base, other, stage, condition, pair } = t
  const world = experiment(base, other, condition)
  const sim = new Simulation(mj, base, undefined, stage, world)
  const start = performance.now()
  let error = false,
    progress = 0,
    decisions = 0
  try {
    while (!sim.done) {
      const f = sim.frame()
      let response: Decision
      try {
        decisions++
        response = await act(input(f, profile))
        if (response === null) break
        const ticks = response.ticks
        if (
          ticks !== undefined &&
          (!Number.isInteger(ticks) || ticks < STRIDE || ticks > MAX_TICKS || ticks % STRIDE)
        )
          throw Error('Invalid interval')
        if (response.command) sim.command(response.command)
        if (sim.status === 'ready' || (!ticks && (!response.command || response.command.op === 'drive')))
          throw Error('Missing time or command')
      } catch {
        error = true
        break
      }
      const until = sim.ticks + (response.ticks ?? 0)
      do {
        sim.advance()
      } while (!sim.done && (response.ticks ? sim.ticks < until : sim.busy))
      const now = sim.frame()
      progress = Math.max(
        progress,
        now.rig?.best ??
          (now.launch
            ? now.launch.mode === 'home'
              ? 1
              : now.launch.mode === 'arriving' || now.launch.mode === 'chiming'
                ? 0.85
                : now.launch.attempts
                  ? 0.35
                  : now.launch.power > 0.005
                    ? 0.12
                    : 0
            : 0),
      )
    }
    const wallMs = Math.round(performance.now() - start)
    sim.end()
    const frame = sim.frame()
    const record = sim.evidence(0)
    if (record.commands.length && record.status !== 'fault')
      verifyTrial(mj, JSON.stringify(record), world)
    const won = record.status === 'won' && !error
    const row = {
      stage,
      condition,
      pair,
      won,
      progress: won ? 1 : progress,
      points: won ? frame.score : 0,
      ticks: frame.tick,
      travel: frame.travel,
      effort: frame.effort,
      peak: Math.max(...frame.peak),
      error: frame.meanError,
      decisions,
      wallMs,
      status: error ? 'invalid' : record.status === 'ready' ? 'empty' : record.status,
      replayed: record.commands.length > 0 && record.status !== 'fault',
    }
    return { row, world, record }
  } finally {
    sim.dispose()
  }
}
export type Row = Awaited<ReturnType<typeof evaluate>>['row']
export function summary(rows: Row[]) {
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length)
  const rate = (a: Row[]) => mean(a.map((r) => Number(r.won)))
  const scored = rows.filter((r) => r.won)
  const byCondition = conditions.map((condition) => {
    const c = rows.filter((r) => r.condition === condition)
    const baseline = new Set(
      rows.filter((r) => r.condition === 'standard' && r.won).map((r) => r.stage + r.pair),
    )
    return {
      condition,
      rate: rate(c),
      retained: baseline.size
        ? c.filter((r) => r.won && baseline.has(r.stage + r.pair)).length / baseline.size
        : null,
    }
  })
  const perScene = stages.map((stage) => ({ stage, rate: rate(rows.filter((r) => r.stage === stage)) }))
  return {
    trials: rows.length,
    wins: scored.length,
    success: mean(perScene.map((s) => s.rate)),
    progress: mean(rows.map((r) => r.progress)),
    points: mean(rows.map((r) => r.points)),
    byCondition,
    perScene,
    meanWinningSeconds: scored.length ? mean(scored.map((r) => r.ticks / 500)) : null,
    meanTravel: mean(rows.map((r) => r.travel)),
    meanExcessImpulse: mean(rows.map((r) => r.effort)),
    verified: rows.filter((r) => r.replayed).length,
    invalid: rows.filter((r) => r.status === 'invalid' || r.status === 'fault' || r.status === 'empty')
      .length,
  }
}
