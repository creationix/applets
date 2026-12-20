// Fire advances one face at a time. The same six neighbors can light a fuse.
const steps = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]]
const key = (x, y, z) => x + ',' + y + ',' + z
export const fireLimit = 192

export function makeFire (world, charges, sound, liquids) {
  const flames = new Map()
  // A spread step can reach a column before its fuel mask arrives.
  const pending = new Map()
  function defer (x, y, z) {
    const id = (x >> 4) + ',' + (z >> 4)
    if (!pending.has(id)) pending.set(id, new Map())
    pending.get(id).set(key(x, y, z), [x, y, z])
  }
  function columnReady (cx, cz, now) {
    const id = cx + ',' + cz
    const waiting = pending.get(id)
    if (!waiting) return
    pending.delete(id)
    for (const p of waiting.values()) ignite(...p, now)
  }
  function reset () {
    flames.clear()
    pending.clear()
    nextTick = 0
  }
  let nextTick = 0

  function ignite (x, y, z, now, face) {
    // Only the player's Fire tool can make a harmless surface flame.
    const surface = world.flammable?.(x, y, z) ? null : face
    if (surface === undefined || flames.size >= fireLimit) return false
    const id = key(x, y, z)
    if (flames.has(id) || liquids?.wet(x,y,z)) return false
    flames.set(id, { p: [x, y, z], start: now, spread: false, surface })
    return true
  }

  function remove (x, y, z) {
    flames.delete(key(x, y, z))
    world.clearFuel?.(x, y, z)
  }

  function blast ([x, y, z], radius, now) {
    if (!world.flammable) return
    const reach = radius + 1
    for (let a = -reach; a <= reach; a++) {
      for (let b = -reach; b <= reach; b++) {
        for (let c = -reach; c <= reach; c++) {
          const d = a * a + b * b + c * c
          if (d <= radius * radius) remove(x + a, y + b, z + c)
          else if (d <= reach * reach) ignite(x + a, y + b, z + c, now)
        }
      }
    }
  }

  function update (now) {
    if ((!flames.size && !liquids?.cells.size) || now < nextTick) return
    nextTick = now + 150
    for (const [id, flame] of flames) {
      const [x, y, z] = flame.p
      if (flame.surface) {
        if (now - flame.start >= 1000 || !world.loaded(x, z) || !world.solid(x, y, z) ||
            liquids?.wet(x, y, z)) flames.delete(id)
        else nextTick = Math.min(nextTick, flame.start + 1000)
        continue
      }
      if (!world.loaded(x, z)) defer(x, y, z)
      if (!world.flammable(x, y, z) || liquids?.wet(x,y,z)) {
        flames.delete(id)
        continue
      }
      const age = now - flame.start
      if (!flame.spread && age >= 750) {
        flame.spread = true
        for (const [a, b, c] of steps) {
          if (world.loaded(x + a, z + c)) ignite(x + a, y + b, z + c, now)
          else defer(x + a, y + b, z + c)
        }
      }
      if (age >= 3450) {
        remove(x, y, z)
        world.edits.push([x, y, z, 0])
      }
    }
    // Check from the TNT side so crates placed beside an existing fire also light.
    for (const charge of charges) {
      if (charge.due !== Infinity) continue
      const [x, y, z] = charge.p
      if (!world.loaded(x,z)) continue
      if (liquids?.hot(x,y,z) || steps.some(([a,b,c]) => flames.get(key(x+a,y+b,z+c))?.surface === null)) {
        charge.due = now + 1200
        sound('fuse')
      }
    }
  }
  return { flames, ignite, update, blast, remove, columnReady, reset }
}
