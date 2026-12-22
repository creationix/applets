import assert from 'node:assert/strict'
import terrain from '../libs/chunk-data.js'
import { index } from '../libs/height.js'
import { adventure } from '../libs/quest.js'
import { makeBlast } from '../libs/blast.js'
import { choices } from '../libs/gear.js'
import { materials } from '../libs/materials.js'
import { blocks } from '../libs/blocks.js'
import { makePlayer } from '../libs/player.js'

const gen=terrain('craft'), map=gen.sky
const world={seed:'craft',loaded:()=>true,solid:()=>true,edits:[]}
const game=makeBlast(world)
const {gear}=game
let saved, now=0
const q=adventure(game,world,map,()=>{})
q.bind(null,v=>saved=structuredClone(v))
const step=(p,dt=250)=>q.tick(now+=dt,p,0)
const village=[13,9,15]
step(village)
gear.collect('Log',now,5)
gear.collect('Leaves',now,3)
for (const id of ['cord','handle','pick']) assert.ok(gear.craft(choices.findIndex(c=>c.id===id),now))
assert.equal(q.chapter(),1)
gear.collect('Stone',now,20)
gear.collect('Copper',now,2)
q.rows(2)[0][4]()
assert.ok(gear.has('spring'))
assert.equal(gear.stats.stone,12)
assert.equal(gear.stats.copper,0)
assert.ok(!gear.flight)
gear.collect('Crystal',now,3)
gear.stats.gems=4
q.rows(2)[1][4]()
assert.ok(gear.has('comet'))
assert.equal(gear.stats.gems,1)
assert.equal(gear.toggleFlight(false,now),true)
assert.equal(gear.stats.gems,0)
assert.equal(gear.flight,true)
assert.equal(gear.toggleFlight(true,now),false)
assert.equal(gear.toggleFlight(false,now),false)
assert.match(gear.message,/1 gem/)
q.rows(2)[1][4]()
assert.ok(!gear.flight)
q.rows(1)[4][4]()
assert.equal(gear.stats.copper,1)
for(let i=0;i<12;i++) q.event('place',[8,10,0])
game.night=true
for(let i=0;i<82;i++) step(village)
assert.equal(q.chapter(),2)
step([4,-20,4])
gear.collect('Crystal',now)
gear.mine(blocks.treasure.index,now)
assert.equal(q.chapter(),3)
const second=makeBlast(world)
second.gear.bind(JSON.parse(JSON.stringify(gear.snapshot())))
assert.ok(second.gear.has('spring'))
const restored=adventure(second,world,map,()=>{})
restored.bind(saved,()=>{})
assert.equal(restored.chapter(),3)
restored.accept('hit',3,village)
assert.equal(restored.state.hp,12)
gear.collect('Water',now)
const water=materials.findIndex(m=>m.name==='Water')
gear.durability.sword=64
for (let id=0;id<6;id++) {
  const [x,y,z]=map.home(id)
  const data=gen(x>>4,z>>4,[],[],[])
  assert.equal(data[index(x,y,z)],0)
  assert.ok(data[index(x,y-1,z)])
  if (id===5) {
    assert.equal(q.chapter(),3)
    for (const i of [0,1,2]) step(map.tower(i))
    assert.equal(q.lit.length,3)
    assert.equal(q.chapter(),4)
    step(q.portal)
    assert.ok(q.warp)
    q.warp=null
  }
  const pos=[x+.5,y,z+3.5]
  const origin=[pos[0],y+1.6,pos[2]]
  for(let i=0;i<80 && q.state.wins===id;i++) {
    step(pos,550)
    if (gear.stats.respawn) throw Error('Player died before completing fight '+id)
    const {shell,open}=q.fight
    gear.hold(!open && shell==='Pickaxe'?'pick':'sword')
    assert.ok(q.fight.attack({origin,mine:open || shell==='Pickaxe' || shell==='Dodge',ignite:!open && shell==='Fire',
      build:!open && shell==='Water',material:water},[0,0,-1]))
    gear.stats.hearts=5
  }
  assert.equal(q.state.wins,id+1)
}
assert.equal(q.chapter(),5)
assert.equal(saved.wins,6)
assert.ok(q.celebrating)
assert.ok(gear.flight)
const gems=gear.stats.gems
assert.ok(gear.toggleFlight(false,now))
assert.equal(gear.stats.gems,gems)
assert.ok(gear.record.badges.includes('victory'))
// Three sky tyrants take over the domes once the sky is restored. They
// hover above the build limit, so a hit from the ground never counts.
assert.equal(q.state.hp,22)
const legacy=adventure(makeBlast(world),world,map,()=>{})
legacy.bind({tasks:511,towers:7,wins:6,hp:0},()=>{})
assert.equal(legacy.state.hp,22)
assert.equal(legacy.chapter(),5)
const purse=gear.stats.gems
for (let id=6;id<9;id++) {
  const [x,y,z]=map.roost(id-6)
  assert.deepEqual([x,z],[map.tower(id-6)[0],map.tower(id-6)[2]])
  assert.equal(y,88)
  step(map.tower(id-6))
  assert.ok(!q.fight.active)
  assert.match(q.title,new RegExp('^. '+['Storm Roc','Cloud Serpent','Eclipse Wraith'][id-6]+' · \\d+m$'))
  assert.match(q.rows(0).find(r=>r[3]==='Hunt')[2],new RegExp('Fly up to X '+x+', Y 88, Z '+z+'\\.$'))
  q.accept('hit',id*4+3,map.tower(id-6))
  assert.equal(q.state.hp,[22,26,30][id-6])
  // Hover just above the tyrant and outside its dive.
  const pos=[x+.5,y+1,z+5], origin=[pos[0],y+2.6,pos[2]]
  let hurt=0
  for(let i=0;i<120 && q.state.wins===id;i++) {
    step(pos,550)
    assert.ok(q.fight.active)
    if (gear.stats.respawn) throw Error('Player died before completing fight '+id)
    const {shell,open}=q.fight
    gear.hold('sword')
    assert.ok(q.fight.attack({origin,mine:open || shell==='Dodge',ignite:!open && shell==='Fire',
      build:!open && shell==='Water',material:water},[0,0,-1]))
    hurt+=5-gear.stats.hearts
    gear.stats.hearts=5
  }
  assert.equal(q.state.wins,id+1)
  // The roc's gust passes below and its dive falls short.
  if (id===6) assert.equal(hurt,0)
}
assert.equal(saved.wins,9)
assert.equal(gear.stats.gems,purse+9)
assert.ok(gear.record.badges.includes('storm'))
assert.ok(q.celebrating)
assert.equal(q.chapter(),5)
step(village)
assert.equal(q.title,'Sky restored · Free flight')
assert.equal(q.rows(0).filter(r=>r[3]==='✓ Defeated').length,3)
q.accept('hit',9*4+3,map.roost(2))
assert.equal(saved.wins,9)
const player=makePlayer(()=>false,11,-23,20)
player.move(.01,0,0,false,null,1.62,false,null,false,false,gear)
assert.equal(player.feet[1],9)
gear.reset()
assert.equal(q.chapter(),0)
assert.ok(!gear.flight)
assert.ok(gear.record.badges.includes('victory'))
q.receive({tasks:511,towers:0,wins:0,hp:12},true)
q.observe(now)
assert.deepEqual(q.fight.p,map.home(0))
q.accept('hit',3,village,'guest')
assert.equal(q.state.hp,12)
q.accept('hit',3,map.home(0),'guest')
q.accept('hit',3,map.home(0),'guest')
assert.equal(q.state.hp,9)
console.log('Campaign, trades, saves, six encounters, observatories, three sky tyrants, rewards and rebuild passed')
