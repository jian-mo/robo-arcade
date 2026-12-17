// Exact 10-physics-tick cadence. Keep a smaller option for long runs and
// devices that can only encode a real-time MediaRecorder stream.
export type Film = { width: number; height: number; fps: number; bitrate: number }
export const HD: Film = { width: 1600, height: 1000, fps: 50, bitrate: 18_000_000 }
export const compact: Film = { width: 960, height: 600, fps: 25, bitrate: 7_000_000 }
export function profile(seconds: number, preferHd: boolean) {
  return preferHd && seconds <= 40 ? HD : compact
}
