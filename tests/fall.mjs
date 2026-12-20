import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { makePlayer, makeDive } from '../libs/player.js'

function fall (height, dt, mode) {
  const world = { solid: (x,y,z) => y <= 8, loaded: () => true, edits: [] }
  const player = makePlayer(world.solid, .5, 9+height, .5)
  const game = makeBlast(world)
  if (mode === 'water') game.liquids.pour(0,9,0,'water')
  for (let t=0; t<6; t+=dt) {
    const hit = player.move(dt,0,0,mode === 'jump',mode === 'fly' ? -dt*20 : null)
    if (hit) game.update(1000*t,null,player.feet,player.eye,hit)
  }
  assert.equal(player.feet[1],9)
  return [game.mobs.stats.hearts,world.edits]
}
const dive = makeDive()
dive(10,1)
assert.equal(dive(13,0),false)
dive(13,1)
assert.equal(dive(20,0),true)
assert.equal(dive(20,0),false)
const high = makePlayer((x,y) => y<9,0,89,0)
let impact
for (let i=0; i<40 && !impact; i++) impact = high.move(.1,0,0,false)
assert.ok(impact.speed > 70)
for (const dt of [1/90,1/30,.1]) {
  assert.deepEqual(fall(0,dt,'jump'),[5,[]])
  assert.deepEqual(fall(3,dt),[5,[]])
  assert.deepEqual(fall(4,dt),[4,[]])
  assert.deepEqual(fall(6,dt),[4,[[0,8,0,1]]])
  assert.deepEqual(fall(10,dt),[3,[[0,8,0,2]]])
  assert.deepEqual(fall(80,dt),[2,[[0,8,0,3]]])
  for (const mode of ['water','fly']) assert.deepEqual(fall(30,dt,mode),[5,[]])
}
console.log('Safe jumps, water, flight and scaled landing impacts passed')
