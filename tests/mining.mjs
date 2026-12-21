import assert from 'node:assert/strict'
import { miningPlan } from '../libs/mining.js'
import { blocks } from '../libs/blocks.js'
import { choices } from '../libs/gear.js'
import { makeBlast } from '../libs/blast.js'
import { materials } from '../libs/materials.js'

const world = {solid:(x,y,z)=>y<=8,loaded:()=>true,edits:[],kindAt:()=>blocks.stone.index}
const game = makeBlast(world)
game.apply('plant',[8,9,15])
const g=game.gear
const dig = (name,...args)=>miningPlan(blocks[name].index,g,...args)
assert.equal(dig('stone').duration,7500)
assert.equal(dig('stone').harvest,false)
assert.equal(dig('dirt').duration,750)
assert.equal(dig('oakLog').duration,3000)
g.durability.axe = 64
g.hold('axe')
assert.equal(dig('oakLog').duration,1500)
assert.equal(dig('stone').duration,7500)
g.durability.pick = 64
g.hold('pick')
assert.equal(dig('stone').duration,1150)
assert.equal(dig('stone').harvest,true)
assert.equal(dig('dirt',true,true).duration,18750)
g.durability.shovel = 64
g.hold('shovel')
assert.equal(dig('dirt').duration,400)
const ray = {origin:[8.5,12,15.5],direction:[0,-1,0]}
game.update(0,{...ray,mine:true})
assert.equal(game.charges[0].due,Infinity)
game.update(350,{...ray,mine:true})
assert.equal(game.charges.length,0)
assert.equal(game.drops[0].pickup,'TNT')
assert.equal(world.edits.length,0)
const feet = [3.5,9,2.5], eye=[3.5,10.62,2.5]
const aim={...ray,origin:[3.5,12,4.5]}
const bucket={...aim,bucket:true,build:true}
for (const type of ['water','lava']) {
  game.liquids.reset()
  game.liquids.pour(3,9,4,type)
  game.update(400,bucket,feet,eye)
  if (type==='water') {
    assert.ok(game.liquids.source(3,9,4))
    for (const item of ['Cord','Copper','Copper','Patina']) g.collect(item,401)
    assert.ok(g.craft(choices.findIndex(r=>r.id==='bucket'),402))
    game.update(405,bucket,feet,eye)
  }
  assert.equal(game.liquids.source(3,9,4),false)
  assert.equal(g.count('Bucket'),0)
  const material=materials.findIndex(m=>m.liquid===type)
  assert.equal(g.count(materials[material].name),1)
  game.update(410,{...aim,origin:[6.5,12,4.5],material,build:true},feet,eye)
  assert.ok(game.liquids.source(6,9,4))
  assert.equal(g.count('Bucket'),1)
  assert.equal(g.count(materials[material].name),0)
}
g.toggleMode(500)
game.update(510,{...aim,origin:[6.5,12,4.5],mine:true},feet,eye)
game.update(850,null,feet,eye)
assert.equal(game.liquids.source(6,9,4),false)
for (const type of ['water','lava']) {
  game.liquids.reset()
  game.liquids.pour(3,9,4,type)
  let slot = 'Bucket'
  const swap = name => { slot = name }
  game.update(900,{...bucket,swap},feet,eye)
  assert.equal(game.liquids.source(3,9,4),false)
  const material=materials.findIndex(m=>m.liquid===type)
  assert.equal(slot,materials[material].name)
  game.update(910,{...aim,material,build:true,filled:true,swap},feet,eye)
  assert.ok(game.liquids.source(3,9,4))
  assert.equal(slot,'Bucket')
}
console.log('Tool timing, TNT recovery, bucket crafting, carrying both liquids and Creative drainage passed')
