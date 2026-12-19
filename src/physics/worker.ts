/// <reference lib="webworker" />
import load from '@mujoco/mujoco'
import { Simulation } from './simulation.ts'
import { branch } from './branch.ts'
import { parseRecord } from '../core/evidence.ts'
import { reviewReplay } from './verify.ts'
import { HZ, STRIDE, type Request, type Reply, type Command } from '../core/protocol.ts'
import { validated } from '../core/commands.ts'
const scope = self as unknown as DedicatedWorkerGlobalScope
const post = (v: Reply, transfer: Transferable[] = []) => scope.postMessage(v, transfer)
const error = (e: unknown, fatal = false) =>
  post({ type: 'error', detail: e instanceof Error ? e.message : 'Simulation error', fatal })
let practice = false
let sim: Simulation | undefined
let queue: Command[] = []
let paused = false,
  reported = false
let timer: number | undefined
let anchor = 0,
  elapsedStart = 0,
  lastPaint = 0,
  lastPulse = 0
const strideMs = (1000 * STRIDE) / HZ

function paint() {
  if (!sim) return
  const frame = sim.soundFrame(queue.length)
  post({ type: 'frame', frame }, [frame.bodies.buffer as ArrayBuffer])
  if (sim.done && !reported && !practice) {
    reported = true
    post({ type: 'record', evidence: sim.evidence(performance.now() - elapsedStart) })
  }
  lastPaint = performance.now()
}
function beginNext() {
  if (!sim || sim.busy || !queue.length || sim.done) return
  try {
    const ready = sim.status === 'ready'
    sim.command(queue.shift()!)
    if (ready) elapsedStart = anchor = performance.now()
  } catch (e) {
    queue = []
    error(e)
  }
}
// Timers and port messages use different task queues. When the browser
// resumes both, a late heartbeat can run before the next timer callback.
// Expire the hold first, independently of which callback runs first.
function checkDrive(now: number) {
  if (sim?.driving && now - lastPulse > 300) {
    sim.command({ op: 'stop' })
    error(Error('Control timed out. Press again to move.'))
  }
}
function update() {
  if (!sim || paused || sim.status !== 'playing') return
  const now = performance.now()
  checkDrive(now)
  // Bound catch-up after sleep. Never change the physical integration step.
  anchor = Math.max(anchor, now - 100)
  while (anchor + strideMs <= now && !sim.done) {
    beginNext()
    sim.advance()
    anchor += strideMs
  }
  if (sim.done) {
    queue = []
    paint()
    scope.clearInterval(timer)
    timer = undefined
  } else if (now - lastPaint >= 9) paint()
}
function onRequest(msg: Request, mj: Awaited<ReturnType<typeof load>>) {
  if (msg.type === 'practice') {
    if (sim && !practice) throw Error('Practice requires a separate arena')
    const next = branch(mj, parseRecord(msg.raw), msg.tick)
    practice = true
    scope.clearInterval(timer)
    timer = undefined
    sim?.dispose()
    sim = next
    sim.enableSound()
    queue = []
    paused = false
    anchor = performance.now()
    paint()
    return
  }
  if (msg.type === 'init') {
    scope.clearInterval(timer)
    timer = undefined
    sim?.dispose()
    sim = new Simulation(mj, msg.seed, undefined, msg.stage)
    sim.enableSound()
    queue = []
    reported = false
    paused = false
    post({ type: 'paused', value: false })
    paint()
    return
  }
  if (msg.type === 'replay') {
    if (sim?.status === 'playing' && !paused) throw Error('Pause before viewing a replay')
    const { frames, recovered } = reviewReplay(mj, msg.raw)
    post(
      { type: 'clip', frames, recovered },
      frames.map((f) => f.bodies.buffer as ArrayBuffer),
    )
    return
  }
  if (!sim || sim.done) return
  switch (msg.type) {
    case 'pause':
    case 'resume':
      paused = msg.type === 'pause'
      if (paused && sim.jogging) sim.command({ op: 'stop' })
      anchor = performance.now()
      post({ type: 'paused', value: paused })
      break
    case 'drive': {
      if (paused || queue.length || (sim.busy && !sim.jogging)) return
      const ready = sim.status === 'ready'
      if (msg.command.op !== 'drive') throw Error('Invalid direction')
      sim.command(msg.command)
      lastPulse = performance.now()
      if (ready) elapsedStart = anchor = lastPulse
      break
    }
    case 'pulse': {
      const now = performance.now()
      checkDrive(now)
      if (sim.driving) lastPulse = now
      return
    }
    case 'release':
      if (!sim.driving) return
      sim.command({ op: 'release' })
      break
    case 'queue':
      if (paused || sim.busy || queue.length) {
        error(Error('Wait for the current motion or press Stop'))
        return
      }
      if (msg.commands.length < 1 || msg.commands.length > 32) throw Error('Invalid program length')
      if (msg.commands.some((c) => c.op === 'drive' || c.op === 'release' || c.op === 'stop'))
        throw Error('Invalid program instruction')
      queue = msg.commands.map(validated)
      beginNext()
      break
    case 'stop':
      queue = []
      if (sim.busy) sim.command({ op: 'stop' })
      break
    case 'end':
      queue = []
      sim.end()
      scope.clearInterval(timer)
      timer = undefined
      break
  }
  if (practice && timer === undefined) anchor = performance.now()
  if (sim.status === 'playing' && timer === undefined)
    timer = scope.setInterval(() => {
      try {
        update()
      } catch (e) {
        scope.clearInterval(timer)
        error(e, true)
      }
    }, 5)
  paint()
}
const runtime = load()
scope.onmessage = async ({ data }: { data: Request }) => {
  try {
    onRequest(data, await runtime)
  } catch (e) {
    error(e, data.type === 'init')
  }
}
