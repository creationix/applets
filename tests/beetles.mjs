import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { maxHearts } from '../libs/mobs.js'

const kinds = new Uint8Array(8192)
kinds.fill(blocks.grass.index + 1, 8*256, 9*256)
const occupancy = new Uint32Array(256).fill(511)
const world = {
  columns: new Map([['0,0', { kinds, occupancy }]]),
  solid: (x,y,z) => y <= 8,
  loaded: () => true,
  edits: [],
  rebuild () {}
}
const game = makeBlast(world)
game.night = true
const { stats, animals } = game.mobs
const eye = [14.5,10.62,23.5], feet = [14.5,9,23.5]
const tick = (now, input = null) => game.update(now, input, feet, eye)
tick(0)
const bug = animals.find(m=>m.type==='hopper')
function setup (type,distance) {
  animals.splice(0,animals.length,bug)
  Object.assign(bug,{type,yaw:0,goal:0,ready:0,grounded:true,speed:0,hp:6,dead:0,warning:0,
    charge:0,fuse:0,recover:0,stunned:0,exposed:0,angry:false})
  bug.p.splice(0,3,14.5,9,23.5-distance)
  feet[0] = eye[0] = 14.5
}
setup('ember',2)
tick(100)
assert.equal(bug.fuse,2200)
const hit = (side,now)=>game.mobs.interact([14.5,9.5,21.5+side],[0,0,-side],null,now)
hit(1,200)
assert.equal(bug.fuse,2200)
hit(-1,900)
assert.equal(bug.fuse,0)
assert.ok(bug.exposed>900)
hit(-1,1600)
assert.equal(bug.hp,3)
tick(2300)
assert.equal(world.edits.length,0)
setup('streak',6)
tick(2400)
assert.equal(bug.warning,3200)
feet[0] = eye[0] = 20
for (let t=2450;t<=3800;t+=50) tick(t)
assert.equal(bug.p[0],14.5,'rush stays on its marked line')
assert.ok(bug.p[2]>23 && bug.fuse)
game.charges.push({p:[17,9,23],due:Infinity})
tick(5500)
tick(5550)
assert.ok(bug.dead)
assert.equal(stats.hearts,maxHearts,'sidestep avoided the blast')
assert.equal(game.charges.length,1)
assert.ok(Number.isFinite(game.charges[0].due),'ignites nearby TNT')
assert.deepEqual(world.edits[0],[14,9,23,4])
game.charges.length=0
setup('ember',2)
tick(5600)
game.liquids.get=()=>({type:'water'})
tick(5700)
assert.ok(!bug.fuse && bug.exposed>5700)
game.liquids.get=()=>null
setup('ember',2)
tick(5800)
tick(7900)
tick(7950)
assert.equal(stats.hearts,maxHearts-2)
console.log('Beetle defusal, counter, charge, water and explosions passed')
