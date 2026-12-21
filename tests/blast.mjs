import assert from 'node:assert/strict'
import { bit, word, floorY } from '../libs/height.js'
import { blocks, blockNames } from '../libs/blocks.js'
import { aim, blastGravity, makeBlast, maxFragments } from '../libs/blast.js'
import terrain, { index } from '../libs/chunk-data.js'
import { createWorld } from '../libs/world.js'

const world = {
  solid: (x, y) => y < 9,
  loaded: () => true,
  edits: [],
  rebuild () { this.edits.length = 0 }
}
const game = makeBlast(world)
game.gear.toggleMode(0) // Creative supplies
const generate = terrain('craft')
const cottage = generate(0, 0)
function stockCottage () {
  generate.powder(0,0,(...p)=>game.apply('plant',p))
}
stockCottage()
const inside = game.charges.filter(c => c.p[2] < 11)
assert.equal(inside.length, 8)
assert.equal(new Set(inside.map(c => c.p.join(','))).size, 8)
for (const { p: [x, y, z] } of inside) {
  assert.ok(x > 4 && x < 12 && x !== 8 && z > 5)
  assert.equal(cottage[index(x, y, z)], 0)
}
const mine = { origin: [15.5, 12, 16.5], direction: [0, -1, 0], mine: true }
assert.deepEqual(aim([-0.5, 12, 0], mine.direction, world.solid), { p: [-1, 8, 0], near: [-1, 9, 0] })
game.update(0, mine)
game.update(299, null)
assert.equal(world.edits.length, 0)
game.update(300, null)
assert.deepEqual(world.edits, [[15, 8, 16, 0]])
const place = { ...mine, mine: false, plant: true }
game.update(400, place)
game.update(500, place)
assert.equal(game.charges.length, 14)
game.update(60000, null)
assert.equal(world.edits.length, 1)
assert.ok(game.charges.every(c => c.due === Infinity))
game.update(60100, { ...mine, mine:false, ignite:true })
game.update(60949, null)
assert.equal(world.edits.length, 1)
game.update(60950, null)
assert.deepEqual(world.edits[1], [15, 10, 16, 4])
const thrown = game.charges.at(-1)
game.update(61400, null)
assert.ok(thrown.p[1] > 10.8)
assert.ok(Math.hypot(thrown.p[0] - 15, thrown.p[2] - 16) > 2)
game.update(62149, null)
assert.equal(world.edits.length, 2)
game.update(62150, null)
assert.deepEqual(world.edits[2], [...thrown.p.map(Math.round), 4])
assert.notDeepEqual(world.edits[2], [15, 9, 16, 4])
game.rebuild()

// A five-block gap carries the fuse without moving the next crate.
const relay = makeBlast({ ...world, edits: [] })
relay.charges.length = 0
const edge = { p: [5, 9, 0], due: Infinity }
const beyond = { p: [5, 9, 1], due: Infinity }
const lit = { p: [-5, 9, 0], due: 700 }
relay.charges.push({ p: [0, 9, 0], due: 0 }, edge, beyond, lit)
relay.update(0, null)
assert.equal(edge.due, 1200)
assert.equal(beyond.due, Infinity)
assert.equal(lit.due, 700)
relay.update(1199, null)
assert.deepEqual(edge.p, [5, 9, 0])
relay.update(1200, null)
assert.equal(beyond.due, 2400)

// Compare actual travel over a full fuse on the same flat terrain.
const ranges = [1, 2, 3, 4].map(gap => {
  const trial = makeBlast({ ...world, edits: [] })
  const target = { p: [gap, 9, 0], due: Infinity }
  trial.charges.length = 0
  trial.charges.push({ p: [0, 9, 0], due: 0 }, target)
  trial.update(0, null)
  trial.update(470, null)
  assert.ok(target.p[1] > 15.5 && target.p[1] < 16.2)
  trial.update(1200, null)
  assert.ok(target.p[1] < 10.1)
  return target.p[0] - gap
})
assert.ok(ranges.every((range, i) => range > 0 && (!i || range < ranges[i - 1])))
assert.ok(ranges[0] > 4 * ranges[3])
const previousRanges = [9.5, 7.1, 4.6, 2.2]
ranges.forEach((range, i) => assert.ok(Math.abs(range - 2 * previousRanges[i]) < 0.2))
console.log('Travel from gaps 1–4:', ranges.map(n => n.toFixed(1)))

