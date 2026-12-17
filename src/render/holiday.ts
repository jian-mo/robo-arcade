import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, box, oval, standard, solid, texture, tube, random } from './geometry'
import type { Vec } from '../core/protocol'
import { evergreen, locomotive } from './shop-window'

export const gold = () =>
  new T.MeshPhysicalMaterial({ color: '#ffc56d', roughness: 0.33, metalness: 0.85, clearcoat: 0.18 })
export const lacquer = (color: string) =>
  new T.MeshPhysicalMaterial({
    color,
    metalness: 0.22,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.31,
  })
/** Batch decorative trim once by shared material and shadow behavior. */
export function mergeDecor(group: T.Group) {
  const sets = new Map<string, T.Mesh[]>()
  group.updateWorldMatrix(true, true)
  const toLocal = group.matrixWorld.clone().invert()
  group.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.transparent ||
      o.material.isNodeMaterial ||
      o.geometry.morphAttributes.position ||
      o instanceof T.InstancedMesh ||
      Array.isArray(o.material) ||
      o.children.length
    )
      return
    const key = [o.material.uuid, o.castShadow, o.receiveShadow].join('/')
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key)!.push(o)
  })
  for (const meshes of sets.values()) {
    if (meshes.length < 2) continue
    const material = meshes[0].material as T.Material
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(toLocal, m.matrixWorld))
      return g
    })
    const merged = mergeGeometries(parts, false)
    const mesh = add(group, merged, material, [0, 0, 0])
    mesh.castShadow = meshes[0].castShadow
    mesh.receiveShadow = meshes[0].receiveShadow
    for (const m of meshes) {
      m.removeFromParent()
      m.geometry.dispose()
    }
    for (const g of parts) g.dispose()
  }
}
export function plane(parent: T.Object3D, p: Vec, w: number, h: number, mat: T.Material) {
  const face = add(parent, new T.PlaneGeometry(w, h), mat, p)
  face.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)),
  )
  return face
}
export function glowMap() {
  return texture(128, 128, (c) => {
    const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, '#ffffffff')
    glow.addColorStop(0.08, '#ffeaa493')
    glow.addColorStop(0.22, '#ffa84852')
    glow.addColorStop(0.55, '#ffa7161c')
    glow.addColorStop(1, '#ffad1400')
    c.fillStyle = glow
    c.fillRect(0, 0, 128, 128)
  })
}
/** A miniature department-store window. The winter photograph is only
 * outside the glazing. Casing, lamp brackets, counters and parcels are built
 * in metres so angles change with the front, wide and plush cameras. */
