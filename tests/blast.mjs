import assert from 'node:assert/strict'
import { aim, makeBlast } from '../libs/blast.js'
import { createWorld } from '../libs/world.js'

const world = {
  solid: (x, y) => y < 9,
  loaded: () => true,
  edits: [],
  rebuild () { this.edits.length = 0 }
}
const game = makeBlast(world)
const mine = { origin: [15.5, 12, 16.5], direction: [0, -1, 0], mine: true }
assert.deepEqual(aim([-0.5, 12, 0], mine.direction, world.solid), { p: [-1, 8, 0], near: [-1, 9, 0] })
game.update(0, mine)
game.update(299, null)
assert.equal(world.edits.length, 0)
game.update(300, null)
assert.deepEqual(world.edits, [[15, 8, 16, 0]])
game.update(400, { ...mine, mine: false, plant: true })
assert.equal(game.charges.length, 5)
game.update(2300, null)
assert.deepEqual(world.edits[1], [15, 9, 16, 4])
game.rebuild()
game.update(3000, { origin: [8.5, 9.5, 20], direction: [0, 0, -1], mine: true })
game.update(3849, null)
assert.equal(world.edits.length, 0)
game.update(3850, null)
assert.equal(world.edits.length, 1)
game.update(4180, null)
assert.equal(world.edits.length, 2)
game.update(4510, null)
assert.equal(world.edits.length, 4)
assert.equal(game.charges.length, 0)
game.rebuild()
assert.equal(game.charges.length, 4)
assert.equal(game.debris.length, 0)

const next = createWorld('craft', () => null)
const eye = [15, 10, 16]
const columns = new Map()
function drain (edits) {
  let result
  do {
    result = next(eye, false, false, edits)
    edits = null
    columns.set(result.x + ',' + result.z, result.occupancy)
  } while (result.more && columns.size < 13)
}
drain()
const solid = (x, y, z) => !!(columns.get((x >> 4) + ',' + (z >> 4))[(x & 15) + (z & 15) * 16] & (1 << y))
assert.ok(solid(15, 8, 16))
columns.clear()
drain([[15, 8, 16, 0]])
assert.ok(!solid(15, 8, 16))
assert.ok(solid(16, 8, 16))
columns.clear()
drain([[15, 3, 16, 4]])
for (const x of [15, 16]) for (const z of [15, 16]) {
  assert.ok(!solid(x, 3, z))
  assert.ok(solid(x, 0, z))
  assert.equal(solid(x, 8, z), x !== 15 || z !== 16)
}
console.log('Mining delay, TNT placement, chain reactions, rebuild and cross-column craters passed')
