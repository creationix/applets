import { blocks } from './blocks.js'
import { simplex2 } from './noise.js'

const tile = {}
for (const [name, block] of Object.entries(blocks)) tile[name] = ((block.index + 1) << 5) | 24
const { stone, grass, dirt, oakLog, oakPlanks, cobblestone, glass, leaves, pumpkin } = tile

// Each column holds two stacked chunks, with contiguous horizontal rows.
export const index = (x, y, z) => (x & 15) + (z & 15) * 16 + y * 256

export default function terrain (seed) {
  let key = 2166136261
  for (const c of seed) key = Math.imul(key ^ c.codePointAt(0), 16777619)
  function random (x, z, salt) {
    let h = key ^ Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ salt
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }

  const dx = random(0, 0, 73) * 10000
  const dz = random(0, 0, 91) * 10000
  function ridge (x, z) {
    x += dx
    z += dz
    return 9 + 6 * simplex2(x / 57, z / 57) + 3 * simplex2(x / 21, z / 21) +
      4 * Math.max(0, simplex2(x / 32, z / 32)) ** 2
  }

  // Doors face the meadow. Generate the lots in world coordinates so
  // a roof or porch can span two columns regardless of streaming order.
  const lots = [
    [8,8,0], [-6,8,1], [-6,22,1], [28,7,3], [30,20,3],
    [29,33,2], [15,34,2], [1,34,2], [7,-6,0], [21,-6,0]
  ].map(([x,z,turn], i) => ({
    x, z, turn, y: 8, type: 0, village: true,
    variant: i ? 1 + Math.floor(random(x,z,92)*3) : 0
  }))

  // Keep clearings away from district edges. Adjacent columns can reconstruct
  // the same landmark and clip it to their bounds in any generation order.
  function landmark (x, z) {
    const i = Math.round((x - 8) / 64)
    const j = Math.round((z - 8) / 64)
    if (x >= -22 && x <= 46 && z >= -22 && z <= 50) {
      let closest, best = Infinity
      for (const lot of lots) {
        const d = (lot.x-x)**2 + (lot.z-z)**2
        if (d < best) {
          best = d
          closest = lot
        }
      }
      if (best <= 16*16 || (!i && !j)) return closest
    }
    const cx = 8 + i * 64 + Math.floor(random(i, j, 1) * 25) - 12
    const cz = 8 + j * 64 + Math.floor(random(i, j, 2) * 25) - 12
    return { x: cx, z: cz, y: Math.round(ridge(cx, cz)), type: Math.floor(random(i, j, 3) * 3) }
  }

  function height (x, z, site) {
    // Extend the starting meadow toward the Fly camera, even on steep seeds.
    let distance = Math.hypot(x - site.x, z - site.z)
    if (site.village) {
      distance = Math.min(distance, Math.hypot(x - 15, z - 19)*.5)
      if (distance <= 7) return 8
    }
    const t = Math.max(0, Math.min(1, (distance - 7) / 12))
    return Math.round(site.y + (ridge(x, z) - site.y) * t * t * (3 - 2 * t))
  }

  return function generate (cx, cz) {
    const data = new Uint16Array(8192)
    const left = cx * 16
    const back = cz * 16
    function put (x, y, z, value) {
      if (x >= left && x < left + 16 && z >= back && z < back + 16 && y >= 0 && y < 32) {
        data[index(x, y, z)] = value
      }
    }
    for (let z = back; z < back + 16; z++) {
      for (let x = left; x < left + 16; x++) {
        const site = landmark(x, z)
        const h = height(x, z, site)
        const a = x - site.x, b = z - site.z
        const u = site.turn === 1 ? -b : site.turn === 2 ? -a : site.turn === 3 ? b : a
        const v = site.turn === 1 ? a : site.turn === 2 ? -b : site.turn === 3 ? -a : b
        const lane = site.village && ((Math.abs(z-15) <= 1 && x >= -2 && x <= 25) ||
          (Math.abs(x-16) <= 1 && z >= 0 && z <= 30) ||
          (Math.abs(z-27) <= 1 && x >= 1 && x <= 29))
        const path = lane || (site.type === 0 && v >= 3 && v < 14 && Math.abs(u - Math.round(Math.sin((v - 3) / 3))) <= 1)
        for (let y = 0; y <= h; y++) {
          data[index(x, y, z)] = y < h - 2 ? stone : y < h || path ? dirt : grass
        }
        if (Math.abs(u) <= 6 && Math.abs(v) <= 6) {
          const stack = (y, value) => put(x, site.y + y, z, value)
          if (site.type === 0) cottage(u, v, stack, site.variant)
          else if (site.type === 1) tower(u, v, stack)
          else arch(u, v, stack)
        }
      }
    }
    // Include tree centers just beyond the boundary for overhanging branches.
    for (let i = cx * 2 - 1; i <= cx * 2 + 2; i++) {
      for (let j = cz * 2 - 1; j <= cz * 2 + 2; j++) {
        if (random(i, j, 4) > 0.48) continue
        const x = i * 8 + 1 + Math.floor(random(i, j, 5) * 6)
        const z = j * 8 + 1 + Math.floor(random(i, j, 6) * 6)
        const site = landmark(x, z)
        if (Math.hypot(x - 15, z - 22) < 10) continue
        if (Math.hypot(x - site.x, z - site.z) < 12 || (Math.abs(x - site.x) < 5 && z > site.z && z < site.z + 18)) continue
        const h = height(x, z, site)
        const top = h + 5 + Math.floor(random(i, j, 7) * 4)
        for (let y = h + 1; y <= top; y++) {
          const r = y < h + 3 ? -1 : y === top ? 0 : y >= top - 2 || y === h + 4 ? 1 : 2
          for (let a = -r; a <= r; a++) {
            for (let b = -r; b <= r; b++) {
              if (a * a + b * b <= r * r + 1) put(x + a, y, z + b, leaves)
            }
          }
          if (y < top) put(x, y, z, oakLog)
        }
      }
    }
    return data
  }
}