function shop(g: T.Group, street: T.Texture) {
  const rng = random(251205)
  const brass = standard('#b87d43', 0.38, 0.7)
  const wood = new T.MeshStandardMaterial({
    roughness: 0.53,
    map: texture(512, 512, (c) => {
      c.fillStyle = '#5e2d23'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 920; i++) {
        const y = rng() * 512
        c.strokeStyle = rng() < 0.5 ? '#f0ac6315' : '#240a0b35'
        c.lineWidth = 0.25 + rng() * 1.1
        c.beginPath()
        c.moveTo(0, y)
        c.bezierCurveTo(150, y + 6 * rng(), 310, y - 7 * rng(), 512, y)
        c.stroke()
      }
    }),
  })
  wood.bumpMap = wood.map
  wood.bumpScale = 0.00062
  const frame = standard('#331f1a', 0.54)
  const pine = standard('#11382f', 0.64)
  const velvet = standard('#541323', 0.89)
  const paper = standard('#a98050', 0.71)
  const velvetRed = standard('#802033', 0.82)
  const satin = standard('#ddad61', 0.46, 0.44)

  // Wintry daylight stays in the window. The back of the counter is dark
  // and continuous where the jaws travel, without moving highlights.
  street.repeat.x = -1
  street.offset.x = 1
  const outside = new T.MeshBasicMaterial({ map: street })
  outside.color.multiplyScalar(1.42)
  plane(g, [-1, -0.267, 0.374], 3.34, 1.336, outside)
  // Cool condensation collects on the inside edge of the glazing. The
  // broad value change also separates black pads from the blue-hour street.
  const mist = texture(512, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#88ced400')
    sky.addColorStop(0.52, '#88cad20e')
    sky.addColorStop(0.85, '#80aec238')
    sky.addColorStop(1, '#a5cacf95')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 256)
  })
  plane(
    g,
    [-0.59, 0, 0.39],
    2.06,
    0.965,
    new T.MeshBasicMaterial({ map: mist, transparent: true, depthWrite: false }),
  )
  box(g, [-1.35, 0, 0.22], [0.04, 8, 4], pine)
  box(g, [-0.564, 0, -0.515], [0.07, 6.8, 0.83], wood)
  box(g, [-0.555, 0, 1.435], [0.06, 6.8, 1.12], pine)
  // A stepped cornice unifies the display cases and the window sash.
  box(g, [-0.423, 0, 1.069], [0.242, 5.58, 0.216], wood, 0.008)
  box(g, [-0.316, 0, 1.005], [0.063, 5.6, 0.009], brass, 0.003)
  box(g, [-0.324, 0, 1.114], [0.116, 5.65, 0.056], frame, 0.008)
  box(g, [-0.375, 0, -0.547], [0.311, 5.58, 0.687], frame, 0.009)
  box(g, [-0.389, 0, -0.209], [0.349, 5.59, 0.027], wood, 0.004)
  for (let j = -6; j <= 6; j++) {
    box(g, [-0.21, j * 0.412, -0.51], [0.029, 0.395, 0.513], wood, 0.01)
    box(g, [-0.189, j * 0.412, -0.51], [0.022, 0.346, 0.465], frame, 0.005)
    box(g, [-0.179, j * 0.412, -0.51], [0.014, 0.319, 0.435], wood, 0.004)
    oval(g, [-0.161, j * 0.412, -0.348], [0.017, 0.017, 0.017], brass, 12)
  }
  const backcloth = texture(256, 256, (c) => {
    const glow = c.createLinearGradient(0, 0, 0, 256)
    glow.addColorStop(0, '#100d0c')
    glow.addColorStop(0.35, '#183029')
    glow.addColorStop(0.78, '#294437')
    glow.addColorStop(1, '#101811')
    c.fillStyle = glow
    c.fillRect(0, 0, 256, 256)
  })
  const bookcase = new T.MeshBasicMaterial({ map: backcloth })
  for (const s of [-1, 1]) {
    box(g, [-0.561, s * 2.012, 0.381], [0.07, 2.03, 1.03], wood)
    box(g, [-0.516, s * 1.88, 0.39], [0.08, 1.65, 1.5], pine)
    for (const z of [-0.178, 0.196, 0.57, 0.944]) {
      box(g, [-0.42, s * 1.86, z], [0.26, 1.63, 0.056], wood, 0.008)
      if (z < 0.9) plane(g, [-0.472, s * 1.86, z + 0.187], 1.63, 0.354, bookcase)
      box(g, [-0.29, s * 1.86, z + 0.012], [0.008, 1.63, 0.006], brass)
    }
    for (const y of [0.952, 1.047, 1.51, 2.22, 2.7]) {
      box(g, [-0.456, s * y, 0.25], [0.19, 0.062, 1.71], wood, 0.007)
      box(g, [-0.353, s * y, 0.25], [0.018, 0.043, 1.68], frame, 0.004)
      box(g, [-0.342, s * y, 0.25], [0.009, 0.007, 1.68], brass)
    }
    for (const y of s < 0 ? [0.352, 0.746] : [0.746]) {
      box(g, [-0.54, s * y, 0.389], [0.066, 0.027, 1.027], frame, 0.003)
      box(g, [-0.505, s * y, 0.389], [0.01, 0.008, 1.02], brass)
    }
    // The sconces sit above the gripper sightline. Catch the light on
    // the narrow bevels of the surrounding pilasters instead.
    for (const d of [-1, 0, 1]) {
      box(g, [-0.39, s * 0.477 + d * 0.018, 0.379], [0.012, 0.012, 0.712], wood, 0.005)
    }
    // Fluted pilasters in the window recess.
    box(g, [-0.483, s * 0.477, 0.39], [0.116, 0.133, 1.04], wood, 0.006)
    box(g, [-0.413, s * 0.477, 0.39], [0.04, 0.093, 1.02], frame, 0.006)
    for (const f of [-1, 1]) box(g, [-0.401, s * 0.477 + f * 0.046, 0.39], [0.016, 0.006, 1.02], brass)
    for (const z of [-0.015, 0.767]) {
      box(g, [-0.442, s * 0.477, z], [0.14, 0.151, 0.051], wood, 0.007)
      box(g, [-0.438, s * 0.477, z + 0.025], [0.145, 0.154, 0.007], brass, 0.002)
    }
  }
  for (const z of [-0.102, 0.504, 0.881]) {
    box(g, [-0.533, 0, z], [0.093, 2.01, 0.034], frame, 0.004)
    box(g, [-0.482, 0, z], [0.006, 2.01, 0.004], brass)
  }
  box(g, [-0.45, 0, -0.098], [0.29, 2.16, 0.082], wood, 0.009)
  box(g, [-0.296, 0, -0.085], [0.02, 2.15, 0.012], brass, 0.003)

  // Slim Art Deco sconces avoid a bright round shape like the plush face.
  const shade = texture(384, 192, (c) => {
    const opal = c.createLinearGradient(0, 0, 0, 192)
    for (const [i, hue] of [
      [0, '#ad5525'],
      [0.12, '#ffba68'],
      [0.45, '#fff3b7'],
      [0.76, '#ffcd7b'],
      [1, '#c96723'],
    ] as const)
      opal.addColorStop(i, hue)
    c.fillStyle = opal
    c.fillRect(0, 0, 384, 192)
    for (let j = 0; j < 18; j++) {
      const u = (j * 384) / 18
      c.fillStyle = '#c3733373'
      c.fillRect(u, 0, 3, 192)
      c.fillStyle = '#fffce268'
      c.fillRect(u + 4, 0, 4, 192)
    }
  })
  const opal = new T.MeshBasicMaterial({ map: shade })
  opal.color.multiplyScalar(1.41)
  const glow = new T.MeshBasicMaterial({
    map: glowMap(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.54,
  })
  const lamp = (x: number, y: number, z: number) => {
    box(g, [x - 0.065, y, z], [0.02, 0.052, 0.195], frame, 0.009)
    for (const s of [-1, 1]) {
      box(g, [x - 0.043, y, z + s * 0.077], [0.078, 0.016, 0.019], brass, 0.004)
      for (const [h, r, t] of [
        [0.074, 0.023, 0.016],
        [0.065, 0.028, 0.005],
        [0.084, 0.016, 0.006],
        [0.09, 0.011, 0.006],
      ]) {
        const end = add(g, new T.CylinderGeometry(r, r, t, 24), brass, [x, y, z + s * h])
        end.rotation.x = Math.PI / 2
      }
      box(g, [x + 0.004, y + s * 0.022, z], [0.008, 0.003, 0.127], brass)
    }
    add(g, new T.CylinderGeometry(0.022, 0.022, 0.13, 24), opal, [x, y, z]).rotation.x = Math.PI / 2
    plane(g, [x + 0.03, y, z], 0.22, 0.42, glow)
  }
  for (const s of [-1, 1]) {
    lamp(-0.323, s * 0.477, 0.397)
    lamp(-0.255, s * 1.51, 0.706)
  }
  // A few ribboned packages on the shelving. Keep the playing deck bare.
  const parcel = (p: Vec, w: number, h: number, rotation: number, mat: T.Material) => {
    const a = new T.Group()
    g.add(a)
    a.position.set(...p)
    a.rotation.z = rotation
    box(a, [0, 0, h * 0.5], [w * 0.84, w, h], mat, 0.002)
    box(a, [0, 0, h * 0.95], [w * 0.876, w * 1.035, h * 0.133], mat, 0.0014)
    box(a, [0, 0, h * 0.503], [w * 0.88, w * 0.092, h * 1.03], satin)
    box(a, [0, 0, h * 0.51], [w * 0.103, w * 1.04, h * 1.018], satin)
    for (const sign of [-1, 1]) {
      tube(
        a,
        [
          [0, 0, h + 0.003],
          [0, sign * w * 0.19, h + w * 0.14],
          [0, sign * w * 0.24, h + w * 0.1],
          [0, sign * w * 0.04, h + 0.002],
        ],
        0.0032,
        satin,
      )
    }
  }
  for (const s of [-1, 1]) {
    const wraps = [velvet, pine, velvetRed, paper]
    for (const z of [-0.15, 0.224, 0.598]) {
      for (let j = 0; j < 6; j++) {
        if (j === 4 && z > 0.5) continue
        if (s === -1 && z === 0.224 && j >= 1 && j <= 4) continue
        parcel(
          [-0.405, s * (1.18 + j * 0.236), z],
          0.136 + rng() * 0.055,
          0.117 + rng() * 0.157,
          (rng() - 0.5) * 0.4,
          wraps[Math.floor(rng() * 4)],
        )
      }
    }
    if (s < 0) parcel([-0.397, s * 0.814, -0.057], 0.146, 0.168, 0.1 * s, velvetRed)
    if (s < 0) parcel([-0.354, s * 0.695, -0.057], 0.077, 0.101, -0.17 * s, pine)
  }

  locomotive(g, satin, pine, velvetRed)
  evergreen(g, velvetRed, satin)
  const floor = standard('#381d19', 0.65)
  box(g, [0.24, 0, -0.91], [7.01, 7.1, 0.05], floor)
  // Low plinth, brass lip, inset mouldings and continuous cherry counter.
  box(g, [0.305, 0, -0.126], [1.122, 1.181, 0.07], wood, 0.014)
  box(g, [0.305, 0, -0.16], [1.113, 1.17, 0.017], brass, 0.005)
  box(g, [0.305, 0, -0.178], [1.092, 1.16, 0.03], wood, 0.009)
  box(g, [0.305, 0, -0.516], [1.032, 1.104, 0.652], frame, 0.009)
  for (const s of [-1, 1]) {
    box(g, [0.821, s * 0.266, -0.502], [0.027, 0.508, 0.531], wood, 0.016)
    box(g, [0.839, s * 0.266, -0.502], [0.011, 0.44, 0.462], brass, 0.004)
    box(g, [0.846, s * 0.266, -0.502], [0.013, 0.432, 0.453], frame, 0.004)
    box(g, [0.855, s * 0.266, -0.502], [0.018, 0.39, 0.406], wood, 0.006)
    box(g, [0.286, s * 0.56, -0.502], [0.938, 0.025, 0.53], wood, 0.01)
  }
  box(g, [0.311, 0, -0.84], [1.047, 1.134, 0.092], wood, 0.014)
}

