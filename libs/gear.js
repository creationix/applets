import { blocks } from './blocks.js'
import { materials } from './materials.js'

export const recipes = [
  { id: 'pick', name:'Pickaxe', uses:64, effect: 'Harvest rock and metals at 2× speed', icon: '⛏', cost: {handle:1, wood:3} },
  { id: 'sword', name:'Stone sword', uses:64, effect: 'Deal double damage', icon: '⚔', cost: {handle:1, stone:5, copper:1} },
  { id: 'shield', name: 'Gem shield', effect: 'Block a hit every 7 seconds', icon: '🛡', cost: {coil:1, stone:6, gems:3}, creativeCost:{stone:3,gems:1} },
  { id:'axe', name:'Axe', uses:64, effect:'Cut wood twice as fast', icon:'🪓', cost: {handle:1, stone:4} },
  { id:'shovel', name:'Shovel', uses:64, effect:'Dig soil, sand and snow at 2× speed', icon:'♠', cost: {handle:1, wood:2} },
  { id:'shears', name:'Shears', uses:64, effect:'Cut leaves and fabric at 5× speed', icon:'✂', cost: {cord:1, copper:2} },
  { id: 'magnet', name: 'Loot magnet', effect: 'Collect loot within 5 blocks', icon: '🧲', cost: {coil:2, gems:4}, creativeCost:{gems:2} }
]
export const handTools = recipes.filter(r => r.uses)
const parts = [
  { id:'cord', name:'Cord', effect:'Bind handles, tools and fuses', icon:'➰', cost:{fiber:3} },
  { id:'handle', name:'Handle', effect:'Fit a pickaxe, axe, sword or shovel', icon:'🪵', cost:{cord:1, wood:2} },
  { id:'coil', name:'Coil', effect:'Power a shield or loot magnet', icon:'🌀', cost:{copper:2, crystal:1} }
]
const partNames = new Set(parts.map(r=>r.name))
// Each player picks how hard monsters and guardians are for them. `harm`
// scales the hearts a hit costs, and `slack` the length of every warning
// and opening. The last choice on a device starts its next world.
export const levels = ['Easy','Normal','Hard']
export const harm = [.5,1,1.5], slack = [1.35,1,.75]
// Node warns when its own localStorage is touched, so only a page asks for one.
const store = globalThis.document && globalThis.localStorage
function remembered () {
  try {
    const n = Number(store?.getItem('craft.monsters') ?? 1)
    return levels[n] ? n : 1
  } catch { return 1 }
}
export const choices = [...parts, ...recipes,
  { id:'bucket', name:'Bucket', effect:'Carry a water or lava source', icon:'🪣', cost: {cord:1, copper:3} },
  { id:'tnt', name:'TNT', effect:'Make a charge for the hotbar', icon:'💥', cost: {cord:1, sand:3, crystal:1} },
  { id:'mode', name:'Game mode', effect:'Switch between Creative and Survival', icon:'🌎', cost:{} }
]
const wood = new Set([blocks.oakLog, blocks.strippedOak, blocks.oakPlanks, blocks.bookshelf,
  blocks.craftingTable, blocks.barrel, blocks.spruce, blocks.cherry, blocks.parquet, blocks.stair, blocks.loom, blocks.musicBox].map(b => b.index))
const stone = new Set([blocks.stone, blocks.sandstone, blocks.limestone, blocks.shale, blocks.marble, blocks.granite, blocks.gabbro,
  blocks.stoneBrick, blocks.mossBrick, blocks.slateBrick, blocks.basalt, blocks.cobblestone, blocks.furnace, blocks.furnaceOn].map(b => b.index))
const baseResource = kind => wood.has(kind) ? 'wood' : stone.has(kind) ? 'stone' : null
const resources = new Map(materials.map(({name,kind})=>[name,
  baseResource(kind) || (['Leaves','Fir','Hay'].includes(name) ? 'fiber' :
  ['Copper','Patina'].includes(name) ? 'copper' :
  ['Sand','Crystal'].includes(name) ? name.toLowerCase() : null)]))
