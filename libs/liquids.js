import { editable, slotY } from './height.js'
import { blocks } from './blocks.js'
import { overlapsPlayer } from './player.js'

export const liquidLimit = 3072
const horizontal = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]
const neighbors = [...horizontal, [0, 1, 0], [0, -1, 0]]
// Water is looked up thousands of times a second, so cells use one exact
// integer. X and Z wrap after eight million blocks, far past any loaded area.
const key = (x, y, z) => ((x & 0x7fffff) * 0x800000 + (z & 0x7fffff)) * 128 + (y & 127)
// Drained sources are sent to guests by name.
const name = (x, y, z) => x + ',' + y + ',' + z

// Recompute only the cells affected by a changing supply or support.
// Each horizontal step costs one level. Falling resets the level, but
// never feeds back upward, so a disconnected stream eventually drains.
export function makeLiquids (world) {
  const cells = new Map()
  // Keep only player-placed sources outside the streamed area.
  const sleeping = new Map()
  const drained = new Set()
  // A blast can hit a pond outside the host's loaded area. Index the
  // original spheres by column, so even unseen natural sources stay gone.
  const craters = new Map()
  const inside = (x,y,z,[a,b,c,r]) => (x-a)**2+(y-b)**2+(z-c)**2<=r*r
  function missing (x,y,z) {
    return (drained.size && drained.has(name(x,y,z))) || craters.get((x>>4)+','+(z>>4))?.some(e=>inside(x,y,z,e))
  }
  function blast ([x,y,z],r) {
    const sphere=[x,y,z,r]
    for (let i=(x-r)>>4;i<=(x+r)>>4;i++) {
      for (let j=(z-r)>>4;j<=(z+r)>>4;j++) {
        const id=i+','+j
        if (!craters.has(id)) craters.set(id,[])
        craters.get(id).push(sphere)
        const sources=sleeping.get(id)
        if (!sources) continue
        const keep=sources.filter(c=>{
          if (!inside(c.x,c.y,c.z,sphere)) return true
          world.sourceChanged?.(c.x,c.y,c.z,'dry')
          return false
        })
        if (keep.length) sleeping.set(id,keep)
        else sleeping.delete(id)
      }
    }
    // Recheck surviving edges, not every empty voxel of the crater.
    for (const [id,c] of cells) {
      const d=(x-c.x)**2+(y-c.y)**2+(z-c.z)**2
      if (d<=r*r) {
        if (c.source && !c.natural) world.sourceChanged?.(c.x,c.y,c.z,'dry')
        cells.delete(id)
      } else if (!world.remote && d<=(r+1)**2) wake(c)
    }
    version++
  }
  const water = { queue: new Map(), range: 7, delay: 100, next: 0 }
  const lava = { queue: new Map(), range: 3, delay: 360, next: 0 }
  let version = 0
  const get = (x, y, z) => cells.get(key(x, y, z))
  const source = (x, y, z) => !!get(x, y, z)?.source
  function height (cell) {
    if (!cell) return 0
    if (get(cell.x, cell.y + 1, cell.z)) return 1
    return .22 + .68 * cell.level / (cell.type === 'water' ? 7 : 3)
  }
  // Sample the actual filled part of each cell touched by the body. Water
  // wins at a mixed boundary. Currents run down the local level gradient.
  function contact (actor, p, radius, size, now, fire, sunlight = false) {
    let wet = false, lava = false, dx = 0, dz = 0, down = 0, speed = 0
    if (cells.size) {
      for (let x = Math.floor(p[0]-radius); x < p[0]+radius; x++) {
        for (let z = Math.floor(p[2]-radius); z < p[2]+radius; z++) {
          for (let y = Math.floor(p[1]); y < p[1]+size; y++) {
            const cell = get(x,y,z)
            if (!cell || y + height(cell) <= p[1]) continue
            const water = cell.type === 'water'
            if (water) wet = true
            else lava = true
            if (cell.source) continue
            const rate = water ? 2.3 : 1.05
            speed = Math.max(speed, rate)
            if (get(x,y+1,z) && !world.solid(x,y-1,z)) down = -rate
            for (const [a,,b] of horizontal) {
              const n = get(x+a,y,z+b)
              if (n?.type !== cell.type) continue
              const slope = cell.level - n.level
              dx += a*slope
              dz += b*slope
            }
          }
        }
      }
    }
    const scale = speed / Math.max(1, Math.hypot(dx,dz))
    actor.current ??= [0,0,0]
    actor.current[0] = dx * scale
    actor.current[1] = down
    actor.current[2] = dz * scale
    if (wet) actor.burning = 0
    else if (sunlight || lava || (fire?.flames.size && fire.touches(p,radius,size,now))) {
      if (!(actor.burning > now)) actor.nextBurn = now + 650
      actor.burning = now + 3400
    }
    if (actor.burning > now && now >= actor.nextBurn) {
      actor.nextBurn = now + 1500
      return true
    }
    return false
  }
  function underwater (p, offset = 0) {
    const y = Math.floor(p[1]+offset)
    const cell = get(Math.floor(p[0]), y, Math.floor(p[2]))
    return cell?.type === 'water' && p[1]+offset < y+height(cell)
  }
  function touches (x, y, z, type) {
    for (const [a, b, c] of neighbors) {
      if (get(x + a, y + b, z + c)?.type === type) return true
    }
    return false
  }
  function schedule (flow, x, y, z) {
    if (!editable(y)) return
    const id = key(x, y, z)
    if (!flow.queue.has(id)) flow.queue.set(id, [x, y, z])
  }
  function wake ({ x, y, z, type }) {
    const flow = type === 'water' ? water : lava
    schedule(flow, x, y, z)
    for (const [a, b, c] of neighbors) schedule(flow, x + a, y + b, z + c)
  }
  function remove (x, y, z) {
    const old = get(x, y, z)
    if (!old) return
    if (old.source) world.sourceChanged?.(x,y,z,'dry')
    if (old.natural) drained.add(name(x,y,z))
    cells.delete(key(x, y, z))
    version++
    wake(old)
    for (const [a, b, c] of neighbors) {
      const n = get(x + a, y + b, z + c)
      if (n && n.type !== old.type) wake(n)
    }
  }
  function put (x, y, z, type, level, isSource) {
    const previous = get(x, y, z)
    if (!previous && cells.size >= liquidLimit) {
      // Give placed or returning sources priority over the edges of a flood.
      if (!isSource) return
      for (const cell of cells.values()) {
        if (cell.source) continue
        remove(cell.x, cell.y, cell.z)
        break
      }
      if (cells.size >= liquidLimit) return
    }
    const cell = { x, y, z, type, level, source: isSource }
    if (isSource) world.sourceChanged?.(x,y,z,type)
    cells.set(key(x, y, z), cell)
    version++
    wake(cell)
    if (type === 'water') {
      for (const [a, b, c] of neighbors) {
        if (get(x + a, y + b, z + c)?.type === 'lava') schedule(lava, x + a, y + b, z + c)
      }
    }
  }
  function pour (x, y, z, type) {
    const old = get(x, y, z)
    if (old && old.type !== type) {
      remove(x, y, z)
      world.place(x, y, z, blocks.stone.index)
    } else put(x, y, z, type, type === 'water' ? water.range : lava.range, true)
  }
  function restore (x,y,z,type) {
    drained.add(name(x,y,z))
    if (type !== 'water' && type !== 'lava') return
    const id = (x>>4) + ',' + (z>>4)
    if (!sleeping.has(id)) sleeping.set(id, [])
    sleeping.get(id).push({ x,y,z,type })
  }
  function columnGone (cx, cz) {
    const sources = []
    for (const cell of cells.values()) {
      if ((cell.x >> 4) !== cx || (cell.z >> 4) !== cz) continue
      if (cell.source && !cell.natural) sources.push(cell)
      for (const [a, , c] of horizontal) {
        const n = get(cell.x + a, cell.y, cell.z + c)
        if (n && world.loaded(n.x, n.z)) schedule(n.type === 'water' ? water : lava, n.x, n.y, n.z)
      }
      cells.delete(key(cell.x, cell.y, cell.z))
      version++
    }
    if (sources.length) sleeping.set(cx + ',' + cz, sources)
  }
  function addSources (cx,cz,slots,type,level) {
    if (!slots) return
    for (const slot of slots) {
      const x = cx*16+(slot&15), z = cz*16+((slot>>4)&15), y = slotY(slot)
      if (!world.solid(x,y,z) && !missing(x,y,z) && !get(x,y,z) && cells.size < liquidLimit) {
        cells.set(key(x,y,z), {x,y,z,type,level,source:true,natural:true})
        version++
      }
    }
  }
  function columnReady (cx, cz, pond, pool) {
    addSources(cx,cz,pond,'water',water.range)
    addSources(cx,cz,pool,'lava',lava.range)
    const id = cx + ',' + cz
    const sources = sleeping.get(id)
    if (sources) {
      sleeping.delete(id)
      for (const { x, y, z, type } of sources) {
        if (!world.solid(x, y, z)) pour(x, y, z, type)
      }
    }
    // Guests receive flow changes from the host. Don't enqueue thousands
    // of local flow checks for each column of a freshly opened crater.
    if (world.remote || !cells.size) return
    for (const cell of cells.values()) {
      const { x, y, z } = cell
      if (x < cx*16-1 || x > cx*16+16 || z < cz*16-1 || z > cz*16+16) continue
      if (world.loaded(x, z) && world.solid(x, y, z)) remove(x, y, z)
      else wake(cell)
    }
  }
  function freezes (x,y,z,feet,eye,players) {
    // Roll once per location when a shallow stream reaches cold ground.
    const hash = Math.imul(x,73856093) ^ Math.imul(y,19349663) ^ Math.imul(z,83492791)
    if (((hash ^ (hash >>> 13)) & 7) !== 0 || !world.solid(x,y-1,z)) return false
    if (y < 24 && world.kindAt?.(x,y-1,z) !== blocks.snow.index &&
        !horizontal.some(([a,,c]) => world.loaded(x+a,z+c) && world.kindAt?.(x+a,y,z+c) === blocks.snow.index)) return false
    if (feet && overlapsPlayer(x,y,z,feet,eye)) return false
    if (players) for (const p of players.values()) if (overlapsPlayer(x,y,z,p.feet,p.eye)) return false
    return !touches(x,y,z,'lava')
  }
  function step (flow, type, now, fire, feet, eye, players) {
    if (!flow.queue.size || now < flow.next) return
    flow.next = now + flow.delay
    const batch = flow.queue.values()
    const count = Math.min(flow.queue.size, 192)
    for (let i = 0; i < count; i++) {
      const [x, y, z] = batch.next().value
      flow.queue.delete(key(x, y, z))
      if (!world.loaded(x, z)) continue
      const old = get(x, y, z)
      if (old && old.type !== type) continue
      if (world.solid(x, y, z)) {
        if (old) remove(x, y, z)
        continue
      }
      let level = -1
      if (old?.source || get(x, y + 1, z)?.type === type) level = flow.range
      else for (const [a, , c] of horizontal) {
        const n = get(x + a, y, z + c)
        if (n?.type === type && n.level > 0 && world.solid(n.x, y - 1, n.z)) {
          level = Math.max(level, n.level - 1)
        }
      }
      if (level < 0) {
        if (old) remove(x, y, z)
        continue
      }
      if (type === 'lava' && touches(x, y, z, 'water')) {
        if (feet && overlapsPlayer(x, y, z, feet, eye)) {
          schedule(flow, x, y, z)
          continue
        }
        remove(x, y, z)
        world.place(x, y, z, blocks.stone.index)
        continue
      }
      if (type === 'water' && !old && level <= 4 && freezes(x,y,z,feet,eye,players)) {
        world.place(x,y,z,blocks.ice.index)
        continue
      }
      if (old?.level !== level) put(x, y, z, type, level, false)
      if (type === 'lava' && get(x, y, z)) {
        for (const [a, b, c] of neighbors) fire.ignite(x + a, y + b, z + c, now)
      }
    }
  }
  function update (now, fire, feet, eye, players) {
    step(water, 'water', now, fire, feet, eye, players)
    step(lava, 'lava', now, fire, feet, eye)
  }
  // Guests reconstruct unmodified ponds from the seed, just like terrain.
  function replace (removed, poured) {
    drained.clear()
    for (const id of removed) if (typeof id === 'string') drained.add(id)
    for (const [id,c] of cells) if (!c.natural || drained.has(name(c.x,c.y,c.z))) cells.delete(id)
    for (const c of poured) {
      if (cells.size >= liquidLimit) break
      cells.set(key(c.x,c.y,c.z),c)
    }
    water.queue.clear()
    lava.queue.clear()
    sleeping.clear()
    version++
  }
  function reset () {
    craters.clear()
    drained.clear()
    cells.clear()
    sleeping.clear()
    water.queue.clear()
    lava.queue.clear()
    water.next = lava.next = 0
    version++
  }
  return { restore, cells, blast, missing, underwater, drained, replace, get, height, contact, source, pour, remove, columnReady, columnGone, update, reset,
    get version () { return version },
    wet: (x, y, z) => touches(x, y, z, 'water'),
    hot: (x, y, z) => touches(x, y, z, 'lava') || get(x, y, z)?.type === 'lava' }
}
