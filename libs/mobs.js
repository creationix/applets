import { blocks } from './blocks.js'
import { makeSweep } from './player.js'

export const mobLimit = 14
const tau = Math.PI * 2
const meadow = [[6, 17, 'sheep'], [11, 16, 'pig'], [8, 18, 'chicken']]
const species = ['pig', 'sheep', 'chicken']

export function makeMobs (world, liquids, solid = world.solid) {
  const animals = []
  let last, nextSpawn = 0

  function reset () {
    animals.length = 0
    last = undefined
    nextSpawn = 0
  }

  function spawn (x, z, type, home, eye, now) {
    if (animals.length >= mobLimit || animals.some(m => m.home === home)) return
    const col = world.columns.get((x >> 4) + ',' + (z >> 4))
    if (!col?.kinds) return
    const slot = (x & 15) + (z & 15) * 16
    const y = 32 - Math.clz32(col.occupancy[slot])
    if (!y || y > 30 || solid(x, y, z) || liquids.get(x, y, z)) return
    const kind = col.kinds[slot + (y - 1) * 256] - 1
    if (kind !== blocks.grass.index && kind !== blocks.dirt.index) return
    x += 0.5
    z += 0.5
    const range = Math.hypot(eye[0] - x, eye[2] - z)
    if (range < 3 || range > 36) return
    const p = [x, y, z]
    const yaw = Math.atan2(eye[0] - x, eye[2] - z)
    const r = type === 'chicken' ? 0.26 : 0.43
    const height = type === 'chicken' ? 0.91 : type === 'sheep' ? 1.34 : 1.05
    animals.push({ type, p, home, x, z, r, height, yaw, goal: yaw, speed: 0, moving: false,
      sweep: makeSweep(solid, p, [-r, 0, -r], [r, height, r]),
      stride: 0, vy: 0, grounded: true, petUntil: 0, scared: 0,
      think: now + 1600 + Math.random() * 2000 })
  }

  function populate (eye, now) {
    for (const [x, z, type] of meadow) spawn(x, z, type, type, eye, now)
    // Visit nearer columns first. Stable home IDs survive remeshing and border crossings.
    const cx = Math.floor(eye[0] / 16), cz = Math.floor(eye[2] / 16)
    for (let ring = 0; ring <= 2 && animals.length < mobLimit; ring++) {
      for (let i = -ring; i <= ring; i++) {
        for (let j = -ring; j <= ring; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
          const x = cx + i, z = cz + j
          if (x === 0 && (z === 0 || z === 1)) continue
          let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263)
          h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
          const a = x * 16 + 3 + h % 10, b = z * 16 + 3 + (h >>> 8) % 10
          spawn(a, b, species[(h >>> 16) % 3], x + ',' + z, eye, now)
        }
      }
    }
  }

  function frighten ([x, y, z], now) {
    for (const m of animals) {
      const dx = m.p[0] - x - 0.5, dz = m.p[2] - z - 0.5
      const d = Math.hypot(dx, m.p[1] - y, dz)
      if (d >= 10) continue
      m.goal = Math.atan2(dx, dz)
      m.scared = now + 2200
      m.think = m.scared
      m.moving = true
      if (m.grounded) m.vy = 4 + (10 - d) * 0.5
    }
  }

  function update (now, eye, lure) {
    const dt = Math.min(0.1, (now - (last ?? now)) / 1000)
    last = now
    if (now >= nextSpawn) {
      populate(eye, now)
      nextSpawn = now + 500
    }
    for (let i = animals.length - 1; i >= 0; i--) {
      const m = animals[i], p = m.p
      const dx = eye[0] - p[0], dz = eye[2] - p[2]
      const distance = Math.hypot(dx, dz)
      const x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2])
      if (distance > 44 || !world.loaded(x, z) || world.solid(x, y, z)) {
        animals.splice(i, 1)
        continue
      }
      const fleeing = now < m.scared
      const following = lure && distance < 13 && !fleeing
      if (following || (!fleeing && now < m.petUntil)) {
        m.goal = Math.atan2(dx, dz)
        m.moving = following && distance > Math.max(2.1, Math.abs(eye[1] - p[1]) * 1.65)
        m.think = now + 350
      } else if (now >= m.think) {
        m.moving = !m.moving
        if (m.moving) {
          m.goal = Math.hypot(m.x - p[0], m.z - p[2]) > 5
            ? Math.atan2(m.x - p[0], m.z - p[2]) : Math.random() * tau
        }
        m.think = now + 1300 + Math.random() * 2300
      }
      const turn = Math.atan2(Math.sin(m.goal - m.yaw), Math.cos(m.goal - m.yaw))
      const rate = (fleeing ? 7 : 3.2) * dt
      m.yaw += Math.max(-rate, Math.min(rate, turn))
      const sx = Math.sin(m.yaw), sz = Math.cos(m.yaw)
      let walk = m.moving && Math.abs(turn) < 0.9
      if (walk && m.grounded) {
        const a = Math.floor(p[0] + sx * (m.r + 0.38))
        const b = Math.floor(p[2] + sz * (m.r + 0.38))
        const step = solid(a, y, b)
        const unsafe = !world.loaded(a, b) || liquids.hot(a, y, b) ||
          (!step && !world.solid(a, y - 1, b) && !world.solid(a, y - 2, b)) ||
          (step && (solid(a, y + 1, b) || solid(a, y + 2, b)))
        if (unsafe) {
          m.goal = m.yaw + Math.PI * 0.75
          walk = false
        } else if (step) m.vy = 7.7
        for (const other of animals) {
          if (other === m) continue
          const ox = other.p[0] - p[0], oz = other.p[2] - p[2]
          if (ox*sx + oz*sz > 0 && Math.hypot(ox, oz) < m.r + other.r + 0.25) walk = false
        }
      }
      const speed = !walk ? 0 : fleeing ? 3.9 : following ? 2.6 : 0.85
      m.speed += (speed - m.speed) * Math.min(1, dt * 9)
      const mx = m.sweep(0, sx * m.speed * dt)
      p[0] += mx
      const mz = m.sweep(2, sz * m.speed * dt)
      p[2] += mz
      m.stride += Math.hypot(mx, mz) * (m.type === 'chicken' ? 12 : 7)
      const dy = (m.vy - 11 * dt) * dt
      m.vy = Math.max(-25, m.vy - 22 * dt)
      const travel = m.sweep(1, dy)
      p[1] += travel
      m.grounded = dy < 0 && travel !== dy
      if (travel !== dy) m.vy = 0
    }
  }

  // Clip the aim ray against each body, stopping at the first terrain hit.
  function pet (origin, direction, hit, now) {
    let nearest, limit = 24
    for (const m of animals) {
      let enter = 0, exit = limit
      for (let axis = 0; axis < 3; axis++) {
        const d = direction[axis], o = origin[axis]
        const low = m.p[axis] - (axis === 1 ? 0 : m.r + 0.1)
        const high = m.p[axis] + (axis === 1 ? m.height : m.r + 0.1)
        if (Math.abs(d) < 1e-7) {
          if (o < low || o > high) exit = -1
          continue
        }
        if (hit && hit.p[axis] !== hit.near[axis]) {
          exit = Math.min(exit, (Math.max(hit.p[axis], hit.near[axis]) - o) / d)
        }
        const a = (low - o) / d, b = (high - o) / d
        enter = Math.max(enter, Math.min(a, b))
        exit = Math.min(exit, Math.max(a, b))
      }
      if (enter <= exit) {
        limit = enter
        nearest = m
      }
    }
    if (!nearest) return false
    if (nearest.petUntil <= now) {
      nearest.petUntil = now + 1300
      if (nearest.grounded) nearest.vy = 3.9
    }
    return true
  }
  return { animals, reset, update, frighten, pet }
}
