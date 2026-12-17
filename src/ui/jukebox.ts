import { $, all, dialog, iconButton, modal, text, time } from './dom'
import { musicEnabled, setMusic } from '../core/presentation'
import theme from '../assets/customer.m4a?url'
import december from '../assets/december.m4a?url'
import winter from '../assets/december.webp?url'
import cover from '../assets/customer.webp?url'

// Audio URLs are inert until a play gesture. The offline build embeds them.
const records = [
  {
    title: 'After the Last Customer Leaves',
    detail: 'Main theme',
    length: '2:43',
    url: theme,
    art: cover,
    trim: 0.25,
  },
  {
    title: 'December Window Seat',
    detail: 'Winter session',
    length: '2:41',
    url: december,
    art: winter,
    trim: 0.239,
  },
]
let index = 0,
  volume = 0.48
try {
  const saved = Number(localStorage.getItem('arcade.disc'))
  if (Number.isInteger(saved) && records[saved]) index = saved
  const v = Number(localStorage.getItem('arcade.musicVolume') ?? '0.48')
  if (Number.isFinite(v) && v >= 0 && v <= 1) volume = v
} catch {}
export function selection() {
  const record = records[index]
  return { url: record.url, level: record.trim * volume }
}
function remember() {
  try {
    localStorage.setItem('arcade.disc', String(index))
    localStorage.setItem('arcade.musicVolume', String(volume))
  } catch {}
}
export function jukebox(refresh: () => void, unmute: () => void) {
  const media = $<HTMLAudioElement>('recordPlayer')
  let output: GainNode | undefined
  let loaded = -1,
    requested = false,
    manual = false,
    failed = false,
    playing = false
  const opened = () => modal.open && !!document.getElementById('records')
  function progress() {
    if (!opened()) return
    const seek = $<HTMLInputElement>('discSeek')
    seek.disabled = loaded !== index || !Number.isFinite(media.duration)
    const t = seek.disabled ? 0 : media.currentTime
    seek.max = String(seek.disabled ? 1 : media.duration)
    seek.value = String(t)
    text('discElapsed', time(t))
    text('discDuration', records[index].length)
  }
  function paint() {
    $('jukebox').classList.toggle('spinning', playing)
    $('jukebox').title = 'Jukebox · ' + records[index].title
    if (!opened()) return
    const disc = records[index]
    const current = playing && !failed
    iconButton('discPlay', current ? 'Pause' : 'Play', current ? 'Pause music' : 'Play music')
    text('discTitle', disc.title)
    text(
      'discState',
      failed
        ? 'Unavailable · Try again'
        : current
          ? index === loaded && media.readyState < 2
            ? 'Loading…'
            : 'Now playing'
          : 'Selected',
    )
    const jacket = $<HTMLImageElement>('jacket')
    if (jacket.dataset.disc !== String(index)) {
      jacket.src = disc.art
      jacket.alt = disc.title + ' album cover'
      jacket.dataset.disc = String(index)
    }
    progress()
    all('[data-record]').forEach((b, j) => b.setAttribute('aria-pressed', String(j === index)))
    text('discPercent', Math.round(volume * 100) + '%')
  }
  function dock() {
    if (!opened()) return
    const r = document.querySelector('.console')!.getBoundingClientRect()
    for (const [name, n] of Object.entries({ left: r.x, top: r.y, width: r.width, height: r.height })) {
      modal.style.setProperty('--dock-' + name, n + 'px')
    }
  }
  function toggle(on: boolean) {
    if (on) {
      unmute()
      manual = true
      failed = false
      if (media.error) loaded = -1
    } else manual = false
    setMusic(on)
  }
  function select(i: number) {
    index = i
    remember()
    toggle(true)
  }
  function show() {
    dialog(
      'Jukebox',
      `<div id="records">
    <div class="listening"><div id="sleeve"><img id="jacket" alt=""></div>
    <div class="liner"><small id="discState" role="status"></small><strong id="discTitle"></strong></div></div>
    <div id="discTimeline"><span id="discElapsed"></span><input id="discSeek" type="range" min="0" max="1" step=".1" aria-label="Track position"><span id="discDuration"></span></div>
    <div class="discControls"><button id="discPlay" class="primary"></button>
    <label for="discVolume">Music</label><input id="discVolume" type="range" min="0" max="100" value="${Math.round(volume * 100)}" aria-label="Music volume"><output id="discPercent" for="discVolume"></output></div>
    <div class="songList">${records.map((r, i) => `<button data-record="${i}"><b>${String.fromCharCode(65 + i)}1</b><span>${r.title}<small>${r.detail}</small></span><em>${r.length}</em></button>`).join('')}</div>
    </div>`,
    )
    dock()
    all('[data-record]').forEach((b, i) => (b.onclick = () => select(i)))
    const seek = $<HTMLInputElement>('discSeek')
    seek.oninput = () => {
      media.currentTime = seek.valueAsNumber
      progress()
    }
    $('discPlay').onclick = () => toggle(!playing || failed)
    const slider = $<HTMLInputElement>('discVolume')
    slider.oninput = () => {
      volume = slider.valueAsNumber / 100
      remember()
      refresh()
      paint()
    }
    paint()
  }
  const watcher = new ResizeObserver(dock)
  watcher.observe(document.querySelector('.console')!)
  window.addEventListener('resize', dock)
  $('jukebox').onclick = show
  function error() {
    failed = true
    requested = false
    playing = false
    paint()
  }
  media.onplaying = paint
  media.ontimeupdate = progress
  media.onloadedmetadata = progress
  media.onerror = () => {
    if (requested) error()
  }
  function update(ctx: AudioContext | undefined, active: boolean, muted: boolean) {
    const { url, level } = selection()
    const play =
      !!ctx &&
      musicEnabled &&
      !muted &&
      !document.hidden &&
      !failed &&
      (active || manual || (playing && opened()))
    if (playing !== play) {
      playing = play
      paint()
    }
    if (!play || !ctx) {
      if (requested) {
        media.pause()
        requested = false
      }
      return
    }
    if (!output) {
      output = ctx.createGain()
      ctx.createMediaElementSource(media).connect(output)
      output.connect(ctx.destination)
      output.gain.value = level
    }
    if (output.gain.value !== level) output.gain.setTargetAtTime(level, ctx.currentTime, 0.035)
    if (loaded !== index) {
      media.src = url
      loaded = index
      requested = false
      paint()
    }
    if (!requested) {
      requested = true
      const record = loaded
      void media.play().catch((e) => {
        if (requested && loaded === record && e.name !== 'AbortError') error()
      })
    }
  }
  function change() {
    if (!musicEnabled) manual = false
    refresh()
    paint()
  }
  window.addEventListener('arcade-music', change)
  paint()
  return {
    update,
    nextByArm() {
      index = (index + 1) % records.length
      remember()
      failed = false
      manual = true
      setMusic(true)
      return records[index].title
    },
    dispose() {
      manual = false
      requested = false
      watcher.disconnect()
      window.removeEventListener('resize', dock)
      window.removeEventListener('arcade-music', change)
      media.pause()
      media.removeAttribute('src')
      media.load()
    },
  }
}
