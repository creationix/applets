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
const spike = hunt.visible.find(item => item.id === '10,15')
const star = hunt.visible.find(item => item.id === '6,14')
// Check real frame increments, including a dropped frame. Rates are in blocks/s.
const initial = [spike.x, star.x]
let time = 150
for (const ms of [16, 17, 14, 33, 66, 16, 16, 17, 16, 16, 16, 16]) {
  const previous = [spike.x, star.x, spike.wave, star.wave]
  time += ms
  visit(16, 25, time)
  const dt = ms / 1000
  assert.ok(Math.abs(spike.x - previous[0]) <= 1.9 * dt)
  assert.ok(Math.abs(star.x - previous[1]) <= 1.06 * dt)
  assert.ok(Math.abs(spike.wave - previous[2]) <= 3.5 * dt)
  assert.ok(Math.abs(star.wave - previous[3]) <= 3.5 * dt)
}
visit(16, 25, 1200)
assert.ok(Math.abs(spike.x - initial[0]) > 0.1)
assert.ok(Math.abs(star.x - initial[1]) > 0.1)
for (const c of columns.values()) {
  if (c.x < 0 || c.z < 0 || c.x > 1 || c.z > 1) assert.ok(c.items.length <= 1)
}
function collide (item, time, jump = 0) {
  visit(16, 25, time)
  hunt.update(columns, [item.x, item.y + jump, item.z], time)
}
collide(spike, 1300, 1)
assert.equal(hunt.hearts, 3)
collide(spike, 1400)
assert.equal(hunt.hearts, 2)
assert.equal(hunt.score, 0)
collide(spike, 1800)
assert.equal(hunt.hearts, 2)
collide(spike, 3600)
assert.equal(hunt.hearts, 1)
collide(spike, 6100)
assert.equal(hunt.phase, 'down')
assert.equal(hunt.update(columns, spawn, 7800), true)
assert.equal(hunt.hearts, 3)

// Walk a continuous route from spawn using the real terrain collision masks.
const player = makePlayer((x, y, z) => {
  const c = columns.get((x >> 4) + ',' + (z >> 4))
  return y < 0 || !!(c.occupancy[(x & 15) + 16 * (z & 15)] & (1 << y))
}, ...spawn)
let now = 9000
for (const [tx, tz] of [[14,20],[13,16],[13,13],[6,13],[6,14],[6,13],[14,13],[16,6],[16,17],[23,17],[23,25],[21,27]]) {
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
