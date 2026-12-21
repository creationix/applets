import { blocks } from './blocks.js'
import { materials } from './materials.js'

export const recipes = [
  { id: 'pick', name:'Pickaxe', uses:64, effect: 'Harvest rock and metals at 2× speed', icon: '⛏', cost: { wood: 2 } },
  { id: 'sword', name:'Stone sword', uses:64, effect: 'Deal double damage', icon: '⚔', cost: { wood: 1, stone: 2 } },
  { id: 'shield', name: 'Gem shield', effect: 'Block a hit every 7 seconds', icon: '🛡', cost: { stone: 3, gems: 1 } },
  { id:'axe', name:'Axe', uses:64, effect:'Cut wood twice as fast', icon:'🪓', cost:{wood:3} },
  { id:'shovel', name:'Shovel', uses:64, effect:'Dig soil, sand and snow at 2× speed', icon:'♠', cost:{wood:1} },
  { id:'shears', name:'Shears', uses:64, effect:'Cut leaves and fabric at 5× speed', icon:'✂', cost:{stone:2} },
  { id: 'magnet', name: 'Loot magnet', effect: 'Collect loot within 5 blocks', icon: '🧲', cost: { gems: 2 } }
]
export const handTools = recipes.filter(r => r.uses)
export const choices = [...recipes,
  { id:'bucket', name:'Bucket', effect:'Carry a water or lava source', icon:'🪣', cost:{wood:1,stone:2} },
  { id:'tnt', name:'TNT', effect:'Make a charge for the hotbar', icon:'💥', cost:{ wood:1, stone:1 } },
  { id:'mode', name:'Game mode', effect:'Switch between Creative and Survival', icon:'🌎', cost:{} }
]
const wood = new Set([blocks.oakLog, blocks.strippedOak, blocks.oakPlanks, blocks.bookshelf,
  blocks.craftingTable, blocks.barrel, blocks.spruce, blocks.cherry, blocks.parquet, blocks.stair, blocks.loom, blocks.musicBox].map(b => b.index))
