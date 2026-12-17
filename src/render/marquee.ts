import * as T from 'three'
import type { Frame } from '../core/protocol'
import { signMessage } from '../core/sign'
import { texture } from './geometry'
import { plane } from './holiday'

/** A recessed backlit panel. No scene light, flicker, scrolling text or
 * per-frame uploads. A replay gets the same message as its live frame. */
export function installMarquee(parent: T.Group) {
  const width = 2048,
    height = 160
  const board = texture(width, height, () => {})
  const c = (board.image as HTMLCanvasElement).getContext('2d')!
  const face = plane(
    parent,
    [0.76352, 0, 0.053],
    0.724,
    0.0566,
    new T.MeshBasicMaterial({ map: board, toneMapped: false }),
  )
  face.castShadow = face.receiveShadow = false
  let last = ''
  function paint(label: string, success: boolean) {
    c.save()
    const gradient = c.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#153038')
    gradient.addColorStop(0.42, '#071e28')
    gradient.addColorStop(0.68, '#051923')
    gradient.addColorStop(1, '#0c2931')
    c.fillStyle = gradient
    c.fillRect(0, 0, width, height)
    c.fillStyle = '#71dad522'
    for (let y = 6; y < height; y += 8) for (let x = 6; x < width; x += 8) c.fillRect(x, y, 2, 2)
    c.beginPath()
    c.roundRect(5, 5, width - 10, height - 10, 16)
    c.lineWidth = 3
    c.strokeStyle = '#84ddd986'
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 98px DM'
    c.letterSpacing = '5px'
    c.shadowColor = success ? '#ff9335' : '#13fcca'
    c.fillStyle = success ? '#fff0ba' : '#a3ffed'
    for (const blur of [27, 7, 0]) {
      c.shadowBlur = blur
      c.fillText(label, width / 2, height / 2 + 4, 1560)
    }
    c.lineCap = c.lineJoin = 'round'
    // Symmetric, inward-facing tubes frame the objective without pointing
    // at an invisible object in the scene.
    for (const direction of [-1, 1]) {
      c.save()
      c.translate(width / 2 - direction * 898, height / 2)
      c.scale(direction, 1)
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(-76 + i * 55, -26)
        c.lineTo(-48 + i * 55, 0)
        c.lineTo(-76 + i * 55, 26)
        c.lineWidth = 12
        c.strokeStyle = ['#ff6878', '#ff9370', '#ffcf77'][i]
        c.shadowColor = i === 2 ? '#ffb235' : '#ff3045'
        c.shadowBlur = 18
        c.stroke()
        c.shadowBlur = 4
        c.stroke()
      }
      c.restore()
    }
    c.restore()
    board.needsUpdate = true
  }
  return (frame: Frame) => {
    const label = signMessage(frame)
    if (label === last) return
    last = label
    paint(label, frame.phase === 'won')
  }
}
