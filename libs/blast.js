// Traverse the voxels crossed by a unit ray, including the empty cell on
// the near side of the selected face for placing charges.
export function aim (origin, direction, solid) {
  const p = Array.from(origin, Math.floor)
  const step = Array.from(direction, Math.sign)
  const stride = Array.from(direction, d => d ? Math.abs(1 / d) : Infinity)
  const next = p.map((n, i) => step[i] ? (n + (step[i] > 0 ? 1 : 0) - origin[i]) / direction[i] : Infinity)
  let axis = -1
  for (let distance = 0; distance <= 24;) {
    if (solid(...p)) {
      const near = p.slice()
      if (axis >= 0) near[axis] -= step[axis]
      return { p, near }
    }
    axis = next[0] < next[1] ? 0 : 1
    if (next[2] < next[axis]) axis = 2
    distance = next[axis]
    next[axis] += stride[axis]
    p[axis] += step[axis]
  }
  return null
}

const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2]
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])

export function makeBlast (world, sound = () => {}) {
  const charges = []
  const debris = []
  const game = { charges, debris, loaded: world.loaded, target: null, mining: null, update, rebuild }
  let lastMine = null
  function reset () {
    charges.length = debris.length = 0
    game.mining = game.target = null
    lastMine = null
    for (const p of [[8,9,15], [8,9,12], [5,9,12], [11,9,12]]) {
      charges.push({ p, due: Infinity })
    }
  }
  reset()
  function rebuild () {
    reset()
    world.rebuild()
  }

  function burst (p, now, boom) {
    const count = boom ? 60 : 10
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 2 * Math.PI
      const speed = (0.25 + Math.random()) * (boom ? 6 : 2)
      debris.push({ p, born: now, vx: Math.cos(angle) * speed,
        vy: Math.random() * (boom ? 9 : 3) + 1, vz: Math.sin(angle) * speed,
        size: (0.1 + Math.random() * 0.25) * (boom ? 1 : 0.55),
        color: boom ? 1 + i % 6 : 5 + i % 2 })
    }
    if (debris.length > 300) debris.splice(0, debris.length - 300)
    sound(boom ? 'boom' : 'break')
  }

  const chargeAt = p => charges.find(c => same(c.p, p))
  function occupied (x, y, z) {
    return world.solid(x, y, z) || charges.some(c => c.p[0] === x && c.p[1] === y && c.p[2] === z)
  }
  function update (now, input) {
    game.now = now
    while (debris.length && now - debris[0].born > 1100) debris.shift()
    for (let i = charges.length - 1; i >= 0; i--) {
      const { p, due } = charges[i]
      if (due > now) continue
      charges.splice(i, 1)
      world.edits.push([...p, 4])
      burst(p, now, true)
      for (const other of charges) {
        if (distance(p, other.p) <= 4) other.due = Math.min(other.due, now + 330)
      }
      if (game.mining && distance(p, game.mining.p) <= 4) game.mining = null
    }
    if (game.mining && now - game.mining.start >= 300) {
      const { p } = game.mining
      lastMine = p
      world.edits.push([...p, 0])
      burst(p, now, false)
      game.mining = null
      return
    }
    if (!input) {
      game.target = null
      lastMine = null
      return
    }
    const { origin, direction, mine, plant } = input
    const hit = aim(origin, direction, occupied)
    if (hit && !world.loaded(hit.p[0], hit.p[2])) {
      game.target = null
      return
    }
    game.target = hit?.p
    if (lastMine && !world.solid(...lastMine)) lastMine = null
    if (!hit || game.mining || (!mine && !plant)) return
    const { p, near } = hit
    if (plant) {
      if (charges.length < 32 && near[1] >= 1 && near[1] < 32 && !occupied(...near)) {
        charges.push({ p: near, due: Infinity })
        sound('hit')
      }
      return
    }
    const charge = chargeAt(p)
    if (charge) {
      if (!Number.isFinite(charge.due)) {
        charge.due = now + 850
        sound('fuse')
      }
    } else if ((!lastMine || !same(lastMine, p)) && p[1] > 0 && p[1] < 32) {
      game.mining = { p, start: now }
      sound('hit')
    }
  }
  return game
}
