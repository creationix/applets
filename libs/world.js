import { floorY, ceiling, editable, word, bit, maskSize } from './height.js'
import { blastRadius, crater, soften } from './crater.js'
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
  let cx, cz, queue, radius

  function column (x, z) {
    const id = key(x, z)
    let entry = columns.get(id)
    if (!entry) {
      const pond = []
      const flowers = []
      const lava = []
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

  function change (x, y, z, block) {
    const owner = column(x >> 4, z >> 4)
    const slot = index(x, y, z)
    owner.data[slot] = block
    const id = key(owner.x, owner.z)
    if (!changes.has(id)) changes.set(id, new Map())
    changes.get(id).set(slot, block)
    // A corner edit also affects diagonal neighbors' ambient occlusion.
    for (let i = (x - 1) >> 4; i <= (x + 1) >> 4; i++) {
      for (let j = (z - 1) >> 4; j <= (z + 1) >> 4; j++) {
        const c = columns.get(key(i, j))
        if (c?.drawn) dirty.add(c)
      }
    }
  }

  // Edits carry an optional fifth field for placement, including block kind zero.
  function editWorld ([x, y, z, radius, kind, rotation = 24], salvage) {
    if (typeof kind === 'number') {
      if (editable(y) && !column(x >> 4, z >> 4).data[index(x, y, z)]) {
        change(x, y, z, ((kind + 1) << 5) | rotation)
      }
      return
    }
    // Only a live TNT edit rolls salvage. Count actual removals before
    // erasing them, including distant columns and overlapping blasts.
    const piles = salvage && radius===blastRadius && kind===undefined ? new Map() : null
    crater(x,y,z,radius,kind==='impact',(a,b,c,rim) => {
      const owner = column(a >> 4, c >> 4)
      const slot = index(a,b,c)
      const block = owner.data[slot]
      if (!block) return
      const material = (block >> 5) - 1
      if (rim) {
        const next = soften(material)
        if (next !== undefined) change(a,b,c,((next+1)<<5)|24)
        return
      }
      if (piles && Math.random()<1/3) {
        const pile = piles.get(material)
        if (pile) pile.count++
        else piles.set(material,{kind:material,p:[a,b,c],count:1})
      }
      if (radius && owner.drawn) {
        owner.fragments ??= []
        owner.fragments.push(slot,material,a-x,b-y,c-z)
      }
      change(a,b,c,0)
    })
    if (piles) for (const pile of piles.values()) {
      const [a,,c] = pile.p
      const data = column(a>>4,c>>4).data
      while (pile.p[1]>floorY+1 && !data[index(a,pile.p[1]-1,c)]) pile.p[1]--
      salvage.push(pile)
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

  return function next (eye, edits, range = 5, salvage) {
    const x = Math.floor(eye[0] / 16), z = Math.floor(eye[2] / 16)
    if (x !== cx || z !== cz || range !== radius) {
      radius = range
      center(x,z)
    }
    if (edits) for (const edit of edits) editWorld(edit,salvage)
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
    const kinds = new Uint8Array(c.data.length)
    const fuel = new Uint32Array(maskSize)
    let slices = 0, treasures, stairs
    for (let i = 0; i < c.data.length; i++) {
      if (!c.data[i]) continue
      slices |= 1 << (i >> 12)
      occupancy[word(i)] |= bit(i)
      kinds[i] = c.data[i] >> 5
      if (kinds[i]===blocks.stair.index+1) (stairs ??= new Map()).set(i,8+(c.data[i]&3))
      if (kinds[i]===blocks.treasure.index+1) (treasures ??= []).push(i)
      if (wood.has(c.data[i] >> 5)) fuel[word(i)] |= bit(i)
    }
    const meshes = []
    for (let y=floorY; y<ceiling; y+=16) {
      const present = slices & (1 << (index(0,y,0) >> 12))
      meshes.push(present ? build(c,y) : null)
    }
    const fragments = c.fragments
    c.fragments = null
    return { x: c.x, z: c.z, pond, lava, flowers, treasures, stairs, occupancy, kinds, fuel, fragments, meshes, more: !!(dirty.size || queue.length) }
  }
}
