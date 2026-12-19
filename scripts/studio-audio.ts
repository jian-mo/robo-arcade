import { foleyTrack } from '../src/core/foley.ts'
import { mixBlock, RATE, rewardEvents } from '../src/core/sound.ts'
import { HZ, type Frame } from '../src/core/protocol.ts'

/** Mono PCM rendered on the simulation clock. The extra hold lets the final
 * chime decay. No desktop audio, voice or personal music selection is captured. */
export function effects(frames: Frame[]) {
  const end = frames.at(-1)!
  const count = Math.ceil((end.tick / HZ + (end.phase === 'won' ? 1.68 : 0.48)) * RATE)
  const pcm = Buffer.alloc(44 + count * 2)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(pcm.length - 8, 4)
  pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(RATE, 24)
  pcm.writeUInt32LE(RATE * 2, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(count * 2, 40)
  const sounds = foleyTrack(frames.flatMap((f) => f.sounds ?? []))
  const notes = rewardEvents(frames)
  const mix = new Float32Array(RATE / 5)
  for (let i = 0; i < count; i += mix.length) {
    mixBlock(mix, i, notes)
    const body = sounds(mix.length)
    for (let j = 0; j < mix.length && i + j < count; j++) {
      const v = Math.max(-1, Math.min(1, mix[j] + body[j]))
      pcm.writeInt16LE(Math.round(v * 32767), 44 + 2 * (i + j))
    }
  }
  return pcm
}
