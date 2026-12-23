import assert from 'node:assert/strict'
import { maskSize, bit, word } from '../libs/height.js'
import { makeDay, dayLength } from '../libs/day.js'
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
assert.ok(monsters.every(m=>animals.includes(m)))
assert.ok(monsters.some(m=>m.burning>720000))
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

// A wall east of the hopper shields it at sunrise. At noon only the
// roof protects it. Keep the test independent of generated tree cover.
let roof = false
const flat = new Uint8Array(8192)
flat.fill(blocks.grass.index+1,8*256,9*256)
const arena = makeBlast({
  columns:new Map([['0,0',{kinds:flat,occupancy:new Uint32Array(256).fill(511)}]]),
  loaded:()=>true, edits:[],
  solid:(x,y,z)=>y<=8 || (x===16 && y<=12) || (roof && y===13)
})
const step = time=>arena.update(time,null,null,[14.5,10.62,23.5])
arena.night=true
step(0)
const hopper=arena.mobs.animals.find(m=>m.type==='hopper')
arena.night=false
clock.update(1,7)
arena.sun=clock.sun
step(100)
assert.ok(!hopper.burning,'morning shadow crosses a chunk boundary')
clock.update(2,12)
step(300)
assert.ok(hopper.burning>300)
const health=hopper.hp
step(1000)
assert.equal(hopper.hp,health-1)
const expires=hopper.burning
roof=true
step(1200)
assert.equal(hopper.burning,expires,'shade does not extinguish or refresh the fire')
step(2800)
assert.equal(hopper.hp,health-2,'fire keeps hurting in shade')
step(4500)
assert.ok(hopper.burning<=4500,'flames burn out naturally under cover')
roof=false
step(4700)
assert.ok(hopper.burning>4700,'removing a roof exposes the mob again')
const [x,y,z]=hopper.p.map(Math.floor)
arena.liquids.pour(x,y,z,'water')
step(4800)
assert.equal(hopper.burning,0,'water extinguishes sunlight fire immediately')
arena.liquids.reset()
for (let t=5000;t<17000;t+=100) step(t)
assert.ok(hopper.dead,'sustained sunlight kills an exposed monster')
// The moon: full and opposite the sun at a new world's first midnight, new
// and beside the sun two weeks later, a quarter of the sky away in between.
const phases = makeDay(8)
const near = (a,b,what) => assert.ok(Math.abs(a-b)<1e-6,what+': '+a+' is not '+b)
const at = days => { phases.update(1+days*dayLength); return phases }
const spread = sky => sky.sun[0]*sky.moonAt[0]+sky.sun[1]*sky.moonAt[1]+sky.sun[2]*sky.moonAt[2]
phases.update(1)
near(at(2/3).time,24,'Midnight')
near(at(2/3).moon,.5,'First midnight')
near(spread(at(2/3)),-1,'A full moon is opposite the sun')
near(at(2/3).moonAt[1],1,'A full moon is overhead at midnight')
near(at(7+2/3).moon,.75,'A week on')
near(spread(at(7+2/3)),0,'A half moon is a quarter of the sky from the sun')
near(at(14+2/3).moon,0,'Two weeks on')
near(spread(at(14+2/3)),1,'A new moon rides beside the sun')
near(at(21+2/3).moon,.25,'Three weeks on')
near(at(28+2/3).moon,.5,'A month on')
near(at(28+2/3).time,24,'The clock wraps after a month')
// It falls behind the sun: a waxing moon is still up after sunset.
const dusk = at(17+5/12)
near(dusk.hour,18,'Sunset')
assert.ok(dusk.moon>0 && dusk.moon<.25 && dusk.moonAt[1]>.2,'A young moon hangs in the evening sky')
// A saved clock or a host's clock carries the moon's age with it.
const later = makeDay(14*24+24)
later.update(1)
near(later.hour,0,'Saved hour')
near(later.moon,0,'Saved moon')
const guest = makeDay(8)
guest.update(1,7*24+24)
near(guest.hour,0,'Host hour')
near(guest.moon,.75,'Host moon')
console.log('Moving shadows, roof edits, fire sources, sunlight damage and the moon passed')
