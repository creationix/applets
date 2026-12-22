import { blocks } from './blocks.js'
import { floorY, ceiling, index, word, bit } from './height.js'

export const blastRadius = 4

const cracked = new Map([
  [blocks.grass.index,blocks.dirt.index],
  [blocks.sandstone.index,blocks.sand.index],
  ...[blocks.stone,blocks.limestone,blocks.shale,blocks.marble,blocks.granite,blocks.gabbro]
    .map(b=>[b.index,blocks.cobblestone.index]),
  [blocks.stoneBrick.index,blocks.cobblestone.index],
  [blocks.slateBrick.index,blocks.cobblestone.index],
  [blocks.basalt.index,blocks.stone.index]
])
export const soften = kind => cracked.get(kind)

export const maxFragments = 640

// Inclusive horizontal spans. The shell is outside [left,right]. When a
// row is all shell, left = right+1 so the two halves meet at the center.
export function craterRows (x,y,z,r,impact,visit,back=-Infinity,front=Infinity) {
  const reach = impact ? r+1 : r
  for (let dz=Math.max(-reach,back-z);dz<=Math.min(reach,front-z);dz++) {
    for (let dy=Math.max(-reach,floorY+1-y);dy<=Math.min(reach,ceiling-1-y);dy++) {
      const d = dy*dy + dz*dz
      if (d>reach*reach) continue
      const width = Math.floor(Math.sqrt(reach*reach-d))
      const inner = !impact ? width : d>r*r ? -1 : Math.floor(Math.sqrt(r*r-d))
      visit(x-width,x+width,y+dy,z+dz,x-Math.max(0,inner),x+inner)
    }
  }
}

export function crater (x,y,z,r,impact,visit) {
  craterRows(x,y,z,r,impact,(lo,hi,b,c,left,right)=>{
    for (let a=lo;a<=hi;a++) visit(a,b,c,a<left || a>right)
  })
}

// Clear the support under the jumper on confirmation, before the
// replacement mesh arrives. Only the local nine columns need this.
export function openFloor (column,[x,y,z,r]) {
  if (!column || Math.abs(column.x-(x>>4))>1 || Math.abs(column.z-(z>>4))>1) return
  const start=column.x*16, back=column.z*16
  craterRows(x,y,z,r,false,(lo,hi,b,c)=>{
    lo=Math.max(lo,start)
    hi=Math.min(hi,start+15)
    if (lo>hi) return
    const first=index(lo,b,c)
    const base=word(first)
    const mask=~bit(first)
    column.kinds.fill(0,first,first+hi-lo+1)
    for (let i=base;i<=base+hi-lo;i++) column.occupancy[i]&=mask
  },back,back+15)
}

// A saved impact is applied only when its column is generated. This never
// causes live effects, item drops or the creation of neighboring columns.
export function restoreImpact (data,cx,cz,[x,y,z,r,kind]) {
  const start=cx*16
  craterRows(x,y,z,r,kind==='impact',(lo,hi,b,c,left,right)=>{
    lo=Math.max(start,lo)
    hi=Math.min(start+15,hi)
    if (lo>hi) return
    const base=index(start,b,c)-start
    const end=Math.min(hi,right)
    if (Math.max(lo,left)<=end) data.fill(0,base+Math.max(lo,left),base+end+1)
    for (let a=lo;a<=hi;a++) {
      if (a>=left && a<=right) { a=right; continue }
      const kind=soften((data[base+a]>>5)-1)
      if (kind!==undefined) data[base+a]=((kind+1)<<5)|24
    }
  },cz*16,cz*16+15)
}
