import { blocks } from './blocks.js'

// Same side order as the mesher. Each basis maps local X, Y, Z to world space.
const axes = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]]
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x]
const bases = []
export const rotations = []
// U and V directions for each unrotated texture, in side indices.
const u = [5,4,0,1,0,1]
const v = [3,3,4,4,3,3]
export const faceMap = new Uint8Array(24 * 6)
for (const up of axes) {
  for (const back of axes) {
    if (dot(up, back)) continue
    const right = cross(up, back)
    const id = bases.length
    bases.push({ up, back })
    rotations.push(new Float32Array([...right, ...up, ...back]))
    const local = axes.map(n => [dot(n, right), dot(n, up), dot(n, back)])
    for (let side = 0; side < 6; side++) {
      const face = axes.findIndex(n => dot(n, local[side]) === 1)
      const du = local[u[side]], dv = local[v[side]]
      const swap = dot(du, axes[u[face]]) === 0
      const flipU = dot(swap ? dv : du, axes[u[face]]) < 0
      const flipV = dot(swap ? du : dv, axes[v[face]]) < 0
      faceMap[id * 6 + side] = face | (swap << 3) | (flipU << 4) | (flipV << 5)
    }
  }
}

// Upright +Y rotations, in the order of the local +Z (uphill) axis.
export function stairRotation (dx,dz) {
  return Math.abs(dx)>Math.abs(dz) ? (dx>0 ? 8 : 9) : (dz>0 ? 10 : 11)
}

export function orientation (p, near, eye, kind) {
  // Local +Y points out of the support. Choose the closest of four front
  // directions in its plane. The bench has its front on +Z, furnaces on -Z.
  const normal = near.map((n, i) => n - p[i])
  const toward = near.map((n, i) => eye[i] - n - 0.5)
  if (kind===blocks.stair.index) return stairRotation(-toward[0],-toward[2])
  const front = kind === blocks.craftingTable.index ? 1 : -1
  let best = -Infinity, id = 0
  for (let i = 0; i < bases.length; i++) {
    const { up, back } = bases[i]
    if (dot(up, normal) !== 1) continue
    const score = front * dot(back, toward)
    if (score > best) {
      best = score
      id = i
    }
  }
  return id
}
