import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { recipes, choices } from '../libs/gear.js'

let kind = blocks.oakPlanks.index
const stone = blocks.stone.index
const world = {
  loaded: () => true, solid: (x,y,z) => y <= 8,
  kindAt: () => kind, edits: [], rebuild () {}
}
const game = makeBlast(world)
game.gear.toggleMode(0) // Creative supplies
game.night = true
const { gear, mobs } = game
const { stats } = gear
const eye = [30, 11, 30], feet = [30,9,30]
const mine = { origin:eye, direction:[0,-1,0], mine:true }
const tick = (t, action) => game.update(t, action, feet, eye)
const craft = name => gear.craft(choices.findIndex(r => r.id === name), game.now)
assert.equal(craft('pick'), false)
for (let t = 0; t < 800; t += 400) {
  tick(t, mine)
  tick(t+300)
  tick(t+350)
}
assert.equal(stats.wood, 2)
assert.equal(gear.status(recipes[0]),'Unlimited')
gear.hold('pick')
kind = stone
tick(900, mine)
tick(1049)
assert.equal(stats.stone, 0)
tick(1050)
assert.equal(stats.stone, 1)
for (let i=0; i<4; i++) gear.mine(stone, 1100)
gear.mine(blocks.oakLog.index, 1100)
gear.hold('sword')
assert.equal(stats.stone, 5)
assert.equal(craft('shield'), false)
assert.equal(stats.stone, 5)
mobs.collect(1150)
assert.ok(craft('shield'))
assert.equal(stats.gems, 0)
assert.ok(gear.block(1200))
assert.equal(gear.block(8199), false)
assert.ok(gear.block(8200))

// Sword damage and a rare ram cache.
const occupancy = new Uint32Array(256).fill(511)
const kinds = new Uint8Array(8192).fill(blocks.grass.index + 1)
world.columns = new Map([['0,0', { occupancy,kinds }], ['0,1', { occupancy,kinds }]])
eye.splice(0,3,14.5,13.5,23.5)
tick(9000)
const hopper = mobs.animals.find(m => m.type === 'hopper')
const delta = hopper.p.map((v,i) => v-eye[i]+(i === 1 ? .5 : 0))
tick(9020, { ...mine, direction:delta.map(v => v/Math.hypot(...delta)) })
assert.equal(hopper.hp,4)
const ram = mobs.animals.find(m=>m.type==='ram')
ram.loot=2
for (let i=0;i<4;i++) mobs.frighten([3,9,18],9100+i)
tick(9650)
const chest = game.drops.find(d => d.item === 'cache')
assert.ok(chest)
feet.splice(0,3,chest.p[0]+.5,9,chest.p[2]+.5)
tick(9900)
assert.ok(gear.equipped.has('magnet'))
assert.equal(craft('magnet'), false)
tick(9920)
assert.equal(stats.gems, 2, 'magnet pulls in both ram gems')
game.drops.push({ item:'gem', p:[feet[0]+3.5,9,feet[2]-.5], due:15000, pickupAt:9000 })
const before = stats.gems
tick(9950)
assert.equal(stats.gems, before+1)
assert.equal(gear.reward.id,'magnet')
assert.equal(gear.gained,3)
stats.hearts = 4
mobs.collect(13000)
mobs.collect(13100)
assert.equal(gear.healed,1)
assert.equal(gear.gained,2)
game.rebuild()
assert.equal(gear.equipped.size, 0)
assert.equal(stats.gems + stats.wood + stats.stone, 0)
console.log('Craft costs, gathering, automatic equipment, effects, ram loot and reset passed')
