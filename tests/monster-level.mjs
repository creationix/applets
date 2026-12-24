import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { levels, harm, slack } from '../libs/gear.js'
import { pursue, open } from '../libs/combat.js'
import { encounter } from '../libs/guardian.js'

assert.deepEqual(levels,['Easy','Normal','Hard'])
const world = {solid:(x,y,z)=>y<=8,loaded:()=>true,edits:[],kindAt:()=>blocks.dirt.index}
const game = makeBlast(world)
const { gear } = game, stats = game.mobs.stats
gear.survival = true

// A new player starts on Normal. The choice is saved with the player and
// comes back, and a broken save can't set a level that doesn't exist.
assert.equal(gear.level,1)
let saved
gear.bind(null,data => { saved=data })
gear.setLevel(0,1000)
assert.equal(gear.level,0)
assert.equal(saved.level,0)
assert.equal(gear.message,'Monsters · Easy')
gear.setLevel(7,1000)
assert.equal(gear.level,0)
const other = makeBlast(world).gear
other.bind({...saved,level:2})
assert.equal(other.level,2)
other.bind({...saved,level:9})
assert.equal(other.level,2)

// Monsters and guardians cost half a heart on Easy, one on Normal and one
// and a half on Hard. Falls, fire, water and blasts cost the same on all three.
let now = 10000
const lose = (cause,damage=1) => {
  stats.hearts = 5
  stats.immune = 0
  game.mobs.hurtPlayer(now+=5000,damage,cause)
  return 5-stats.hearts
}
for (const [level,cost] of [[0,.5],[1,1],[2,1.5]]) {
  gear.setLevel(level,now)
  assert.equal(lose('guardian'),cost)
  assert.equal(lose('bandit'),cost)
  assert.equal(lose(undefined),cost,'A hit passed on by the host counts as a monster')
  assert.equal(lose('ram',1.5),1.5*cost)
  for (const cause of ['fall','burn','drown','blast']) assert.equal(lose(cause),1)
}
// Creative still takes a quarter.
gear.setLevel(2,now)
gear.survival = false
assert.equal(lose('guardian'),.375)
gear.survival = true

// A monster's warning, its opening and its wait before the next attack all
// stretch on Easy and shrink on Hard.
const clear = () => true, noop = () => {}
const roll = Math.random
try {
  Math.random = () => 0
  const spans = slack.map(give => {
    const ram = {type:'ram',p:[0,0,0],grounded:true,ready:0,slack:give}
    pursue(ram,1000,[0,0,5],5,0,false,clear,noop,noop)
    const warning = ram.warning-1000
    open(ram,1000,1400)
    return [warning,Math.round(ram.exposed-1000)]
  })
  assert.deepEqual(spans,[[1080,2174],[800,1610],[600,1208]])
  // A monster with no level set behaves as on Normal.
  const plain = {type:'ram',p:[0,0,0],grounded:true,ready:0}
  pursue(plain,1000,[0,0,5],5,0,false,clear,noop,noop)
  assert.equal(plain.warning,1800)
} finally { Math.random = roll }

// A guardian's warning is as long as the player's own level makes it.
function warning (level) {
  const hits = []
  const fight = encounter({gear:{survival:true,level,notice:noop},mobs:{hurtPlayer:(t,n,cause) => hits.push([n,cause])}},noop,noop)
  const state = {wins:0,hp:24}
  let length = 0
  for (let t=0;t<4000;t+=10) {
    fight.tick([0,10,0],state,[0,10,3],t)
    if (fight.warn) length += 10
    else if (length) break
  }
  assert.equal(hits.length,1,'Standing still is hit once')
  return length
}
const [easy,normal,hard] = [0,1,2].map(warning)
assert.ok(Math.abs(normal-1100)<=20,'Normal warns for '+normal)
assert.ok(Math.abs(easy-1100*1.35)<=20,'Easy warns for '+easy)
assert.ok(Math.abs(hard-1100*.75)<=20,'Hard warns for '+hard)
console.log('Monster levels save, scale hits from monsters and guardians only, and stretch or trim every warning and opening')