export function Christmas(parent: T.Group, street: T.Texture) {
  const g = new T.Group()
  parent.add(g)
  shop(g, street)
  // Interior scenery sits clear of the Panda. Keep the shadow map focused on
  // the moving pieces and use the recessed woodwork for architectural shade.
  g.traverse((m) => {
    m.castShadow = m.receiveShadow = false
  })
  const metal = gold(),
    light = solid('#ffe1a7')
  light.color.multiplyScalar(1.33)
  const pine = lacquer('#064039'),
    red = lacquer('#8c1423')
  const stand = standard('#12342a', 0.45)
  box(g, [0.0, 0, 0.041], [0.303, 0.88, 0.047], stand, 0.004)
  box(g, [0.326, 0, -0.241], [0.829, 0.834, 0.39], pine, 0.028)
  box(g, [0.326, 0, -0.077], [0.839, 0.844, 0.03], metal, 0.012)
  box(g, [0.326, 0, -0.136], [0.842, 0.849, 0.095], red, 0.016)
  box(g, [0.326, 0, -0.194], [0.839, 0.844, 0.016], metal, 0.006)
  box(g, [0.018, 0, 0.002], [0.26, 0.23, 0.035], metal, 0.008)
  // Brass-trimmed mechanically plausible uprights and a striped top valance.
  for (const s of [-1, 1]) {
    box(g, [0.095, s * 0.427, 0.428], [0.077, 0.071, 0.807], pine, 0.013)
    box(g, [0.135, s * 0.428, 0.436], [0.015, 0.042, 0.766], red, 0.007)
    for (const sign of [-1, 1])
      box(g, [0.139, s * 0.428 + sign * 0.021, 0.436], [0.009, 0.006, 0.77], metal, 0.002)
    for (let k = 0; k < 11; k++)
      oval(g, [0.146, s * 0.428, 0.119 + k * 0.069], [0.0042, 0.0053, 0.0053], light, 12)
    for (let k = 0; k < 4; k++) {
      box(g, [0.094, s * 0.427, 0.119 + k * 0.215], [0.089, 0.084, 0.022], metal, 0.005)
    }
  }
  box(g, [0.074, 0, 0.85], [0.15, 0.98, 0.142], pine, 0.022)
  box(g, [0.152, 0, 0.848], [0.017, 0.932, 0.103], red, 0.008)
  for (const s of [-1, 1]) box(g, [0.165, 0, 0.846 + s * 0.052], [0.012, 0.92, 0.009], metal, 0.004)
  const banner = texture(1536, 192, (c) => {
    c.fillStyle = '#fff3c6'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '1000 133px Nunito'
    c.fillText('Robo Grab', 768, 99)
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = 768 + sign * (487 + i * 95),
          y = 94
        c.beginPath()
        for (let k = 0; k < 10; k++) {
          const a = (Math.PI * k) / 5 - Math.PI / 2,
            r = k % 2 ? 18 : 39
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
        }
        c.closePath()
        c.fill()
      }
  })
  plane(
    g,
    [0.164, 0, 0.848],
    0.805,
    0.101,
    new T.MeshBasicMaterial({ map: banner, transparent: true, depthWrite: false }),
  )
  mergeDecor(g)
}
