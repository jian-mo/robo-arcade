import { clamp } from '../core/protocol'
import { gameInfo, type Stage } from '../core/stages'

type Ink = CanvasRenderingContext2D
export const FINALE_SECONDS = 3.2
const tau = Math.PI * 2
const ease = (v: number) => 1 - (1 - clamp(v, 0, 1)) ** 3
const colors = ['#ffd47d', '#fffcdd', '#72ead1', '#ffa184']
function star(c: Ink, x: number, y: number, r: number, points = 5, turn = 0) {
  c.beginPath()
  for (let j = 0; j < 2 * points; j++) {
    const a = (j * Math.PI) / points - Math.PI / 2 + turn,
      d = j % 2 ? r * (points === 4 ? 0.22 : 0.475) : r
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  c.closePath()
  c.fill()
}

// Firework fragments are evaluated at the supplied time with drag and
// gravity. A 25 fps export and a 120 Hz screen follow the same trajectories.
function burst(c: Ink, x: number, y: number, t: number, span: number, index: number) {
  if (t < -0.27 || t > 1.27) return
  c.save()
  c.lineCap = 'round'
  if (t < 0) {
    const launch = ease((t + 0.27) / 0.29)
    c.translate(x + (x > 0 ? 1 : -1) * 33 * (1 - launch), y + 263 * (1 - launch))
    const tail = c.createLinearGradient(0, 0, 0, 61)
    tail.addColorStop(0, '#ffecaa')
    tail.addColorStop(1, '#ffda8300')
    c.fillStyle = tail
    c.fillRect(-1.7, 0, 3.4, 61)
    c.fillStyle = '#fff8cf'
    star(c, 0, 0, 7, 4)
  } else {
    c.translate(x, y)
    for (let n = 0; n < 38; n++) {
      const angle = n * 2.399963 + index
      const life = 0.72 + (0.53 * ((n * 37 + index * 5) % 53)) / 53
      const remain = clamp(1 - t / life, 0, 1)
      if (!remain) continue
      const reach = span * (0.67 + 0.42 * Math.sin(n * 8.19 + index))
      const radius = (v: number) => reach * (1 - Math.exp(-3.7 * v))
      const before = Math.max(0, t - 0.13 * remain)
      const dx = Math.cos(angle),
        dy = Math.sin(angle)
      const px = dx * radius(t),
        py = dy * radius(t) + 66 * t * t
      const tailx = dx * radius(before),
        taily = dy * radius(before) + 66 * before * before
      const color = colors[n % 3 ? (index % 2 ? 2 : 0) : n % 2 ? 1 : 3]
      c.globalAlpha = clamp(remain * 1.8, 0, 1)
      c.strokeStyle = color
      c.lineWidth = 1.1 + remain * 1.75
      c.beginPath()
      c.moveTo(tailx, taily)
      c.lineTo(px, py)
      c.stroke()
      c.fillStyle = n % 3 ? '#fffbe2' : color
      if (n % 4 === 0) star(c, px, py, 3 + remain * 4, 4, t * 0.6)
      else {
        c.beginPath()
        c.arc(px, py, 1.4 + remain, 0, tau)
        c.fill()
      }
    }
  }
  c.restore()
}

function ticket(c: Ink, t: number, score: number, still: boolean, stage: Stage) {
  const amount = still ? 1 : ease((t - 0.07) / 0.31)
  if (!amount) return
  c.save()
  c.globalAlpha *= amount
  c.translate(0, 24 * (1 - amount))
  const scale =
    0.88 + 0.12 * amount + (still ? 0 : 0.032 * Math.sin(Math.PI * clamp((t - 0.07) / 0.4, 0, 1)))
  c.scale(scale, scale)
  const brass = c.createLinearGradient(-134, -128, 113, 119)
  for (const [at, color] of [
    [0, '#c88839'],
    [0.26, '#ffda85'],
    [0.43, '#fff2b1'],
    [0.76, '#df963b'],
    [1, '#ffe09b'],
  ] as const)
    brass.addColorStop(at, color)
  // An enamel prize ticket with die-cut corners and a pair of ink rules.
  function stamp(k: number) {
    const x = 184 - k,
      y = 109 - k,
      r = 23
    c.beginPath()
    c.moveTo(-x + r, -y)
    c.lineTo(x - r, -y)
    c.quadraticCurveTo(x - r, -y + r, x, -y + r)
    c.lineTo(x, y - r)
    c.quadraticCurveTo(x - r, y - r, x - r, y)
    c.lineTo(-x + r, y)
    c.quadraticCurveTo(-x + r, y - r, -x, y - r)
    c.lineTo(-x, -y + r)
    c.quadraticCurveTo(-x + r, -y + r, -x + r, -y)
    c.closePath()
  }
  c.shadowColor = '#100909a8'
  c.shadowBlur = 23
  c.shadowOffsetY = 10
  stamp(0)
  c.fillStyle = brass
  c.fill()
  c.shadowColor = 'transparent'
  stamp(5)
  const green = c.createLinearGradient(0, -109, 0, 109)
  green.addColorStop(0, '#125548')
  green.addColorStop(1, '#042f2b')
  c.fillStyle = green
  c.fill()
  stamp(11)
  c.lineWidth = 1.2
  c.strokeStyle = '#fdd892b3'
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff5d9'
  c.font = '1000 29px Nunito, sans-serif'
  c.fillText(gameInfo[stage].success, 0, -50, 280)
  const count = still ? score : Math.round(score * ease((t - 0.18) / 0.695))
  c.font = '1000 90px Nunito, sans-serif'
  c.fillStyle = brass
  c.fillText(String(count), 0, 14)
  c.fillStyle = '#ffefc4'
  c.font = '900 20px Nunito, sans-serif'
  c.fillText('P O I N T S', 0, 67)
  for (const sign of [-1, 1]) {
    c.fillStyle = brass
    c.fillRect(sign * 90 - 25, 65, 50, 1.5)
    star(c, sign * 119, 65.5, 5, 4)
    star(c, sign * 132, 11, 9, 4)
  }
  for (let n = -1; n <= 1; n++) {
    const lit = still ? 1 : ease((t - (n === 0 ? 0.655 : n < 0 ? 0.14 : 0.377)) / 0.22)
    const r = n === 0 ? 33 : 22
    const x = n * 54,
      y = -96 + Math.abs(n) * 5
    c.fillStyle = '#06332b'
    star(c, x, y, r + 5, 5, n * 0.2)
    c.fillStyle = brass
    if (lit) star(c, x, y, r * lit, 5, n * 0.2)
    c.fillStyle = '#fff5ce'
    if (lit) star(c, x - 4, y - 3, r * 0.5 * lit, 5, n * 0.2)
  }
  c.restore()
}

/** Only called after the simulation has declared a win. The points displayed
 * here always come from that verified frame, including in downloaded movies. */
export function paintWin(
  c: Ink,
  w: number,
  h: number,
  t: number,
  score: number,
  still: boolean,
  stage: Stage = 'grab',
) {
  if (t < 0) return
  c.save()
  c.fillStyle = '#061d20'
  c.globalAlpha = (still ? 1 : ease(t / 0.29)) * 0.41
  c.fillRect(0, 0, w, h)
  c.globalAlpha = 1
  c.translate(w / 2, h / 2 + 4)
  const s = Math.min(w / 880, h / 502)
  c.scale(s, s)
  if (!still) {
    burst(c, -285, -68, t - 0.31, 112, 0)
    burst(c, 273, -90, t - 0.52, 120, 1)
    burst(c, 307, 65, t - 0.94, 85, 2)
    burst(c, -275, 61, t - 1.16, 102, 3)
    burst(c, 232, -60, t - 1.76, 79, 4)
    burst(c, -226, -109, t - 1.91, 80, 1)
  }
  ticket(c, t, score, still, stage)
  c.restore()
}
export function celebration(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0,
    deadline = 0
  function clear() {
    cancelAnimationFrame(frame)
    clearTimeout(deadline)
    canvas.hidden = true
  }
  function start(score: number, stage: Stage = 'grab') {
    clear()
    canvas.hidden = false
    const start = performance.now()
    const paint = (now: number) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio)
        canvas.height = Math.round(h * ratio)
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      c.clearRect(0, 0, w, h)
      const t = (now - start) / 1000
      if (!still.matches) c.globalAlpha = clamp((FINALE_SECONDS - t) / 0.25, 0, 1)
      if (t < FINALE_SECONDS) {
        // Apply the final fade to the whole transparent layer.
        canvas.style.opacity = String(c.globalAlpha)
        c.globalAlpha = 1
        paintWin(c, w, h, t, score, still.matches, stage)
        if (!still.matches) frame = requestAnimationFrame(paint)
      } else clear()
    }
    canvas.style.opacity = '1'
    paint(start)
    deadline = window.setTimeout(clear, 1000 * FINALE_SECONDS + 50)
  }
  return { clear, start, still }
}
