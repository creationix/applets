import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { materials } from '../libs/materials.js'
import { createWorld } from '../libs/world.js'

const placed = []
const game = makeBlast({
  solid: (x, y, z) => y < 9 || placed.some(p => p[0] === x && p[1] === y && p[2] === z),
  loaded: () => true,
  kindAt: () => materials[0].kind,
  place: (...p) => placed.push(p),
  edits: []
})
game.gear.toggleMode(0) // Creative supplies
const eye = [16.5, 12, 18.5]
const input = { origin: eye, direction: [0, -1, 0], material: 0 }
const feet = [16.5, 10, 18.5]
game.update(0, input, feet, eye)
assert.deepEqual(game.preview.p, [16, 9, 18])
assert.equal(placed.length, 0)
const previewRotation = game.preview.rotation
input.build = true
game.update(10, input, feet, eye)
assert.deepEqual(placed, [[16, 9, 18, materials[0].kind, previewRotation]])
game.update(20, input, feet, eye)
assert.equal(placed.length, 1, 'cannot stack a block inside the player')

let picked
game.update(30, { ...input, pick: item => { picked = item } }, feet, eye)
assert.equal(picked, 0)
game.update(40, { ...input, build: false, drop: materials[0] }, feet, eye)
assert.equal(game.drops.length, 1)
assert.equal(placed.length, 1)
game.update(1300, null, feet, eye)
assert.equal(game.drops.length, 0, 'nearby items are picked up after landing')

const next = createWorld('craft', () => null)
const home = [3, 28, 3]
const far = [400, 28, 400]
const kind = name => materials.find(m => m.name === name).kind
const read = edits => next(home, false, false, edits, true)
const slot = 3 + 3 * 16
const built = read([[3, 28, 3, 0, kind('Planks')], [3, 29, 3, 0, kind('Glass')],
  [3, 29, 3, 0, kind('Planks')], [3, 30, 3, 0, kind('Barrel')]])
assert.equal(built.kinds[28 * 256 + slot], kind('Planks') + 1)
assert.equal(built.occupancy[slot] >>> 28, 7)
assert.equal(built.fuel[slot] >>> 28, 5)
next(far)
assert.equal(read().fuel[slot] >>> 28, 5)
read([[3, 28, 3, 0]])
next(far)
assert.equal(read().occupancy[slot] >>> 28, 6)
console.log('Placement, player collision, fuel and streamed edits passed')
