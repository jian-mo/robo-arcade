import * as T from 'three'
import { deliveryAt, slide, sackY } from '../core/delivery'
import type { Part, Vec } from '../core/protocol'
import { add, box, oval, tube, standard, solid, texture } from './geometry'
import { walnut, bow, shelfShade } from './finishes'
import { gold, mergeDecor } from './holiday'

// The return slot lives in the right wall of the workbench. Use the same
// world coordinates as the cabinet, floorboards and actual articulated toy.
export function returnSlide(scene: T.Scene, fur: T.Texture) {
  const set = new T.Group()
  scene.add(set)
  const x = 0.47,
    floor = -0.884,
    brass = gold(),
    wood = walnut(),
    rim = standard('#1c4b39'),
    dark = standard('#180c0b')
  const lining = standard('#5c1224', 0.87),
    glow = solid('#ffdc8c')
  glow.color.multiplyScalar(2.2)
  const z = (y: number) => slide.height - 0.031 - (y - slide.start) * slide.slope
  const low = 0.57,
    high = slide.end
  const slope = -Math.atan(slide.slope)
  const mid = (low + high) / 2,
    len = (high - low) * Math.hypot(1, slide.slope)
  box(set, [x, 0.577, -0.364], [0.2, 0.014, 0.196], brass, 0.014)
  box(set, [x, 0.588, -0.366], [0.184, 0.013, 0.179], rim, 0.01)
  box(set, [x, 0.596, -0.379], [0.146, 0.011, 0.15], dark, 0.009)
  for (let j = -2; j <= 2; j++)
    oval(set, [x + j * 0.031, 0.598, -0.296], [0.005, 0.004, 0.005], glow, 12)
  box(set, [x, mid, z(mid) - 0.01], [0.15, len, 0.019], wood, 0.006).rotation.x = slope
  box(set, [x, mid, z(mid)], [0.14, len, 0.004], brass, 0.002).rotation.x = slope
  for (const s of [-1, 1]) {
    box(set, [x + s * 0.069, mid, z(mid) + 0.011], [0.009, len, 0.04], rim, 0.004).rotation.x = slope
    tube(
      set,
      [
        [x + s * 0.069, low, z(low) + 0.031],
        [x + s * 0.069, mid, z(mid) + 0.031],
        [x + s * 0.069, high, z(high) + 0.031],
      ],
      0.003,
      brass,
    )
    tube(
      set,
      [
        [x + s * 0.055, 0.583, -0.679],
        [x + s * 0.055, 0.701, -0.55],
        [x + s * 0.055, 0.789, z(0.789) - 0.019],
      ],
      0.008,
      brass,
    )
    for (let j = 0; j < 6; j++)
      oval(
        set,
        [x + s * 0.074, 0.62 + j * 0.05, z(0.62 + j * 0.05) + 0.009],
        [0.0018, 0.003, 0.003],
        brass,
        12,
      )
  }
  // Oak planks and a few unopened parcels on the floor behind the sack.
  for (let j = 0; j < 13; j++)
    box(set, [-0.094 + j * 0.121, 1.19, floor - 0.005], [0.12, 1.27, 0.01], wood, 0.002)
  const cranberry = standard('#9c1125', 0.75)
  for (const [px, py, h, w, mat] of [
    [0.12, 1.18, 0.175, 0.16, rim],
    [0.23, 1.31, 0.099, 0.14, cranberry],
    [0.23, 0.76, 0.107, 0.119, cranberry],
    [0.184, 0.89, 0.16, 0.115, rim],
  ] as const) {
    box(set, [px, py, floor + h / 2], [w, w, h], mat, 0.003)
    box(set, [px, py, floor + h - 0.009], [w + 0.007, w + 0.007, 0.021], mat, 0.002)
    box(set, [px, py, floor + h / 2 + 0.002], [w + 0.008, 0.017, h + 0.004], brass)
    box(set, [px, py, floor + h / 2 + 0.002], [0.017, w + 0.008, h + 0.004], brass)
    const ribbon = new T.Group()
    ribbon.position.set(px, py, floor)
    set.add(ribbon)
    bow(ribbon, brass, brass, h + 0.004, 0.071)
    shelfShade(set, [px, py, floor + 0.0008], w * 1.43, w * 1.43, 0)
  }
  mergeDecor(set)
  shelfShade(set, [x, sackY, floor + 0.001], 0.295, 0.295, 0)
  const bag = new T.Group()
  shelfShade(bag, [0, 0, 0.1785], 0.11, 0.11, 0)
  bag.position.set(x, sackY, floor)
  set.add(bag)
  const velvet = new T.MeshPhysicalMaterial({
    color: '#ba1529',
    roughness: 0.89,
    sheen: 0.65,
    sheenColor: new T.Color('#ff9b77'),
    bumpMap: fur,
    bumpScale: 0.0008,
    side: T.DoubleSide,
  })
  const cream = standard('#fff1c7', 0.97)
  cream.bumpMap = fur
  cream.bumpScale = 0.0018
  const weave = (angle: number, h: number, r: number): Vec => {
    const t = h / 0.23
    const b =
      r * (1 + (0.017 + 0.044 * t) * Math.sin(12 * angle + 2 * t) + 0.047 * Math.cos(5 * angle - t * 4))
    return [b * Math.cos(angle), b * Math.sin(angle), h + 0.007 * t * Math.cos(5 * angle + 0.6)]
  }
  const profile = [
    [0.01, 0.002],
    [0.102, 0.007],
    [0.129, 0.039],
    [0.131, 0.084],
    [0.112, 0.149],
    [0.098, 0.177],
    [0.106, 0.19],
    [0.121, 0.212],
    [0.121, 0.227],
    [0.114, 0.23],
    [0.103, 0.205],
    [0.091, 0.174],
    [0.087, 0.141],
  ]
  const cloth = new T.PlaneGeometry(1, 1, 96, profile.length - 1)
  for (let j = 0; j < profile.length; j++)
    for (let i = 0; i <= 96; i++) {
      const [r, h] = profile[j]
      cloth.attributes.position.setXYZ(j * 97 + i, ...weave((i * Math.PI) / 48, h, r))
    }
  cloth.computeVertexNormals()
  add(bag, cloth, velvet, [0, 0, 0])
  oval(bag, [0, 0, 0.156], [0.099, 0.099, 0.022], lining)
  const trim = (h: number, r: number) =>
    Array.from({ length: 96 }, (_, i) => weave((i * Math.PI) / 48, h, r))
  tube(bag, trim(0.225, 0.117), 0.012, cream, true, 2)
  for (const h of [0.171, 0.18]) tube(bag, trim(h, 0.105), 0.005, brass, true, 2)
  for (const s of [-1, 1]) {
    tube(
      bag,
      [
        [0.09, 0.054, 0.176],
        [0.122, 0.051 + s * 0.032, 0.195],
        [0.107, 0.055 + s * 0.046, 0.172],
        [0.099, 0.054, 0.176],
        [0.139, 0.047 + 0.019 * s, 0.119],
      ],
      0.0046,
      brass,
    )
    oval(bag, [0.14, 0.047 + 0.019 * s, 0.112], [0.012, 0.012, 0.012], brass)
  }
  // Stitched ivory snowflake around the belly.
  const badge = texture(256, 256, (c) => {
    c.translate(128, 128)
    c.lineWidth = 7
    c.strokeStyle = '#ffe4a4'
    c.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, -102)
      for (const k of [-1, 1]) {
        c.moveTo(0, -62)
        c.lineTo(k * 27, -87)
        c.moveTo(0, -33)
        c.lineTo(k * 17, -50)
      }
      c.stroke()
    }
  })
  const patch = add(
    bag,
    new T.PlaneGeometry(0.098, 0.094),
    new T.MeshStandardMaterial({ map: badge, transparent: true, depthWrite: false }),
    [0.14, 0, 0.088],
  )
  patch.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZXY')
  patch.castShadow = false
  const shade = new T.Group()
  set.add(shade)
  shelfShade(shade, [0, 0, 0], 0.068, 0.066, 0)
  set.visible = false
  return {
    set,
    update(t: number, groups: Record<Part, T.Group>) {
      const { y, z: height, tilt, bounce } = deliveryAt(t)
      bag.scale.set(1 + 0.045 * bounce, 1 + 0.045 * bounce, 1 - 0.089 * bounce)
      shade.visible = y <= slide.end
      shade.position.set(x, y, z(y) + 0.003)
      shade.rotation.x = slope
      const root = groups.mochi
      root.position.set(x, y, height)
      root.rotation.set(tilt, 0, 0.33 + Math.sin(t * 3) * 0.13)
      const head = groups.head
      head.position.set(0, 0, 0.041).applyQuaternion(root.quaternion).add(root.position)
      head.quaternion
        .copy(root.quaternion)
        .multiply(
          new T.Quaternion().setFromEuler(new T.Euler(0.23 * bounce, 0.075 * Math.sin(t * 8), 0)),
        )
      for (const side of [-1, 1]) {
        const ear = side < 0 ? groups.earR : groups.earL
        ear.position
          .set(-0.015, 0.023 * side, 0.014)
          .applyQuaternion(head.quaternion)
          .add(head.position)
        ear.quaternion.copy(head.quaternion)
        ear.rotateX(0.14 * Math.sin(t * 12) + 0.4 * bounce)
      }
      groups.tail.position.set(-0.023, 0, 0).applyQuaternion(root.quaternion).add(root.position)
      groups.tail.quaternion.copy(root.quaternion)
    },
  }
}
