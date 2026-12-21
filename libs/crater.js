import { blocks } from './blocks.js'
import { floorY, ceiling } from './height.js'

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

// Both the worker and the save journal use the same sphere and rim.
export function crater (x,y,z,r,impact,visit) {
  const reach = impact ? r+1 : r
  for (let dz=-reach;dz<=reach;dz++) {
    for (let dy=Math.max(-reach,floorY+1-y);dy<=Math.min(reach,ceiling-1-y);dy++) {
      const d = dy*dy + dz*dz
      if (d>reach*reach) continue
      const width = Math.floor(Math.sqrt(reach*reach-d))
      for (let dx=-width;dx<=width;dx++) visit(x+dx,y+dy,z+dz,d+dx*dx>r*r)
    }
  }
}
