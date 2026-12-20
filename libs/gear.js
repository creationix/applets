import { blocks } from './blocks.js'

export const recipes = [
  { id: 'pick', name: 'Quick pick', effect: 'Mine twice as fast', icon: '⛏', cost: { wood: 2 } },
  { id: 'sword', name: 'Stone sword', effect: 'Deal double damage', icon: '⚔', cost: { wood: 1, stone: 2 } },
  { id: 'shield', name: 'Gem shield', effect: 'Block a hit every 7 seconds', icon: '🛡', cost: { stone: 3, gems: 1 } },
  { id: 'magnet', name: 'Loot magnet', effect: 'Collect loot within 5 blocks', icon: '🧲', cost: { gems: 2 } }
]
const wood = new Set([blocks.oakLog, blocks.strippedOak, blocks.oakPlanks, blocks.bookshelf,
  blocks.craftingTable, blocks.barrel, blocks.spruce, blocks.cherry, blocks.parquet, blocks.stair, blocks.loom, blocks.musicBox].map(b => b.index))
const stone = new Set([blocks.stone, blocks.stoneBrick, blocks.mossBrick, blocks.slateBrick, blocks.basalt, blocks.cobblestone, blocks.furnace, blocks.furnaceOn].map(b => b.index))
export function makeGear (stats, sound) {
  const equipped = new Set()
  const gear = { equipped, stats, message: '', until: 0, ready: 0, open: false, cursor: 0,
    reset, mine, craft, loot, status, block, gem }
  function reset () {
    equipped.clear()
    stats.wood = stats.stone = 0
    gear.ready = gear.until = gear.cursor = 0
    gear.open = false
    gear.message = ''
    gear.reward = null
    gear.gemUntil = gear.rewardUntil = 0
  }
  function notice (text, now) {
    gear.message = text
    gear.until = now + 1600
  }
  function mine (kind, now) {
    if (kind === blocks.treasure.index) return loot(now)
    const resource = wood.has(kind) ? 'wood' : stone.has(kind) ? 'stone' : null
    if (!resource) return
    stats[resource]++
    notice('+1 ' + resource + '  ·  ' + stats[resource] + ' total', now)
  }
  function status (recipe) {
    if (equipped.has(recipe.id)) return 'Equipped'
    return Object.entries(recipe.cost).every(([key,n]) => stats[key] >= n) ? 'Craft' : 'Need more'
  }
  function equip (recipe, now) {
    equipped.add(recipe.id)
    if (recipe.id === 'shield') gear.ready = 0
    gear.reward = recipe
    gear.rewardUntil = now + 4200
    notice(recipe.name + ' equipped', now)
    sound('equip')
  }
  function craft (index, now) {
    const recipe = recipes[index]
    if (!recipe || status(recipe) !== 'Craft' || stats.respawn) return false
    for (const [key,n] of Object.entries(recipe.cost)) stats[key] -= n
    equip(recipe, now)
    return true
  }
  function gem (now, healed) {
    if (now >= gear.gemUntil) gear.gained = gear.healed = 0
    stats.gems++
    gear.gained++
    if (healed) gear.healed++
    gear.gemUntil = now + 2500
  }
  function loot (now) {
    const recipe = recipes.slice().reverse().find(r => !equipped.has(r.id))
    if (recipe) equip(recipe, now)
    else {
      gem(now,false)
      sound('gem')
    }
  }
  function block (now) {
    if (!equipped.has('shield') || now < gear.ready) return false
    gear.ready = now + 7000
    notice('Shield blocked a hit!', now)
    sound('hit')
    return true
  }
  reset()
  return gear
}
