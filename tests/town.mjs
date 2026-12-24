import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { settlementLife } from '../libs/town.js'
import { bellScene, advanceBell } from '../libs/bell.js'
import { projects, supplies, request, villagers } from '../libs/council.js'
import { mill, lodge, observatory } from '../libs/regional.js'
import terrain from '../libs/chunk-data.js'

let saved
const world={solid:()=>false,loaded:()=>true}
const game=makeBlast(world)
// An older world: the village is at spawn and everyone else lives apart.
const lots={
  '2,0':[{x:140,y:8,z:10,type:0,turn:0,build:mill}],
  '4,0':[{x:270,y:8,z:10,type:0,turn:0,build:mill}],
  '0,2':[{x:10,y:8,z:140,type:1,turn:0}],
  '-2,0':[{x:-120,y:8,z:12,type:0,turn:0,build:lodge},{x:-110,y:8,z:-10,type:1,turn:0}],
  '0,-2':[{x:12,y:20,z:-120,type:0,turn:0,build:observatory}]
}
const gen={site:(x,z)=>Math.hypot(x-120,z-15)<20 ? {x:120,y:8,z:15,type:0} : {x:1e9,z:1e9,type:-1},sites:(i,j)=>lots[i+','+j]||[]}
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
assert.match(town.decide(0,'bell',1,[100,9,15],'Pip'),/^Find \w+ the smith first$/)
assert.match(town.action('bell',8),/next clue/)
const {chat}=town
const select=pattern=>{
  const i=chat.current.answers.findIndex(([label])=>pattern.test(label))
  assert.ok(i>=0,pattern)
  chat.choose(i)
}
const meet=resident=>chat.meet({resident,home:'Hearthvale/'+resident})
// Walk to wherever this kind of person lives and talk to them there.
let clock=0
function visit (who) {
  const place=town.find(who)
  town.tick(clock+=600,place.stand,9)
  return chat.meet({role:who,place,home:'@'+place.key})
}
const home=()=>town.tick(clock+=600,square,9)
meet(0)
select(/windmill/)
assert.equal(town.story().who,2)
assert.equal(town.story().ready,false)
assert.equal(chat.current.name,town.name(t,0))
const farmer=town.call(2)
assert.match(farmer,/^\w+ the farmer$/)
assert.ok(chat.current.line.startsWith(farmer))
assert.equal(chat.current.note,farmer+' is at a windmill, 127m away at X 140, Z 10. Visit by day.')
assert.equal(chat.current.history.length,1)
select(/Goodbye/)
assert.equal(chat.current,null)
// A neighbor is "here in" the village. Nobody quotes their own coordinates.
assert.equal(town.resident(t,2),town.name(t,2)+' the baker is here in Hearthvale.')
assert.equal(new Set([0,1,2,3,4,5].map(i=>town.name(t,i))).size,6)
meet(2)
assert.match(chat.current.line,/loaf.*found a clue/)
select(/Where do I find/)
assert.match(chat.current.line,/the farmer is at a windmill, 127m away/)
select(/Goodbye/)
visit(2)
assert.match(chat.current.line,/mint/)
assert.equal(town.locate(2),farmer+' is right here, at a windmill. Visit by day.')
select(/Goodbye/)
home()
assert.equal(town.view().favor.key,'orders')
const code=town.view().favor.code
town.action('favor',code)
assert.equal(town.view().favor.active,true)
assert.match(town.action('favor',code),/Check/)
assert.match(town.action('supply',0),/Bring/)
gear.collect('Log',0,5)
assert.match(town.action('supply',0),/Delivery/)
assert.equal(town.story().ready,true)
assert.equal(gear.stats.wood,0)
assert.equal(t.given,1)
assert.equal(gear.stats.gems,1)
assert.equal(town.view().favor.ready,true)
const finish=town.view().favor.code
town.action('favor',finish)
town.action('favor',finish)
assert.equal(gear.stats.gems,3)
// The next promise is a new kind of errand.
assert.equal(town.view().favor.key,'defenses')
assert.match(town.action('bell',3),/^Find .* the farmer first$/)
visit(2)
select(/missing clapper/)
assert.equal(chat.current.name,farmer.split(' ')[0])
assert.ok(chat.current.line.startsWith(town.call(5)))
assert.match(chat.current.note,/in a lodge in the woods, \d+m away/)
chat.close()
assert.equal(town.story().who,5)
visit(5)
town.action('bell',4)
assert.equal(town.story().who,3)
assert.equal(town.story().ready,false)
town.tick(clock+=600,[120,9,15],9)
assert.equal(town.towns.length,2)
assert.notEqual(town.towns[1].name,'Hearthvale')
assert.equal(town.story().ready,true)
// Any engineer will do, including the one in the new village.
town.action('bell',6)
assert.equal(town.story().who,0)
home()
town.action('bell',8)
assert.equal(town.story().title,'Homecoming')
const reload=settlementLife(game,world,gen)
reload.bind(saved)
reload.tick(0,square,10)
assert.deepEqual(reload.story(),town.story())
const told=v=>v.towns.map(a=>[a.name,a.orders,a.completed,a.path])
assert.deepEqual(told(reload),told(town))
// Beating a monster near the square, but not one the guard strikes, counts
// towards a promise.
town.victory(square,null)
assert.equal(t.defenses,0)
town.victory(square,'Kit')
assert.equal(t.defenses,1)
// Deliveries raise four buildings in order. The last one lights the lanterns.
const bring=()=>{
  const job=request(t)
  for (const [k,n] of Object.entries(supplies[job][1])) gear.stats[k]=n
  return town.action('supply',job)
}
assert.match(town.action('supply',(request(t)+1)%4),/Bring|new request/)
t.level=t.given=t.festival=0
for (let i=0;i<4;i++) {
  for (let k=1;k<projects[i][2].length;k++) assert.match(bring(),/^Delivery complete/)
  assert.equal(t.level,i)
  assert.equal(bring(),projects[i][0]+' ready · +1 gem')
  assert.equal(t.level,i+1)
}
assert.equal(t.festival,6)
assert.equal(town.rows().filter(row=>row[3]==='✓ Built').length,4)
for (let i=0;i<8;i++) town.tick(clock+=16000,square,9)
assert.equal(t.festival,0)
for (let k=0;k<projects[4][2].length;k++) bring()
assert.equal(t.level,4)
assert.equal(t.festival,6)
// A save from before keeps its buildings and story, and drops the stores.
const old=settlementLife(game,world,gen)
old.bind({towns:[{x:13,y:9,z:15,name:'Hearthvale',level:2,path:[0,1],news:['Hello.'],orders:3,grain:9,mood:20,people:2,
  trust:[['Kit',4]],memories:[],posts:[],favor:{id:2,before:0}}],lost:[]})
