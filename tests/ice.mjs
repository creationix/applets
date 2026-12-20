import assert from 'node:assert/strict'
import { makeFire } from '../libs/fire.js'
import { makeLiquids } from '../libs/liquids.js'
import { blocks } from '../libs/blocks.js'

function run (height,feet) {
  const grid = new Map()
  const world = {
    loaded:()=>true,
    solid:(x,y,z)=>y<height || grid.has([x,y,z].join()),
    kindAt:(x,y,z)=>grid.get([x,y,z].join()),
    place:(x,y,z,k)=>grid.set([x,y,z].join(),k),
    melt:(x,y,z)=>grid.delete([x,y,z].join())
  }
  const liquids=makeLiquids(world)
  const fire=makeFire(world,[],()=>{},liquids)
  world.place(0,height,0,blocks.snow.index)
  assert.ok(fire.ignite(0,height,0,0,[0,height+1,0]))
  for(let t=0;t<3500;t+=100) liquids.update(t,fire,feet,feet && [feet[0],feet[1]+1.6,feet[2]])
  assert.ok(liquids.source(0,height,0))
  assert.ok(liquids.cells.size>5)
  assert.equal(fire.flames.size,0)
  return {grid,fire,liquids}
}
assert.equal(run(10).grid.size,0)
const {grid,fire,liquids}=run(25)
assert.ok(grid.size>0)
const [id,kind]=grid.entries().next().value
const [x,y,z]=id.split(',').map(Number)
assert.equal(kind,blocks.ice.index)
assert.ok(!run(25,[x+.5,y,z+.5]).grid.has(id))
assert.ok(fire.ignite(x,y,z,4000))
assert.ok(liquids.source(x,y,z))
console.log('Snow melts, shallow cold streams freeze, players remain clear and ice melts')
