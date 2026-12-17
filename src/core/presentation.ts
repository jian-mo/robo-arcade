// Local view preference. Never enters physics or the command stream.
export let musicEnabled = true
export function setMusic(enabled: boolean) {
  musicEnabled = enabled
  try {
    localStorage.setItem('arcade.music', enabled ? '1' : '0')
  } catch {}
  window.dispatchEvent(new Event('arcade-music'))
}
export let quiet = false
try {
  musicEnabled = localStorage.getItem('arcade.music') !== '0'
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
