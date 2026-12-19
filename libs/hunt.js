export const goal = 5
export const lives = 3

// The first star sits directly in the player's path. Keep a clear route
// through the meadow and roll the rest as the player explores.
const meadow = [
  [14, 20], [11, 16], [8, 13], [5, 16], [9, 20], [17, 15], [20, 21],
  [11, 19, true], [15, 16, true], [6, 14, true], [18, 22, true]
]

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
      const y = column.ground[(x - left) + (z - back) * 16]
      if (!y) return
      items.push({ x: x + 0.5, y, z: z + 0.5, danger, id: x + ',' + z })
    }
    for (const point of meadow) add(...point)
    let state = seed ^ Math.imul(column.x, 374761393) ^ Math.imul(column.z, 668265263) ^ round
    function roll () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (let i = 0; i < 4; i++) {
      const x = left + (i % 2) * 8 + 1 + Math.floor(roll() * 6)
      const z = back + (i >> 1) * 8 + 1 + Math.floor(roll() * 6)
      if (x >= 2 && x <= 23 && z >= 10 && z <= 28) continue
      if (Math.hypot(x - 8, z - 14) < 6) continue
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
    if (now >= until) game.message = ''
    game.visible.length = 0
    for (const column of columns.values()) {
      if (Math.abs(column.x * 16 + 8 - x) > 40 || Math.abs(column.z * 16 + 8 - z) > 40) continue
      if (column.round !== round) populate(column)
      for (const item of column.items) {
        if (found.has(item.id)) continue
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
