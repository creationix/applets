import assert from 'node:assert/strict'
import { makeHunt } from '../libs/hunt.js'
import { createWorld } from '../libs/world.js'
import { makePlayer } from '../libs/player.js'

const columns = new Map()
const next = createWorld('craft', () => null)
const spawn = [16.5, 9, 25]
while (columns.size < 13) {
  const c = next(spawn, false, true)
  columns.set(c.x + ',' + c.z, c)
}
const hunt = makeHunt(42)
const visit = (x, z, time, height = 9) => hunt.update(columns, [x + 0.5, height, z + 0.5], time)
visit(14, 20, 0)
visit(14, 20, 150)
assert.equal(hunt.score, 1)
visit(11, 19, 300, 10)
assert.equal(hunt.hearts, 3)
visit(11, 19, 400)
assert.equal(hunt.hearts, 2)
assert.equal(hunt.score, 0)
visit(15, 16, 800)
assert.equal(hunt.hearts, 2)
visit(11, 19, 2600)
visit(11, 19, 5000)
assert.equal(hunt.hearts, 1)
visit(15, 16, 5100)
assert.equal(hunt.phase, 'down')
assert.equal(hunt.update(columns, spawn, 6800), true)
assert.equal(hunt.hearts, 3)

// Walk a continuous route from spawn using the real terrain collision masks.
const player = makePlayer((x, y, z) => {
  const c = columns.get((x >> 4) + ',' + (z >> 4))
  return y < 0 || !!(c.occupancy[(x & 15) + 16 * (z & 15)] & (1 << y))
}, ...spawn)
let now = 9000
for (const [tx, tz] of [[14,20],[13,16],[11,16],[8,13],[8,16],[5,16],[9,16],[9,20]]) {
  const dx = tx + 0.5 - player.feet[0], dz = tz + 0.5 - player.feet[2]
  const steps = Math.ceil(Math.hypot(dx, dz) * 15)
  for (let i = 0; i < steps; i++) {
    player.move(1 / 60, dx / steps, dz / steps, false)
    hunt.update(columns, player.feet, now += 1000 / 60)
  }
}
assert.equal(hunt.score, 5)
assert.equal(hunt.hearts, 3)
assert.equal(hunt.phase, 'won')
assert.equal(hunt.update(columns, spawn, now + 1000, false), false)
assert.equal(hunt.update(columns, spawn, now + 1100, true), true)
assert.equal(hunt.score, 0)
assert.equal(hunt.phase, 'play')
console.log('Pickup, jumping over spikes, damage, grace period, respawn, walking route, win and replay passed')
