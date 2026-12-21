// Traverse the voxels crossed by a unit ray, including the empty cell on
// the near side of the selected face for placing charges.
export function aim (origin, direction, solid, limit = 24) {
  const p = Array.from(origin, Math.floor)
  const step = Array.from(direction, Math.sign)
  const stride = Array.from(direction, d => d ? Math.abs(1 / d) : Infinity)
  const next = p.map((n, i) => step[i] ? (n + (step[i] > 0 ? 1 : 0) - origin[i]) / direction[i] : Infinity)
  let axis = -1
  for (let distance = 0; distance <= limit;) {
    if (solid(...p)) {
      const near = p.slice()
      if (axis >= 0) near[axis] -= step[axis]
      return { p, near }
    }
    axis = next[0] < next[1] ? 0 : 1
    if (next[2] < next[axis]) axis = 2
    distance = next[axis]
    next[axis] += stride[axis]
    p[axis] += step[axis]
  }
  return null
}
