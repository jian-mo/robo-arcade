import { describe, parseProgram, validated } from '../core/commands'
import { type Frame, type Vec, type Command, type Request } from '../core/protocol'
import { $, all, button, icon, modal, notify, select, text } from './dom'
import { guide } from './guide'
import { heldControls } from './hold'

export function controls(
  current: () => Frame | undefined,
  send: (cmds: Command[]) => void,
  cancel: () => void,
  post: (m: Request) => void,
  canStart: () => boolean,
) {
  let mode = 'tool',
    mm = 20,
    deg = 3
  const hold = heldControls(
    post,
    canStart,
    () => !!current()?.jogging,
    () => (mode === 'tool' ? { mode: 'tool', step: mm } : { mode: 'joints', step: deg }),
  )
  const form = $<HTMLFormElement>('pose')
  const editor = $<HTMLTextAreaElement>('script')
  const exact = $<HTMLDetailsElement>('exact')
  const touch = matchMedia('(pointer:coarse)')
  const measureLabel = () => (touch.matches ? 'Tap to measure' : 'Click to measure')
  text('point', measureLabel())
  function switchMode(name: string) {
    hold.abort()
    mode = name
    for (const id of ['tool', 'joints', 'program']) $(id).hidden = mode !== id
    const tab = document.querySelector<HTMLButtonElement>('[data-mode="' + name + '"]')!
    select('[data-mode]', tab)
  }
  function tilt() {
    const f = current()
    return [Math.round(f?.pitch ?? 0), Math.round(f?.roll ?? 0)] as [number, number]
  }
  function fill(p: Vec, yaw: number) {
    const values = [...p, yaw, ...tilt()]
    for (const [i, field] of ['x', 'y', 'z', 'yaw', 'pitch', 'roll'].entries()) {
      const input = form.elements.namedItem(field) as HTMLInputElement
      const next = String(Math.round(values[i]))
      if (input.value !== next) input.value = next
    }
  }
  function single(c: Command) {
    try {
      send([validated(c)])
    } catch (e) {
      notify((e as Error).message)
    }
  }
  const jog: Record<string, number[]> = {
    w: [0, 1, 0, 0],
    s: [0, -1, 0, 0],
    a: [-1, 0, 0, 0],
    d: [1, 0, 0, 0],
    r: [0, 0, 1, 0],
    f: [0, 0, -1, 0],
    q: [0, 0, 0, 1],
    e: [0, 0, 0, -1],
    i: [0, 0, 0, 0, 1, 0],
    k: [0, 0, 0, 0, -1, 0],
    j: [0, 0, 0, 0, 0, -1],
    l: [0, 0, 0, 0, 0, 1],
  }
  const jointKeys: Record<string, HTMLButtonElement> = {}
  const toolKeys: Record<string, HTMLButtonElement> = {}
  for (let i = 0; i < 7; i++) {
    const row = document.createElement('div')
    row.className = 'keyrow'
    const label = document.createElement('span')
    label.innerHTML = '<b>J' + (i + 1) + '</b><output id="joint' + i + '">–</output>'
    const keys = ['qwertyu'[i], 'asdfghj'[i]]
    const pair = keys.map((k, j) => {
      const b = button('', () => {})
      jointKeys[k] = b
      hold.bind(
        b,
        Array.from({ length: 7 }, (_, idx) => (i === idx ? (j ? 1 : -1) : 0)),
      )
      b.setAttribute(
        'aria-label',
        'Joint ' + (i + 1) + (j ? ' increase ' : ' decrease ') + k.toUpperCase(),
      )
      b.append(icon(j ? 'Plus' : 'Minus'), k.toUpperCase())
      return b
    })
    row.append(pair[0], label, pair[1])
    $('jointKeys').append(row)
  }
  all('[data-mode]').forEach((b) => (b.onclick = () => switchMode(b.dataset.mode!)))
  all('[data-jog]').forEach((b) => {
    toolKeys[b.dataset.jog!] = b
    hold.bind(b, jog[b.dataset.jog!])
  })
  all('[data-step]').forEach(
    (b) =>
      (b.onclick = () => {
        mm = Number(b.dataset.step)
        select('[data-step]', b)
        hold.refresh()
      }),
  )
  all('[data-deg]').forEach(
    (b) =>
      (b.onclick = () => {
        deg = Number(b.dataset.deg)
        select('[data-deg]', b)
        hold.refresh()
      }),
  )
  for (const [arrow, key] of Object.entries({
    arrowleft: 'q',
    arrowright: 'e',
    arrowup: 'i',
    arrowdown: 'k',
  }))
    toolKeys[arrow] = toolKeys[key]
  hold.bind($('open'), [])
  hold.bind($('close'), [])
  form.onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(form)
    single({
      op: 'move',
      xyz: ['x', 'y', 'z'].map((k) => Number(data.get(k))) as Vec,
      yaw: Number(data.get('yaw')),
      tilt: [Number(data.get('pitch')), Number(data.get('roll'))],
    })
  }
  $('insert').onclick = () => {
    const f = current()
    if (!f) return
    editor.value +=
      (editor.value.trim() ? '\n' : '') +
      describe({ op: 'move', xyz: f.tool.map(Math.round) as Vec, yaw: Math.round(f.yaw), tilt: tilt() })
    editor.focus()
    editor.scrollTop = editor.scrollHeight
  }
  $('runCode').onclick = () => {
    try {
      send(parseProgram(editor.value))
    } catch (error) {
      notify((error as Error).message)
    }
  }
  $('syntax').onclick = () => guide(true, current()?.stage)
  // Commit on release so Shift-drag and other keyboard shortcuts retain their meaning.
  let shifting = false
  const disarm = () => {
    shifting = false
  }
  window.addEventListener('blur', disarm)
  document.addEventListener('pointerdown', disarm, true)
  document.addEventListener('keyup', (e) => {
    if (e.key !== 'Shift' || !shifting) return
    disarm()
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      modal.open ||
      !current() ||
      mode === 'program' ||
      (e.target as Element)?.closest('textarea,input,select,[contenteditable]')
    )
      return
    const gears = all(mode === 'tool' ? '[data-step]' : '[data-deg]')
    const index = gears.findIndex((b) => b.getAttribute('aria-pressed') === 'true')
    gears[(index + 1) % gears.length].click()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Shift' && !e.repeat) disarm()
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || modal.open || !current())
      return
    if (e.key === 'Escape') {
      cancel()
      return
    }
    if (
      (e.target as Element)?.closest('textarea,input,select,[contenteditable]') ||
      $<HTMLFieldSetElement>('inputs').disabled
    )
      return
    if (e.key === 'Shift') {
      shifting = true
      return
    }
    const k = e.key.toLowerCase()
    if (k === 'o' || k === 'p') hold.key(k, $(k === 'o' ? 'open' : 'close'))
    else if (mode === 'tool' && Object.hasOwn(toolKeys, k)) hold.key(k, toolKeys[k])
    else if (mode === 'joints' && Object.hasOwn(jointKeys, k)) hold.key(k, jointKeys[k])
    else return
    e.preventDefault()
  })
  let point: Vec | undefined
  $('copyPoint').onclick = () => {
    if (!point) return
    if (mode === 'program') {
      editor.value +=
        (editor.value.trim() ? '\n' : '') +
        describe({ op: 'move', xyz: point, yaw: Math.round(current()?.yaw ?? 0) })
      editor.focus()
    } else {
      switchMode('tool')
      exact.open = true
      fill(point, current()?.yaw ?? 0)
      ;(form.elements.namedItem('z') as HTMLInputElement).select()
    }
  }
  return {
    abort: hold.abort,
    clear: hold.clear,
    measure(p?: Vec) {
      point = p
      text('point', p ? 'X ' + p[0] + '   Y ' + p[1] + '   Z ' + p[2] + ' mm' : measureLabel())
      $('copyPoint').hidden = !p
    },
    reset() {
      switchMode('tool')
      exact.open = false
    },
    frame(f: Frame) {
      if (!exact.open && !f.busy) fill(f.tool, f.yaw)
      text('yaw', Math.round(f.yaw) + '°')
      text('pitch', Math.round(f.pitch) + '°')
      text('roll', Math.round(f.roll) + '°')
      f.joints.forEach((v, i) => text('joint' + i, v.toFixed(1) + '°'))
    },
  }
}
