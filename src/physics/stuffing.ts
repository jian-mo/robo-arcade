// Each spring carries mass and contact load in the same solve as the jaws.
// qpos order is front, back, left, right. No connection to the robot.
export function stuffing(bunny = false) {
  return (bunny ? [2, 3] : [0, 1, 2, 3])
    .map((i) => {
      const s = i % 2 ? -1 : 1
      const axis = i < 2 ? [-s, 0, 0] : [0, -s, 0]
      const p =
        i < 2 ? [s * 0.016 - 0.002, 0, 0.001] : bunny ? [0, s * 0.022, 0.026] : [0.003, s * 0.018, 0.004]
      const size = i < 2 ? '.011 .019 .02' : bunny ? '.029 .015 .029' : '.021 .013 .019'
      return `<body pos="${p.join(' ')}"><joint type="slide" axis="${axis.join(' ')}" limited="true" range="0 .008" stiffness="460" damping="2.5" armature=".001" solreflimit=".005 1"/>
      <geom type="ellipsoid" size="${size}" mass=".004" ${bunny ? 'solref=".012 1"' : ''}/></body>`
    })
    .join('')
}
export const rabbit = (i: number) => i % 3 === 1
export function softPile(q: ArrayLike<number>) {
  const cargo = new Float32Array(77),
    squeeze = new Float32Array(12)
  for (let i = 0; i < 4; i++) squeeze[i] = q[23 + i]
  let j = 27,
    k = 4
  for (let i = 0; i < 11; i++) {
    for (let m = 0; m < 7; m++) cargo[7 * i + m] = q[j++]
    if (rabbit(i)) {
      squeeze[k++] = q[j++]
      squeeze[k++] = q[j++]
    }
  }
  return { cargo, squeeze }
}
