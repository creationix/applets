import { simplex2 } from './noise.js'
import { floorY, index } from './height.js'

// Each region has its own succession of rocks, from the roof down.
// Evaluate the folds once per column, in continuous world coordinates.
export function geology (tile,dx,dz) {
  const basin = [tile.sandstone,tile.shale,tile.limestone,tile.shale]
  const shelf = [tile.limestone,tile.shale,tile.marble,tile.granite]
  const volcanic = [tile.granite,tile.basalt,tile.gabbro,tile.basalt]
  return (data,x,z) => {
    const X=x+dx, Z=z+dz
    const fold = simplex2(X/54,Z/54)
    const region = simplex2(X/188,Z/188)+.14*fold
    const beds = region<-.22 ? basin : region>.22 ? volcanic : shelf
    const dip = Math.round(3*fold + 1.5*simplex2(X/19,Z/19))
    const seam = Math.round(2*simplex2(X/35+42,Z/35))
    for (let y=-1;y>floorY;y--) {
      const d = dip-y
      data[index(x,y,z)] = y>=-3 || d<5 ? tile.stone :
        beds[d<12+seam ? 0 : d<17 ? 1 : d<26-seam ? 2 : 3]
    }
    data[index(x,floorY,z)] = tile.stone
  }
}
