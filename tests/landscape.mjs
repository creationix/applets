import assert from 'node:assert/strict'
import terrain, { index } from '../libs/chunk-data.js'
import { createWorld } from '../libs/world.js'
import { blocks } from '../libs/blocks.js'
import { materials } from '../libs/materials.js'
import { makePlayer } from '../libs/player.js'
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
assert.ok(sample(-2,-2).snow > 0)
assert.deepEqual(sample(-2,1).data,woods.data)
assert.notDeepEqual(terrain('other')(-2,1),woods.data)
for (const name of ['Snow','Basalt','Sand','Fir','Crystal']) assert.ok(materials.some(m=>m.name===name))
assert.ok(!materials.some(m=>m.kind===blocks.treasure.index))

// Check the streamed terrain itself, including the seams at x=16 and z=0.
const next = createWorld('craft', () => null)
const columns = new Map()
const at = (x,z) => columns.get((x>>4)+','+(z>>4))
const world = {
  edits: [], loaded: (x,z) => !!at(x,z),
  solid: (x,y,z) => !at(x,z) || !!at(x,z).kinds[index(x,y,z)],
  kindAt: (x,y,z) => at(x,z).kinds[index(x,y,z)]-1
}
const game = makeBlast(world)
const eye = [16.5,10.62,1.5]
function stream (pos,edits=[]) {
  const c = next(pos,edits)
  if (!c) return
  columns.set([c.x,c.z].join(),c)
  game.columnReady(c.x,c.z,0,c.pond,c.lava)
  return c
}
for (let i=0;i<18;i++) stream(eye)
assert.equal(game.liquids.get(16,2,-18).type,'lava')
assert.equal(world.kindAt(29,4,-20),blocks.treasure.index)
function walk (start, target) {
  const queue = [start], seen = new Set()
  for (const [x,y,z] of queue) {
    if (x===target[0] && y===target[1] && z===target[2]) return true
    for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) for (const d of [0,-1,1]) {
      const p = [x+a,y+d,z+b]
      if (seen.has(p.join()) || p[0]<9 || p[0]>33 || p[2]<-28 || p[2]>4) continue
      if (!world.solid(p[0],p[1]-1,p[2]) || world.solid(...p) ||
        world.solid(p[0],p[1]+1,p[2]) || game.liquids.get(...p)) continue
      seen.add(p.join())
      queue.push(p)
    }
  }
  return false
}
assert.ok(walk([16,9,3],[28,3,-20]))
assert.ok(walk([28,3,-20],[16,9,3]))
assert.equal(game.liquids.get(23,-12,-2).type,'lava')
assert.equal(world.kindAt(12,-11,-12),blocks.treasure.index)
assert.ok(walk([28,3,-20],[13,-11,-12]))
assert.ok(walk([13,-11,-12],[28,3,-20]))
world.solid.step = (x,y,z)=>world.kindAt(x,y,z)===blocks.stair.index
const climber = makePlayer(world.solid,32.5,-11,-5.5)
for (let i=0;i<225;i++) climber.move(1/60,0,-1/15,false)
assert.equal(climber.feet[1],3)
const mineChest = { origin:[28.5,4.5,-19.5], direction:[1,0,0], mine:true }
game.update(0,mineChest)
game.update(3750,mineChest)
assert.equal(game.gear.equipped.size,0)
assert.equal(game.gear.count('Copper'),1)
assert.equal(game.gear.stats.gems,1)
assert.ok([...columns.values()].some(c=>c.kinds.includes(blocks.copper.index+1)))
assert.deepEqual(world.edits,[[29,4,-20,0]])
stream(eye,world.edits)
stream([500,10,500])
assert.equal(stream([29,4,-20]).kinds[index(29,4,-20)],0)
console.log('Forest, flower meadow, snow, safe cave route, lava, gear and reloaded vault passed')
