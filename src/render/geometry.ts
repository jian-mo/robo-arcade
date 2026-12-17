import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Vec } from '../core/protocol'

export function standard(color: string, roughness = 0.55, metalness = 0.04) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
export function solid(color: string) {
  return new T.MeshBasicMaterial({ color })
}
export function add<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  g: G,
  m: M,
  p: Vec,
) {
  const mesh = new T.Mesh(g, m)
  mesh.position.set(...p)
  parent.add(mesh)
  mesh.castShadow = mesh.receiveShadow = m instanceof T.MeshStandardMaterial
  return mesh
}
export function box(parent: T.Object3D, p: Vec, size: Vec, m: T.Material, r = 0) {
  const g = r ? new RoundedBoxGeometry(...size, 3, r) : new T.BoxGeometry(...size)
  return add(parent, g, m, p)
}
export function oval(parent: T.Object3D, p: Vec, r: Vec, m: T.Material, segments = 32) {
  const mesh = add(parent, new T.SphereGeometry(1, segments, Math.max(10, segments / 2)), m, p)
  mesh.scale.set(...r)
  return mesh
}
export function tube(
  parent: T.Object3D,
  points: Vec[],
  radius: number,
  mat: T.Material,
  closed = false,
  subdivisions = 4,
) {
  const line = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    closed,
  )
  return add(
    parent,
    new T.TubeGeometry(line, Math.max(12, points.length * subdivisions), radius, 8, closed),
    mat,
    [0, 0, 0],
  )
}
export function ring(parent: T.Object3D, p: Vec, r: number, thickness: number, m: T.Material) {
  return add(parent, new T.TorusGeometry(r, thickness, 10, 48), m, p)
}
export function texture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  draw(ctx)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function random(seed: number) {
  let n = seed
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    return (n >>> 0) / 4294967296
  }
}
export function disposeTree(root: T.Object3D) {
  const textures = new Set<T.Texture>(),
    materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>()
  root.traverse((child) => {
    if (
      child instanceof T.Mesh ||
      child instanceof T.Line ||
      child instanceof T.Points ||
      child instanceof T.Sprite
    ) {
      geometries.add(child.geometry)
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      for (const m of mats) materials.add(m)
    }
  })
  for (const m of materials) {
    Object.values(m).forEach((v) => {
      if (v instanceof T.Texture) textures.add(v)
    })
    m.dispose()
  }
  for (const t of textures) t.dispose()
  for (const g of geometries) g.dispose()
}
