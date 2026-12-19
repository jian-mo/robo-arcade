import * as T from 'three/webgpu'
import { float, pass, uniform, uv, vec4 } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'

/** Apply contact shading to a single depth/color render. Portrait is the only
 * camera that defocuses objects, so tool views retain their depth cues. */
export function optics(renderer: T.WebGPURenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const view = pass(scene, camera)
  const color = view.getTextureNode('output')
  const depth = view.getTextureNode('depth')
  // Three supports normal reconstruction from depth. Its declaration for
  // the optional normal node in this release still omits null.
  const shade = ao(depth, null as unknown as T.Node, camera)
  shade.resolutionScale = 0.64
  shade.radius.value = 0.043
  shade.thickness.value = 0.036
  shade.distanceFallOff.value = 0.95
  shade.scale.value = 1.48
  shade.samples.value = 12
  const occlusion = shade.getTextureNode().r.mul(0.72).add(0.28)
  const glow = bloom(color, 0.16, 0.49, 1.04)
  glow.setResolutionScale(0.62)
  const focus = uniform(0.201),
    aperture = uniform(0.092)
  const lens = dof(color, view.getViewZNode(), focus, aperture, 1.55) as unknown as T.Node<'vec4'>
  const vignette = float(1).sub(uv().sub(0.5).length().pow(2).mul(0.34))
  const regular = new T.RenderPipeline(renderer)
  const portrait = new T.RenderPipeline(renderer)
  regular.outputNode = vec4(color.rgb.mul(occlusion).add(glow.rgb).mul(vignette), 1)
  portrait.outputNode = vec4(lens.rgb.mul(occlusion).add(glow.rgb).mul(vignette), 1)
  return {
    render: (close: boolean, distance?: number) => {
      focus.value = distance ?? 0.201
      aperture.value = distance ? 0.038 : 0.092
      ;(close ? portrait : regular).render()
    },
    dispose: () => {
      regular.dispose()
      portrait.dispose()
      shade.dispose()
      glow.dispose()
      lens.dispose()
      view.dispose()
    },
  }
}
