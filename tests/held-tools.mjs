import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { miningPlan } from '../libs/mining.js'
import { handTools, choices } from '../libs/gear.js'

const rock = blocks.stone.index
const world = { loaded:()=>true, solid:(x,y,z)=>y<=8, kindAt:()=>rock, edits:[] }
const game = makeBlast(world)
const gear = game.gear
let saved
gear.bind(null,data=>{ saved=data })
for (let i=0;i<6;i++) gear.collect('Planks',0)
gear.collect('Handle',0)
gear.collect('Handle',0)
const recipe = choices.findIndex(r=>r.id==='pick')
assert.ok(gear.craft(recipe,1))
assert.equal(miningPlan(rock,gear).harvest,false)
gear.hold('pick')
const dig = { origin:[3.5,12,4.5], direction:[0,-1,0], mine:true }
game.update(50,dig)
assert.equal(game.mining.tool,'pick')
gear.hold()
game.update(1200,dig)
assert.equal(game.mining.tool,'hand')
assert.equal(world.edits.length,0)
assert.equal(gear.durability.pick,64)
gear.hold('pick')
game.update(1300,dig)
game.update(2450,dig)
assert.equal(gear.durability.pick,63)
assert.equal(game.drops[0].pickup,'Stone')
const old = makeBlast(world).gear
old.bind({...saved,equipped:['axe','shield']},()=>{})
assert.equal(old.durability.axe,64)
assert.deepEqual([...old.equipped],['shield'])
assert.equal(old.held,undefined)
const loaded = makeBlast(world).gear
loaded.bind(saved,()=>{})
assert.equal(loaded.durability.pick,63)
loaded.hold('pick')
assert.equal(loaded.craft(recipe,3000),false)
for (let i=0;i<63;i++) loaded.wear(3000+i)
assert.equal(loaded.held,undefined)
loaded.hold('pick')
assert.equal(miningPlan(rock,loaded).harvest,false)
assert.ok(loaded.craft(recipe,3100))
assert.equal(loaded.durability.pick,64)
loaded.toggleMode(3200)
for (const tool of handTools) {
  loaded.hold(tool.id)
  assert.equal(loaded.held,tool.id)
  loaded.wear(3300)
}
assert.equal(loaded.durability.pick,64)
console.log('Held tool effects, switching, wear, save, breakage, recrafting and Creative passed')
