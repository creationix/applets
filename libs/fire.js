// Fire advances one face at a time. The same six neighbors can light a fuse.
const steps = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]]
const key = (x, y, z) => x + ',' + y + ',' + z
export const fireLimit = 192

export function makeFire (world, charges, sound) {
  const flames = new Map()
  let nextTick = 0

  function ignite (x, y, z, now) {
    if (!world.flammable?.(x, y, z) || flames.size >= fireLimit) return false
    const id = key(x, y, z)
    if (flames.has(id)) return false
    flames.set(id, { p: [x, y, z], start: now, spread: false })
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
    if (!flames.size || now < nextTick) return
    nextTick = now + 150
    for (const [id, flame] of flames) {
      const [x, y, z] = flame.p
      if (!world.flammable(x, y, z)) {
        flames.delete(id)
        continue
      }
      const age = now - flame.start
      if (!flame.spread && age >= 750) {
        flame.spread = true
        for (const [a, b, c] of steps) ignite(x + a, y + b, z + c, now)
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
      for (const [a, b, c] of steps) {
        if (!flames.has(key(x + a, y + b, z + c))) continue
        charge.due = now + 1200
        sound('fuse')
        break
      }
    }
  }
  return { flames, ignite, update, blast, remove }
}
