import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { settlementLife } from '../libs/town.js'
import { openLayout, markOpen } from '../libs/world-seed.js'

// Flat ground with an older world's village at spawn and a watchtower
// a short walk to the southeast.
const columns = new Map()
const kinds = new Uint8Array(8192)
kinds.fill(blocks.grass.index + 1, 8*256, 9*256)
const occupancy = new Uint32Array(256).fill(511)
for (let i=-1;i<4;i++) for (let j=-1;j<4;j++) columns.set(i+','+j,{kinds,occupancy})
const loaded = (x,z) => columns.has((x>>4)+','+(z>>4))
let pit = false
const world = {
  columns, loaded, edits: [], rebuild () {},
  solid: (x,y,z) => !loaded(x,z) || y <= (pit && Math.hypot(x-30,z-35)<8 ? -20 : 8)
}
const tower = {x:30,y:8,z:30,type:1,turn:0}
const gen = {site:()=>({x:1e9,z:1e9,type:-1}),sites:(i,j)=>!i && !j ? [tower] : []}
const game = makeBlast(world)
const town = game.gear.town = game.town = settlementLife(game,world,gen)
game.quest = {chapter:()=>0,state:{tasks:0},fight:{attack:()=>false},event(){}}
const { animals } = game.mobs
const eye = [22.5,10.6,24.5], feet = [22.5,9,24.5]
let now = 0
const run = (ms=1600) => { for (const end=now+ms;now<end;now+=100) game.update(now,null,feet,eye) }
run()
const people = animals.filter(m=>m.type==='villager')
const t = town.towns[0]
// Five neighbors walk the village. The smith keeps the market stall.
const residents = people.filter(m=>m.town)
assert.deepEqual(residents.map(m=>m.resident).sort(),[1,2,3,4,5])
assert.deepEqual(residents.map(m=>m.role).sort((a,b)=>a-b),[3,7,8,9,10])
for (const m of residents) assert.equal(m.name,town.name(t,m.resident))
assert.equal(town.name(t,0),'Bran')
// The scout stands at the tower door and stays there.
const scout = people.find(m=>m.place)
assert.equal(scout.place.kind,'tower')
assert.equal(scout.role,1)
assert.equal(scout.home,'@tower:30,30')
assert.deepEqual(scout.p.map(Math.floor),[30,9,35])
run(6000)
assert.ok(Math.hypot(scout.p[0]-30.5,scout.p[2]-35.5)<1.5)
assert.equal(town.locate(1),scout.name+' the scout is right here, at a watchtower. Visit by day.')

// A resident who dies leaves an empty household. The others stay.
const victim = residents.find(m=>m.resident===3)
town.fallen(victim)
animals.splice(animals.indexOf(victim),1)
run(40000)
assert.deepEqual(t.gone,[3])
assert.ok(!animals.some(m=>m.town && m.resident===3))
assert.equal(animals.filter(m=>m.town).length,4)
assert.match(town.locate(3),/^No engineer lives within a day’s walk/)

// With the doorstep blown away, the scout has nowhere to stand. The home
// is given up and the journal stops sending anyone there.
animals.splice(animals.indexOf(scout),1)
pit = true
run(3000)
assert.ok(!animals.some(m=>m.place))
assert.ok(town.gone('tower:30,30'))
assert.match(town.locate(1),/^No scout lives within a day’s walk/)

// The layout is remembered per world and per shared copy.
globalThis.localStorage = {getItem:k=>localStorage[k],setItem:(k,v)=>{localStorage[k]=v}}
assert.equal(openLayout('craft',false),false)
markOpen('craft',false)
assert.equal(openLayout('craft',false),true)
assert.equal(openLayout('craft',true),false)
console.log('Named residents, hermits at their doors, empty households, lost doorsteps and layout markers passed')
