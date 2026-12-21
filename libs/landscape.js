import { simplex2 } from './noise.js'

const clamp = t => Math.max(0, Math.min(1,t))
const smooth = t => clamp(t)**2 * (3-2*clamp(t))

export function landscape (random, dx, dz) {
  // Large-scale masks are sampled in world space. Smaller noise breaks up
  // their edges without changing the forest or mountain at chunk seams.
  function ridge (x,z) {
    const X = x+dx, Z = z+dz
    const rolling = 9 + 5*simplex2(X/57,Z/57) + 2*simplex2(X/21,Z/21)
    // Blend out of the original village terrain into broader regions.
    const blend = smooth((Math.hypot(x-12,z-15)-48)/72)
    const ranges = (1-blend)*simplex2(X/106+8,Z/106) + blend*simplex2(X/330+8,Z/330)
    const foothills = smooth((Math.hypot(x-12,z-15)-22)/17)
    const massif = Math.max(smooth((ranges-.12)/.52), smooth(1-Math.hypot(x+31,z+18)/24))
    const spine = 1-Math.abs(simplex2(X/32,Z/32))
    const rib = 1-Math.abs(simplex2(X/15+7,Z/15))
    const peak = 19 + 10*spine + 2*simplex2(X/12,Z/12) +
      blend*(14*spine*spine + 9*rib + 3*simplex2(X/7,Z/7))
    return Math.max(4, Math.min(53, rolling + (peak-rolling)*massif*foothills))
  }

  function woodland (x,z) {
    const blend = smooth((Math.hypot(x-12,z-15)-48)/72)
    const moisture = (1-blend)*simplex2((x+dx)/72,(z+dz)/72+27) +
      blend*simplex2((x+dx)/240,(z+dz)/240+27)
    const grove = 1-Math.hypot(x+24,z-22)/16
    const meadow = 1-Math.hypot(x-9,z-48)/19
    return Math.min(Math.max(moisture,grove),.8-meadow*1.55)
  }

  function flower (x,z) {
    const garden = Math.hypot(x-4,z-19) < 4.6 || Math.hypot(x-21,z-10) < 4.5
    const patch = simplex2((x+dx)/12,(z+dz)/12)
    const density = garden ? .49 : woodland(x,z) < -.19 ? .36 + .28*patch : .015
    if (random(x,z,201) >= density) return -1
    return Math.floor(random(x,z,202)*4 + patch*2 + 4) % 5
  }

  // One mine per district. The entrance and the pond occupy opposite
  // ends of the district. Keep the first stairway on the village lane.
  function cavesNear (left,back) {
    const caves = []
    const cx = Math.round(left/64), cz = Math.round(back/64)
    for (let i=cx-1; i<=cx+1; i++) for (let j=cz-1; j<=cz+1; j++) {
      const start = !i && !j
      const side = random(i,j,1)<.5 ? 1 : -1
      const dir = start ? -1 : random(i,j,2)<.5 ? -1 : 1
      const x = start ? 16 : 8 + i*64 + side*24
      const z = start ? 2 : 8 + j*64 - dir*5
      if (x < left-28 || x > left+43 || z < back-34 || z > back+49) continue
      caves.push({ x,z,dir,branch:start ? 1 : -side, phase:random(i,j,203)*6.28 })
    }
    return caves
  }

  function bank (h,x,z,caves) {
    for (const cave of caves) {
      const u = x-cave.x, v = (z-cave.z)*cave.dir
      const d = Math.hypot(u,v)
      if (d < 9) h = Math.round(8 + (h-8)*smooth((d-4)/5))
      // Leave a stone ceiling above the tunnels, including in low valleys.
      const distance = Math.hypot(u-Math.max(0,Math.min(13,u*cave.branch))*cave.branch, v-20)
      if (distance < 12) h = Math.max(h, Math.round(8-4*smooth((distance-8)/4)))
      if (Math.abs(u) < 5 && v >= 0 && v <= 16) h = Math.max(h,8)
    }
    return h
  }

  // The descending gallery doubles back from the vault. Its dry shelf
  // crosses the lower chamber along the north edge of the lava.
  function depths (x,z,u,v,phase,put,tile,lava) {
    if (u>=15 && u<=17 && v>=8 && v<=22) {
      const y = v-20
      for (let j=1;j<=4;j++) put(x,y+j,z,0)
      put(x,y,z,u===17 && v%4===0 ? tile.crystal : tile.stair)
      return
    }
    const noise = simplex2((x+dx)/5,(z+dz)/5)
    const chamber = Math.max(9-Math.hypot((u-7)*.8,v-7),
      5-Math.hypot(u+4,v-14), 2-Math.abs(v-11+3*Math.sin(u*.35+phase)))
    if (chamber+noise<0 || u>17) return
    const pool = lava && Math.hypot(u-7,v-4)<3+noise*.6
    const roof = -9+Math.floor(Math.max(0,chamber)*.62)
    for (let y=-11;y<=roof;y++) put(x,y,z,0)
    put(x,-12,z,pool ? 0 : noise>.62 ? tile.crystal : noise<-.56 ? tile.copper : tile.basalt)
    if (pool) lava(x,-12,z)
    if (noise<-.48 && roof>=-7) {
      put(x,roof,z,tile.basalt)
      put(x,roof-1,z,tile.crystal)
    }
    if (u===-4 && v===14) put(x,-11,z,tile.treasure)
  }

  function carve (x,z,caves,put,tile,lava) {
    for (const { x:cx,z:cz,dir,branch,phase } of caves) {
      const u = (x-cx)*branch, v = (z-cz)*dir
      if (v < 0 || v > 30 || u < -9 || u > 20) continue
      depths(x,z,u,v,phase,put,tile,lava)
      const a = Math.abs(u)
      if (!v && a <= 2) {
        if (a === 2) {
          for (let y=9; y<=12; y++) put(x,y,z,y===10 ? tile.crystal : tile.oakLog)
        }
        put(x,13,z,tile.oakPlanks)
      }
      // Bend left first to get below the cottage before crossing its footprint.
      const bend = v < 4 ? 0 : v < 10 ? -1 : Math.round(1.6*Math.sin((v-11)*.31))
      if (v <= 16 && Math.abs(u-bend) <= 1) {
        const floor = Math.max(2,8-Math.floor(v/2))
        put(x,floor,z,tile.cobblestone)
        for (let y=floor+1; y<=floor+4; y++) put(x,y,z,0)
        if (v===9 && u===bend+1) put(x,floor,z,tile.crystal)
      }
      if (v < 11) continue
      const noise = simplex2((x+dx)/6,(z+dz)/6)
      const hall = Math.hypot(u*.89,v-20)
      const vault = Math.hypot(u-13,v-22)
      const link = u >= 4 && u <= 13 && Math.abs(v-21-Math.round(Math.sin(u+phase))) <= 1
      const size = Math.max(7.1-hall,5.2-vault) + noise
      if (!link && size < 0) continue
      const roof = 5 + Math.min(2,Math.floor(Math.max(0,size)*.68))
      const pool = lava && Math.hypot(u*.82,v-20) < 3.5 + noise*.65
      for (let y=3; y<=roof; y++) put(x,y,z,0)
      if (u>=15 && u<=17 && v<=22) continue
      put(x,2,z,pool ? 0 : link && u>=7 && u<=10 ? tile.copper : tile.basalt)
      if (!pool && ((link && u%4===0 && v===21) || (hall < 6 && hall > 4.7 && noise > .45))) {
        put(x,2,z,tile.crystal)
      }
      if (size > 1 && noise > .4) {
        put(x,roof+1,z,tile.basalt)
        if (roof >= 6 && noise > .58) put(x,roof,z,noise > .73 ? tile.crystal : tile.basalt)
      }
      if (pool) {
        put(x,1,z,tile.basalt)
        lava(x,2,z)
      } else if (u === 13 && v === 22) {
        put(x,3,z,tile.cobblestone)
        put(x,4,z,tile.treasure)
      } else if (size > 2 && (u === 11 || u === 15) && v === 23) {
        for (let y=3; y<=roof; y++) put(x,y,z,tile.cobblestone)
      }
    }
  }
  return { ridge, woodland, flower, cavesNear, bank, carve }
}
