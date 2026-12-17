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
  if (f.phase === 'won')
    lines.unshift([
      'Result',
      f.stage === 'wind'
        ? 'Sleigh wound and launched'
        : f.stage === 'star'
          ? 'Star lit and bell rung'
          : f.stage === 'train'
            ? 'Train assembled'
            : f.stage === 'bowling'
              ? 'All pins down'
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
        bell: 'Bell released',
        wind: 'Lift clear',
        sleigh: 'Both gifts in',
        express: 'On board',
      } as Record<string, string>
    )[frames[0]?.stage] ?? 'In chute',
    frames.find((f) => f.released),
  )
  $('metrics').replaceChildren(metrics(frames[frames.length - 1]))
}
