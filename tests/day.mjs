import assert from 'node:assert/strict'
import { maskSize, bit, word } from '../libs/height.js'
import { makeDay } from '../libs/day.js'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import terrain, { index } from '../libs/chunk-data.js'

const clock = makeDay(6)
clock.update(0)
assert.equal(clock.night, false)
clock.update(1000)
assert.ok(Math.abs((clock.hour-6)*60 - 2) < 1e-6)
clock.update(180000)
assert.equal(clock.sun[1], 1)
clock.update(360000)
assert.equal(clock.night, true)
clock.update(540000)
assert.equal(clock.sun[1], -1)
clock.update(720000)
assert.equal(clock.hour, 6)
clock.update(720000, 23)
assert.equal(clock.night, true)

const generate = terrain('craft')
const columns = new Map()
let benches = 0
for (let x = -1; x <= 2; x++) for (let z = -1; z <= 2; z++) {
  const pond = []
  const data = generate(x,z,pond)
  const kinds = data.map(n=>n>>5)
  const occupancy = new Uint32Array(maskSize)
  for (let i=0;i<data.length;i++) {
    if (kinds[i] === blocks.craftingTable.index+1) benches++
    if (data[i]) occupancy[word(i)] |= bit(i)
  }
  columns.set([x,z].join(),{ occupancy,kinds,pond })
}
assert.equal(benches,generate.sites(0,0).filter(s=>s.village).length)
const world = {
  columns, edits: [], loaded: (x,z)=>columns.has([x>>4,z>>4].join()),
  solid: (x,y,z)=>!!columns.get([x>>4,z>>4].join())?.kinds[index(x,y,z)]
}
const game = makeBlast(world)
const animals = game.mobs.animals
const advance = time => game.update(time,null,[8.5,9,20.5],[8.5,10.62,20.5])
advance(0)
const friends = animals.slice()
assert.ok(friends.length && friends.every(m=>!m.hostile))
game.night = true
advance(360000)
const monsters = animals.filter(m=>m.hostile)
assert.ok(monsters.length)
assert.ok(friends.every(m=>animals.includes(m) && m.departing && m.moving))
const watched = friends[0]
for (let t=360050;t<=362000;t+=50) {
  watched.lastSeen = t
  advance(t)
}
assert.deepEqual(animals.filter(m=>!m.hostile),[watched])
advance(363250)
assert.ok(!animals.includes(watched))
game.night = false
advance(720000)
assert.ok(monsters.every(m=>animals.includes(m) && m.burning>720000))
const hp = monsters[0].hp
advance(720700)
assert.equal(monsters[0].hp,hp-1)
assert.ok(animals.some(m=>!m.hostile && !m.burning))
console.log('Day and night overlap, offscreen departures and sunrise fire passed')

const villagers = animals.filter(m=>m.type==='villager')
assert.ok(villagers.length >= 2)
const {stats} = game.mobs
stats.hearts = 3
function greet (m,now) {
  assert.ok(game.mobs.interact([m.p[0],m.p[1]+1,m.p[2]+1],[0,0,-1],null,now))
}
greet(villagers[0],721000)
assert.equal(stats.hearts,3.5)
greet(villagers[1],723000)
assert.equal(stats.hearts,3.5)
greet(villagers[1],736000)
assert.equal(stats.hearts,3.5)
greet(villagers[1],781000)
assert.equal(stats.hearts,4)
assert.equal(stats.gems,0)

for (let t=781100;t<797000;t+=100) game.mobs.update(t,[8.5,10.62,20.5],false,null,false)
assert.ok(animals.every(m=>!m.hostile),'dry monsters burn to death')

// Use the real starter pond, then follow a swimmer under the surface and back to land.
game.mobs.reset()
const {pond} = columns.get('1,1')
game.columnReady(1,1,797000,pond)
const tick = (t,feet) => game.mobs.update(t,[feet[0],feet[1]+1.62,feet[2]],false,feet,true)
tick(797000,[14.5,9,23.5])
assert.ok(animals.some(m=>m.type==='bandit'))
const fish = animals.find(m=>m.type==='snapper')
assert.ok(fish)
const swimmer = [fish.p[0],fish.p[1]-1.5,fish.p[2]]
const beforeSwim = stats.hearts
let warned = false
for (let t=797050;t<=800000 && stats.hearts===beforeSwim;t+=50) {
  tick(t,swimmer)
  if (fish.warning) warned = true
}
assert.ok(warned && fish.p[1]<8)
assert.equal(stats.hearts,beforeSwim-1)
for (let t=800050;t<=803000;t+=50) {
  tick(t,[17.5,9,20.5])
  assert.equal(fish.charge,0)
  assert.ok(game.liquids.underwater(fish.p))
}
assert.ok(animals.includes(fish))
game.mobs.update(803050,[17.5,10.62,20.5],false,null,false)
assert.ok(animals.includes(fish) && !fish.burning,'water protects the snapper')
console.log('Villager healing, shared cooldown, night bandits, diving and shoreline safety passed')
