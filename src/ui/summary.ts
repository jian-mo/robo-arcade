import { gameInfo } from '../core/stages'
import { HZ, type Frame } from '../core/protocol'
import { $, button } from './dom'

export function metrics(f: Frame) {
  const dl = document.createElement('dl')
  dl.className = 'results'
  const lines = [
    ['Tool travel', Math.round(f.travel) + ' mm'],
    ['Peak force L / R', f.peak.map((n) => n.toFixed(1)).join(' / ') + ' N'],
    ['Mean endpoint error', f.meanError === null ? '—' : f.meanError.toFixed(1) + ' mm'],
  ]
  if (f.launch) lines.unshift(['Launch attempts', String(f.launch.attempts)])
  if (f.phase === 'won')
    lines.unshift([
      'Result',
      f.rig
        ? gameInfo[f.stage].success
        : f.stage === 'launch'
          ? 'Biscuit delivered'
          : f.stage === 'wind'
            ? 'Sleigh wound and launched'
            : f.stage === 'star'
              ? 'Star lit and bell rung'
              : f.stage === 'train'
                ? 'Train assembled'
                : f.stage === 'bowling'
                  ? 'All pins down'
                  : f.stage === 'chimes'
                    ? f.packed + ' / 3 chimes lit'
                    : f.stage === 'bell'
                      ? 'Press and release'
                      : f.stage === 'sleigh'
                        ? '2 gifts aboard'
                        : f.stage === 'express'
                          ? 'Train loaded'
                          : f.lifted
                            ? 'Lift and drop'
                            : 'Chute entry',
    ])
  for (const [label, value] of lines) {
    const dt = document.createElement('dt')
    dt.textContent = label
    const dd = document.createElement('dd')
    dd.textContent = value
    dl.append(dt, dd)
  }
  dl.title =
    'Mean distance to the commanded tool point when each Cartesian move finished. Excludes stopped moves.'
  return dl
}

export function milestones(frames: Frame[], seek: (tick: number) => void) {
  const events = $('events')
  events.replaceChildren()
  function stamp(name: string, frame?: Frame) {
    if (!frame) return
    const b = button(name + ' · ' + (frame.tick / HZ).toFixed(2) + 's', () => seek(frame.tick))
    events.append(b)
  }
  stamp(
    'Contact',
    frames.find((f) => Math.max(...f.force) > 0.05),
  )
  if (frames[0]?.stage === 'launch') {
    stamp(
      'Launch',
      frames.find((f) => f.launch?.mode === 'running'),
    )
    // Jump to the start of the last failed press, while it is still recoverable.
    let start: Frame | undefined, retry: Frame | undefined
    for (const f of frames) {
      if (f.launch?.mode === 'ready') start = f
      if (f.launch?.mode === 'snow' || f.launch?.mode === 'short') retry = start
    }
    stamp('Before miss', retry)
    stamp(
      'Golden arch',
      frames.find((f) => f.launch?.mode === 'chiming'),
    )
    stamp(
      'Train',
      frames.find((f) => f.launch?.mode === 'arriving'),
    )
  }
  if (frames[0]?.stage === 'chimes') {
    let lit = 0
    for (const frame of frames) {
      const mask = frame.chimes?.lit ?? 0
      if (mask === lit) continue
      for (const [i, note] of ['Low', 'Mid', 'High'].entries()) {
        if ((mask ^ lit) & (1 << i)) stamp(note, frame)
      }
      lit = mask
    }
  }
  if (frames[0]?.stage === 'wind') {
    stamp(
      'Key gripped',
      frames.find((f) => f.winding?.gripped),
    )
    stamp(
      'Key wound',
      frames.find((f) => f.chute === 'held'),
    )
  }
  const lifted = frames.find((f) => f.lifted)
  if (lifted) {
    stamp('Lift', lifted)
    stamp(
      'Contact lost',
      frames.find((f) => f.tick > lifted.tick && Math.max(...f.force) < 0.05),
    )
  }
  stamp(
    (
      {
        star: 'Launch',
        train: 'Both cars seated',
        bowling: 'Strike',
        launch: 'Home',
        chimes: 'Workshop lit',
        bell: 'Bell released',
        wind: 'Lift clear',
        sleigh: 'Both gifts in',
        express: 'On board',
      } as Record<string, string>
    )[frames[0]?.stage] ?? (frames[0]?.rig ? 'Goal reached' : 'In chute'),
    frames.find((f) => (f.launch ? f.launch.mode === 'home' : f.released)),
  )
  $('metrics').replaceChildren(metrics(frames[frames.length - 1]))
}
