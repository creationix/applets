import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { makePlayer } from '../libs/player.js'

function fall (height, dt, mode) {
  const world = { solid: (x,y,z) => y <= 8, loaded: () => true, edits: [] }
  const player = makePlayer(world.solid, .5, 9+height, .5)
  const game = makeBlast(world)
  if (mode === 'water') game.liquids.pour(0,9,0,'water')
  if (mode === 'shield') game.gear.equipped.add('shield')
  for (let t=0; t<Math.sqrt(2*height/33)+2; t+=dt) {
    const hit = player.move(dt,0,0,mode === 'jump',mode === 'fly' ? -dt*20 : null)
    if (hit) game.update(1000*t,null,player.feet,player.eye,hit)
  }
  assert.equal(player.feet[1],9)
  return [game.mobs.stats.hearts,world.edits]
}
const high = makePlayer((x,y) => y<9,0,89,0)
let impact
for (let i=0; i<40 && !impact; i++) impact = high.move(.1,0,0,false)
assert.ok(impact.fall > 77)
for (const dt of [1/90,1/30,.1]) {
  assert.deepEqual(fall(0,dt,'jump'),[5,[]])
  assert.deepEqual(fall(3,dt),[5,[]])
  assert.deepEqual(fall(4,dt),[4.5,[]])
  assert.deepEqual(fall(5,dt),[4,[]])
  assert.deepEqual(fall(6,dt),[4,[[0,9,0,1,'impact']]])
  assert.deepEqual(fall(10,dt),[4,[[0,8,0,1,'impact']]])
  assert.deepEqual(fall(13,dt),[3,[[0,8,0,1,'impact']]])
  assert.deepEqual(fall(18,dt),[3,[[0,8,0,2,'impact']]])
  assert.deepEqual(fall(25,dt),[2,[[0,8,0,2,'impact']]])
  assert.deepEqual(fall(32,dt),[2,[[0,8,0,3,'impact']]])
  assert.deepEqual(fall(80,dt),[2,[[0,8,0,4,'impact']]])
  assert.deepEqual(fall(80,dt,'shield'),[5,[[0,8,0,4,'impact']]])
  assert.deepEqual(fall(256,dt),[2,[[0,8,0,6,'impact']]])
  assert.deepEqual(fall(2048,dt),[2,[[0,8,0,12,'impact']]])
  for (const mode of ['water','fly']) assert.deepEqual(fall(30,dt,mode),[5,[]])
}
console.log('Safe jumps, water, flight and scaled landing impacts passed')

// Repeat the dive without reloading. The first two craters reach the
// protected floor, the third still throws debris and damages the player.
const ground = { top:8, solid:(x,y,z)=>y<=ground.top, loaded:()=>true, edits:[] }
const game = makeBlast(ground)
const p = makePlayer(ground.solid,.5,9,.5)
for (let i=0; i<3; i++) {
  game.mobs.stats.hearts=5
  p.move(.1,0,0,false,84)
  for (let frame=0;frame<65;frame++) {
    const landing=p.move(.1,0,0,false)
    if (!landing) continue
    const before = ground.edits.length
    game.update(i*8000+frame*100,null,p.feet,p.eye,landing)
    if (ground.edits.length>before) ground.top=Math.max(0,ground.top-4)
  }
  assert.equal(game.mobs.stats.hearts,2)
  assert.equal(ground.edits.length,i+1)
  assert.equal(ground.edits[i][1], [8,4,1][i])
}

const dive = makePlayer((x,y)=>y<=8,.5,2057,.5)
for (let i=0;i<100;i++) dive.move(.1,0,0,false)
assert.ok(Math.abs(dive.velocity+330)<1e-6)
console.log('Still accelerating at 330 blocks/sec after ten seconds')
