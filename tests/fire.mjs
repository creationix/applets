import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { createWorld } from '../libs/world.js'

const wood = new Set(['15,9,0', '16,9,0', '17,9,0', '19,9,0'])
const world = {
  solid: (x, y, z) => y === 9 && z === 0 && x >= 15,
  loaded: () => true,
  flammable: (...p) => wood.has(p.join(',')),
  clearFuel: (...p) => wood.delete(p.join(',')),
  edits: [],
  rebuild () { this.edits.length = 0 }
}
const game = makeBlast(world)
const input = { origin: [15.5, 12, 0.5], direction: [0,-1,0], ignite: true }
game.update(0, input)
assert.equal(game.flames.size, 1)
game.update(750, null)
assert.ok(game.flames.has('16,9,0'))
const tnt = { p: [17,10,0], due: Infinity }
game.charges.push(tnt)
game.update(1500, null)
assert.equal(tnt.due, 2700)
game.update(2400, null)
assert.equal(game.flames.size, 3)
game.update(2700, null)
assert.equal(world.edits[0][3], 4)
assert.equal(game.flames.size, 0)
game.rebuild()
wood.add('15,9,0')
game.update(3000, input)
game.update(3100, { ...input, ignite: false, mine: true })
game.update(3400, { ...input, ignite:false, mine:true })
assert.equal(game.flames.size, 0)
wood.add('15,9,0')
game.update(4000, input)
game.update(7500, null)
assert.equal(game.flames.size, 0)
assert.deepEqual(world.edits.at(-1), [15,9,0,0])
wood.add('15,9,0')
game.update(8000, input)
game.rebuild()
assert.equal(game.flames.size, 0)
const next = createWorld('craft', () => null)
const c = next([8,10,8], false, false, [], true)
assert.ok(c.fuel[11 * 16 + 11] & (1 << 10)) // plank
assert.ok(!(c.fuel[11 * 16 + 10] & (1 << 10))) // window
console.log('Wood and glass, spread, fire to TNT, burnout, mining and reset passed')

world.loaded = x => x < 16
world.flammable = (x, y, z) => world.loaded(x) && wood.has([x,y,z].join(','))
wood.add('16,9,0')
game.update(9000, input)
game.update(9800, null)
assert.equal(game.flames.size, 1)
game.update(13000, null)
assert.equal(game.flames.size, 0)
world.loaded = () => true
game.columnReady(1, 0, 13100)
assert.ok(game.flames.has('16,9,0'))
console.log('Fire crosses a delayed chunk boundary even after the original wood burns out')

game.rebuild()
const crate = { p: [14,9,0], due: Infinity }
game.charges.push(crate)
game.update(14000, input)
assert.deepEqual(game.flames.get('15,9,0').surface, [15,10,0])
game.update(14999, null)
assert.equal(game.flames.size, 1)
assert.equal(crate.due, Infinity)
game.update(15000, null)
assert.equal(game.flames.size, 0)
assert.deepEqual(world.edits, [])
assert.ok(wood.has('16,9,0'))
console.log('Surface fire expires after one second without damaging blocks or igniting neighbors')
