export const goal = 5
export const lives = 3

// The first star sits directly in the player's path. Keep a clear route
// through the meadow and roll the rest as the player explores.
const meadow = [
  [14, 20], [6, 14], [16, 6], [23, 17], [21, 27],
  [10, 15, true], [20, 22, true]
]

// Pick a straight stretch of level ground. Staying inside the home column
// keeps patrols stable when neighboring terrain loads or unloads.
function route (ground, index, danger) {
  const limit = danger ? 2 : 1
  function reach (step) {
    let n = 0
    while (n < limit) {
      const next = index + step * (n + 1)
      if (next < 0 || next >= 256 || (Math.abs(step) === 1 && (next >> 4) !== (index >> 4))) break
      if (ground[next] !== ground[index]) break
      n++
    }
    return n
  }
  const left = reach(-1), right = reach(1)
  const back = reach(-16), front = reach(16)
  const alongX = left + right >= back + front
  const min = alongX ? -left : -back
  const max = alongX ? right : front
  return { alongX, midpoint: (min + max) / 2, amplitude: (max - min) * (danger ? 0.5 : 0.34) }
}

export function makeHunt (seed = Math.random() * 0xffffffff) {
  const found = new Set()
  const game = { score: 0, hearts: lives, phase: 'play', message: '', visible: [], update }
  let until = 0
  let immune = 0
  let round = 0

  function populate (column) {
    const items = []
    const left = column.x * 16, back = column.z * 16
    function add (x, z, danger = false) {
      if (x < left || x >= left + 16 || z < back || z >= back + 16) return
      const index = (x - left) + (z - back) * 16
      const y = column.ground[index]
      if (!y) return
      items.push({
        homeX: x + 0.5, homeZ: z + 0.5, y, danger, id: x + ',' + z,
        phase: x * 1.7 + z * 2.3, ...route(column.ground, index, danger)
      })
    }
    if (left >= 0 && left < 32 && back >= 0 && back < 32) {
      for (const point of meadow) add(...point)
    }
    let state = seed ^ Math.imul(column.x, 374761393) ^ Math.imul(column.z, 668265263) ^ round
    function roll () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    // One random encounter per 16×16 column, with a margin at each edge.
    for (let i = 0; !items.length && i < 6; i++) {
      const x = left + 4 + Math.floor(roll() * 8)
      const z = back + 4 + Math.floor(roll() * 8)
      add(x, z, roll() < 0.4)
    }
    column.items = items
    column.round = round
  }

  function update (columns, feet, now, replay) {
    const [x, y, z] = feet
    if (game.phase !== 'play') {
      if (now < until || (game.phase === 'won' && !replay)) return false
      game.score = 0
      game.hearts = lives
      game.phase = 'play'
      found.clear()
      round++
      game.visible.length = 0
      game.message = 'Fresh start!'
      until = immune = now + 1800
      return true
    }
    const seconds = now / 1000
    if (now >= until) game.message = ''
    game.visible.length = 0
    for (const column of columns.values()) {
      if (Math.abs(column.x * 16 + 8 - x) > 40 || Math.abs(column.z * 16 + 8 - z) > 40) continue
      if (column.round !== round) populate(column)
      for (const item of column.items) {
        if (found.has(item.id)) continue
        // The renderer and contact checks use the same moving centers.
        const offset = item.midpoint + item.amplitude * Math.sin(seconds * (item.danger ? 0.95 : 1.55) + item.phase)
        item.wave = Math.sin(seconds * 3.5 + item.phase)
        item.x = item.homeX + (item.alongX ? offset : 0)
        item.z = item.homeZ + (item.alongX ? 0 : offset)
        const distance = (item.x - x) ** 2 + (item.z - z) ** 2
        if (distance > 32 * 32) continue
        item.distance = distance
        if (item.danger) {
          game.visible.push(item)
          if (distance > 0.8 ** 2 || y >= item.y + 0.8 || y < item.y - 0.9) {
            item.touching = false
          } else if (!item.touching && now >= immune) {
            item.touching = true
            game.hearts--
            game.message = game.score ? 'Ouch! Lost a star' : 'Ouch! Watch out!'
            game.score = Math.max(0, game.score - 1)
            immune = now + 2000
            until = now + 1200
            if (!game.hearts) {
              game.phase = 'down'
              until = now + 1600
              return false
            }
          }
        } else if (distance <= 1.15 ** 2 && y >= item.y - 1 && y <= item.y + 1.5) {
          found.add(item.id)
          game.score++
          game.message = '+1 star!'
          until = now + 800
          if (game.score === goal) {
            game.phase = 'won'
            until = now + 500
            return false
          }
        } else game.visible.push(item)
      }
    }
    // Transparent stars and spikes share one draw call. Paint the closest last.
    game.visible.sort((a, b) => b.distance - a.distance)
    return false
  }
  return game
}
