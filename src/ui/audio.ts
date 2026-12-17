import { Foley } from '../core/foley'
import type { SoundStep } from '../core/protocol'
import { jukebox } from './jukebox'
import { RATE, soundFor, type Cue } from '../core/sound'
import { $, iconButton, notify } from './dom'

export function arcadeSound() {
  const key = 'mochi.audio.v1'
  let muted = false
  try {
    muted = localStorage.getItem(key) === 'off'
  } catch {
    /* File URLs may restrict storage. */
  }
  let device: AudioContext | undefined
  const active = new Set<AudioBufferSourceNode>()
  const clips = new Map<Cue, AudioBuffer>()
  let live = false
  const player = jukebox(
    () => background(live),
    () => {
      if (muted) $('sound').click()
      activate()
    },
  )
  function background(active = false) {
    live = active
    player.update(device, live, muted)
  }
  let engine = new Foley()
  const effects = new Set<AudioBufferSourceNode>()
  let end = 0
  function hush() {
    for (const node of effects) {
      node.stop()
      node.disconnect()
    }
    effects.clear()
    engine = new Foley()
    end = 0
  }
  const visibility = () => {
    if (document.hidden) hush()
    background(live)
  }
  function emit(pcm: Float32Array<ArrayBuffer>, stream = false) {
    if (!device || device.state !== 'running' || muted || document.hidden) return
    const ctx = device
    const node = ctx.createBufferSource()
    node.buffer = ctx.createBuffer(1, pcm.length, RATE)
    node.buffer.copyToChannel(pcm, 0)
    node.connect(ctx.destination)
    effects.add(node)
    node.onended = () => {
      effects.delete(node)
      node.disconnect()
    }
    const now = ctx.currentTime
    const start = stream && end > now && end < now + 0.15 ? end : now + (stream ? 0.032 : 0)
    if (stream) end = start + pcm.length / RATE
    node.start(start)
  }
  function motion(steps?: SoundStep[]) {
    if (!steps?.length || !device || muted || document.hidden) return
    if (!engine.active && !steps.some((s) => s.arm || s.jaw || s.roll || s.hits.length)) return
    emit(engine.render(steps), true)
  }
  document.addEventListener('visibilitychange', visibility)
  function paint() {
    iconButton('sound', muted ? 'VolumeX' : 'Volume2', muted ? 'Enable sound' : 'Mute sound')
  }
  function cancel() {
    background()
    hush()
    for (const player of active) {
      player.stop()
      player.disconnect()
    }
    active.clear()
  }
  function activate() {
    if (muted) return
    try {
      device ??= new AudioContext({ latencyHint: 'interactive' })
      if (device.state !== 'running') void device.resume().catch(() => {})
    } catch {
      muted = true
      paint()
      notify('This browser does not support arcade sound.')
    }
  }
  function play(cue: Cue) {
    if (muted || !device || device.state === 'closed') return
    if (!clips.has(cue)) {
      const samples = soundFor(cue)
      const buffer = device.createBuffer(1, samples.length, RATE)
      buffer.copyToChannel(samples, 0)
      clips.set(cue, buffer)
    }
    const player = device.createBufferSource()
    player.buffer = clips.get(cue)!
    player.connect(device.destination)
    player.onended = () => {
      player.disconnect()
      active.delete(player)
    }
    active.add(player)
    player.start()
  }
  // Browsers require a real gesture before they allow audio. Use the user’s
  // own volume and mute settings and never request a capture device.
  window.addEventListener('pointerdown', activate, { capture: true, passive: true })
  window.addEventListener('keydown', activate, { capture: true })
  $('sound').onclick = () => {
    muted = !muted
    const resume = live
    if (muted) cancel()
    live = resume
    if (!muted) {
      activate()
      play('preview')
      background(live)
    }
    try {
      localStorage.setItem(key, muted ? 'off' : 'on')
    } catch {
      /* Session preference only. */
    }
    paint()
  }
  paint()
  return {
    background,
    motion,
    hush,
    enabled: () => !muted,
    nextByArm: player.nextByArm,
    play,
    cancel,
    dispose: () => {
      muted = true
      player.dispose()
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pointerdown', activate, true)
      window.removeEventListener('keydown', activate, true)
      cancel()
      if (device) void device.close().catch(() => {})
    },
  }
}