const kept=old.towns[0]
assert.deepEqual([kept.level,kept.given,kept.orders,kept.path,kept.favor,kept.gone],[2,0,3,[0,1],null,[]])
assert.ok(!('grain' in kept) && !('trust' in kept))
assert.equal(old.view().job,0)
assert.match(old.rows()[1][1],/Guild hall/)
const routes=new Set()
for (let bits=0;bits<32;bits++) {
  const city={...t,path:[]}
  const pair=[city,{...t,orders:0,level:0}]
  const anyone=who=>'a '+villagers[who][1].toLowerCase()
  for (let i=0;i<5;i++) {
    city.orders++
    const s=bellScene(city,game.quest,pair,anyone)
    assert.equal(s.ready,true)
    assert.match(s.line,/\?$/)
    assert.ok(s.lead.startsWith('A '+villagers[s.who][1].toLowerCase()+' '))
    if (i>0) {
      const idle={...city,orders:city.startOrders,level:0}
      const waiting=bellScene(idle,{chapter:()=>0},[idle],anyone)
      assert.equal(waiting.ready,false)
      assert.ok(waiting.guide && waiting.line!==s.line)
    }
    assert.ok(advanceBell(city,s,i*2+((bits>>i)&1),pair))
    assert.equal(advanceBell(city,bellScene(city,game.quest,pair,anyone),i*2,pair),undefined)
  }
  const end=bellScene(city,game.quest,pair,anyone)
  routes.add(end.title+end.line)
}
assert.equal(routes.size,32)
let packet
game.coop={hosting:false,council:v=>packet=v}
town.action('bell',0)
assert.equal(packet.op,'bell')
const gems=gear.stats.gems
town.complete({ticket:packet.ticket+1,reward:2})
town.complete({ticket:packet.ticket,error:'Canceled'})
assert.equal(gear.stats.gems,gems)
game.coop=null
town.reset()
assert.equal(town.story().stage,0)
console.log('Story choices across places, favors, persistence, buildings, older saves, co-op replies and all 32 paths passed')

