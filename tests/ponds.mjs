import assert from 'node:assert/strict'
import { createWorld } from '../libs/world.js'
import { makeBlast } from '../libs/blast.js'
import { makePlayer } from '../libs/player.js'

function first (seed) {
  const next = createWorld(seed, () => null)
  return next([21.5,9,21.5],false,false,[],true)
}
const c = first('craft')
assert.deepEqual(c.pond, first('craft').pond)
assert.ok(c.pond.length > 80)
const world = {
  solid: (x,y,z) => y < 0 || !!(c.occupancy[(x&15)+16*(z&15)] & (1<<y)),
  loaded: (x,z) => (x>>4) === c.x && (z>>4) === c.z,
  edits: [], rebuild () {}
}
const game = makeBlast(world)
const flow = game.liquids
game.columnReady(c.x,c.z,0,c.pond)
for (let y=5; y<=8; y++) assert.ok(flow.source(21,y,21))
assert.ok(world.solid(21,4,21))
assert.equal(flow.underwater([21.5,8.91,21.5]),false)
assert.equal(flow.underwater([21.5,8.89,21.5]),true)
const player = makePlayer(world.solid,21.5,5,21.5)
const stats = game.mobs.stats
const tick = t => game.update(t,null,player.feet,player.eye)
game.update(0,{ origin:player.eye, direction:[0,-1,0] }, player.feet, player.eye)
assert.deepEqual(game.target,[21,4,21])
tick(9999)
assert.equal(stats.hearts,5)
tick(10000)
assert.equal(stats.hearts,4)
for(let i=1;i<=55;i++) {
  player.move(1/60,0,0,true,null,1.62,false,stats.current,stats.swimming)
  tick(10000+i*1000/60)
}
assert.ok(player.eye[1] > 8.9)
assert.equal(stats.air,1)
for(let i=0;i<150;i++) {
  player.move(1/60,.06,0,true,null,1.62,false,stats.current,stats.swimming)
  tick(11000+i*1000/60)
}
assert.ok(player.feet[0]>26 && player.feet[1]>=9)
flow.remove(21,8,21)
flow.columnGone(c.x,c.z)
assert.equal(flow.cells.size,0)
game.columnReady(c.x,c.z,15000,c.pond)
assert.ok(!flow.source(21,8,21))
assert.ok(flow.source(21,7,21))
player.eye.set([21.5,6.62,21.5])
player.feet.splice(0,3,21.5,5,21.5)
for (let t=16000;t<35000;t+=500) tick(t)
assert.ok(stats.respawn)
console.log('Pond depth, head immersion, drowning, swimming out and streamed drainage passed')