function cottage (u, v, stack, variant = 0) {
  const wall = variant === 2 ? tile.strippedOak : oakPlanks
  const roof = variant === 1 ? oakLog : variant === 3 ? oakPlanks : tile.strippedOak
  const a = Math.abs(u)
  const b = Math.abs(v)
  if (a <= 4 && b <= 3) {
    stack(0, cobblestone)
    if (a === 4 || b === 3) {
      for (let y = 1; y <= (b === 3 ? 8 - a : 4); y++) {
        if (v === 3 && !u && y <= 2) continue
        const window = (y === 2 || y === 3) && (a === 4 ? b <= 1 : a === 2)
        stack(y, a === 4 && b === 3 ? oakLog : window ? glass : wall)
      }
    }
    if (v === -2 && a <= 3) stack(1, [tile.craftingTable, tile.furnaceOn, tile.bookshelf, tile.barrel][a])
  }
  if (a <= 5 && b <= 4) {
    stack(9 - a, roof)
    // Join adjacent steps face-to-face so flames travel up the rafters.
    if (a < 5) stack(8 - a, roof)
  }
  if (variant && v >= 4 && v <= 5 && a <= 2) {
    stack(0, oakPlanks)
    stack(4, roof)
    if (a === 2 && v === 5) for (let y = 1; y <= 3; y++) stack(y, oakLog)
  }
  if (u === 3 && v === -2) for (let y = 2; y <= 9; y++) stack(y, cobblestone)
  if (u === -4 && v === 5 || u === -3 && v === 4) stack(1, pumpkin)
}

function tower (u, v, stack) {
  const r = Math.max(Math.abs(u), Math.abs(v))
  if (r === 3) {
    for (let y = 1; y <= 10; y++) {
      if (u === 0 && v === 3 && y <= 2) continue
      stack(y, (u === 0 || v === 0) && y % 4 === 3 ? glass : cobblestone)
    }
  }
  if (r <= 4) stack(11, stone)
  if (r === 4 && (u + v) % 2 === 0) stack(12, cobblestone)
}

function arch (u, v, stack) {
  if (Math.abs(v) > 1 || Math.abs(u) > 6) return
  const a = Math.abs(u)
  const base = [8, 8, 7, 6, 4, 1, 1][a]
  for (let y = base; y <= 10 - Math.floor(a * a / 8); y++) stack(y, stone)
  stack(11 - Math.floor(a * a / 8), grass)
}
