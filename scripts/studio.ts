/** Offline art export + independent numerical check. Excluded from the app. */
import * as T from 'three/webgpu'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bodies, type Part } from '../src/core/protocol'
import { buildReindeer } from '../src/render/reindeer'
import { fabrics } from '../src/render/textiles'
import { disposeTree } from '../src/render/geometry'
import { pilePass } from '../src/render/compression'

async function checkSprings() {
  const renderer = new T.WebGPURenderer()
  await renderer.init()
  try {
    if (renderer.coordinateSystem !== T.WebGPUCoordinateSystem) return null
    const { node, state, one, two, dt, strength } = pilePass(
      new Float32Array([0, 0, 0, 11, 0, 0, 80, 0, 0, 0, 60, 0]),
    )
    try {
      one.value.set(0, 0, 0)
      two.value.set(0, 60, 0)
      strength.value.set(3.2, 1.8)
      const step = async (seconds: number) => {
        dt.value = seconds
        renderer.compute(node)
        return Array.from(new Float32Array(await renderer.getArrayBufferAsync(state.value))).filter(
          (_, i) => i % 2 === 0,
        )
      }
      const initial = await step(0)
      const after20 = await step(0.02)
      const compressed = await step(0.25)
      strength.value.set(0, 0)
      const released = await step(0.32)
      const expected = 3.2 * (1 - (1 + 44 * 0.02) * Math.exp(-44 * 0.02))
      if (
        [...initial, ...after20, ...compressed, ...released].some((x) => !Number.isFinite(x)) ||
        Math.max(...initial) > 0.0001 ||
        Math.abs(after20[0] - expected) > 0.0001 ||
        Math.abs(compressed[0] - 3.2) > 0.01 ||
        Math.abs(compressed[1] - 3.2 * Math.exp(-121 / 190)) > 0.01 ||
        compressed[2] > 0.001 ||
        Math.abs(compressed[3] - 1.8) > 0.01 ||
        Math.max(...released) > 0.001
      )
        throw Error(
          'Unexpected GPU elastic response ' +
            JSON.stringify({ initial, after20, compressed, released }),
        )
      return { initial, after20, compressed, released }
    } finally {
      node.dispose()
    }
  } finally {
    renderer.dispose()
  }
}
export async function exportToy(poses: number[]) {
  const gpu = await checkSprings()
  const group = new T.Group()
  group.name = 'Mochi · Christmas'
  group.rotation.x = -Math.PI / 2
  const bones = {} as Record<Part, T.Group>
  for (let i = bodies.indexOf('mochi'); i < bodies.length; i++) {
    const key = bodies[i],
      p = i * 7
    const g = (bones[key] = new T.Group())
    g.name = key
    g.position.set(poses[p] - 0.47, poses[p + 1] + 0.12, poses[p + 2] - 0.1)
    g.quaternion.set(poses[p + 4], poses[p + 5], poses[p + 6], poses[p + 3])
    group.add(g)
  }
  const { velboa, knit } = await fabrics()
  buildReindeer(bones, 1, velboa, knit)()
  group.updateMatrixWorld()
  const glb = await new GLTFExporter().parseAsync(group, { binary: true, onlyVisible: true })
  if (!(glb instanceof ArrayBuffer) || new DataView(glb).getUint32(0, true) !== 0x46546c67)
    throw Error('GLB export failed')
  const check = await new GLTFLoader().parseAsync(glb, '')
  const size = new T.Box3().setFromObject(check.scene).getSize(new T.Vector3()).toArray()
  let textured = 0
  check.scene.traverse((o) => {
    if (o instanceof T.Mesh && !Array.isArray(o.material) && o.material.map) textured++
  })
  if (!textured || size[1] < 0.095 || size[1] > 0.13) throw Error('Bad export dimensions or textures')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }))
  a.download = 'Mochi.glb'
  a.click()
  disposeTree(check.scene)
  disposeTree(group)
  return { gpu, size, textured, bytes: glb.byteLength }
}