for (const part of parts) resources.set(part.name,part.id)
export const sources = {
  wood:'Chop logs or planks', stone:'Mine rock with a pickaxe', fiber:'Gather leaves, fir or hay',
  copper:'Use a pickaxe on copper in cave floors or on roofs', crystal:'Mine blue cave crystals with a pickaxe',
  sand:'Dig sand by ponds', gems:'Defeat monsters or open chests'
}
for (const part of parts) sources[part.id]='Craft '+part.name+' first'
export function ingredients (cost, have={}) {
  return Object.entries(cost).map(([key,n]) => {
    const amount = n-(have[key] || 0)
    const label = key==='gems' && amount===1 ? 'gem' : key==='coil' && amount>1 ? 'coils' : key
    return amount>0 ? amount+' '+label : ''
  }).filter(Boolean).join(' + ')
}
export function hint (recipe,gear) {
  const cost = gear.cost(recipe)
  const missing = Object.keys(cost).find(key=>cost[key]>gear.stats[key])
  return sources[missing] || recipe.effect
}
export function makeGear (stats, sound) {
  const equipped = new Set()
  const durability = {}
  const inventory = new Map()
  let write
  const record = {badges:[],kit:[],off:[],placed:0,built:0}
  function snapshot () {
    return {record:{...record,badges:[...record.badges],kit:[...record.kit],off:[...record.off]},survival:gear.survival, level:gear.level, items:[...inventory], gems:stats.gems, equipped:[...equipped], durability:{...durability}}
  }
  function save () {
    gear.version++
    write?.(snapshot())
  }
  function bind (data, persist) {
    if (data) {
      if (data.record) Object.assign(record,data.record)
      gear.survival = data.survival !== false
      if (levels[data.level]) gear.level = data.level
      for (const [name,count] of data.items) {
        if ((name==='TNT' || name==='Bucket' || resources.has(name)) && Number.isSafeInteger(count) && count>0) inventory.set(name,count)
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
    for (const key in sources) if (key!=='gems') stats[key]=0
    for (const [name,n] of inventory) {
      const key = resources.get(name)
      if (key) stats[key] += n
    }
  }
  function count (name) { return inventory.get(name) || 0 }
  function collect (name,now,amount=1) {
    inventory.set(name,count(name)+amount)
    if (gear.survival) {
      recount()
      gear.onCollect?.(name)
    }
    gear.quest?.event('collect')
    notice('+'+amount+' '+name+'  ·  '+count(name)+' total',now)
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
  function setLevel (n, now) {
    if (!levels[n]) return
    gear.level = n
    try { store?.setItem('craft.monsters',String(n)) } catch {}
    notice('Monsters · '+levels[n],now)
    save()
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
  // Pay on takeoff only. A paid flight can hover, resume from a save
  // and end safely even if that was the player's last gem.
  function toggleFlight (flying,now) {
    if (flying || !gear.flight || stats.respawn) return false
    if (gear.freeFlight) return true
    if (!spend({gems:1})) {
      notice('Comet boots need 1 gem to fly',now)
      return false
    }
    save()
    notice('Flying · −1 gem · Double-tap Jump to dive',now)
    sound('equip')
    return true
  }
  const gear = { record,save,spend,toggleFlight,tier:0,
    has:id=>record.kit.includes(id) && !record.off.includes(id),
    get freeFlight () { return !gear.survival || gear.tier===5 },
    get flight () { return gear.freeFlight || gear.has('comet') },
    hold, wear, durability, equipped, stats, message: '', until: 0, ready: 0, open: false, cursor: 0,
    exchange, notice, cost, survival:true, level:remembered(), setLevel, version:0, bind, snapshot, count, collect, take, toggleMode, reset, mine, craft, loot, status, block, gem }
  function reset () {
    equipped.clear()
    hold()
    for (const tool of handTools) delete durability[tool.id]
    gear.survival = true
    inventory.clear()
    Object.assign(record,{kit:[],off:[],built:0})
    gear.quest?.reset()
    stats.gems = 0
    recount()
    save()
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
  function mine (kind, now, point) {
    if (kind === blocks.treasure.index) {
      const marked = stats.trail?.chest
      gear.quest?.event('chest')
      return loot(now,marked && marked.every((v,i)=>v===point?.[i]))
    }
    const key = baseResource(kind)
    if (!key) return
    stats[key]++
    notice('+1 ' + key + '  ·  ' + stats[key] + ' total', now)
  }
  function cost (recipe) {
    return !gear.survival && recipe.creativeCost || recipe.cost
  }
  function status (recipe) {
    if (recipe.id === 'mode') return gear.survival ? 'Survival' : 'Creative'
    if (partNames.has(recipe.name) && !gear.survival) return 'Not needed'
    if ((recipe.id==='tnt' || recipe.id==='bucket') && !gear.survival) return 'Unlimited'
    if (recipe.uses && !gear.survival) return 'Unlimited'
    if (durability[recipe.id]) return durability[recipe.id] + '/' + recipe.uses
    if (equipped.has(recipe.id)) return 'Equipped'
    return Object.entries(cost(recipe)).every(([key,n]) => stats[key] >= n) ? 'Craft' : 'Need more'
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
    if (!recipe || stats.respawn || status(recipe)!=='Craft') return false
    if (!spend(cost(recipe))) return false
    if (recipe.id==='pick') gear.quest?.event('pick')
    if (partNames.has(recipe.name) || recipe.id==='tnt' || recipe.id==='bucket') collect(recipe.name,now)
    else equip(recipe, now)
    return true
  }
  function spend (price) {
    if (Object.entries(price).some(([k,n])=>!(stats[k]>=n))) return false
    for (const [key,n] of Object.entries(price)) {
      stats[key] -= n
      if (!gear.survival || key==='gems') continue
      let left = n
      for (const [name,total] of inventory) {
        if (resources.get(name)!==key) continue
        const used = Math.min(left,total)
        inventory.set(name,total-used)
        left -= used
        if (!left) break
      }
    }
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
  function loot (now, buried=false) {
    if (gear.survival) {
      collect(buried ? 'Coil' : 'Copper',now)
      gem(now,false)
      return
    }
    const recipe = recipes.slice().reverse().find(r => !r.uses && !equipped.has(r.id))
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
