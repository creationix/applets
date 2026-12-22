import { mill, lodge, observatory, chalet, plaza } from './regional.js'

// Where people live. Each kind of place is home to one kind of person,
// so a quest can ask for "a farmer" and accept any mill in the world.
export const placeKinds = {
  village:['village','in the village of'],
  tower:['watchtower','at a watchtower'],
  mill:['windmill','at a windmill'],
  peak:['mountain lookout','on a mountain'],
  lodge:['forest lodge','in a lodge in the woods'],
  cave:['deep cave','deep in a cave']
}
export const gap = (p,q) => Math.hypot(p.x-q.x,p.z-q.z)
export function hash (text) {
  let h = 2166136261
  for (let i=0;i<text.length;i++) h = Math.imul(h^text.charCodeAt(i),16777619)
  return h>>>0
}

// Local +V points out of each doorway. Stand a few steps outside it.
const doorstep = { tower:[0,5,1], mill:[0,6,1], lodge:[2,3,5] }
function fromSite (s) {
  const kind = s.build===plaza ? 'village' : s.type===1 ? 'tower' : s.build===mill ? 'mill' :
    s.build===lodge ? 'lodge' : s.build===observatory || s.build===chalet ? 'peak' : null
  if (!kind) return
  const [u,v,h] = kind==='village' ? [0,0,1] : doorstep[kind] || [0,s.build===chalet ? 6 : 7,1]
  const x = s.x+[u,v,-u,-v][s.turn], z = s.z+[v,-u,-v,u][s.turn]
  return {kind,x:s.x,y:s.y+1,z:s.z,stand:[x,s.y+h,z],key:kind+':'+s.x+','+s.z}
}

const tile = 64, district = 112
export function atlas (gen) {
  const tiles = new Map()
  const vaults = new Map()
  function vault (i,j) {
    const id = i+','+j
    if (!vaults.has(id)) {
      const cave = gen.cave?.(i*district-48,j*district-48)
      const v = cave?.vault
      vaults.set(id,v ? {kind:'cave',x:v.x,y:v.y+1,z:v.z,stand:[v.x,v.y+1,v.z],
        mouth:[cave.x,cave.z],key:'cave:'+v.x+','+v.z} : null)
    }
    return vaults.get(id)
  }
  function at (i,j) {
    const id = i+','+j
    let list = tiles.get(id)
    if (list) return list
    if (tiles.size>=4096) tiles.delete(tiles.keys().next().value)
    list = []
    for (const s of gen.sites(i,j)) {
      const place = fromSite(s)
      if (place) list.push(place)
    }
    // The starter village of older worlds has no square of its own.
    if (!gen.open && !i && !j) list.push({kind:'village',x:13,y:9,z:15,stand:[13,9,15],key:'village:13,15'})
    const left = 8+i*tile-32, back = 8+j*tile-32
    for (let a=Math.floor((left+48)/district);a<=Math.floor((left+tile+47)/district);a++) {
      for (let b=Math.floor((back+48)/district);b<=Math.floor((back+tile+47)/district);b++) {
        const v = vault(a,b)
        if (v && v.x>=left && v.x<left+tile && v.z>=back && v.z<back+tile) list.push(v)
      }
    }
    tiles.set(id,list)
    return list
  }
  const index = n => Math.round((n-8)/tile)
  function near (p,r) {
    const result = []
    for (let i=index(p[0]-r);i<=index(p[0]+r);i++) for (let j=index(p[2]-r);j<=index(p[2]+r);j++) {
      for (const place of at(i,j)) if (Math.hypot(place.x-p[0],place.z-p[2])<=r) result.push(place)
    }
    return result
  }
  // Search outward ring by ring. The world never runs out of places, so a
  // lost one only moves the answer further away.
  function nearest (p,accept,rings=18) {
    const ci = index(p[0]), cj = index(p[2])
    let best, range = Infinity
    for (let ring=0;ring<=rings && (ring-1)*tile<range;ring++) {
      for (let i=ci-ring;i<=ci+ring;i++) for (let j=cj-ring;j<=cj+ring;j++) {
        if (Math.max(Math.abs(i-ci),Math.abs(j-cj))!==ring) continue
        for (const place of at(i,j)) {
          const d = Math.hypot(place.x-p[0],place.z-p[2])
          if (d<range && accept(place)) { best = place; range = d }
        }
      }
    }
    return best
  }
  return {near,nearest}
}
