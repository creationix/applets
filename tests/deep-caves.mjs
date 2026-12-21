import assert from 'node:assert/strict'
import terrain from '../libs/chunk-data.js'
import { index, floorY } from '../libs/height.js'
import { blocks } from '../libs/blocks.js'

const gen = terrain('craft')
const cave = gen.cave(-336,0)
const {x,y,z,turn} = cave.vault
const columns = new Map()
const pool = new Set()
function at (u,h,v) {
  const a=x+(turn?v:u), b=z+(turn?u:v)
  const id=[a>>4,b>>4].join()
  if (!columns.has(id)) {
    const lava=[]
    const data=gen(a>>4,b>>4,[],[],lava)
    columns.set(id,data)
    for (const slot of lava) pool.add(id+':'+slot)
  }
  return (columns.get(id)[index(a,h,b)]>>5)-1
}
assert.equal(at(0,floorY,0),blocks.stone.index)
for (let h=y+1;h<=-7;h++) assert.equal(at(0,h,0),-1)
let span = 0
for(let u=-26;u<=26;u++) if(at(u,-12,0)===-1) span++
assert.ok(span>=30,span)
assert.deepEqual(terrain('craft').cave(-336,0).vault,cave.vault)
console.log('Deep vault and open span passed',x,y,z,span)
const fault = u => Math.round(13+2*Math.sin(u/5+cave.vault.phase))
assert.ok(at(0,-20,fault(0))>=0)
assert.equal(at(0,-25,fault(0)),-1)
assert.equal(at(5,-23,fault(5)),-1)
assert.ok(at(5,floorY+1,fault(5))>=0)
