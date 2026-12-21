import { deepCave, carveDeep, escapeRoute } from './deep-caves.js'
import { floorY } from './height.js'
import { stairRotation } from './orientation.js'
// A district fits exactly seven chunks per side. Build its branching paths
// once, then sample the same floor and roof from either side of a chunk seam.
const size = 112
const rock = 0, stair = 1, crystal = 2, copper = 3, lavaPit = 4, chest = 5
const directions = [[1,0],[-1,0],[0,1],[0,-1]]

export function cavePlanner (random, suitable) {
  const cache = new Map()
  return (left,back) => {
    const i = Math.floor((left+48)/size), j = Math.floor((back+48)/size)
    const key = i+','+j
    if (!cache.has(key)) {
      let salt = 4000
      cache.set(key,plan(i*size-48,j*size-48,()=>random(i,j,salt++),suitable))
      if (cache.size>12) cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
  }
}

function plan (left,back,rand,suitable) {
  const pick = list => list[Math.floor(rand()*list.length)]
  const nodes = Array.from({length:49},(_,id) => ({
    i:id%7, j:Math.floor(id/7), children:0,
    x:left+11+15*(id%7)+pick([-1,0,1]),
    z:back+11+15*Math.floor(id/7)+pick([-1,0,1])
  }))
  function neighbors ({i,j}) {
    return directions.map(([a,b]) => i+a<0 || i+a>=7 ? null : nodes[(j+b)*7+i+a])
      .filter(n => n && n.depth===undefined)
  }
  // Try each mouth in random order. Reserve a straight descent until
  // there's enough rock overhead to pass safely beneath ponds and houses.
  const candidates = nodes.slice()
  let start, first
  while (candidates.length && !first) {
    start = candidates.splice(Math.floor(rand()*candidates.length),1)[0]
    if (!suitable(start.x,start.z)) continue
    first = pick(neighbors(start).filter(n => suitable(
      start.x+8*(n.i-start.i),start.z+8*(n.j-start.j))))
  }
  if (!first) return null
  const dx = first.i-start.i, dz = first.j-start.j
  if (dx) first.z = start.z
  else first.x = start.x
  start.depth = 0
  start.y = 8
  const paths = [start]
  function extend (parent,node) {
    node.parent = parent
    parent.children++
    node.depth = parent.depth+1
    node.y = parent===start ? -5 : Math.max(floorY+3,Math.min(-6,parent.y+pick([-6,-5,-4,-2,1,3])))
    paths.push(node)
  }
  extend(start,first)
  // Grow a winding trunk, backing out of boxed-in corners. Then grow
  // shorter spurs from random junctions, including other spurs.
  let tip = first
  const length = 13+Math.floor(rand()*9)
  while (tip.depth<length) {
    const next = pick(neighbors(tip))
    if (!next) {
      tip = tip.parent
      if (tip===start) break
    } else {
      extend(tip,next)
      tip = next
    }
  }
  const target = 32+Math.floor(rand()*12)
  while (paths.length<target) {
    let fork = pick(paths.filter(n => n!==start && neighbors(n).length))
    for (let k=1+Math.floor(rand()*4); fork && k>0; k--) {
      const next = pick(neighbors(fork))
      if (next) extend(fork,next)
      fork = next
    }
  }
  const ends = paths.filter(n => !n.children && n.depth>=8)
  const rewards = 1+Math.floor(rand()*3)
  for (let k=0; k<rewards && ends.length; k++) {
    ends.splice(Math.floor(rand()*ends.length),1)[0].chest = true
  }

  const floor = new Int8Array(size*size)
  const uphill = new Uint8Array(size*size)
  const clearance = new Uint8Array(size*size)
  const kind = new Uint8Array(size*size)
  // Nearest centerline wins where curved tunnel cross sections overlap.
  const distance = new Float32Array(size*size).fill(Infinity)
  const slot = (x,z) => x-left+(z-back)*size
  function stamp (x,y,z,r,h,steps) {
    for (let a=-Math.floor(r);a<=r;a++) for (let b=-Math.floor(r);b<=r;b++) {
      const d = a*a+b*b
      if (d>r*r) continue
      const s = slot(x+a,z+b)
      if (d>=distance[s]) continue
      distance[s] = d
      floor[s] = y
      clearance[s] = Math.max(3,h-Math.floor(d*2/(r*r)))
      kind[s] = steps ? stair : rock
      uphill[s] = steps
    }
  }
  for (const n of paths.slice(1)) {
    const p = n.parent, ramp = p===start
    const a = n.x-p.x, b = n.z-p.z
    const count = Math.max(Math.abs(a),Math.abs(b))
    const rise = Math.sign(n.y-p.y)
    const rotation = stairRotation(a*rise,b*rise)
    const bend = ramp ? 0 : rand()*6-3
    const width = ramp ? 1.5 : 1.2+rand()
    let lastX = p.x, lastZ = p.z
    for (let k=0;k<=count;k++) {
      const t = k/count, offset = bend*Math.sin(Math.PI*t)
      const x = Math.round(p.x+a*t-b/count*offset)
      const z = Math.round(p.z+b*t+a/count*offset)
      const y = Math.round(p.y+(n.y-p.y)*t)
      const dab = (u,v) => stamp(u,y,v,width,4,ramp || (p.y!==n.y && y!==p.y && y!==n.y) ? rotation : 0)
      // Bridge diagonal samples so the dry path always shares a face.
      if (x!==lastX && z!==lastZ) {
        if (Math.abs(a)>Math.abs(b)) dab(x,lastZ)
        else dab(lastX,z)
      }
      dab(x,z)
      lastX=x
      lastZ=z
    }
  }
  const chambers = paths.filter(n => n.depth>1 && (n.chest || rand()<.33))
  const hot = pick(chambers)
  for (const n of chambers) {
    const radius = 4+rand()*2
    const pool = n===hot || rand()<.23
    const seam = rand()<.5 ? crystal : copper
    for (let a=-6;a<=6;a++) for (let b=-6;b<=6;b++) {
      const d = Math.hypot(a,b)
      const s = slot(n.x+a,n.z+b)
      if (d>radius+rand()-.5) continue
      if (distance[s]>1) {
        floor[s] = n.y
        kind[s] = pool && d<radius-1 ? lavaPit : rand()<.09 ? seam : rock
      }
      clearance[s] = Math.min(-floor[s],Math.floor(4+radius-d+rand()))
    }
    if (n.chest) kind[slot(n.x,n.z)] = chest
  }
  const vault = deepCave(paths,left,back,rand)
  const exit = vault && escapeRoute(vault,left,back,start,suitable,slot,clearance,floor)
  return {vault,exit,x:start.x,z:start.z,dx,dz,slot,floor,clearance,kind,uphill}
}

export function carve (x,z,cave,put,tile,lava,water) {
  if (!cave) return
  const u = (x-cave.x)*cave.dz-(z-cave.z)*cave.dx
  if (Math.abs(u)<=2 && (x-cave.x)*cave.dx+(z-cave.z)*cave.dz===0) {
    if (Math.abs(u)===2) for (let y=9;y<=12;y++) put(x,y,z,y===10 ? tile.crystal : tile.oakLog)
    put(x,13,z,tile.oakPlanks)
  }
  const s = cave.slot(x,z), h = cave.clearance[s]
  if (cave.vault) carveDeep(x,z,cave.vault,put,tile,h ? cave.floor[s] : null,water,lava)
  if (h) tunnel(x,z,cave,s,h,put,tile,lava)
  if (!cave.exit) return
  const e=cave.exit
  const k=(x-e.x)*e.dx+(z-e.z)*e.dz
  const side=Math.abs((x-e.x)*e.dz-(z-e.z)*e.dx)
  if (k===0 && side<=2) {
    if (side===2) for (let y=9;y<=12;y++) put(x,y,z,y===11 ? tile.aquaLamp : tile.mossBrick)
    put(x,13,z,tile.slateBrick)
  }
  if (side>1 || k<0 || k>e.length) return
  const y=e.height(k)
  const step=k<e.length && e.height(k+1)<y
  put(x,y,z,step ? (tile.stair & ~31) | stairRotation(-e.dx,-e.dz) : tile.limestone)
  for (let j=1;j<=4;j++) put(x,y+j,z,0)
}

function tunnel (x,z,cave,s,h,put,tile,lava) {
  const y = cave.floor[s], kind = cave.kind[s]
  for (let k=1;k<=h;k++) put(x,y+k,z,0)
  if (kind!==rock) put(x,y,z,kind===stair ? (tile.stair & ~31) | cave.uphill[s] : kind===crystal ? tile.crystal : kind===copper ? tile.copper : tile.basalt)
  if (kind===lavaPit && lava) {
    // Recess lava beneath the dry path through the chamber.
    put(x,y,z,0)
    put(x,y-1,z,0)
    lava(x,y-1,z)
  }
  if (kind===chest) put(x,y+1,z,tile.treasure)
}
