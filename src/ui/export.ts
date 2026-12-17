import { musicEnabled } from '../core/presentation'
import { tune, mixMusic } from '../core/music'
import { gameInfo } from '../core/stages'
import { HZ, type Frame } from '../core/protocol'
import type { Film } from '../core/film'
import { blend } from './timeline'
import { RATE, mixBlock, rewardEvents, soundFor } from '../core/sound'
import { paintWin, FINALE_SECONDS } from './celebration'

/** Encode the recorded physics timeline, never the desktop or microphone.
 * VideoEncoder gets explicit timestamps and bounded backpressure. A separate
 * canvas isolates MediaRecorder implementations from the WebGL drawing buffer. */
export async function encode(
  frames: Frame[],
  film: Film,
  draw: (frame: Frame) => HTMLCanvasElement,
  signal: AbortSignal,
  progress: (fraction: number) => void,
  { withSound, still }: { withSound: boolean; still: boolean },
) {
  const { width, height, fps: FPS, bitrate } = film
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d', { alpha: false })!
  const last = frames.length - 1
  const finish = frames[last].tick
  const won = frames[last].phase === 'won'
  const song = withSound && musicEnabled ? tune(frames[0].stage) : undefined
  const events = withSound ? rewardEvents(frames) : []
  const tail = won ? FINALE_SECONDS : events.length ? 0.85 : 0.48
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
    if (won && tick >= finish)
      paintWin(ctx, width, height * 0.93, (tick - finish) / HZ, frame.score, still, frame.stage)
    ctx.save()
    ctx.scale(width / 960, height / 600)
    ctx.fillStyle = '#092e28f5'
    ctx.fillRect(0, 558, 960, 42)
    ctx.fillStyle = '#ffdb8e'
    ctx.fillRect(0, 557, 960, 1)
    ctx.fillStyle = '#fff9ee'
    ctx.font = '900 20px Nunito'
    ctx.fillText('Robo Grab', 16, 586)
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
        const audioConfig = { numberOfChannels: 1, sampleRate: RATE }
        const codecName =
          codec === 'avc' && (await canEncodeAudio('aac', audioConfig))
            ? 'aac'
            : (await canEncodeAudio('opus', audioConfig))
              ? 'opus'
              : undefined
        if (codecName) {
          audio = new AudioBufferSource({ codec: codecName, bitrate: 96000 })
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
              numberOfChannels: 1,
              sampleRate: RATE,
              length: (Math.min(10, count - i) * RATE) / FPS,
            })
            mixBlock(block.getChannelData(0), (i * RATE) / FPS, events)
            if (song) mixMusic(block.getChannelData(0), (i * RATE) / FPS, song, (finish * RATE) / HZ)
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
    nextTone = 0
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
      node.buffer = mixer.createBuffer(1, song.length, RATE)
      node.buffer.copyToChannel(song, 0)
      node.loop = true
      node.connect(bus)
      node.start()
      node.stop(mixer.currentTime + finish / HZ)
    }
    for (let i = 0; i < count && !error; i++) {
      const t = performance.now()
      render(i)
      if (mixer && bus) {
        while (nextTone < events.length && events[nextTone].at <= i / FPS) {
          const samples = soundFor(events[nextTone++].cue)
          const node = mixer.createBufferSource()
          node.buffer = mixer.createBuffer(1, samples.length, RATE)
          node.buffer.copyToChannel(samples, 0)
          node.connect(bus)
          node.start()
        }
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
