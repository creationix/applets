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
      const stair = solid.step?.(...p)
      if (stair) {
        const run = stair<10 ? 0 : 2
        const up = stair%2 ? -1 : 1
        const t = distance+1e-7
        const lowSide = (origin[run]+direction[run]*t-p[run]-.5)*up<0
        if (lowSide && origin[1]+direction[1]*t>p[1]+.5) {
          // The ray entered the empty quarter. It can still hit the
          // recessed riser or tread before exiting the voxel.
          const riser = step[run]===up ? next[run]-stride[run]/2 : Infinity
          const tread = step[1]<0 ? next[1]-stride[1]/2 : Infinity
          const inner = Math.min(riser,tread)
          if (inner<=limit && inner<Math.min(...next)) {
            const face = riser<tread ? run : 1
            const near = p.slice()
            near[face] -= step[face]
            return { p, near, distance:inner }
          }
        } else return contact()
      } else return contact()
      function contact () {
        const near = p.slice()
        if (axis >= 0) near[axis] -= step[axis]
        return { p, near }
      }
    }
    axis = next[0] < next[1] ? 0 : 1
    if (next[2] < next[axis]) axis = 2
    distance = next[axis]
    next[axis] += stride[axis]
    p[axis] += step[axis]
  }
  return null
}
