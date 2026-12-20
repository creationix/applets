import assert from 'node:assert/strict'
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
  const data = generate(x,z)
  const kinds = data.map(n=>n>>5)
  const occupancy = new Uint32Array(256)
  for (let i=0;i<data.length;i++) {
    if (kinds[i] === blocks.craftingTable.index+1) benches++
    if (data[i]) occupancy[i&255] |= 1 << (i>>8)
  }
  columns.set([x,z].join(),{ occupancy,kinds })
}
assert.equal(benches,10)
const world = {
  columns, edits: [], loaded: (x,z)=>columns.has([x>>4,z>>4].join()),
  solid: (x,y,z)=>!!columns.get([x>>4,z>>4].join())?.kinds[index(x,y,z)]
}
const game = makeBlast(world)
const animals = game.mobs.animals
for (const [time,night] of [[0,false],[360000,true],[720000,false]]) {
  game.night = night
  game.update(time,null,[8.5,9,20.5],[8.5,10.62,20.5])
  assert.ok(animals.length > 0)
  assert.ok(animals.every(a=>a.hostile===night))
}
console.log('Village, accelerated clock and day/night spawns passed')
