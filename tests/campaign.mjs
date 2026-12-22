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
assert.equal(restored.state.hp,24)
gear.collect('Water',now)
const water=materials.findIndex(m=>m.name==='Water')
gear.durability.sword=64
// A careful player: reads each warning, gets out of the way at walking or
// flying speed, then closes in and strikes. Returns the hearts lost.
function duel (id,start,speed) {
  const pos=[...start]
  let hurt=0, spent=0, moved=false, first
  gear.durability.sword=64
  for(;q.state.wins===id && spent<150000;spent+=100) {
    const f=q.fight, boss=f.p || start
    // A point a set distance from a centre, on the player's side of it.
    const away=(c,keep)=>{
      let dx=pos[0]-.5-c[0], dz=pos[2]-.5-c[2]
      // Standing on the very spot, run from the guardian instead.
      if (Math.hypot(dx,dz)<.05) { dx=pos[0]-.5-boss[0]; dz=pos[2]-.5-boss[2] }
      const d=Math.hypot(dx,dz) || 1
      return [c[0]+.5+dx/d*keep,c[2]+.5+dz/d*keep]
    }
    let goal=away(boss,id>5 ? 4 : 3), y=start[1]
    if (f.active && f.warn) {
      const {pattern,spot,aim}=f
      if (pattern==='slam') goal=away(spot,4.4)
      else if (pattern==='roots') goal=away(spot,3.2)
      else if (pattern==='ring') goal=away(spot,f.radius>4.2 ? f.radius-2.6 : f.radius+2.6)
      else if (pattern==='beam') {
        const dx=pos[0]-.5-spot[0], dz=pos[2]-.5-spot[2]
        const along=dx*Math.sin(aim)+dz*Math.cos(aim), side=dx*Math.cos(aim)-dz*Math.sin(aim)<0 ? -2.6 : 2.6
        goal=[spot[0]+.5+along*Math.sin(aim)+side*Math.cos(aim),spot[2]+.5+along*Math.cos(aim)-side*Math.sin(aim)]
      } else {
        // Jump the wave as it arrives, or fly above the gust.
        goal=[pos[0],pos[2]]
        if (id>5 || f.progress>.6) y+=1.2
      }
    }
    const dx=goal[0]-pos[0], dz=goal[1]-pos[2], d=Math.hypot(dx,dz), reach=speed*.1
    pos[0]+=d>reach ? dx/d*reach : dx
    pos[2]+=d>reach ? dz/d*reach : dz
    pos[1]=y
    step(pos,100)
    assert.ok(q.fight.active)
    if (gear.stats.respawn) throw Error('Player died before completing fight '+id)
    first ||= [...q.fight.p]
    if (Math.hypot(q.fight.p[0]-first[0],q.fight.p[2]-first[2])>2) moved=true
    const {shell,open}=q.fight
    const origin=[pos[0],pos[1]+1.6,pos[2]]
    const aim=[q.fight.p[0]+.5-origin[0],q.fight.p[1]+1.6-origin[1],q.fight.p[2]+.5-origin[2]]
    const far=Math.hypot(...aim)
    gear.hold(!open && shell==='Pickaxe' ? 'pick' : 'sword')
    q.fight.attack({origin,mine:open || shell==='Pickaxe' || shell==='Dodge',ignite:!open && shell==='Fire',
      build:!open && shell==='Water',material:water},aim.map(n=>n/far))
    if (gear.stats.hearts<5 && process.env.PACE) console.log('  hurt by',f.pattern,'at',spent,'progress',f.progress.toFixed(2),'warn',f.warn)
    hurt+=5-gear.stats.hearts
    gear.stats.hearts=5
  }
  // No guardian holds still.
  assert.ok(moved,'Guardian '+id+' never left its lair')
  assert.ok(spent<90000,'Fight '+id+' took '+spent/1000+' seconds')
  if (process.env.PACE) console.log('fight',id,spent/1000+'s')
  return hurt
}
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
  const hurt=duel(id,[x+.5,y,z+3.5],5.5)
  // A walking player who heeds every warning is never hit.
  assert.equal(hurt,0,'Fight '+id+' hurt a careful player')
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
assert.equal(q.state.hp,44)
const legacy=adventure(makeBlast(world),world,map,()=>{})
legacy.bind({tasks:511,towers:7,wins:6,hp:0},()=>{})
assert.equal(legacy.state.hp,44)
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
  assert.equal(q.state.hp,[44,52,60][id-6])
  assert.equal(duel(id,[x+.5,y,z+5],10),0,'Tyrant '+id+' hurt a careful flier')
  assert.equal(q.state.wins,id+1)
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
q.receive({tasks:511,towers:0,wins:0,hp:24},true)
q.observe(now)
assert.deepEqual(q.fight.p,map.home(0))
q.accept('hit',3,village,'guest')
assert.equal(q.state.hp,24)
q.accept('hit',3,map.home(0),'guest')
q.accept('hit',3,map.home(0),'guest')
assert.equal(q.state.hp,21)
console.log('Campaign, trades, saves, six encounters, observatories, three sky tyrants, rewards and rebuild passed')
