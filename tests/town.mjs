import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { settlementLife, shift } from '../libs/town.js'
import { blocks } from '../libs/blocks.js'
import { bellScene, advanceBell } from '../libs/bell.js'
import { beds, villagers } from '../libs/council.js'

let roof=true,saved
const world={solid:(x,y)=>roof && y===12,loaded:()=>true,kindAt:()=>blocks.craftingTable.index}
const game=makeBlast(world)
const gen={site:(x,z)=>({x,y:8,z,type:0}),sites:()=>[]}
const town=game.town=settlementLife(game,world,gen)
game.look={name:'Kit'}
game.quest={chapter:()=>5,state:{tasks:511}}
const {gear}=game
game.now=0
const square=[13,9,15]
town.bind(null,v=>saved=structuredClone(v))
town.tick(0,square,9)
const t=town.towns[0]
assert.equal(town.story().stage,0)
assert.equal(town.decide(0,'bell',1,[100,9,15],'Pip'),'Visit the town first')
assert.match(town.action('bell',8),/next clue/)
const {chat}=town
const select=pattern=>{
  const i=chat.current.answers.findIndex(([label])=>pattern.test(label))
  assert.ok(i>=0,pattern)
  chat.choose(i)
}
const meet=resident=>chat.meet({resident,home:'Hearthvale/'+resident})
meet(0)
select(/garden/)
assert.equal(town.story().who,2)
assert.equal(town.story().ready,false)
assert.equal(chat.current.name,'Bran')
assert.match(chat.current.line,/Bea/)
assert.equal(chat.current.history.length,1)
select(/Goodbye/)
assert.equal(chat.current,null)
meet(2)
assert.match(chat.current.line,/mint/)
select(/Goodbye/)
assert.equal(town.view().favor.id,4)
const code=town.view().favor.code
town.action('favor',code)
assert.equal(town.view().favor.active,true)
assert.match(town.action('favor',code),/Check/)
assert.match(town.action('supply',0),/Bring/)
gear.collect('Log',0,5)
assert.match(town.action('supply',0),/Delivery/)
assert.equal(town.story().ready,true)
assert.equal(gear.stats.wood,0)
assert.equal(gear.stats.gems,1)
assert.equal(town.view().favor.ready,true)
const finish=town.view().favor.code
town.action('favor',finish)
town.action('favor',finish)
assert.equal(gear.stats.gems,3)
assert.equal(town.view().trust,4)
assert.deepEqual(town.price({wood:5}),{wood:4})
meet(2)
select(/missing clapper/)
assert.equal(chat.current.name,'Bea')
assert.match(chat.current.line,/Kit/)
chat.close()
assert.equal(town.story().who,5)
town.action('bell',4)
assert.equal(town.story().ready,false)
town.tick(500,[120,9,15],9)
assert.equal(town.towns.length,2)
assert.equal(town.story().ready,true)
town.tick(1000,square,10)
town.action('bell',6)
town.action('bell',8)
assert.equal(town.story().title,'Homecoming')
const reload=settlementLife(game,world,gen)
reload.bind(saved)
assert.deepEqual(reload.story(),town.story())
assert.equal(reload.view().trust,town.view().trust)
town.zone([15,9,15],blocks.craftingTable.index)
town.tick(1500,square,10)
assert.equal(beds(t),12)
roof=false
town.tick(2000,square,10)
assert.equal(beds(t),10)
town.disaster(square,5,'blast','Kit')
assert.equal(beds(t),8)
t.policy=1
shift(t,false)
assert.equal(t.damage,0)
assert.equal(t.repairs,1)
const food=t.grain
town.recover(town.steal(square))
assert.equal(t.grain,food)
for (let i=0;i<4;i++) {
  t.timber=t.stone=20
  assert.match(town.action('project',i),/built/)
}
assert.equal(beds(t),14)
for (let i=0;i<100;i++) shift(t,i%48>24)
assert.ok(t.people>0 && t.people<=beds(t))
const routes=new Set()
for (let bits=0;bits<32;bits++) {
  const city={...t,path:[]}
  for (let i=0;i<5;i++) {
    city.orders++
    const s=bellScene(city,game.quest,2)
    assert.equal(s.ready,true)
    assert.match(s.line,/\?$/)
    assert.ok(s.lead.includes(villagers[s.who][0]))
    if (i>0) {
      const waiting=bellScene({...city,orders:city.startOrders,level:0},{chapter:()=>0},1)
      assert.equal(waiting.ready,false)
      assert.ok(waiting.guide && waiting.line!==s.line)
    }
    assert.ok(advanceBell(city,s,i*2+((bits>>i)&1)))
    assert.equal(advanceBell(city,bellScene(city,game.quest,2),i*2),undefined)
  }
  const end=bellScene(city,game.quest,2)
  routes.add(end.title+end.line)
}
assert.equal(routes.size,32)
let packet
game.coop={hosting:false,council:v=>packet=v}
town.action('policy',2)
assert.equal(packet.op,'policy')
const gems=gear.stats.gems
town.complete({ticket:packet.ticket+1,reward:2})
town.complete({ticket:packet.ticket,error:'Canceled'})
assert.equal(gear.stats.gems,gems)
town.reset()
assert.equal(town.story().stage,0)
console.log('Valley choices, favors, persistence, shelters, trade, co-op replies and all 32 paths passed')
