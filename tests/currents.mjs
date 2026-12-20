import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { makePlayer } from '../libs/player.js'
import { blocks } from '../libs/blocks.js'
import { maxHearts } from '../libs/mobs.js'

const floor = (x,y) => y <= 8
const world = { loaded: () => true, solid: floor, edits: [], rebuild () {} }
const game = makeBlast(world)
const flow = game.liquids
const stats = game.mobs.stats
const feet = [0.5,9,.5], eye = [.5,10.62,.5]
const tick = t => game.update(t, null, feet, eye)
flow.pour(0,9,0,'lava')
tick(0)
assert.ok(stats.burning > 0)
feet[0] = eye[0] = 10.5
tick(800)
assert.equal(stats.hearts, maxHearts-1)
flow.pour(10,9,0,'water')
tick(850)
assert.equal(stats.burning, 0)
tick(3000)
assert.equal(stats.hearts, maxHearts-1)
game.rebuild()
assert.equal(stats.burning, 0)
for (const type of ['water', 'lava']) {
  game.rebuild()
  flow.pour(0,9,0,type)
  for (let i = 0; i < 10; i++) game.update(i*400,null)
  flow.contact(stats,[.5,9,.5],.28,1.8,4000)
  assert.deepEqual(stats.current,[0,0,0])
  flow.contact(stats,[1.5,9,.5],.28,1.8,4000)
  assert.ok(stats.current[0] > 0)
  assert.equal(stats.current[2],0)
  const player = makePlayer((x,y) => x >= 2 || floor(x,y),1.5,9,.5)
  for (let j = 0; j < 15; j++) player.move(.1,0,0,false,null,1.62,false,stats.current)
  assert.ok(Math.abs(player.feet[0]-1.72)<.00001)
  flow.contact(stats,[1.5,9.95,.5],.28,1.8,4100)
  assert.deepEqual(stats.current,[0,0,0])
}
game.rebuild()
flow.pour(0,14,0,'water')
for (let i = 0; i < 12; i++) game.update(i*100,null)
flow.contact(stats,[.5,10,.5],.28,1.8,1300)
assert.ok(stats.current[1] < 0)

game.rebuild()
const kinds = new Uint8Array(8192)
kinds.fill(blocks.grass.index+1,8*256,9*256)
world.columns = new Map([['0,1',{ kinds, occupancy:new Uint32Array(256).fill(511) }]])
tick(0)
const pig = game.mobs.animals.find(m=>m.type==='pig')
assert.ok(pig)
flow.pour(11,9,16,'lava')
tick(10)
assert.ok(pig.burning > 10)
flow.reset()
tick(710)
assert.equal(pig.hp,1)
flow.pour(Math.floor(pig.p[0]),9,Math.floor(pig.p[2]),'water')
tick(720)
assert.equal(pig.burning,0)
tick(2500)
assert.equal(pig.hp,1)
console.log('Burning, extinguishing, current direction, collision and waterfalls passed')

game.rebuild()
feet[0] = eye[0] = .5
tick(0)
game.apply('fire',[0,8,0],[0,9,0])
tick(10)
assert.ok(stats.burning>10)
feet[0] = eye[0] = 2.5
tick(710)
assert.equal(stats.hearts,4)
flow.pour(2,9,0,'water')
tick(750)
assert.equal(stats.burning,0)

game.rebuild()
tick(0)
game.apply('fire',[11,8,16],[11,9,16])
tick(10)
const animal = game.mobs.animals.find(m=>m.type==='pig')
assert.ok(animal.burning>10)
tick(720)
assert.equal(animal.hp,1)
flow.pour(Math.floor(animal.p[0]),9,Math.floor(animal.p[2]),'water')
tick(740)
assert.equal(animal.burning,0)

game.rebuild()
world.flammable=(x,y,z)=>x===0 && y===8 && z===0
game.apply('fire',[0,8,0],[0,9,0])
tick(10)
assert.equal(stats.burning,0)
feet[0]=eye[0]=.5
tick(20)
assert.ok(stats.burning>20)
console.log('Wood and placed fire ignite players and mobs, water extinguishes both')
