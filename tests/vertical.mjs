import assert from 'node:assert/strict'
import { blocks } from '../libs/blocks.js'
import { createWorld } from '../libs/world.js'
import { index, slotY, bit, word, floorY, ceiling, surface } from '../libs/height.js'
import terrain from '../libs/chunk-data.js'

const generate = terrain('craft')
const mountain = generate(-10,-10,[],[],[])
assert.ok(mountain.subarray(48*256,64*256).some(b=>b>>5===blocks.snow.index+1))
const forest = generate(-8,-1,[],[],[])
assert.deepEqual(forest,generate(-8,-1,[],[],[]))
for (let y=20;y<=46;y++) assert.equal(forest[index(-118,y,-10)]>>5,blocks.oakLog.index+1)

const edits = new Map()
const mesh = fill => {
  const input = new Uint16Array(18**3)
  fill(input)
  return input
}
const next = createWorld('craft',mesh,edits)
const load = changes => next([5,9,5],false,false,changes,true,0)
const before = load([])
assert.equal(before.meshes.length,5)
assert.equal(before.meshes[4],null)
const top = ceiling-1
const c = load([[5,top,5,0,blocks.oakLog.index],[5,-6,5,2,'impact'],[11,-6,5,2],[5,floorY,5,3]])
const kind = (x,y)=>c.kinds[index(x,y,5)]-1
assert.equal(kind(5,-6),-1)
assert.equal(kind(5,-9),blocks.cobblestone.index)
assert.equal(kind(11,-9),blocks.stone.index)
assert.equal(kind(5,floorY),blocks.stone.index)
assert.equal(kind(5,top),blocks.oakLog.index)
assert.equal(surface(c.occupancy,index(5,0,5)),ceiling)
for(let y=floorY;y<ceiling;y++) {
  const slot = index(5,y,5)
  assert.equal(slotY(slot),y)
  assert.equal(!!(c.occupancy[word(slot)] & bit(slot)),kind(5,y)!==-1)
  assert.equal(!!(c.fuel[word(slot)] & bit(slot)),y===top || !!(before.fuel[word(slot)] & bit(slot)))
}
const reload = createWorld('craft',mesh,edits)([5,9,5],false,false,[],true,0)
assert.deepEqual(reload.kinds,c.kinds)
console.log('Giant firs, high ridges, vertical masks, crater rims and floor passed')
