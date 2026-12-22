import { floorY, ceiling, editable, word, bit, maskSize } from './height.js'
import { crater, soften, restoreImpact, maxFragments } from './crater.js'
import { blocks } from './blocks.js'
import terrain, { index } from './chunk-data.js'

const wood = new Set([
  blocks.oakLog, blocks.strippedOak, blocks.oakPlanks, blocks.leaves, blocks.fir,
  blocks.barrel, blocks.barrelOpen, blocks.bookshelf, blocks.craftingTable,
  blocks.loom, blocks.musicBox, blocks.spruce, blocks.cherry, blocks.parquet, blocks.stair
].map(block => block.index + 1))

const key = (x, z) => x + ',' + z

export function createWorld (seed, mesh, changes = new Map(), open = false) {
  const generate = terrain(seed, open)
  // Each column keeps sparse slot maps interleaved with impact records.
  // Both live and restored columns use this history after eviction.
  const history = Array.isArray(changes) ? new Map() : changes
  function append (id,op) {
    if (!history.has(id)) history.set(id,[])
    history.get(id).push(op)
  }
  const columns = new Map()
  // Guests don't roll salvage. Remember distant blasts in edit order
  // instead of generating every affected column just to destroy it.
  function deferBlast (edit) {
    const [x,,z,r,kind]=edit
    const extent=kind==='impact' ? r+1 : r
    let live=false
    for (let i=(x-extent)>>4;i<=(x+extent)>>4;i++) {
      for (let j=(z-extent)>>4;j<=(z+extent)>>4;j++) {
        const id=key(i,j)
        if (columns.has(id)) live=true
        else append(id,edit)
      }
    }
    return live
  }
  if (Array.isArray(changes)) {
    for (const {impact,columns} of changes) {
      if (impact) deferBlast(impact)
      for (const [id,slots] of columns) append(id,slots)
    }
  } else {
    for (const [id,slots] of history) if (slots instanceof Map) history.set(id,[slots])
  }
  const dirty = new Set()
  let cx, cz, queue, radius

  function column (x, z) {
    const id = key(x, z)
    let entry = columns.get(id)
    if (!entry) {
      const pond = []
      const flowers = []
      const lava = []
      entry = { id, x, z, data: generate(x, z, pond, flowers, lava), flowers, pond, lava, drawn: false }
      if (history.has(id)) for (const op of history.get(id)) {
        if (Array.isArray(op)) restoreImpact(entry.data,x,z,op)
        else for (const [slot,value] of op) entry.data[slot]=value
      }
      const ops=history.get(id)
      entry.last=ops?.[ops.length-1]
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

  function change (owner, x, z, slot, block, impact) {
    owner.data[slot] = block
    // All changes from this sphere share one entry per affected column.
    // Keep subsequent mining and placements in a new sparse patch.
    if (impact) {
      if (owner.last!==impact) {
        owner.last=impact
        append(owner.id,impact)
      }
    } else {
      if (!(owner.last instanceof Map)) {
        owner.last=new Map()
        append(owner.id,owner.last)
      }
      owner.last.set(slot,block)
    }
    if (owner.drawn) dirty.add(owner)
    if ((x&15)!==0 && (x&15)!==15 && (z&15)!==0 && (z&15)!==15) return
    // A corner edit also affects diagonal neighbors' ambient occlusion.
    for (let i = (x - 1) >> 4; i <= (x + 1) >> 4; i++) {
      for (let j = (z - 1) >> 4; j <= (z + 1) >> 4; j++) {
        if (i===owner.x && j===owner.z) continue
        const c = columns.get(key(i, j))
        if (c?.drawn) dirty.add(c)
      }
    }
  }

  // One reservoir per worker request, shared across visible columns.
  // Salvage rolls and block removal still run for every destroyed block.
  const sample=[]
  let seen=0
  function fragment (owner,slot,kind,dx,dy,dz,r) {
    const n=seen++
    const i=n<maxFragments ? n : Math.floor(Math.random()*(n+1))
    if (i>=maxFragments) return
    const j=i*7
    sample[j]=owner
    sample[j+1]=slot
    sample[j+2]=kind
    sample[j+3]=dx
    sample[j+4]=dy
    sample[j+5]=dz
    sample[j+6]=r
  }

  // Edits carry an optional fifth field for placement, including block kind zero.
  function editWorld ([x, y, z, radius, kind, rotation = 24], salvage) {
    if (typeof kind === 'number') {
      if (!editable(y)) return
      const owner=column(x>>4,z>>4), slot=index(x,y,z)
      if (!owner.data[slot]) change(owner,x,z,slot,((kind+1)<<5)|rotation)
      return
    }
    // Only live blasts roll salvage. Count actual removals before
    // erasing them, including distant columns and overlapping blasts.
    const piles = salvage && radius>0 ? new Map() : null
    const impact=kind==='impact' ? [x,y,z,radius,kind] : null
    const defer=radius>0 && !salvage
    if (defer && !deferBlast(impact || [x,y,z,radius])) return
    let owner,ox,oz
    crater(x,y,z,radius,!!impact,(a,b,c,rim) => {
      if (ox!==(a>>4) || oz!==(c>>4)) {
        ox=a>>4
        oz=c>>4
        owner=defer ? columns.get(key(ox,oz)) : column(ox,oz)
      }
      if (!owner) return
      const slot = index(a,b,c)
      const block = owner.data[slot]
      if (!block) return
      const material = (block >> 5) - 1
      if (rim) {
        const next = soften(material)
        if (next !== undefined) change(owner,a,c,slot,((next+1)<<5)|24,impact)
        return
      }
      if (piles && Math.random()<1/3) {
        const pile = piles.get(material)
        if (pile) pile.count++
        else piles.set(material,{kind:material,p:[a,b,c],count:1})
      }
      if (radius && owner.drawn) fragment(owner,slot,material,a-x,b-y,c-z,radius)
      change(owner,a,c,slot,0,impact)
    })
    if (piles) for (const pile of piles.values()) {
      const [a,,c] = pile.p
      const data = column(a>>4,c>>4).data
      while (pile.p[1]>floorY+1 && !data[index(a,pile.p[1]-1,c)]) pile.p[1]--
      salvage.push(pile)
    }
  }

  // Preview only the nine nearest meshes. The worker keeps the original
  // voxels for collision, drops, edits and save history until the host replies.
  const preview = new Map()
  function previewImpact (impact) {
    for (const c of preview.keys()) if (c.drawn && columns.get(c.id)===c) dirty.add(c)
    preview.clear()
    if (!impact) return
    const [x,,z]=impact
    for (const c of columns.values()) {
      const span=Math.max(Math.abs(c.x-(x>>4)),Math.abs(c.z-(z>>4)))
      if (span>2) continue
      const copy=c.data.slice()
      restoreImpact(copy,c.x,c.z,impact)
      preview.set(c,copy)
      if (span<=1 && c.drawn) dirty.add(c)
    }
  }
  function meshData (x,z) {
    const c=column(x,z)
    return preview.get(c) || c.data
  }
  function build (c, base) {
    return mesh(input => {
      for (let z = -1; z <= 16; z++) {
        const j = c.z + (z >> 4)
        const left = meshData(c.x - 1, j)
        const mid = meshData(c.x, j)
        const right = meshData(c.x + 1, j)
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

  return function next (eye, edits, range = 5, salvage, prediction) {
    const x = Math.floor(eye[0] / 16), z = Math.floor(eye[2] / 16)
    if (x !== cx || z !== cz || range !== radius) {
      radius = range
      center(x,z)
    }
    if (preview.size && (edits?.length || prediction!==undefined)) previewImpact(null)
    if (edits) for (const edit of edits) editWorld(edit,salvage)
    if (prediction) previewImpact(prediction)
    for (let i=0;i<sample.length;i+=7) {
      const dest=sample[i].fragments ??= []
      if (dest.length<maxFragments*6) dest.push(sample[i+1],sample[i+2],sample[i+3],sample[i+4],sample[i+5],sample[i+6])
    }
    sample.length=seen=0
    const job = queue[queue.length - 1]
    let c
    // Crater rows start at the far rim. Rebuild the ground at the camera
    // first, then work outwards alongside newly streamed columns.
    let nearest=Infinity
    for (const candidate of dirty) {
      const d=(candidate.x-x)**2+(candidate.z-z)**2
      if (d<nearest) {
        c=candidate
        nearest=d
        if (!d) break
      }
    }
    if (c && (!job || job.d>4 || nearest<=job.d)) dirty.delete(c)
    else if (job) {
      queue.pop()
      c = column(job.x, job.z)
    } else return null
    // Let the worker stream consecutive remeshes without accelerating
    // ordinary terrain generation or delaying nearby unloaded columns.
    const remesh = c.drawn && dirty.size>0 && (!job || job.d>4)
    const pond = !c.drawn ? c.pond : undefined
    const lava = !c.drawn ? c.lava : undefined
    const visibleData = preview.get(c) || c.data
    const flowers = []
    for (let i=0; i<c.flowers.length; i+=2) {
      const slot = c.flowers[i]
      if (visibleData[slot] >> 5 === blocks.grass.index+1 && !visibleData[slot+256]) {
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
      if (visibleData[i]) slices |= 1 << (i >> 12)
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
    return { x: c.x, z: c.z, pond, lava, flowers, treasures, stairs, occupancy, kinds, fuel, fragments, meshes, remesh, more: !!(dirty.size || queue.length) }
  }
}
