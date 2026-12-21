import assert from 'node:assert/strict'
import terrain from '../libs/chunk-data.js'
import { index, floorY } from '../libs/height.js'
import { blocks } from '../libs/blocks.js'

const gen = terrain('craft')
const cave = gen.cave(-336,0)
const {x,y,z,turn} = cave.vault
const columns = new Map()
const pool = new Set(), springs = new Set()
function at (u,h,v) {
  const a=x+(turn?v:u), b=z+(turn?u:v)
  const id=[a>>4,b>>4].join()
  if (!columns.has(id)) {
    const lava=[], water=[]
    const data=gen(a>>4,b>>4,water,[],lava)
    for (const slot of water) springs.add(id+':'+slot)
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
assert.equal(at(8,-13,-10),blocks.crystal.index)
assert.equal(at(8,-12,-10),-1)
assert.equal(at(8,-18,-10),-1)
for(let u=-8;u<=8;u++) {
  const h = Math.min(-13,y+u+8)
  assert.equal(at(u,h+1,-5),-1)
}
at(6,-11,-10)
assert.ok(springs.has(((x+6)>>4)+','+((z-10)>>4)+':'+index(x+6,-11,z-10)))
assert.equal(at(-9,-29,4),blocks.basalt.index)
assert.equal(at(-6,-31,4),blocks.treasure.index)
assert.equal(at(-6,-30,4),-1)
assert.ok(pool.has(((x-6)>>4)+','+((z+4)>>4)+':'+index(x-6,-30,z+4)))
let points=0, high=0
for(let u=-20;u<=20;u++) for(let v=-17;v<=8;v++) {
  for(let h=-27;h<=-4;h++) if(at(u,h,v)===blocks.crystal.index) {
    if (h>-14) high++
    else points++
  }
}
assert.ok(high>10 && points>10,[points,high])
assert.equal(at(-18,-11,-18),blocks.treasure.index)
assert.equal(at(-15,-13,-18),blocks.starTile.index)
assert.equal(at(-15,-12,-18),-1)

// Reach the other opening without mining, flying, swimming or walking
// on lava. Stay underground between the two marked stairs.
const source = [cave.x-x,9,cave.z-z]
const destination = [cave.exit.x-x,9,cave.exit.z-z]
const queue=[source], seen=new Set([source.join()])
for (const [u,h,v] of queue) {
  for (const [a,b] of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]) {
    if (a+x < -384 || a+x>=-272 || b+z < -48 || b+z>=64) continue
    for (const k of [h,h-1,h+1]) {
      const tag=[a,k,b].join()
      if (seen.has(tag) || k>9 || k<floorY+1) continue
      if (k>0 && Math.min(Math.hypot(a-source[0],b-source[2]),Math.hypot(a-destination[0],b-destination[2]))>10) continue
      if (at(a,k-1,b)<0 || at(a,k,b)>=0 || at(a,k+1,b)>=0) continue
      if (pool.has(((x+a)>>4)+','+((z+b)>>4)+':'+index(x+a,k,z+b))) continue
      queue.push([a,k,b])
      seen.add(tag)
    }
  }
}
for (const point of ['0,-28,0','8,-12,-10','-15,-12,-18']) assert.ok(seen.has(point),point)
assert.ok(seen.has(destination.join()))
