import ScoreWorker from './score.worker.ts?worker&inline'
import { musicEnabled } from '../core/presentation'
import { tune } from '../core/music'
import type { Stage } from '../core/stages'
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
  let music: AudioBufferSourceNode | undefined, track: Stage | undefined
  let gain: GainNode | undefined
  // Render the next take while the cabinet loads, away from the input loop.
  let worker: Worker | undefined
  let prepared: Stage | undefined
  let samples: Float32Array<ArrayBuffer> | undefined
  let waitingFor: Stage | undefined,
    position = 0
  function prepare(stage: Stage) {
    if (muted || !musicEnabled || prepared === stage) return
    worker?.terminate()
    prepared = stage
    samples = undefined
    function ready(pcm: Float32Array<ArrayBuffer>) {
      if (prepared !== stage) return
      worker?.terminate()
      worker = undefined
      samples = pcm
      if (waitingFor === stage) background(stage, position)
    }
    try {
      worker = new ScoreWorker({ name: 'workshop-music' })
      worker.onmessage = (event) => ready(event.data)
      worker.onerror = () => ready(tune(stage))
      worker.postMessage(stage)
    } catch {
      ready(tune(stage))
    }
  }
  function background(stage?: Stage, seconds = 0) {
    if (!musicEnabled) stage = undefined
    waitingFor = stage
    position = seconds
    if (music && (muted || track !== stage || document.hidden)) {
      const old = music
      const now = device!.currentTime
      gain!.gain.cancelScheduledValues(now)
      gain!.gain.setTargetAtTime(0, now, 0.04)
      old.stop(now + 0.23)
      music = undefined
    }
    if (!stage || music || !device || muted || document.hidden || device.state === 'closed') return
    if (prepared !== stage) {
      prepare(stage)
      return
    }
    if (!samples) return
    const pcm = samples
    track = stage
    music = device.createBufferSource()
    music.buffer = device.createBuffer(1, pcm.length, RATE)
    music.buffer.copyToChannel(pcm, 0)
    music.loop = true
    gain = device.createGain()
    gain.gain.setValueAtTime(0, device.currentTime)
    gain.gain.linearRampToValueAtTime(1, device.currentTime + 0.16)
    music.connect(gain)
    gain.connect(device.destination)
    music.start(0, seconds % music.buffer.duration)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) background()
  })
  function paint() {
    iconButton('sound', muted ? 'VolumeX' : 'Volume2', muted ? 'Enable sound' : 'Mute sound')
  }
  function cancel() {
    background()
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
    cancel()
    if (!muted) {
      activate()
      play('preview')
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
    prepare,
    background,
    enabled: () => !muted,
    play,
    cancel,
    dispose: () => {
      worker?.terminate()
      prepared = undefined
      window.removeEventListener('pointerdown', activate, true)
      window.removeEventListener('keydown', activate, true)
      cancel()
      if (device) void device.close().catch(() => {})
    },
  }
}
