import * as T from 'three'
import { texture, random } from './geometry'
import clothURL from '../assets/velboa.webp'
export async function fabrics() {
  const velboa = await new T.TextureLoader().loadAsync(clothURL)
  velboa.colorSpace = T.SRGBColorSpace
  velboa.anisotropy = 4
  velboa.wrapT = velboa.wrapS = T.MirroredRepeatWrapping
  const knit = texture(512, 256, (c) => {
    c.fillStyle = '#96787a'
    c.fillRect(0, 0, 512, 256)
    c.lineCap = 'round'
    const rng = random(7340)
    for (let i = 0; i <= 32; i++) {
      for (let j = 0; j < 17; j++) {
        for (const sign of [-1, 1]) {
          c.save()
          c.translate(i * 16, j * 16)
          c.scale(sign, 1)
          const shade = c.createLinearGradient(0, 0, 9, 1)
          shade.addColorStop(0, '#be9081')
          shade.addColorStop(0.38, rng() > 0.5 ? '#fff5ec' : '#f1e2d8')
          shade.addColorStop(1, '#ae7d73')
          c.strokeStyle = shade
          c.lineWidth = 7
          c.beginPath()
          c.moveTo(5.5, -12)
          c.quadraticCurveTo(6, 0.5, 2, 3)
          c.stroke()
          c.restore()
        }
      }
    }
  })
  knit.wrapS = knit.wrapT = T.RepeatWrapping
  knit.repeat.set(3, 1)
  return { velboa, knit }
}
