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
  function paint(label: string, success: boolean, align: number) {
    c.save()
    // Smoked glass over a fixed-pitch amber display. Keep a continuous
    // underprint so the words survive mipmapping at phone resolution.
    const gradient = c.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#160e0c')
    gradient.addColorStop(0.12, '#3d2a22')
    gradient.addColorStop(0.45, '#2c1b15')
    gradient.addColorStop(0.47, '#20120f')
    gradient.addColorStop(0.9, '#221614')
    gradient.addColorStop(1, '#100807')
    c.fillStyle = gradient
    c.fillRect(0, 0, width, height)
    c.strokeStyle = '#ba874d'
    c.lineWidth = 2.5
    c.beginPath()
    c.roundRect(8, 8, width - 16, height - 16, 13)
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 98px DM'
    c.letterSpacing = '5px'
    c.shadowColor = success ? '#ffc850' : '#ff791b'
    c.fillStyle = success ? '#fff3b3' : '#ffca70'
    const center = width / 2 + align * 235
    const span = align ? 1420 : 1570
    c.shadowBlur = 20
    c.fillText(label, center, height / 2 + 4, span)
    c.shadowBlur = 6
    c.fillText(label, center, height / 2 + 4, span)
    c.shadowBlur = 0
    // A brass diamond and two graduated rules echo the cabinet mouldings.
    if (!align)
      for (const side of [-1, 1]) {
        c.save()
        c.translate(width / 2 + side * 900, height / 2)
        c.fillStyle = '#efaa56'
        for (const dir of [-1, 1]) {
          c.fillRect(dir > 0 ? 35 : -82, -2, 47, 4)
          c.fillRect(dir > 0 ? 33 : -70, 7, 37, 2)
          c.fillRect(dir > 0 ? 33 : -70, -9, 37, 2)
        }
        c.rotate(Math.PI / 4)
        c.fillRect(-15, -15, 30, 30)
        c.fillStyle = '#fff4ba'
        c.fillRect(-8, -8, 16, 16)
        c.restore()
      }
    c.shadowBlur = 0
    c.fillStyle = '#13070469'
    for (let x = 0; x < width; x += 8) c.fillRect(x, 16, 1.7, height - 32)
    for (let y = 16; y < height - 12; y += 8) c.fillRect(15, y, width - 30, 1.7)
    c.restore()
    board.needsUpdate = true
  }
  return (frame: Frame, align: number) => {
    const label = signMessage(frame)
    if (label + align === last) return
    last = label + align
    paint(label, frame.phase === 'won', align)
  }
}