const stone = new Set([blocks.stone, blocks.stoneBrick, blocks.mossBrick, blocks.slateBrick, blocks.basalt, blocks.cobblestone, blocks.furnace, blocks.furnaceOn].map(b => b.index))
export function makeGear (stats, sound) {
  const equipped = new Set()
  const durability = {}
  const inventory = new Map()
  const names = new Map(materials.map(m=>[m.name,m]))
  const resource = kind => wood.has(kind) ? 'wood' : stone.has(kind) ? 'stone' : null
  let write
  function snapshot () {
    return {survival:gear.survival, items:[...inventory], gems:stats.gems, equipped:[...equipped], durability:{...durability}}
  }
  function save () {
    gear.version++
    write?.(snapshot())
  }
  function bind (data, persist) {
    if (data) {
      gear.survival = data.survival !== false
      for (const [name,count] of data.items) {
        if ((name==='TNT' || name==='Bucket' || names.has(name)) && Number.isSafeInteger(count) && count>0) inventory.set(name,count)
      }
      for (const r of recipes) if (data.equipped.includes(r.id)) {
        if (r.uses) durability[r.id] = r.uses
        else equipped.add(r.id)
      }
      for (const tool of handTools) {
        const left = data.durability?.[tool.id]
        if (Number.isInteger(left) && left > 0 && left <= tool.uses) durability[tool.id] = left
      }
      stats.gems = Number.isSafeInteger(data.gems) ? data.gems : 0
      recount()
    }
    write = persist
  }
  function recount () {
    stats.wood = stats.stone = 0
    for (const [name,n] of inventory) {
      const key = resource(names.get(name)?.kind)
      if (key) stats[key] += n
    }
  }
  function count (name) { return inventory.get(name) || 0 }
  function collect (name,now) {
    inventory.set(name,count(name)+1)
    if (gear.survival) recount()
    notice('+1 '+name+'  ·  '+count(name)+' total',now)
    save()
    sound('pickup')
  }
  function take (name,now) {
    if (!gear.survival) return true
    if (!count(name)) {
      notice(name==='TNT' ? 'Craft TNT first' : 'Collect '+name+' first',now)
      return false
    }
    inventory.set(name,count(name)-1)
    recount()
    save()
    return true
  }
  function exchange (from,to,now) {
    if (gear.survival) {
      if (!count(from)) return false
      inventory.set(from,count(from)-1)
      inventory.set(to,count(to)+1)
    }
    notice(to==='Bucket' ? 'Empty bucket' : to+' bucket',now)
    save()
    return true
  }
  function toggleMode (now) {
    gear.survival = !gear.survival
    hold()
    recount()
    notice(gear.survival ? 'Survival · Mine to build' : 'Creative · Unlimited blocks',now)
    save()
  }
  function hold (id) {
    gear.held = id && (!gear.survival || durability[id]) ? id : undefined
  }
  function wear (now, id = gear.held) {
    if (!gear.survival || !id || !durability[id]) return
    if (--durability[id] === 0) {
      delete durability[id]
      if (gear.held === id) gear.held = undefined
      gear.reward = null
      notice(handTools.find(r => r.id === id).name + ' broke · Craft a new one', now)
      sound('hit')
    }
    save()
  }
  const gear = { hold, wear, durability, equipped, stats, message: '', until: 0, ready: 0, open: false, cursor: 0,
    exchange, notice, survival:true, version:0, bind, snapshot, count, collect, take, toggleMode, reset, mine, craft, loot, status, block, gem }
  function reset () {
    equipped.clear()
    hold()
    for (const tool of handTools) delete durability[tool.id]
    gear.survival = true
    inventory.clear()
    stats.gems = 0
    save()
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
    const key = resource(kind)
    if (!key) return
    stats[key]++
    notice('+1 ' + key + '  ·  ' + stats[key] + ' total', now)
  }
  function status (recipe) {
    if (recipe.id === 'mode') return gear.survival ? 'Survival' : 'Creative'
    if ((recipe.id==='tnt' || recipe.id==='bucket') && !gear.survival) return 'Unlimited'
    if (recipe.uses && !gear.survival) return 'Unlimited'
    if (durability[recipe.id]) return durability[recipe.id] + '/' + recipe.uses
    if (equipped.has(recipe.id)) return 'Equipped'
    return Object.entries(recipe.cost).every(([key,n]) => stats[key] >= n) ? 'Craft' : 'Need more'
  }
  function equip (recipe, now) {
    if (recipe.uses) durability[recipe.id] = recipe.uses
    else equipped.add(recipe.id)
    if (recipe.id === 'shield') gear.ready = 0
    gear.reward = recipe
    gear.rewardUntil = now + 4200
    notice(recipe.name + (recipe.uses ? ' in pack · Select in hotbar to use' : ' equipped'), now)
    save()
    sound('equip')
  }
  function craft (index, now) {
    const recipe = choices[index]
    if (recipe?.id==='mode' && !stats.respawn) {
      toggleMode(now)
      return true
    }
    if (!recipe || status(recipe) !== 'Craft' || stats.respawn) return false
    for (const [key,n] of Object.entries(recipe.cost)) {
      stats[key] -= n
      if (!gear.survival || key==='gems') continue
      let left = n
      for (const [name,total] of inventory) {
        if (resource(names.get(name)?.kind)!==key) continue
        const used = Math.min(left,total)
        inventory.set(name,total-used)
        left -= used
        if (!left) break
      }
    }
    if (recipe.id==='tnt' || recipe.id==='bucket') collect(recipe.name,now)
    else equip(recipe, now)
    return true
  }
  function gem (now, healed) {
    if (now >= gear.gemUntil) gear.gained = gear.healed = 0
    stats.gems++
    gear.gained++
    if (healed) gear.healed += healed
    gear.gemUntil = now + 2500
    save()
  }
  function loot (now) {
    const recipe = recipes.slice().reverse().find(r => !equipped.has(r.id) && !durability[r.id] && (gear.survival || !r.uses))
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
