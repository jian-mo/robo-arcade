import * as T from 'three/webgpu'
import { Fn, attributeArray, instanceIndex, normalLocal, positionLocal, uniform, vec2 } from 'three/tsl'
import { HZ, clamp, type Part, type Frame } from '../core/protocol'

/** Analytic solution for critically damped mass-spring elements with a
 * localized load under each finger. Positions and compression use mm. */
export function pilePass(rest: Float32Array, dt = uniform(0), strength = uniform(new T.Vector2())) {
  const count = rest.length / 3
  const source = attributeArray(rest, 'vec3').toReadOnly()
  const state = attributeArray(count, 'vec2')
  const one = uniform(new T.Vector3()),
    two = uniform(new T.Vector3())
  const node = Fn(() => {
    const x = state.element(instanceIndex)
    const p = source.element(instanceIndex)
    const d1 = p.sub(one),
      d2 = p.sub(two)
    const f1 = d1
      .dot(d1)
      .mul(-1 / 190)
      .exp()
      .mul(strength.x)
    const f2 = d2
      .dot(d2)
      .mul(-1 / 190)
      .exp()
      .mul(strength.y)
    const goal = f1.add(f2).min(4.3).toVar()
    const d = x.x.sub(goal).toVar()
    const b = x.y.add(d.mul(44)).toVar()
    const decay = dt.mul(-44).exp()
    const displacement = goal.add(d.add(b.mul(dt)).mul(decay))
    const velocity = x.y.sub(b.mul(dt).mul(44)).mul(decay)
    x.assign(vec2(displacement, velocity))
  })().compute(count, [64])
  return { node, state, one, two, dt, strength }
}

/** Secondary elastic pile simulation. The contact solver owns the jaw forces
 * and rigid bodies. The visual material takes a one-way feed of those loads.
 * State stays on the GPU. No frame-clock input can move a collidable body. */
export function compliance(renderer: T.WebGPURenderer, groups: Record<Part, T.Group>) {
  const left = new T.Vector3(),
    right = new T.Vector3()
  const inverse = new T.Matrix4()
  const dt = uniform(0)
  const strength = uniform(new T.Vector2())
  let tick = -1,
    activeUntil = -1
  const passes: Array<{ node: T.ComputeNode; mesh: T.Mesh; one: T.Vector3; two: T.Vector3 }> = []
  const replaced = new Set<T.Material>()
  for (const name of ['head', 'mochi', 'earL', 'earR'] as const)
    groups[name].traverse((child) => {
      if (
        !(child instanceof T.Mesh) ||
        !['Mochi · brushed velboa', 'Mochi · fine pile'].includes(child.name)
      )
        return
      const mat = child.material as T.MeshPhysicalMaterial
      const pos = child.geometry.getAttribute('position')
      const { node, state, one, two } = pilePass(new Float32Array(pos.array), dt, strength)
      node.setName('Velboa response · ' + name)
      const common = {
        map: mat.map,
        roughness: mat.roughness,
        transparent: mat.transparent,
        depthWrite: mat.depthWrite,
        vertexColors: true,
      }
      const local = mat.isMeshPhysicalMaterial
        ? new T.MeshPhysicalNodeMaterial({
            ...common,
            bumpMap: mat.bumpMap,
            bumpScale: mat.bumpScale,
            sheen: mat.sheen,
            sheenRoughness: mat.sheenRoughness,
            sheenColor: mat.sheenColor,
          })
        : new T.MeshStandardNodeMaterial(common)
      local.positionNode = positionLocal.sub(normalLocal.mul(state.toAttribute().x))
      child.material = local
      replaced.add(mat)
      passes.push({ node, mesh: child, one: one.value, two: two.value })
    })
  for (const m of replaced) m.dispose()
  const jobs = passes.map(({ node }) => node)
  function update(f: Frame) {
    const jump = tick < 0 || f.tick < tick || (f.tick - tick) / HZ > 0.16
    const loaded = Math.max(...f.force) > 0.01
    if (loaded || jump) activeUntil = f.tick + HZ * 0.32
    const elapsed = (f.tick - tick) / HZ
    tick = f.tick
    if (!jump && (tick > activeUntil || elapsed <= 0)) return
    dt.value = jump ? 0.55 : elapsed
    strength.value.set(clamp(f.force[0] * 1.05, 0, 4.3), clamp(f.force[1] * 1.05, 0, 4.3))
    left
      .set(0, 0.004, 0.0445)
      .applyQuaternion(groups.left_finger.quaternion)
      .add(groups.left_finger.position)
    right
      .set(0, 0.004, 0.0445)
      .applyQuaternion(groups.right_finger.quaternion)
      .add(groups.right_finger.position)
    for (const p of passes) {
      p.mesh.updateWorldMatrix(true, false)
      inverse.copy(p.mesh.matrixWorld).invert()
      p.one.copy(left).applyMatrix4(inverse)
      p.two.copy(right).applyMatrix4(inverse)
    }
    renderer.compute(jobs)
  }
  return {
    update,
    reset: () => {
      tick = -1
    },
    dispose: () => jobs.forEach((n) => n.dispose()),
  }
}
