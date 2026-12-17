import * as T from 'three'
import type { Frame } from '../core/protocol'
import { champion } from '../ui/teams'
import { gold, plane, mergeDecor, lacquer } from './holiday'
import { add, box, texture, oval, ring, standard } from './geometry'
import { bow, wrapping, shelfShade } from './finishes'

// Santa left his cap folded over the corner of the parcel. Sweep the
// velvet around a bent centreline, with gathers tapering into the tip.
function santaCap(g: T.Group, pile: T.Texture, knit: T.Texture) {
  const cap = new T.Group()
  g.add(cap)
  cap.position.set(-0.009, -0.046, 0.172)
  cap.rotation.x = 0.105
  const velvet = new T.MeshPhysicalMaterial({
    color: '#b10d21',
    bumpMap: knit,
    bumpScale: 0.00028,
    roughness: 0.93,
    sheen: 0.48,
    sheenColor: new T.Color('#e64144'),
  })
  const fur = standard('#fff2d7', 0.98)
  fur.bumpMap = pile
  fur.bumpScale = 0.00045
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0, -0.004, 0.037),
    new T.Vector3(0.002, -0.02, 0.068),
    new T.Vector3(0.009, -0.043, 0.084),
    new T.Vector3(0.019, -0.069, 0.076),
    new T.Vector3(0.026, -0.083, 0.05),
  ])
  const crown = new T.PlaneGeometry(1, 1, 48, 32)
  const pos = crown.attributes.position
  for (let j = 0; j <= 32; j++) {
    const t = j / 32
    const axis = path.getTangent(t)
    const u = new T.Vector3(1, 0, 0).cross(axis).normalize()
    const v = axis.clone().cross(u)
    for (let i = 0; i <= 48; i++) {
      const angle = (i * Math.PI) / 24
      const fold =
        0.054 *
        (1 - t) ** 1.48 *
        (1 + 0.058 * Math.sin(6 * angle + 7 * t) + 0.032 * Math.sin(11 * angle - 2 * t))
      const p = path
        .getPoint(t)
        .addScaledVector(u, fold * Math.sin(angle))
        .addScaledVector(v, fold * Math.cos(angle))
      pos.setXYZ(j * 49 + i, p.x, p.y, p.z)
    }
  }
  crown.computeVertexNormals()
  velvet.side = T.DoubleSide
  add(cap, crown, velvet, [0, 0, 0])
  const cuff = ring(cap, [0, 0, 0.003], 0.047, 0.013, fur)
  cuff.scale.z = 1.22
  const puff = oval(cap, [0.026, -0.083, 0.046], [0.019, 0.019, 0.02], fur, 24)
  for (const mesh of [puff, cuff]) {
    const p = mesh.geometry.attributes.position
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j),
        v = p.getY(j),
        w = p.getZ(j)
      const a = mesh === puff ? 13 : 931
      const offset = 1 + 0.036 * Math.sin(u * a) * Math.cos(v * a * 1.3) * Math.sin(w * a * 1.1)
      p.setXYZ(j, u * offset, v * offset, w * offset)
    }
    mesh.geometry.computeVertexNormals()
  }
}
// The public leader is decorative. No model or collision shape enters MuJoCo.
export function prizeParcel(parent: T.Group, pile: T.Texture, knit: T.Texture) {
  const g = new T.Group()
  const wrap = wrapping(),
    brass = gold(),
    ribbon = lacquer('#ab2032')
  box(g, [0, 0, 0.077], [0.147, 0.174, 0.154], wrap, 0.005)
  box(g, [0, 0, 0.145], [0.151, 0.179, 0.026], wrap, 0.003)
  box(g, [0, 0, 0.08], [0.015, 0.18, 0.16], ribbon, 0.001)
  box(g, [0, 0, 0.08], [0.153, 0.019, 0.161], ribbon, 0.001)
  bow(g, ribbon, brass, 0.164, 0.174)
  santaCap(g, pile, knit)
  box(parent, [-0.354, 0.767, -0.008], [0.19, 0.245, 0.098], ribbon, 0.005)
  box(parent, [-0.354, 0.767, 0.042], [0.195, 0.252, 0.008], brass, 0.002)
  shelfShade(parent, [-0.363, 0.766, 0.0465], 0.193, 0.153, -0.16)
  oval(g, [0, 0, 0.164], [0.014, 0.016, 0.012], ribbon)
  // A skeleton key lies across the lid band, held by a keeper under the bow.
  // The dark velvet backing separates the gold shaft from the foil wrap.
  const velvet = standard('#47101c', 0.84)
  box(g, [0.078, 0, 0.133], [0.005, 0.167, 0.051], velvet, 0.002)
  const key = new T.Group()
  key.position.set(0.085, 0, 0.134)
  key.rotation.x = 0.053
  g.add(key)
  const loop = ring(key, [0, -0.05, 0], 0.0155, 0.0046, brass)
  loop.rotation.y = Math.PI / 2
  add(key, new T.CylinderGeometry(0.0045, 0.0045, 0.101, 16), brass, [0, 0.014, 0])
  for (const y of [-0.027, -0.019, 0.063]) oval(key, [0, y, 0], [0.006, 0.003, 0.0066], brass, 12)
  for (const y of [0.039, 0.057]) box(key, [0, y, -0.009], [0.008, 0.011, 0.018], brass, 0.0014)
  box(key, [0.005, 0, 0.006], [0.004, 0.013, 0.038], ribbon, 0.001)
  const tag = texture(768, 288, () => {})
  const paper = plane(g, [0.081, 0, 0.059], 0.181, 0.068, new T.MeshBasicMaterial({ map: tag }))
  paper.rotation.order = 'XYZ'
  paper.rotateZ(-0.065)
  mergeDecor(g)
  g.position.set(-0.354, 0.767, 0.046)
  g.rotation.z = -0.16
  parent.add(g)
  let last = ''
  return (f: Frame) => {
    const lead = champion(f.stage)
    const label = lead?.nickname || 'Unclaimed'
    const detail = lead ? lead.pilot + ' · ' + lead.score + ' pts' : 'Sleigh key'
    if (label + detail === last) return
    last = label + detail
    ribbon.color.set(lead?.pilot === 'AI' ? '#158783' : '#ac1730')
    const c = (tag.image as HTMLCanvasElement).getContext('2d')!
    const ivory = c.createLinearGradient(0, 0, 0, 288)
    ivory.addColorStop(0, '#e2b572')
    ivory.addColorStop(0.18, '#ffedbf')
    ivory.addColorStop(1, '#f0cd8c')
    c.fillStyle = ivory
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
