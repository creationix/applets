import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { materials } from '../libs/materials.js'

const stone = new Set()
const wood = new Set()
let boundary = 16
const world = {
  loaded: x => x < boundary,
  solid: (x, y, z) => y <= 0 || stone.has([x, y, z].join()) || wood.has([x, y, z].join()),
  flammable: (x, y, z) => wood.has([x, y, z].join()),
  clearFuel: (x, y, z) => wood.delete([x, y, z].join()),
  place (x, y, z, kind) {
    assert.equal(kind, blocks.stone.index)
    stone.add([x, y, z].join())
  },
  edits: [],
  rebuild () { stone.clear(); wood.clear() }
}
const game = makeBlast(world)
game.gear.toggleMode(0) // Creative supplies
const flow = game.liquids
let now = 0
function run (ticks) {
  for (let i = 0; i < ticks; i++) game.update(now += 100, null)
}
const eye = [15.5, 5, 0.5]
const input = { origin: eye, direction: [0, -1, 0] }
game.update(now, { ...input, build: true, material: materials.findIndex(m => m.liquid === 'water') }, [15.5, 4, 0.5], eye)
run(20)
assert.ok(flow.source(15, 1, 0))
assert.ok(!flow.get(16, 1, 0))
boundary = Infinity
game.columnReady(1, 0, now)
run(20)
assert.equal(flow.get(22, 1, 0).level, 0)
assert.ok(!flow.get(23, 1, 0))
assert.equal(flow.cells.size, 113)
game.gear.toggleMode(now)
game.update(now, { ...input, mine: true })
assert.equal(flow.source(15,1,0),true)
assert.deepEqual(game.target,[15,0,0])
game.gear.collect('Bucket',now)
game.update(now, { ...input, bucket:true, build:true })
assert.equal(game.gear.count('Bucket'),0)
assert.equal(game.gear.count('Water'),1)
game.gear.toggleMode(now)
run(30)
assert.equal(flow.cells.size, 0)
assert.deepEqual(world.edits, [])

flow.pour(1, 6, 1, 'water')
run(20)
assert.ok(flow.get(1, 1, 1))
assert.ok(!flow.get(2, 5, 1))
assert.ok(flow.get(8, 1, 1))
flow.remove(1, 6, 1)
run(30)
assert.equal(flow.cells.size, 0)

for (let z=-8;z<=8;z++) stone.add([16, 1, z].join())
flow.pour(15, 1, 0, 'water')
run(20)
assert.ok(!flow.get(17, 1, 0))
stone.delete('16,1,0')
game.columnReady(1, 0, now)
run(20)
assert.ok(flow.get(17, 1, 0))
game.rebuild()
wood.add('16,1,0')
flow.pour(15, 1, 0, 'lava')
run(5)
assert.ok(game.flames.has('16,1,0'))
flow.pour(16, 2, 0, 'water')
run(3)
assert.equal(game.flames.size, 0)
assert.ok(wood.has('16,1,0'))
game.rebuild()
flow.pour(15, 1, 0, 'lava')
run(25)
assert.equal(flow.cells.size, 25)
flow.pour(19, 1, 0, 'water')
run(8)
assert.ok(stone.has('18,1,0'))
assert.ok(!flow.get(18, 1, 0))
game.rebuild()
assert.equal(flow.cells.size, 0)
console.log('Liquid range, source collection, draining, waterfalls, dams, fire, cooling and streaming passed')
flow.pour(16, 1, 3, 'water')
run(15)
boundary = 16
flow.columnGone(1, 0)
assert.ok(!flow.get(16, 1, 3))
boundary = Infinity
game.columnReady(1, 0, now)
run(15)
assert.ok(flow.source(16, 1, 3))
assert.ok(flow.get(17, 1, 3))
game.rebuild()
game.apply('plant',[8,9,15])
flow.pour(9, 9, 15, 'lava')
run(2)
assert.ok(Number.isFinite(game.charges[0].due))
console.log('Returning to a source and lava ignition of TNT passed')

// A TNT sphere removes flowing and source cells across the column seam.
// A source one step outside survives and can flow back into the crater.
game.rebuild()
flow.pour(13,1,0,'water')
flow.pour(20,1,0,'lava')
run(4)
assert.ok(flow.get(14,1,0) && !flow.source(14,1,0))
game.charges.push({p:[16,1,0],due:now})
game.update(now,null)
for (const x of [13,14,20]) assert.ok(!flow.get(x,1,0))
flow.pour(11,1,0,'water')
game.apply('impact',[16,1,0],4)
assert.ok(flow.source(11,1,0))
assert.ok(!flow.get(12,1,0))
run(15)
assert.ok(flow.get(12,1,0) && !flow.source(12,1,0))
console.log('TNT, landing blasts and refilling the rim passed')
