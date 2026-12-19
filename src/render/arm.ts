import * as T from 'three'
import spec from '../assets/panda.json'
import url from '../assets/panda.bin?url'
import type { Part } from '../core/protocol'
import { add, box, standard, texture } from './geometry'

export async function buildArm(groups: Record<Part, T.Group>) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Unable to load the Panda model')
  const data = url.startsWith('data:application/gzip;')
    ? await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : await response.arrayBuffer()
  const colors = ['#f3f6f5', '#bdcdd2', '#22222c', '#46e5b5', '#5096ae'].map((c) => new T.Color(c))
  const material = new T.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.16,
    roughness: 0.345,
    clearcoat: 0.22,
    clearcoatRoughness: 0.265,
  })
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
  // Match the shallow taper of the Panda hand. Local +X faces the player
  // at zero yaw, while local +Z points down towards the jaws.
  const decal = texture(768, 168, (c) => {
    c.beginPath()
    c.roundRect(2, 2, 764, 164, 34)
    c.fillStyle = '#85152a'
    c.fill()
    c.beginPath()
    c.roundRect(11, 11, 746, 146, 26)
    c.strokeStyle = '#f4cf86'
    c.lineWidth = 6
    c.stroke()
    c.fillStyle = '#fff6d6'
    c.font = '1000 100px Nunito'
    c.textAlign = 'center'
    c.fillText('SANTA 2027', 384, 120, 593)
    for (const x of [56, 712]) {
      c.beginPath()
      for (let n = 0; n < 10; n++) {
        const a = (n * Math.PI) / 5 - Math.PI / 2,
          r = n % 2 ? 12 : 27
        c.lineTo(x + r * Math.cos(a), 84 + r * Math.sin(a))
      }
      c.fill()
    }
  })
  const badge = add(
    groups.hand,
    new T.PlaneGeometry(0.089, 0.0195),
    new T.MeshStandardMaterial({ map: decal, alphaTest: 0.45, roughness: 0.58 }),
    [0.01824, 0, 0.043],
  )
  badge.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0)),
  )
  badge.rotateX(-0.0175)
  badge.castShadow = false
  const rubber = standard('#393037', 0.93)
  for (const group of [groups.left_finger, groups.right_finger])
    box(group, [0, 0.004, 0.0445], [0.018, 0.008, 0.018], rubber, 0.001)
  return badge
}
