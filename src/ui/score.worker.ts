import { tune } from '../core/music'
import type { Stage } from '../core/stages'

self.onmessage = ({ data }: MessageEvent<Stage>) => {
  const song = tune(data)
  self.postMessage(song, { transfer: [song.buffer] })
}