// Letters run between places. Each one offers a village and a hermit.
town.tick(clock+=600,[120,9,15],9)
assert.equal(town.towns.length,2)
home()
gear.stats.gems=0
meet(1)
select(/change the subject/)
select(/looking for work/)
select(/letters/)
const roads=chat.current.answers.slice(0,2).map(([label])=>label)
assert.match(roads[0],/^To \w+ the smith, 107m away\.$/)
assert.match(roads[1],/^To \w+ the scout, 125m away\.$/)
select(/the scout/)
assert.match(chat.current.line,/The letter is for \w+ the scout, at a watchtower, 125m away at X 10, Z 140\./)
assert.deepEqual(town.lead(),{title:'Letter for '+town.call(1).split(' ')[0],p:[10,9,145]})
assert.match(town.action('letter',0),/Deliver the letter you carry first/)
assert.match(town.action('deliver',0),/someone else/)
// The tower is blown up on the way. The letter moves on to the next
// scout, and a lost mill sends the story to the next farmer.
town.disaster([10,9,140],4,'blast')
assert.match(town.address(),/at a watchtower, 126m away at X -110, Z -10/)
town.disaster([140,9,10],4,'blast')
assert.match(town.locate(2),/257m away at X 270, Z 10/)
assert.equal(town.shared.lost.length,2)
visit(1)
assert.match(chat.current.line,/letter for me/)
select(/Here you are/)
assert.equal(gear.stats.gems,2)
assert.equal(town.letter,null)
assert.equal(town.towns[0].letters,1)
select(/I’ll carry it/)
assert.match(chat.current.answers[0][0],/^To \w+ the smith/)
chat.close()
// A hermit who dies leaves the same gap as a blast.
town.fallen({place:town.find(5)})
assert.match(town.locate(5),/No keeper lives within a day’s walk/)
// A blast in a later village's square empties it. The first village of an
// older world is spared, because its powder store sits beside the market.
town.tick(clock+=600,[120,9,15],9)
assert.equal(town.towns.length,2)
const second=town.towns[1]
town.disaster([second.x,second.y,second.z],4,'blast')
assert.equal(second.lost,true)
assert.equal(town.near([second.x,second.y,second.z]),undefined)
assert.match(town.rows()[0][1],/is empty/)
town.disaster(square,4,'blast')
assert.ok(!t.lost)
const copy=settlementLife(game,world,gen)
copy.receive(structuredClone(town.shared))
assert.deepEqual(copy.shared,town.shared)
console.log('Letters, lost homes, new leads and abandoned villages passed')

// A new world starts in open country. Villages are found by walking.
const open=terrain('craft',true)
const far=settlementLife(game,world,open)
assert.equal(far.towns.length,0)
assert.equal(far.market,null)
assert.equal(far.story().goal,'Find a village.')
const firstVillage=far.find(0,[14,9,23])
const walk=Math.round(Math.hypot(firstVillage.x-14,firstVillage.z-23))
assert.ok(walk>=100 && walk<=180,'first village '+walk+' blocks away')
far.tick(0,[14,9,23],9)
assert.match(far.rows()[0][2],/the smith is in a village, \d+m away at X /)
assert.match(far.lead().title,/^Find \w+ the smith$/)
far.tick(600,[firstVillage.x+3,firstVillage.y,firstVillage.z],9)
assert.equal(far.towns.length,1)
assert.equal(far.view().near,true)
assert.match(far.locate(0),/the smith is here in /)
assert.equal(far.story().title,'The Hollow Bell')
assert.equal(far.story().ready,true)
// Every kind of person has a home somewhere within reach of a new world.
for (const who of [1,2,4,5,6]) assert.ok(far.find(who),villagers[who][1])
far.disaster([firstVillage.x,firstVillage.y,firstVillage.z],4,'blast')
assert.equal(far.towns[0].lost,true)
const nextVillage=far.find(0)
assert.notEqual(nextVillage.key,firstVillage.key)
far.tick(1200,[nextVillage.x,nextVillage.y,nextVillage.z+2],9)
assert.equal(far.towns.length,2)
assert.equal(far.story().ready,true)
assert.equal(far.decide(1,'bell',0,[nextVillage.x,nextVillage.y,nextVillage.z],'Kit').reward,0)
assert.equal(far.story().stage,1)
console.log('Open country, first village, every kind of home and a second chance passed')