// The center crate bounces off the wall while both outer crates light in place.
stockCottage()
game.charges.splice(4) // Isolate the four outdoor charges for the wall test.
world.solid = (x, y, z) => y < 9 || z === 10
game.update(63000, { origin: [8.5, 9.5, 20], direction: [0, 0, -1], ignite: true })
game.update(63849, null)
assert.equal(world.edits.length, 0)
game.update(63850, null)
assert.equal(world.edits.length, 1)
const bounced = game.charges[0]
game.update(64350, null)
assert.ok(bounced.p[2] > 12)
assert.ok(bounced.p[1] > 10)
assert.deepEqual(game.charges.slice(1).map(c => c.p), [[5,9,12], [11,9,12]])
assert.ok(game.charges.every(c => c.due === 65050))
game.update(65050, null)
assert.equal(world.edits.length, 4)
assert.equal(game.charges.length, 0)
game.rebuild()
assert.equal(game.charges.length, 0)
assert.equal(game.debris.length, 0)

const next = createWorld('craft', () => null)
const eye = [15, 10, 16]
const columns = new Map()
function drain (edits) {
  let result
  do {
    result = next(eye, edits)
    edits = null
    if (result.fragments) game.scatter(result.x, result.z, result.fragments)
    columns.set(result.x + ',' + result.z, result.occupancy)
  } while (result.more && columns.size < 13)
}
drain()
const solid = (x, y, z) => !!(columns.get((x >> 4) + ',' + (z >> 4))[word(index(x,y,z))] & bit(index(x,y,z)))
assert.ok(solid(15, 8, 16))
columns.clear()
drain([[15, 8, 16, 0]])
assert.ok(!solid(15, 8, 16))
assert.ok(solid(16, 8, 16))
columns.clear()
assert.equal(game.fragments.length, 0)
drain([[15, 3, 16, 4], [15, 3, 16, 4]])
const removed = new Set(game.fragments.map(d => d.p.join(',')))
assert.equal(removed.size, game.fragments.length)
assert.ok(removed.has('15,3,16') && removed.has('16,3,15'))
assert.ok(game.fragments.some(d => d.kind === blocks.stone.index))
assert.ok(game.fragments.some(d => d.kind === blocks.dirt.index))
assert.ok(removed.has('15,-1,16'))
assert.ok(game.fragments.every(d => d.p[1] >= -1))
game.update(68000, null)
assert.equal(game.fragments.length, 0)
assert.equal(world.edits.length, 0)
const samples = blockNames.flatMap((_, i) => [0, i, 1, 0, 0, 4])
game.scatter(-1, -2, samples)
assert.deepEqual(game.fragments.map(d => d.kind), blockNames.map((_, i) => i))
assert.deepEqual(game.fragments[0].p, [-16, 0, -32])
for (const d of game.fragments) {
  assert.ok(d.vy ** 2 / (2 * blastGravity) > 6)
  const speed = Math.hypot(d.vx, d.vz)
  assert.ok(speed >= 14.5 && speed < 16.5)
}
for (let i = 0; i < 40; i++) game.scatter(0, 0, samples)
assert.equal(game.fragments.length, maxFragments)
game.rebuild()
assert.equal(game.fragments.length, 0)
for (const x of [15, 16]) for (const z of [15, 16]) {
  assert.ok(!solid(x, 3, z))
  assert.ok(!solid(x, 0, z))
  assert.ok(solid(x, floorY, z))
  assert.equal(solid(x, 8, z), x !== 15 || z !== 16)
}
console.log('Mining delay, TNT placement, chain reactions, rebuild and cross-column craters passed')

for (const [range,loss] of [[1,3],[2,2],[4,1],[4.1,0]]) {
  const blast = makeBlast({...world, edits:[]})
  const feet = [range+.5,9,.5], eye = [feet[0],10.62,.5]
  blast.charges.splice(0,blast.charges.length,{p:[0,9,0],due:100})
  blast.update(100,null,feet,eye)
  assert.equal(blast.mobs.stats.hearts,5-loss)
  assert.equal(blast.flames.size,0)
}
const guest = makeBlast({...world, edits:[]})
guest.coop = {hosting:false}
guest.gear.toggleMode(0)
guest.detonate([4,9,0],100)
guest.detonate([0,9,0],100)
guest.update(100,null,[.5,9,.5],[.5,10.62,.5])
assert.equal(guest.mobs.stats.hearts,4.25)
console.log('Direct TNT damage, range, Creative mitigation and simultaneous guest blasts passed')

const guestMine = makeBlast({...world,kindAt:()=>blocks.dirt.index})
const requests = []
guestMine.coop = {hosting:false,command:(...args)=>requests.push(args)}
guestMine.gear.durability.shovel=10
guestMine.gear.hold('shovel')
guestMine.update(0,mine)
guestMine.update(500,mine)
assert.equal(requests.length,1)
assert.equal(guestMine.drops.length,0)
assert.equal(guestMine.gear.durability.shovel,10)
guestMine.confirmMine([15,8,16,0])
guestMine.confirmMine([15,8,16,0])
assert.equal(guestMine.drops.length,1)
assert.equal(guestMine.gear.durability.shovel,9)
guestMine.coop.waiting=true
guestMine.update(600,mine)
assert.equal(guestMine.mining,null)
assert.equal(requests.length,1)
