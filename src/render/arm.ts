import * as T from 'three'
import spec from '../assets/panda.json'
import url from '../assets/panda.bin?url'
import type { Part } from '../core/protocol'
import { add, box, standard } from './geometry'

export async function buildArm(groups: Record<Part, T.Group>) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Unable to load the Panda model')
  const data = await response.arrayBuffer()
  const colors = ['#f3f6f5', '#bdcdd2', '#22222c', '#46e5b5', '#5096ae'].map((c) => new T.Color(c))
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.32 })
  for (const [key, [byte, count, n]] of Object.entries(spec.meshes)) {
    const attr = new Float32Array(count * 9)
    const shorts = new Int16Array(data, byte, count * 5)
    const bytes = new Int8Array(data, byte, count * 10)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        attr[9 * i + k] = shorts[i * 5 + k] / 50000
        attr[9 * i + 3 + k] = bytes[i * 10 + 6 + k] / 127
      }
      colors[bytes[i * 10 + 9]].toArray(attr, i * 9 + 6)
    }
    const start = byte + count * 10
    const index = count < 65536 ? new Uint16Array(data, start, n) : new Uint32Array(data, start, n)
    const geom = new T.BufferGeometry(),
      buffer = new T.InterleavedBuffer(attr, 9)
    for (const [i, name] of ['position', 'normal', 'color'].entries())
      geom.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 3, 3 * i))
    geom.setIndex(new T.BufferAttribute(index, 1))
    add(groups[key as Part], geom, material, [0, 0, 0])
  }
  const rubber = standard('#393037', 0.93)
  for (const group of [groups.left_finger, groups.right_finger])
    box(group, [0, 0.004, 0.0445], [0.018, 0.008, 0.018], rubber, 0.001)
}
