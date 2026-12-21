import { floorY, ceiling, editable, word, bit, surface, maskSize } from './height.js'
import { crater, soften } from './crater.js'
import { blocks } from './blocks.js'
import terrain, { index } from './chunk-data.js'

const wood = new Set([
  blocks.oakLog, blocks.strippedOak, blocks.oakPlanks, blocks.leaves, blocks.fir,
  blocks.barrel, blocks.barrelOpen, blocks.bookshelf, blocks.craftingTable,
  blocks.loom, blocks.musicBox, blocks.spruce, blocks.cherry, blocks.parquet, blocks.stair
].map(block => block.index + 1))

const key = (x, z) => x + ',' + z

export function createWorld (seed, mesh, changes = new Map()) {
  const generate = terrain(seed)
  const columns = new Map()
  const dirty = new Set()
  let cx, cz, queue, withWater, radius

  function column (x, z) {
    const id = key(x, z)
    let entry = columns.get(id)
    if (!entry) {
      const pond = withWater ? [] : undefined
      const flowers = []
      const lava = withWater ? [] : undefined
      entry = { x, z, data: generate(x, z, pond, flowers, lava), flowers, pond, lava, drawn: false }
      const saved = changes.get(id)
      if (saved) for (const [slot, value] of saved) entry.data[slot] = value
      columns.set(id, entry)
    }
    return entry
  }

  function center (x, z) {
    cx = x
    cz = z
    queue = []
    for (const [id, c] of columns) {
      const d = Math.hypot(c.x - cx, c.z - cz)
      if (d > radius + 1) {
        c.drawn = false
        c.fragments = null
        dirty.delete(c)
      }
      if (d > radius + 2) columns.delete(id)
    }
    for (let i = -radius; i <= radius; i++) {
      for (let j = -radius; j <= radius; j++) {
        const d = i * i + j * j
        if (d <= radius * radius && !columns.get(key(x + i, z + j))?.drawn) {
          queue.push({ x: x + i, z: z + j, d })
        }
      }
    }
    queue.sort((a, b) => b.d - a.d)
  }

  function change (x, y, z, block, remember = false) {
    const owner = column(x >> 4, z >> 4)
    const slot = index(x, y, z)
    owner.data[slot] = block
    if (remember) {
      const id = key(owner.x, owner.z)
      if (!changes.has(id)) changes.set(id, new Map())
      changes.get(id).set(slot, block)
    }
    // A corner edit also affects diagonal neighbors' ambient occlusion.
    for (let i = (x - 1) >> 4; i <= (x + 1) >> 4; i++) {
      for (let j = (z - 1) >> 4; j <= (z + 1) >> 4; j++) {
        const c = columns.get(key(i, j))
        if (c?.drawn) dirty.add(c)
      }
    }
  }

  // Edits carry an optional fifth field for placement, including block kind zero.
  function editWorld ([x, y, z, radius, kind, rotation = 24]) {
    if (typeof kind === 'number') {
      if (editable(y) && !column(x >> 4, z >> 4).data[index(x, y, z)]) {
        change(x, y, z, ((kind + 1) << 5) | rotation, true)
      }
      return
    }
    crater(x,y,z,radius,kind==='impact',(a,b,c,rim) => {
      const owner = column(a >> 4, c >> 4)
      const slot = index(a,b,c)
      const block = owner.data[slot]
      if (!block) return
      const material = (block >> 5) - 1
      if (rim) {
        const next = soften(material)
        if (next !== undefined) change(a,b,c,((next+1)<<5)|24,true)
        return
      }
      if (radius && owner.drawn) {
        owner.fragments ??= []
        owner.fragments.push(slot,material,a-x,b-y,c-z)
      }
      change(a,b,c,0,true)
    })
  }

  function shuffle ([px, py, pz]) {
    const inside = (x, y, z) => editable(y) &&
      (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 + (z + 0.5 - pz) ** 2 <= 400
    const sample = p => Math.floor(p + Math.random() * 40 - 20)
    // Bounded rejection sampling handles empty sky and solid interiors.
    for (let n = 0; n < 512; n++) {
      const x = sample(px), y = sample(py), z = sample(pz)
      if (!inside(x, y, z)) continue
      const value = column(x >> 4, z >> 4).data[index(x, y, z)]
      if (!value) continue
      const start = Math.floor(Math.random() * 27)
      for (let k = 0; k < 27; k++) {
        const i = (start + k) % 27
        const a = x + i % 3 - 1
        const b = y + Math.floor(i / 3) % 3 - 1
        const c = z + Math.floor(i / 9) - 1
        if (!inside(a, b, c) || column(a >> 4, c >> 4).data[index(a, b, c)]) continue
        // Leave room for the player and movement during the worker round trip.
        if (Math.abs(a + 0.5 - px) < 2 && Math.abs(c + 0.5 - pz) < 2) continue
        change(x, y, z, 0)
        change(a, b, c, value)
        return
      }
    }
  }

  function build (c, base) {
    return mesh(input => {
      for (let z = -1; z <= 16; z++) {
        const j = c.z + (z >> 4)
        const left = column(c.x - 1, j).data
        const mid = column(c.x, j).data
        const right = column(c.x + 1, j).data
        for (let y = base - 1; y <= base + 16; y++) {
          const offset = ((z + 1) * 18 + y - base + 1) * 18
          if (y < floorY || y >= ceiling) {
            input.fill(y < floorY ? ((blocks.stone.index+1)<<5)|24 : 0, offset, offset + 18)
            continue
          }
          const row = index(0, y, z)
          input[offset] = left[row + 15]
          input.set(mid.subarray(row, row + 16), offset + 1)
          input[offset + 17] = right[row]
        }
      }
    })
  }

  return function next (eye, chaos, hunting, edits, playground, range = 5) {
    withWater = playground
    const x = Math.floor(eye[0] / 16), z = Math.floor(eye[2] / 16)
    if (x !== cx || z !== cz || range !== radius) {
      radius = range
      center(x,z)
    }
    if (edits) for (const edit of edits) editWorld(edit)
    if (chaos) shuffle(eye)
    const job = queue[queue.length - 1]
    let c
    if (dirty.size && (!job || job.d > 4)) {
      c = dirty.values().next().value
      dirty.delete(c)
    } else if (job) {
      queue.pop()
      c = column(job.x, job.z)
    } else return null
    const pond = !c.drawn ? c.pond : undefined
    const lava = !c.drawn ? c.lava : undefined
    const flowers = []
    for (let i=0; i<c.flowers.length; i+=2) {
      const slot = c.flowers[i]
      if (c.data[slot] >> 5 === blocks.grass.index+1 && !c.data[slot+256]) {
        flowers.push(slot,c.flowers[i+1])
      }
    }
    c.drawn = true
    // One bit per voxel, shared lifetime with the matching rendered column.
    const occupancy = new Uint32Array(maskSize)
    const kinds = playground ? new Uint8Array(c.data.length) : null
    const fuel = playground ? new Uint32Array(maskSize) : null
    let slices = 0, treasures
    for (let i = 0; i < c.data.length; i++) {
      if (!c.data[i]) continue
      slices |= 1 << (i >> 12)
      occupancy[word(i)] |= bit(i)
      if (kinds) kinds[i] = c.data[i] >> 5
      if (kinds && kinds[i]===blocks.treasure.index+1) (treasures ??= []).push(i)
      if (fuel && wood.has(c.data[i] >> 5)) fuel[word(i)] |= bit(i)
    }
    // Spawn only on exposed grass and paths, never roofs or treetops.
    let ground
    if (hunting) {
      ground = new Uint8Array(256)
      for (let i = 0; i < 256; i++) {
        const top = surface(occupancy,i)-1
        const kind = (c.data[top * 256 + i] >> 5) - 1
        if (kind === blocks.grass.index || kind === blocks.dirt.index) ground[i] = top + 1
      }
    }
    const meshes = []
    for (let y=floorY; y<ceiling; y+=16) {
      const present = slices & (1 << (index(0,y,0) >> 12))
      meshes.push(present ? build(c,y) : null)
    }
    const fragments = c.fragments
    c.fragments = null
    return { x: c.x, z: c.z, pond, lava, flowers, treasures, occupancy, kinds, fuel, ground, fragments, meshes, more: !!(dirty.size || queue.length) }
  }
}
