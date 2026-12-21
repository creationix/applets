import { mill, lodge, observatory, chalet } from './regional.js'
import { simplex2 } from './noise.js'

const empty = { x:Infinity, z:Infinity, type:-1 }
const distance = (s,x,z) => Math.max(Math.abs(x-s.x),Math.abs(z-s.z))
const face = (x,z) => Math.abs(x)>Math.abs(z) ? x>0 ? 1 : 3 : z>0 ? 0 : 2

// Districts only index candidates. Lots compete across district boundaries,
// even if their neighbor hasn't streamed in yet.
export function settlements (random,ridge,woodland,grand,pondsNear) {
  const village = [{x:8,z:8,y:8,type:0,turn:0,village:true}]
  const count = 7+Math.floor(random(0,0,510)*5)
  const wet = (x,z,r) => pondsNear(x-8,z-8).some(p=>distance(p,x,z)<r)
  for (let k=0;k<140 && village.length<count;k++) {
    const x = Math.floor(random(k,0,511)*60)-15
    const z = Math.floor(random(k,0,512)*54)-12
    if (Math.hypot(x-12,z-15)>32 || Math.hypot(x-11,z-20)<11 ||
        wet(x,z,12) || village.some(s=>distance(s,x,z)<14)) continue
    village.push({x,z,y:8,type:0,turn:face(11-x,16-z),village:true,
      variant:1+Math.floor(random(x,z,92)*3)})
  }
  const tracks = new Set()
  for (const s of village) {
    const x = s.x+[0,5,0,-5][s.turn], z = s.z+[5,0,-5,0][s.turn]
    const bend = random(x,z,513)*8-4
    for (let k=0;k<=48;k++) {
      const t=k/48, curve=bend*Math.sin(t*Math.PI)
      const a=Math.round(x+(11-x)*t+curve), b=Math.round(z+(17-z)*t-curve)
      for (const offset of [0,1,-1,128,-128]) tracks.add(a+b*128+offset)
    }
  }
  const lane = (x,z) => Math.abs(x)<60 && Math.abs(z)<60 && tracks.has(x+z*128)
  const shift = random(0,0,514)*1000
  const cache = new Map()
  function district (i,j) {
    const id=i+','+j
    if (cache.has(id)) return cache.get(id)
    if (cache.size>=256) cache.delete(cache.keys().next().value)
    const lots = []
    cache.set(id,lots)
    const type = grand(i,j)
    const X=8+i*64, Z=8+j*64
    if (type) {
      const x=X+Math.floor(random(i,j,515)*47)-23
      const z=Z+Math.floor(random(i,j,516)*47)-23
      lots.push({x,z,y:8,type,turn:type===3 ? 3 : 2,priority:2})
      return lots
    }
    const density = simplex2(X/165+shift,Z/165)
    const attempts = Math.floor(Math.max(0,1.6+3*density+random(i,j,517)*1.6))
    for (let k=0;k<attempts;k++) {
      const x=X-32+Math.floor(random(i,j,520+k*2)*64)
      const z=Z-32+Math.floor(random(i,j,521+k*2)*64)
      if (Math.hypot(x-12,z-15)<53 || wet(x,z,17)) continue
      const slopes = [ridge(x,z+9),ridge(x+9,z),ridge(x,z-9),ridge(x-9,z)]
      const y = Math.round(ridge(x,z))
      if (Math.max(...slopes)-Math.min(...slopes)>19 || y>46) continue
      const type = random(x,z,3)<.13 ? 1 : random(x,z,305)<.8 ? 0 : 2
      const s = {x,y,z,type,turn:slopes.indexOf(Math.min(...slopes)),
        variant:Math.floor(random(x,z,92)*4),priority:random(x,z,518)}
      if (type===0) {
        const woods = woodland(x,z)
        if (y>=19) s.build = observatory
        else if (woods>.28) s.build = lodge
        else if (woods<-.08 && random(x,z,311)<.62) s.build = mill
        if (!s.build) s.powder = random(x,z,310)<.25
      }
      lots.push(s)
    }
    return lots
  }
  function localLots (i,j) {
    const lots = district(i,j)
    if (lots.accepted) return lots.accepted
    const nearby = village.slice()
    for (let a=i-1;a<=i+1;a++) for (let b=j-1;b<=j+1;b++) nearby.push(...district(a,b))
    const accepted = lots.filter(s=>!nearby.some(t=>
      (t.village || t.priority>s.priority || (t.priority===s.priority && (t.x<s.x || t.x===s.x && t.z<s.z))) &&
      distance(t,s.x,s.z)<(t.type>=3 ? 39 : 19)))
    if (!i && !j) accepted.push(...village)
    return lots.accepted = accepted
  }
  // Compare the original mountain lots, never the results of neighboring
  // decisions. The winner is independent of chunk streaming order.
  const spacing = 224
  const reach = Math.ceil(spacing/64)
  function mountainBuild (s,cx,cz) {
    let nearest = spacing
    for (let i=cx-reach;i<=cx+reach;i++) {
      for (let j=cz-reach;j<=cz+reach;j++) {
        for (const t of localLots(i,j)) {
          if (t.build!==observatory || t.priority<s.priority) continue
          if (t.priority===s.priority && (t.x>s.x || t.x===s.x && t.z>=s.z)) continue
          nearest = Math.min(nearest,Math.hypot(t.x-s.x,t.z-s.z))
          if (nearest<64) return
        }
      }
    }
    if (nearest===spacing) return observatory
    if (random(s.x,s.z,519)<.5) return chalet
  }
  function sites (i,j) {
    const lots = localLots(i,j)
    if (lots.final) return lots.final
    const result = []
    for (const s of lots) {
      if (s.build!==observatory) result.push(s)
      else {
        const build = mountainBuild(s,i,j)
        if (build) result.push({...s,build})
      }
    }
    return lots.final = result
  }
  const chunks = new Array(64)
  function nearby (x,z) {
    const cx=x>>4, cz=z>>4, slot=(cx&7)+(cz&7)*8
    let entry=chunks[slot]
    if (!entry || entry.cx!==cx || entry.cz!==cz) {
      const lots=[]
      const i=Math.round((cx*16-1)/64), j=Math.round((cz*16-1)/64)
      for (let a=i-1;a<=i+1;a++) for (let b=j-1;b<=j+1;b++) {
        for (const s of sites(a,b)) if (distance(s,cx*16+8,cz*16+8)<45) lots.push(s)
      }
      entry=chunks[slot]={cx,cz,lots}
    }
    return entry.lots
  }
  function landmark (x,z) {
    let best=21, result=empty
    for (const s of nearby(x,z)) {
      const d=distance(s,x,z)-(s.type>=3 ? 12 : 0)
      if (d<best) { best=d; result=s }
    }
    return result
  }
  // Blend neighboring clearings together instead of switching elevation
  // abruptly at the midpoint. Keep foundations and doorways level.
  function height (x,z) {
    const spawn = Math.hypot(x-15,z-19)
    if (spawn<=14) return 8
    let total = 1, sum = ridge(x,z)
    if (spawn<28) {
      const w = ((28-spawn)/(spawn-14))**2
      sum += 8*w
      total += w
    }
    for (const s of nearby(x,z)) {
      const gap = distance(s,x,z)-(s.type>=3 ? 18 : s.build ? 8 : 6)
      if (gap<=0) return s.y
      if (gap>=13) continue
      const w = ((13-gap)/gap)**2
      total += w
      sum += s.y*w
    }
    return Math.round(sum/total)
  }
  return {sites,landmark,lane,height}
}
