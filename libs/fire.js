import { craterRows } from './crater.js'
import { editable, index, bit, word } from './height.js'
import { blocks } from './blocks.js'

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
    if (liquids && world.melt && editable(y) && world.loaded(x,z)) {
      const kind = world.kindAt(x,y,z)
      if (kind === blocks.snow.index || kind === blocks.ice.index) {
        world.melt(x,y,z)
        liquids.pour(x,y,z,'water')
        return true
      }
    }
    // A surface flame cannot spread to other blocks.
    const surface = world.flammable?.(x, y, z) ? null : face
    if (surface === undefined || flames.size >= fireLimit) return false
    const id = key(x, y, z)
    if (flames.has(id) || liquids?.wet(x,y,z)) return false
    flames.set(id, { p: [x, y, z], start: now, spread: false, surface })
    return true
  }

  // Match the visible flame on the selected face. A burning wood block
  // can be touched from any side, even though collision keeps bodies out.
  function touches (p,r,height,now) {
    for (const {p:base,surface,start} of flames.values()) {
      if (Math.abs(base[0]+.5-p[0])>r+1.1 || Math.abs(base[2]+.5-p[2])>r+1.1) continue
      let x=base[0]+.5, y=base[1]+.5, z=base[2]+.5, half=.55
      if (surface) {
        half=.26*Math.min(1,1-(now-start)/1000)
        if (half<=0) continue
        const offset=.5+half*.98
        x+=(surface[0]-base[0])*offset
        y+=(surface[1]-base[1])*offset
        z+=(surface[2]-base[2])*offset
      }
      if (Math.abs(x-p[0])<r+half && Math.abs(z-p[2])<r+half &&
          y+half>p[1] && y-half<p[1]+height) return true
    }
    return false
  }
  function remove (x, y, z) {
    flames.delete(key(x, y, z))
    world.clearFuel?.(x, y, z)
  }

  function blast ([x, y, z], radius, now) {
    if (!world.flammable) return
    for (const [id,{p}] of flames) {
      const dx=p[0]-x, dy=p[1]-y, dz=p[2]-z
      if (dx*dx+dy*dy+dz*dz<=radius*radius) flames.delete(id)
    }
    // A row shares a Y bit and contiguous fuel words up to the next column.
    // Only wood, snow and ice on the shell need the full ignition checks.
    const columns=world.columns
    const snow=blocks.snow.index+1, ice=blocks.ice.index+1
    craterRows(x,y,z,radius,true,(lo,hi,b,c,left,right)=>{
      if (!columns) {
        for (let a=lo;a<=hi;a++) {
          if (a<left || a>right) ignite(a,b,c,now)
          else world.clearFuel?.(a,b,c)
        }
        return
      }
      const first=index(0,b,c), mask=bit(first)
      while (lo<=hi) {
        const end=Math.min(lo|15,hi)
        const col=columns.get((lo>>4)+','+(c>>4))
        if (col) {
          const start=lo&~15
          const base=word(first)-start
          const {fuel,kinds}=col
          for (let a=lo;a<=end;a++) {
            if (a>=left && a<=right) fuel[base+a]&=~mask
            else {
              const k=kinds[first+a-start]
              if ((fuel[base+a]&mask) || k===snow || k===ice) ignite(a,b,c,now)
            }
          }
        }
        lo=end+1
      }
    })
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
  return { flames, touches, ignite, update, blast, remove, columnReady, reset }
}
