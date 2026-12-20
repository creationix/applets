import { blocks } from './blocks.js'
import { overlapsPlayer } from './player.js'

export const liquidLimit = 3072
const horizontal = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]
const neighbors = [...horizontal, [0, 1, 0], [0, -1, 0]]
const key = (x, y, z) => x + ',' + y + ',' + z

// Recompute only the cells affected by a changing supply or support.
// Each horizontal step costs one level. Falling resets the level, but
// never feeds back upward, so a disconnected stream eventually drains.
export function makeLiquids (world) {
  const cells = new Map()
  // Keep only player-placed sources outside the streamed area.
  const sleeping = new Map()
  const water = { queue: new Map(), range: 7, delay: 100, next: 0 }
  const lava = { queue: new Map(), range: 3, delay: 360, next: 0 }
  let version = 0
  const get = (x, y, z) => cells.get(key(x, y, z))
  const source = (x, y, z) => !!get(x, y, z)?.source
  function touches (x, y, z, type) {
    for (const [a, b, c] of neighbors) {
      if (get(x + a, y + b, z + c)?.type === type) return true
    }
    return false
  }
  function schedule (flow, x, y, z) {
    if (y < 1 || y > 31) return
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
  function columnGone (cx, cz) {
    const sources = []
    for (const cell of cells.values()) {
      if ((cell.x >> 4) !== cx || (cell.z >> 4) !== cz) continue
      if (cell.source) sources.push(cell)
      for (const [a, , c] of horizontal) {
        const n = get(cell.x + a, cell.y, cell.z + c)
        if (n && world.loaded(n.x, n.z)) schedule(n.type === 'water' ? water : lava, n.x, n.y, n.z)
      }
      cells.delete(key(cell.x, cell.y, cell.z))
      version++
    }
    if (sources.length) sleeping.set(cx + ',' + cz, sources)
  }
  function columnReady (cx, cz) {
    const id = cx + ',' + cz
    const sources = sleeping.get(id)
    if (sources) {
      sleeping.delete(id)
      for (const { x, y, z, type } of sources) {
        if (!world.solid(x, y, z)) pour(x, y, z, type)
      }
    }
    if (!cells.size) return
    for (const cell of cells.values()) {
      const { x, y, z } = cell
      if (x < cx*16-1 || x > cx*16+16 || z < cz*16-1 || z > cz*16+16) continue
      if (world.loaded(x, z) && world.solid(x, y, z)) remove(x, y, z)
      else wake(cell)
    }
  }
  function step (flow, type, now, fire, feet, eye) {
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
      if (old?.level !== level) put(x, y, z, type, level, false)
      if (type === 'lava' && get(x, y, z)) {
        for (const [a, b, c] of neighbors) fire.ignite(x + a, y + b, z + c, now)
      }
    }
  }
  function update (now, fire, feet, eye) {
    step(water, 'water', now, fire, feet, eye)
    step(lava, 'lava', now, fire, feet, eye)
  }
  function reset () {
    cells.clear()
    sleeping.clear()
    water.queue.clear()
    lava.queue.clear()
    water.next = lava.next = 0
    version++
  }
  return { cells, get, source, pour, remove, columnReady, columnGone, update, reset,
    get version () { return version },
    wet: (x, y, z) => touches(x, y, z, 'water'),
    hot: (x, y, z) => touches(x, y, z, 'lava') || get(x, y, z)?.type === 'lava' }
}
