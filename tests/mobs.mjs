import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { materials } from '../libs/materials.js'
import { mobLimit } from '../libs/mobs.js'

const columns = new Map()
const kinds = new Uint8Array(8192)
kinds.fill(blocks.grass.index + 1, 8*256, 9*256)
const occupancy = new Uint32Array(256).fill(511)
const loaded = (x, z) => columns.has((x >> 4) + ',' + (z >> 4))
let floor = 8, wall = false
const world = {
  columns, loaded, edits: [], rebuild () {},
  solid: (x, y, z) => !loaded(x, z) || y <= floor || (wall && z === 19)
}
const game = makeBlast(world)
const { animals } = game.mobs
const eye = [14.5, 13.5, 23.5], feet = [14.5, 11.88, 23.5]
columns.set('0,1', { kinds, occupancy })
const tick = (now, input = null) => game.update(now, input, feet, eye)
tick(0)
assert.deepEqual(animals.filter(m => !m.hostile).map(m => m.type), ['sheep', 'pig', 'chicken'])
const pig = animals.find(m => m.type === 'pig')
eye.splice(0,3,11.5,10.62,20.5)
const ray = pig.p.map((v,i) => v - eye[i] + (i === 1 ? .65 : 0))
const direction = ray.map(v => v / Math.hypot(...ray))
const mine = { origin: eye, direction, mine: true }
const { stats } = game.mobs
stats.hearts = 3
wall = true
tick(10, mine)
assert.equal(stats.hearts,3)
assert.equal(pig.petUntil, 0, 'cannot pet through walls')
assert.ok(game.mining)
game.mining = null
wall = false
tick(30, mine)
assert.equal(stats.hearts,3.5)
assert.equal(stats.gems,0)
assert.ok(game.mobs.interact(eye,direction,null,31))
assert.equal(stats.hearts,3.5,'pet cooldown')
assert.ok(game.mobs.interact(eye,direction,null,1400,true))
assert.equal(stats.hearts,3.5,'holding does not repeat a pet')
stats.hearts = 4.75
assert.ok(game.mobs.interact(eye,direction,null,1401))
assert.equal(stats.hearts,4.75,'same animal is still resting')
const sheep = animals.find(m=>m.type==='sheep')
assert.ok(game.mobs.interact([sheep.p[0],sheep.p[1]+.5,sheep.p[2]+1],[0,0,-1],null,1500))
assert.equal(stats.hearts,5,'another animal heals without overhealing')
stats.hearts=3
game.mobs.interact(eye,direction,null,60029)
assert.equal(stats.hearts,3)
game.mobs.interact(eye,direction,null,61400)
assert.equal(stats.hearts,3.5)
assert.ok(pig.petUntil > 30)
eye.splice(0,3,14.5,13.5,23.5)
tick(130, { ...mine, direction: [0,-1,0] })
assert.ok(pig.p[1] > 9)
assert.equal(game.mining, null, 'holding pet does not mine behind the animal')
const grass = { ...mine, mine: false, material: materials.findIndex(m => m.name === 'Grass') }
eye[1] = 10.62
for (let t = 180; t < 1080; t += 50) tick(t, grass)
assert.ok(pig.p[2] > 17)
game.mobs.frighten([11,9,16], 1100)
tick(1150)
assert.ok(pig.scared > 1150 && pig.vy > 0)
game.rebuild()
assert.equal(animals.length, 0)
tick(1200)
floor = 5
for (let t = 1250; t <= 2000; t += 50) tick(t)
assert.equal(animals.find(m => m.type === 'pig').p[1], 6, 'falls into a crater')
columns.clear()
tick(2010)
assert.equal(animals.length, 0)
floor = 8
for (let i=-3; i<=3; i++) for (let j=-3; j<=3; j++) columns.set(i+','+j, { kinds, occupancy })
tick(2600)
assert.equal(animals.length, mobLimit)
console.log('Animal spawning, petting, occlusion, following, blasts, falling and streaming passed')
