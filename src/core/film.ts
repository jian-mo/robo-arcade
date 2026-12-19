// Exact 10-physics-tick cadence. Keep a smaller option for long runs and
// devices that can only encode a real-time MediaRecorder stream.
export type Film = { width: number; height: number; fps: number; bitrate: number; cinema?: boolean }
export const HD: Film = { width: 1600, height: 1000, fps: 50, bitrate: 18_000_000 }
export const compact: Film = { width: 960, height: 600, fps: 25, bitrate: 7_000_000 }
export function profile(seconds: number, preferHd: boolean, cinema = false): Film {
  if (cinema)
    return preferHd && seconds <= 40
      ? { width: 1920, height: 1080, fps: 50, bitrate: 24000000, cinema: true }
      : { width: 1280, height: 720, fps: 25, bitrate: 9000000, cinema: true }
  return preferHd && seconds <= 40 ? HD : compact
}
