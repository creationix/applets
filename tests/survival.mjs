import assert from 'node:assert/strict'
import { makeBlast, maxCharges } from '../libs/blast.js'
import { materials } from '../libs/materials.js'
import { choices } from '../libs/gear.js'
const world = {
  solid: (x,y,z) => y<=8 || (x===2 && y===9 && z===0 && !world.edits.length),
  loaded:()=>true, edits:[], kindAt:()=>materials[0].kind, placed:[],
  place (...args) { this.placed.push(args) },
  rebuild () {}
}
const game = makeBlast(world)
const {gear} = game
let saved
gear.bind(null, data=> { saved = JSON.parse(JSON.stringify(data)) })
const feet=[.5,9,.5], eye=[.5,10.62,.5]
const act=(t,input)=>game.update(t,input,feet,eye)
const place={build:true,material:0,origin:eye,direction:[1,-1,0]}
assert.equal(gear.survival,true)
act(0,place)
assert.equal(world.placed.length,0)
const swing={mine:true,origin:eye,direction:[.8944,-.4472,0]}
act(1,swing)
assert.equal(game.mining.duration,3000)
act(301)
assert.equal(game.mining,null)
act(400,swing)
act(3400,swing)
assert.equal(game.drops[0].pickup,'Planks')
assert.equal(gear.count('Planks'),0)
act(4200)
assert.equal(gear.count('Planks'),0)
feet[0]=2.5
act(4250)
assert.equal(gear.count('Planks'),1)
assert.equal(gear.stats.wood,1)
feet[0]=.5
act(4300,place)
act(4350,place)
assert.equal(world.placed.length,1)
assert.equal(gear.stats.wood,0)
for (const name of ['Cord','Sand','Sand','Sand','Crystal']) gear.collect(name,4400)
assert.ok(gear.craft(choices.findIndex(c=>c.id==='tnt'),4500))
assert.equal(gear.count('TNT'),1)
assert.equal(gear.count('Cord'),0)
assert.equal(gear.count('Sand'),0)
gear.toggleMode(4600)
act(4700,place)
assert.equal(world.placed.length,2)
game.mobs.hurtPlayer(4900)
assert.equal(gear.stats.hearts,4.75)
const loaded=makeBlast(world)
loaded.gear.bind(saved,()=>{})
assert.equal(loaded.gear.survival,false)
assert.equal(loaded.gear.count('TNT'),1)
loaded.rebuild()
assert.equal(loaded.gear.survival,true)
assert.equal(loaded.gear.count('TNT'),0)
for (let i=0;i<=320;i++) game.apply('plant',[i,14,0])
assert.equal(game.charges.length,320)
assert.equal(maxCharges,320)
console.log('Survival mining, pickup, placement, crafting, Creative, mode saves and 320 TNT passed')
