import assert from 'node:assert/strict'
import terrain, { index } from '../libs/chunk-data.js'
import { createWorld } from '../libs/world.js'
import { blocks } from '../libs/blocks.js'
import { materials } from '../libs/materials.js'
import { slotY } from '../libs/height.js'
import { makeBlast } from '../libs/blast.js'

const generate = terrain('craft')
function sample (x,z) {
  const pond = [], flowers = [], lava = []
  const data = generate(x,z,pond,flowers,lava)
  const count = block => data.reduce((n,v) => n + Number(v >> 5 === block.index+1),0)
  return { data, flowers, trees: count(blocks.oakLog), fir: count(blocks.fir), snow: count(blocks.snow) }
}
const woods = sample(-2,1)
const meadow = sample(0,3)
assert.ok(woods.fir > 0 && woods.trees > meadow.trees+20)
assert.ok(meadow.flowers.length > 50)
assert.ok(sample(-10,-10).snow > 0)
assert.deepEqual(sample(-2,1).data,woods.data)
assert.notDeepEqual(terrain('other')(-2,1),woods.data)
for (const name of ['Snow','Basalt','Sand','Fir','Crystal']) assert.ok(materials.some(m=>m.name===name))
assert.ok(!materials.some(m=>m.kind===blocks.treasure.index))

// Find the marked entrance and treasure in the actual voxel data. Walk
// only on dry ground, with room for the player and at most a one-block rise.
function explore (seed,i,j) {
  const gen = terrain(seed)
  const columns = new Map(), chests = [], lava = new Set()
  const at = (x,z) => columns.get([x>>4,z>>4].join())
  const kind = (x,y,z) => (at(x,z)?.[index(x,y,z)]>>5)-1
  let start
  for (let a=-3;a<=3;a++) for (let b=-3;b<=3;b++) {
    const cx=i*7+a, cz=j*7+b, pool=[]
    const data = gen(cx,cz,[],[],pool)
    columns.set([cx,cz].join(),data)
    const pos = s => [cx*16+(s&15),slotY(s),cz*16+((s>>4)&15)]
    for (const s of pool) lava.add(pos(s).join())
    for (let s=64*256;s<data.length;s++) {
      if (data[s]>>5!==blocks.treasure.index+1) continue
      const [x,y,z] = pos(s)
      // Fox caches are buried under solid cover.
      if (kind(x,y+1,z)<0) chests.push([x,y,z])
    }
    for (let s=8*256;s<9*256;s++) {
      const [x,,z]=pos(s)
      if (kind(x,8,z)===blocks.stair.index && kind(x,13,z)===blocks.oakPlanks.index) start=[x,9,z]
    }
  }
  assert.ok(start && lava.size && chests.length>=1 && chests.length<=3,seed)
  const queue = [start], steps = new Map([[start.join(),0]])
  for (const [x,y,z] of queue) {
    for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) for (const d of [0,-1,1]) {
      const u=x+a, v=z+b, h=y+d, key=[u,h,v].join()
      if (steps.has(key) || h>9 || !at(u,v) || kind(u,h-1,v)<0 ||
        kind(u,h,v)>=0 || kind(u,h+1,v)>=0 || lava.has(key)) continue
      steps.set(key,steps.get([x,y,z].join())+1)
      queue.push([u,h,v])
    }
  }
  for (const [x,y,z] of chests) {
    const distance = steps.get([x,y+1,z].join())
    assert.ok(distance>80,JSON.stringify({seed,start,x,y,z,distance}))
  }
  const [x,,z]=chests[0]
  for (let k=1;k<=14;k++) gen(k*7,0)
  assert.deepEqual(gen(x>>4,z>>4,[],[],[]),at(x,z))
  return chests[0]
}
const chest = explore('craft',0,0)
assert.notDeepEqual(chest,explore('honey',0,0))
explore('craft',-2,1)

const next = createWorld('craft',()=>null)
const [x,y,z] = chest
const column = next(chest,[],0)
const world = {
  edits: [], loaded: () => true,
  solid: (x,y,z) => !!column.kinds[index(x,y,z)],
  kindAt: (x,y,z) => column.kinds[index(x,y,z)]-1
}
const game = makeBlast(world)
const mine = { origin:[x+.5,y+1.8,z+.5], direction:[0,-1,0], mine:true }
game.update(0,mine)
game.update(3750,mine)
assert.equal(game.gear.count('Copper'),1)
assert.equal(game.gear.stats.gems,1)
assert.deepEqual(world.edits,[[x,y,z,0]])
next(chest,world.edits,0)
next([500,10,500],[],0)
assert.equal(next(chest,[],0).kinds[index(x,y,z)],0)
console.log('Biomes, winding caves, dry routes to loot and reloaded chest passed')
