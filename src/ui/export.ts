import { foleyTrack } from '../core/foley'
import { selection } from './jukebox'
import { musicEnabled } from '../core/presentation'
import { mixMusic } from '../core/music'
import { gameInfo } from '../core/stages'
import { HZ, type Frame } from '../core/protocol'
import type { Film } from '../core/film'
import { blend } from './timeline'
import { RATE, mixBlock, rewardEvents } from '../core/sound'

/** Encode the recorded physics timeline, never the desktop or microphone.
 * VideoEncoder gets explicit timestamps and bounded backpressure. A separate
 * canvas isolates MediaRecorder implementations from the WebGL drawing buffer. */
export async function encode(
  frames: Frame[],
  film: Film,
  draw: (frame: Frame) => HTMLCanvasElement,
  signal: AbortSignal,
  progress: (fraction: number) => void,
  { withSound }: { withSound: boolean },
) {
  const { width, height, fps: FPS, bitrate } = film
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d', { alpha: false })!
  const last = frames.length - 1
  const finish = frames[last].tick
  const won = frames[last].phase === 'won'
  // Only an explicit video export needs a whole recording decoded in memory.
  const record = selection()
  let song: AudioBuffer | undefined
  if (withSound && musicEnabled && record.level > 0) {
    try {
      const res = await fetch(record.url, { signal })
      if (!res.ok) throw Error('Track unavailable')
      song = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await res.arrayBuffer())
    } catch {
      signal.throwIfAborted()
    }
  }
  const channels = song?.numberOfChannels ?? 1
  const events = withSound ? rewardEvents(frames) : []
  const sound = foleyTrack(withSound ? frames.flatMap((f) => f.sounds ?? []) : [])
  function renderSound(dst: Float32Array, start: number) {
    mixBlock(dst, start, events)
    const pcm = sound(dst.length)
    for (let i = 0; i < dst.length; i++) dst[i] += pcm[i]
  }
  const tail = won ? 1.68 : events.length ? 0.85 : 0.48
  const count = Math.ceil((finish * FPS) / HZ) + Math.round(FPS * tail) + 1
  // Freeze the physical scene at the final tick. Only the after-game effects
  // animate from this point on. Keep exported evidence on the original clock.
  let freeze: HTMLCanvasElement | undefined
  function render(i: number) {
    signal.throwIfAborted()
    const tick = (i * HZ) / FPS
    const j = tick >= finish ? last : Math.min(Math.floor(tick / 20), last)
    const frame = j === last ? frames[j] : blend(frames[j], frames[j + 1], tick)
    if (!freeze) {
      const scene = draw(frame)
      ctx.drawImage(scene, 0, 0, width, height)
      if (tick >= finish) {
        freeze = document.createElement('canvas')
        freeze.width = width
        freeze.height = height
        freeze.getContext('2d', { alpha: false })!.drawImage(c, 0, 0)
      }
    } else ctx.drawImage(freeze, 0, 0)
    ctx.save()
    ctx.scale(width / 960, height / 600)
    if (film.cinema) {
      // Keep the action unobstructed. Lower-third title dissolves into
      // a clean frame, then the verified result is printed on the hold.
      ctx.scale(1, 0.9)
      const ending = tick >= finish
      const opacity = ending
        ? Math.min(1, (tick - finish) / 120)
        : Math.min(1, Math.max(0, 1.65 - tick / HZ) * 2.6)
      if (opacity > 0) {
        ctx.globalAlpha = opacity
        const wash = ctx.createLinearGradient(0, 360, 0, 540)
        wash.addColorStop(0, '#02191000')
        wash.addColorStop(1, '#041c16ee')
        ctx.fillStyle = wash
        ctx.fillRect(0, 360, 960, 180)
        ctx.fillStyle = '#ffe09b'
        ctx.font = '900 16px Nunito'
        ctx.fillText('Robo Arcade', 38, 457)
        ctx.fillStyle = '#fff9ee'
        ctx.font = '1000 32px Nunito'
        ctx.fillText(
          ending ? (won ? gameInfo[frame.stage].success : 'End of run') : gameInfo[frame.stage].title,
          36,
          498,
          670,
        )
        if (ending) {
          ctx.textAlign = 'right'
          ctx.fillText(won ? frame.score + ' pts' : (finish / HZ).toFixed(2) + ' s', 922, 498)
        }
      }
      ctx.restore()
      progress((i + 1) / count)
      return
    }
    ctx.fillStyle = '#092e28f5'
    ctx.fillRect(0, 558, 960, 42)
    ctx.fillStyle = '#ffdb8e'
    ctx.fillRect(0, 557, 960, 1)
    ctx.fillStyle = '#fff9ee'
    ctx.font = '900 20px Nunito'
    ctx.fillText(frame.stage === 'grab' ? 'Robo Grab' : 'Robo Arcade', 16, 586)
    ctx.fillStyle = '#a3ebda'
    ctx.font = '600 16px DM'
    ctx.fillText(
      won && tick >= finish
        ? gameInfo[frame.stage].success + ' · ' + frame.score + ' pts'
        : frame.message,
      167,
      586,
    )
    ctx.textAlign = 'right'
    ctx.fillStyle = '#fff9ee'
    ctx.fillText((frame.tick / HZ).toFixed(2) + ' s', 944, 586)
    ctx.textAlign = 'left'
    ctx.restore()
    progress((i + 1) / count)
  }
  if (typeof VideoEncoder !== 'undefined') {
    const {
      canEncodeVideo,
      canEncodeAudio,
      AudioBufferSource,
      CanvasSource,
      Output,
      BufferTarget,
      Mp4OutputFormat,
      WebMOutputFormat,
    } = await import('mediabunny')
    const config = { width, height, bitrate }
    const software =
      width > 1000 &&
      (await canEncodeVideo('avc', { ...config, hardwareAcceleration: 'prefer-software' }))
    const codec =
      software || (await canEncodeVideo('avc', config))
        ? 'avc'
        : (await canEncodeVideo('vp9', config))
          ? 'vp9'
          : null
    if (codec) {
      const format = codec === 'avc' ? new Mp4OutputFormat() : new WebMOutputFormat()
      const target = new BufferTarget()
      const output = new Output({ format, target })
      const source = new CanvasSource(c, {
        codec,
        bitrate: config.bitrate,
        latencyMode: 'quality',
        hardwareAcceleration: software ? 'prefer-software' : 'no-preference',
        bitrateMode: 'variable',
        keyFrameInterval: 1,
      })
      output.addVideoTrack(source, { frameRate: FPS })
      let audio: InstanceType<typeof AudioBufferSource> | undefined
      if (withSound && typeof AudioBuffer !== 'undefined') {
        const audioConfig = { numberOfChannels: channels, sampleRate: RATE }
        const codecName =
          codec === 'avc' && (await canEncodeAudio('aac', audioConfig))
            ? 'aac'
            : (await canEncodeAudio('opus', audioConfig))
              ? 'opus'
              : undefined
        if (codecName) {
          audio = new AudioBufferSource({ codec: codecName, bitrate: channels === 2 ? 160000 : 96000 })
          output.addAudioTrack(audio)
        }
      }
      await output.start()
      try {
        for (let i = 0; i < count; i++) {
          render(i)
          // The sample rate divides both supported frame rates. Bounded
          // quarter-second buffers avoid allocating three minutes of audio.
          if (audio && i % 10 === 0) {
            const block = new AudioBuffer({
              numberOfChannels: channels,
              sampleRate: RATE,
              length: (Math.min(10, count - i) * RATE) / FPS,
            })
            let effects: Float32Array | undefined
            for (let ch = 0; ch < channels; ch++) {
              const dst = block.getChannelData(ch)
              if (ch === 0) renderSound(dst, (i * RATE) / FPS)
              else dst.set(effects!)
              if (ch === 0 && channels > 1) effects = dst.slice()
              if (song)
                mixMusic(
                  dst,
                  (i * RATE) / FPS,
                  song.getChannelData(ch),
                  (finish * RATE) / HZ,
                  record.level,
                )
            }
            await audio.add(block)
          }
          await source.add(i / FPS, 1 / FPS)
          if (i % 4 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
        }
        source.close()
        audio?.close()
        await output.finalize()
        if (!target.buffer?.byteLength) throw Error('No video data')
        return new Blob([target.buffer], { type: codec === 'avc' ? 'video/mp4' : 'video/webm' })
      } finally {
        if (output.state === 'started') await output.cancel()
      }
    }
  }
  if (typeof MediaRecorder === 'undefined' || typeof c.captureStream !== 'function')
    throw Error('No supported browser encoder')
  const mimeType = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find((v) =>
    MediaRecorder.isTypeSupported(v),
  )
  if (!mimeType) throw Error('No supported recorder')
  const stream = c.captureStream(FPS)
  let mixer: AudioContext | undefined,
    bus: MediaStreamAudioDestinationNode | undefined,
    nextBlock = 0
  try {
    if (withSound && typeof AudioContext !== 'undefined') {
      try {
        mixer = new AudioContext()
        bus = mixer.createMediaStreamDestination()
        void mixer.resume().catch(() => {})
        stream.addTrack(bus.stream.getAudioTracks()[0])
      } catch {
        bus = undefined
      }
    }
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate })
    const chunks: Blob[] = []
    let error = false
    const done = new Promise<void>((resolve) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onerror = () => {
        error = true
        resolve()
      }
      recorder.onstop = () => resolve()
    })
    recorder.start(1000)
    if (mixer && bus && song) {
      const node = mixer.createBufferSource()
      node.buffer = song
      node.loop = true
      const gain = mixer.createGain()
      gain.gain.value = record.level
      gain.gain.setValueAtTime(record.level, mixer.currentTime + Math.max(0, finish / HZ - 0.31))
      gain.gain.linearRampToValueAtTime(0, mixer.currentTime + finish / HZ)
      node.connect(gain)
      gain.connect(bus)
      node.start()
      node.stop(mixer.currentTime + finish / HZ)
    }
    for (let i = 0; i < count && !error; i++) {
      const t = performance.now()
      render(i)
      if (mixer && bus && i % 10 === 0) {
        const node = mixer.createBufferSource()
        node.buffer = mixer.createBuffer(1, (Math.min(10, count - i) * RATE) / FPS, RATE)
        renderSound(node.buffer.getChannelData(0), (i * RATE) / FPS)
        node.connect(bus)
        const start = Math.max(mixer.currentTime, nextBlock)
        node.start(start)
        nextBlock = start + node.buffer.duration
      }
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 1000 / FPS - (performance.now() - t))),
      )
    }
    if (recorder.state === 'recording') recorder.stop()
    await done
    if (error || !chunks.length) throw Error('Recorder failed')
    return new Blob(chunks, { type: mimeType.split(';')[0] })
  } finally {
    stream.getTracks().forEach((t) => t.stop())
    if (mixer) await mixer.close().catch(() => {})
  }
}
