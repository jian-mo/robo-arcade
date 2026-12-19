// Local view preference. Never enters physics or the command stream.
export const stampKey = 'robo.stamps.1'
export function chimesCleared() {
  try {
    const stamps = JSON.parse(localStorage.getItem(stampKey) || '{}')
    return Number(stamps?.launch) > 0 || Number(stamps?.chimes) > 0
  } catch {
    return false
  }
}
export let musicEnabled = false
export function setMusic(enabled: boolean) {
  musicEnabled = enabled
  window.dispatchEvent(new Event('arcade-music'))
}
export let quiet = false
try {
  quiet = localStorage.getItem('arcade.clean') === '1'
} catch {}
if (typeof location !== 'undefined') {
  const mode = new URL(location.href).searchParams.get('clean')
  if (mode !== null) quiet = mode === '1'
}
export function setQuiet(enabled: boolean) {
  quiet = enabled
  try {
    localStorage.setItem('arcade.clean', enabled ? '1' : '0')
  } catch {}
  window.dispatchEvent(new Event('arcade-clean'))
}
