import assert from 'node:assert/strict'
import { createWorld } from '../libs/world.js'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { stackLimit } from '../libs/salvage.js'

const next = createWorld('craft',()=>null)
const stacks = [], edits = []
const gold = blocks.gold.index
// Thirty placed blocks straddling four columns high above the village.
for (let x=13;x<19;x++) for (let z=14;z<19;z++) edits.push([x,55,z,0,gold])
next([16,56,16],edits,1,stacks)
assert.equal(stacks.length,0)
const roll = Math.random
let calls=0
try {
  Math.random=()=>++calls%3===0 ? .2 : .8
  const tnt=[16,55,16,4]
  next([16,56,16],[tnt,tnt],1,stacks)
  assert.equal(calls,30)
  assert.equal(stacks.length,1)
  assert.equal(stacks[0].kind,gold)
  assert.equal(stacks[0].count,10)
  assert.ok(stacks[0].p[1]<55)
  const impact = [16,55,16,3,'impact']
  const loot = []
  next([16,56,16],[...edits,impact,impact],1,loot)
  assert.equal(calls,30+edits.filter(([x,,z])=>Math.hypot(x-16,z-16)<=3).length)
  assert.equal(loot[0].count,Math.floor((calls-30)/3))
  const before = calls
  next([16,56,16],[[16,-10,16,0]],1,stacks)
  assert.equal(calls,before,'mining does not roll blast loot')
} finally { Math.random=roll }

const world = {edits:[],loaded:()=>true,solid:()=>true,rebuild(){}}
const game = makeBlast(world)
const [x,y,z] = stacks[0].p
const feet = [x+.5,y,z+.5]
game.update(0,null)
world.salvage(stacks)
game.update(500,null,feet)
assert.equal(game.gear.count('Gold'),0)
game.update(800,null,feet)
assert.equal(game.gear.count('Gold'),10)
assert.equal(game.piles.length,0)
assert.match(game.gear.message,/\+10 Gold/)
const players = new Map([[7,{feet,survival:true}]])
const sent = []
game.coop={hosting:true,players,award:(...args)=>sent.push(args)}
world.salvage(stacks)
game.update(1600,null,[feet[0]+.5,y,feet[2]])
game.update(1700,null,feet)
assert.deepEqual(sent,[[7,gold,10]])
assert.equal(game.gear.count('Gold'),10)
players.clear()
game.drops.push({item:'gem',p:[0,0,0],due:90000})
for (let i=0;i<100;i++) world.salvage([{p:[i*10,1,0],kind:gold,count:1}])
assert.equal(game.piles.length,stackLimit)
assert.equal(game.drops.length,1)
game.update(32000,null)
assert.equal(game.piles.length,0)
game.coop={hosting:false}
world.salvage(stacks)
assert.equal(game.piles.length,0)
console.log('TNT salvage rolls, stacks, collection, co-op ownership and expiry passed')
