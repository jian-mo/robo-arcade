import type { Drive, Request } from '../core/protocol'
import { modal } from './dom'

/** Edge-triggered input. Each physical source owns one key, so releasing a
 * pointer does not cancel a keyboard hold. OS auto-repeat is ignored. */
export function heldControls(
  post: (m: Request) => void,
  canStart: () => boolean,
  jogging: () => boolean,
  settings: () => Pick<Drive, 'mode' | 'step'>,
) {
  const open = document.getElementById('open') as HTMLButtonElement
  const close = document.getElementById('close') as HTMLButtonElement
  const bindings = new Map<HTMLButtonElement, number[]>()
  const pressed = new Map<string, HTMLButtonElement>()
  let active = '',
    pulse: number | undefined
  function clear() {
    for (const b of pressed.values()) b.classList.remove('held')
    pressed.clear()
    clearInterval(pulse)
    pulse = undefined
    active = ''
  }
  function abort() {
    const was = !!active
    clear()
    if (was) post({ type: 'stop' })
    return was
  }
  function update() {
    const { mode, step } = settings()
    const axes = Array<number>(mode === 'tool' ? 6 : 7).fill(0)
    const down = new Set(pressed.values())
    for (const [b, v] of bindings) {
      b.classList.toggle('held', down.has(b))
      if (down.has(b)) v.forEach((n, i) => (axes[i] += n))
    }
    const jaw = Number(down.has(open)) - Number(down.has(close))
    const signature =
      jaw || axes.some((n) => n !== 0) ? [axes.some(Boolean) ? step : 0, ...axes, jaw].join(',') : ''
    if (signature === active) return
    active = signature
    if (!signature) {
      clearInterval(pulse)
      pulse = undefined
      post({ type: pressed.size ? 'stop' : 'release' })
      return
    }
    if (mode === 'tool' && !axes[3] && !axes[4] && !axes[5]) axes.length = 4
    post({
      type: 'drive',
      command: { op: 'drive', mode, step, axes, ...(jaw ? { jaw: jaw > 0 ? 1 : -1 } : {}) },
    })
    pulse ??= window.setInterval(() => post({ type: 'pulse' }), 70)
  }
  function down(source: string, b: HTMLButtonElement) {
    if (pressed.has(source) || !canStart() || b.matches(':disabled') || modal.open) return false
    pressed.set(source, b)
    update()
    return true
  }
  function up(source: string) {
    if (pressed.delete(source)) update()
  }
  function bind(b: HTMLButtonElement, v: number[]) {
    bindings.set(b, v)
    b.onpointerdown = (e) => {
      if (e.button !== 0) return
      if (down('p' + e.pointerId, b)) {
        try {
          b.setPointerCapture(e.pointerId)
        } catch {
          abort()
        }
      }
    }
    b.onpointerup = (e) => up('p' + e.pointerId)
    b.onpointercancel = b.onlostpointercapture = (e) => {
      if (pressed.has('p' + e.pointerId)) abort()
    }
    b.oncontextmenu = (e) => e.preventDefault()
    // A pointer click follows its pointerup. Assistive activation and
    // keyboard activation with Space/Enter instead generate a zero-detail click.
    b.onclick = (e) => {
      if (e.detail === 0 && down('activate', b)) up('activate')
    }
    b.ondragstart = () => false
  }
  document.addEventListener('keyup', (e) => up('k' + e.key.toLowerCase()))
  // Also cancel a released tap if its one-step trajectory is still finishing.
  function loseInput() {
    if (!abort() && jogging()) post({ type: 'stop' })
  }
  window.addEventListener('blur', loseInput)
  window.addEventListener('pagehide', loseInput)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) abort()
  })
  document.addEventListener('focusin', (e) => {
    if ((e.target as Element)?.closest('input,textarea,select,[contenteditable]')) abort()
  })
  return {
    bind,
    clear,
    abort,
    refresh: update,
    key: (k: string, b: HTMLButtonElement) => down('k' + k, b),
  }
}
