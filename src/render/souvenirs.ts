import * as T from 'three'
import type { Frame } from '../core/protocol'
import { champion } from '../ui/teams'
import { gold, plane, mergeDecor, lacquer } from './holiday'
import { box, texture, tube, oval } from './geometry'

// The public leader is decorative. No model or collision shape enters MuJoCo.
export function prizeParcel(parent: T.Group) {
  const g = new T.Group()
  const brass = gold(),
    ribbon = lacquer('#ab2032')
  box(g, [0, 0, 0.077], [0.147, 0.174, 0.154], brass, 0.005)
  box(g, [0, 0, 0.145], [0.151, 0.179, 0.026], brass, 0.003)
  box(g, [0, 0, 0.08], [0.015, 0.18, 0.16], ribbon, 0.001)
  box(g, [0, 0, 0.08], [0.153, 0.019, 0.161], ribbon, 0.001)
  for (const s of [-1, 1]) {
    tube(
      g,
      [
        [0, 0, 0.16],
        [0, 0.038 * s, 0.199],
        [0, 0.058 * s, 0.179],
        [0, 0.034 * s, 0.165],
        [0, 0, 0.16],
      ],
      0.008,
      ribbon,
    )
  }
  oval(g, [0, 0, 0.164], [0.014, 0.016, 0.012], ribbon)
  const tag = texture(768, 288, () => {})
  const paper = plane(g, [0.08, 0, 0.072], 0.181, 0.068, new T.MeshBasicMaterial({ map: tag }))
  paper.rotation.order = 'XYZ'
  paper.rotateZ(-0.065)
  mergeDecor(g)
  g.position.set(-0.354, 0.767, -0.057)
  g.rotation.z = -0.16
  parent.add(g)
  let last = ''
  return (f: Frame) => {
    const lead = champion(f.stage)
    const label = lead?.nickname || 'Unclaimed'
    const detail = lead ? lead.pilot + ' · ' + lead.score + ' pts' : 'Top player'
    if (label + detail === last) return
    last = label + detail
    ribbon.color.set(lead?.pilot === 'AI' ? '#158783' : '#ac1730')
    const c = (tag.image as HTMLCanvasElement).getContext('2d')!
    c.fillStyle = '#ffedbf'
    c.fillRect(0, 0, 768, 288)
    c.strokeStyle = '#904518'
    c.lineWidth = 9
    c.strokeRect(11, 11, 746, 266)
    c.fillStyle = '#782026'
    c.textAlign = 'center'
    c.font = '1000 77px Nunito'
    c.fillText(detail.toUpperCase(), 384, 102, 675)
    c.font = '1000 115px Nunito'
    c.fillStyle = '#19372e'
    c.fillText(label, 384, 230, 705)
    tag.needsUpdate = true
  }
}
