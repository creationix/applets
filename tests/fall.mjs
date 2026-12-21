import { floorY } from '../libs/height.js'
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
  assert.deepEqual(fall(80,dt),[2,[[0,8,0,10,'impact']]])
  assert.deepEqual(fall(80,dt,'shield'),[5,[[0,8,0,10,'impact']]])
  assert.deepEqual(fall(128,dt),[2,[[0,8,0,15,'impact']]])
  assert.deepEqual(fall(256,dt),[2,[[0,8,0,21,'impact']]])
  assert.deepEqual(fall(2048,dt),[2,[[0,8,0,39,'impact']]])
  for (const mode of ['water','fly']) assert.deepEqual(fall(30,dt,mode),[5,[]])
}
console.log('Safe jumps, water, flight and scaled landing impacts passed')

// Repeat the dive through Y=0 to the protected floor.
const ground = { top:8, solid:(x,y,z)=>y<=ground.top, loaded:()=>true, edits:[] }
const game = makeBlast(ground)
const p = makePlayer(ground.solid,.5,9,.5)
for (let i=0; i<=(8-floorY)/4; i++) {
  game.mobs.stats.hearts=5
  p.move(.1,0,0,false,84)
  for (let frame=0;frame<65;frame++) {
    const landing=p.move(.1,0,0,false)
    if (!landing) continue
    const before = ground.edits.length
    game.update(i*8000+frame*100,null,p.feet,p.eye,landing)
    if (ground.edits.length>before) ground.top=Math.max(floorY,ground.top-4)
  }
  assert.equal(game.mobs.stats.hearts,2)
  assert.equal(ground.edits.length,i+1)
  assert.equal(ground.edits[i][1], Math.max(floorY+1,8-i*4))
}

const dive = makePlayer((x,y)=>y<=8,.5,2057,.5)
for (let i=0;i<100;i++) dive.move(.1,0,0,false)
assert.ok(Math.abs(dive.velocity+330)<1e-6)
console.log('Still accelerating at 330 blocks/sec after ten seconds')

// Landing and TNT use the same damaging blast, fire ring and delayed fuses.
// Keep the jumper's damage separate, including when a shield absorbs it.
const arena = {
  solid: (x,y,z)=>y<=8, loaded:()=>true, edits:[],
  flammable: (x,y,z)=>x===4 && y===8 && z===0
}
const impactGame = makeBlast(arena)
const monster = {hostile:true,hp:3,p:[2.5,9,.5],staggerReady:0}
impactGame.mobs.animals.push(monster)
impactGame.gear.equipped.add('shield')
const near={p:[1,9,0],due:Infinity}, rim={p:[0,8,4],due:Infinity}, far={p:[0,8,5],due:Infinity}
impactGame.charges.push(near,rim,far)
impactGame.update(100,null,[.5,9,.5],[.5,10.62,.5],{fall:32,p:[0,8,0],wetCheck:[.5,9,.5]})
assert.ok(monster.dead)
assert.equal(impactGame.mobs.stats.hearts,5)
assert.ok(impactGame.flames.has('4,8,0'))
assert.ok(near.velocity && near.due===1300)
assert.ok(!rim.velocity && rim.due===1300)
assert.equal(far.due,Infinity)
impactGame.scatter(0,0,[0,1,14,0,0,15])
assert.ok(impactGame.fragments[0].vx>0,'debris at a large crater edge flies outward')
console.log('Landing fire, lethal mob damage, shield, debris and TNT chain passed')
