import { DEG, HZ, clamp, ranges, type Frame } from '../core/protocol'
import { $, text } from './dom'

export function sensors() {
  const maps = $('maps')
  const cells: HTMLElement[] = []
  for (let side = 0; side < 2; side++) {
    const pad = document.createElement('div')
    const header = document.createElement('span')
    header.textContent = side ? 'Right' : 'Left'
    const grid = document.createElement('div')
    grid.className = 'cells'
    for (let i = 0; i < 16; i++) {
      const el = document.createElement('span')
      grid.append(el)
      cells.push(el)
    }
    pad.append(header, grid)
    maps.append(pad)
  }
  const bars: HTMLElement[] = []
  for (let i = 0; i < 7; i++) {
    const row = document.createElement('div')
    row.innerHTML = '<span>J' + (i + 1) + '</span><div><i></i></div><output></output>'
    $('torqueBars').append(row)
    bars.push(row)
  }
  const show = $('sensors')
  let prev = 0,
    at = 0,
    lastFrame: Frame | undefined,
    began = false
  const update = (f: Frame, realTime: boolean) => {
    lastFrame = f
    if ($('instruments').hidden) return
    const now = performance.now()
    if (!realTime || f.phase !== 'playing' || !began || f.tick < prev) {
      text('rate', f.phase === 'ready' ? 'Idle' : '—')
      prev = f.tick
      at = now
      began = realTime && f.phase === 'playing'
    } else if (now - at >= 750) {
      const hz = (1000 * (f.tick - prev)) / (now - at)
      text('rate', Math.round(hz) + ' Hz · ' + (hz / HZ).toFixed(2) + '×')
      prev = f.tick
      at = now
    }
    f.pads.forEach((force, i) => {
      const label = force.toFixed(1)
      if (cells[i].textContent === label) return
      cells[i].textContent = label
      cells[i].className = force < 0.05 ? '' : force > 5 ? 'hot' : force > 2 ? 'firm' : 'soft'
    })
    text('contactCount', String(f.contacts))
    text(
      'targetError',
      f.target ? Math.hypot(...f.target.map((n, i) => n - f.tool[i])).toFixed(1) + ' mm' : '—',
    )
    const margins = f.joints.map((n, i) => Math.min(n - ranges[i][0] / DEG, ranges[i][1] / DEG - n))
    const min = Math.min(...margins)
    text('limit', 'J' + (margins.indexOf(min) + 1) + ' · ' + min.toFixed(1) + '°')
    text('travel', Math.round(f.travel) + ' mm')
    bars.forEach((b, i) => {
      const value = f.torques[i],
        ratio = clamp(value / (i < 4 ? 87 : 12), -1, 1)
      const bar = b.querySelector('i')!
      bar.style.transform = 'scaleX(' + ratio + ')'
      b.querySelector('output')!.textContent = value.toFixed(2)
    })
  }
  show.onclick = () => {
    const pane = $('instruments')
    pane.hidden = !pane.hidden
    show.setAttribute('aria-expanded', String(!pane.hidden))
    began = false
    if (lastFrame) update(lastFrame, false)
  }
  return update
}
