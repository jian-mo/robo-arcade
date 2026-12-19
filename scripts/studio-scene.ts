import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import * as T from 'three'
import type { Frame } from '../src/core/protocol.ts'
import { HZ } from '../src/core/protocol.ts'
import { createView } from '../src/render/view.ts'

export async function capture(frames: Frame[]) {
  const root = new T.Scene(),
    poses = new Map<string, { mesh: T.Mesh; keys: number[][] }>()
  const pos = new T.Vector3(),
    rot = new T.Quaternion(),
    scale = new T.Vector3(),
    instance = new T.Matrix4()
  let index = 0
  function snap(scene: T.Scene) {
    scene.updateMatrixWorld()
    scene.traverseVisible((child) => {
      const mesh = child as T.Mesh
      if (!mesh.isMesh || !mesh.geometry.getAttribute('position')) return
      const batch = mesh as T.InstancedMesh
      for (let i = 0; i < (batch.isInstancedMesh ? batch.count : 1); i++) {
        const id = 'part_' + mesh.id + '_' + i
        let entry = poses.get(id)
        if (!entry) {
          const clone = new T.Mesh(mesh.geometry, mesh.material)
          clone.name = id
          root.add(clone)
          entry = { mesh: clone, keys: [] }
          poses.set(id, entry)
        }
        if (batch.isInstancedMesh) {
          batch.getMatrixAt(i, instance)
          instance.premultiply(mesh.matrixWorld).decompose(pos, rot, scale)
        } else mesh.matrixWorld.decompose(pos, rot, scale)
        const key = [...pos.toArray(), ...rot.toArray(), ...scale.toArray()]
        if (key.every(Number.isFinite)) entry.keys[index] = key
      }
    })
  }
  const view = await createView(
    document.querySelector('canvas')!,
    () => {},
    document.querySelector('div')!,
    console.error,
    () => {},
    snap,
  )
  try {
    for (const frame of frames) {
      if (frame.squeeze) frame.squeeze = new Float32Array(frame.squeeze)
      frame.bodies = new Float32Array(frame.bodies)
      if (frame.cargo) frame.cargo = new Float32Array(frame.cargo)
      view.draw(frame)
      index++
    }
    const tracks: T.KeyframeTrack[] = []
    const times = frames.map((f) => f.tick / HZ)
    for (const { mesh, keys } of poses.values()) {
      const first = keys.find(Boolean)
      if (!first) {
        root.remove(mesh)
        continue
      }
      const hide = first.slice(0, 7).concat([0, 0, 0])
      const all = frames.map((_, i) => keys[i] ?? hide)
      mesh.position.fromArray(all[0])
      mesh.quaternion.fromArray(all[0], 3)
      mesh.scale.fromArray(all[0], 7)
      for (const [name, start, end] of [
        ['position', 0, 3],
        ['quaternion', 3, 7],
        ['scale', 7, 10],
      ] as const) {
        if (!all.some((k) => k.slice(start, end).some((v, i) => Math.abs(v - all[0][start + i]) > 1e-7)))
          continue
        const Track = name === 'quaternion' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack
        tracks.push(
          new Track(
            mesh.name + '.' + name,
            times,
            all.flatMap((k) => k.slice(start, end)),
          ),
        )
      }
    }
    const glb = await new GLTFExporter().parseAsync(root, {
      binary: true,
      trs: true,
      maxTextureSize: 2048,
      animations: [new T.AnimationClip('Replay', -1, tracks)],
    })
    if (!(glb instanceof ArrayBuffer)) throw Error('Expected binary glTF')
    const a = document.createElement('a')
    a.download = 'shop.glb'
    a.href = URL.createObjectURL(new Blob([glb]))
    a.click()
  } finally {
    view.dispose()
  }
}
