import assert from 'node:assert/strict'
import { tactics, sense, crash } from '../libs/tactics.js'
import { strike } from '../libs/combat.js'
import { blocks } from '../libs/blocks.js'
import { makeMobs } from '../libs/mobs.js'

const world={solid:()=>false,loaded:()=>true,edits:[],kindAt:()=>blocks.glass.index}
const mobs=makeMobs(world,{})
const feet=[0,0,8]
const guest={feet:[0,0,6],eye:[0,1.6,6],look:{name:'Bea'},survival:true}
const players=new Map([['guest',guest]])
const game=mobs.game={gear:mobs.gear,mobs,coop:{players},town:{steal:()=>true}}
const m={type:'archer',home:'archer',p:[0,0,0],hp:5,ready:0,recover:0,stunned:0,hostile:true,tactical:true}
mobs.animals.push(m)
const clear=()=>true,noop=()=>{}
assert.equal(sense(m,game,feet,0,clear),guest.feet)
let hit=0,damage=0
function step (now,point,los=clear) {
  return tactics(m,game,now,point,Math.hypot(...point),0,false,los,()=>hit++,(_,n)=>damage+=n,()=>true,noop)
}
step(0,guest.feet)
assert.equal(m.warning,1100)
assert.equal(sense(m,game,[0,0,1],500,clear),guest.feet)
step(1100,[2,0,6])
assert.equal(hit,0)
step(4000,feet)
step(5100,feet,()=>false)
assert.equal(hit,0)
const ally={type:'ram',p:[0,0,4],hostile:true,hp:1,maxHP:10}
mobs.animals.push(ally)
step(8000,feet)
step(9100,feet)
assert.equal(damage,3)
m.type='shaman'
step(13000,feet)
step(14500,feet)
assert.equal(ally.hp,3)
m.type='bandit'
m.hp=2
step(19000,feet)
assert.ok(m.stolen && m.retreat>19000)
const sword={held:'sword',wear:noop,notice:noop}
m.warning=21000
m.goal=0
strike(m,20800,sword,{},(_,n)=>damage+=n,noop,feet)
assert.equal(m.warning,0)
assert.equal(damage,6)
assert.ok(m.exposed>21000)
m.type='ram'
m.charge=24000
crash(m,world,0,0,1,23000,noop)
assert.deepEqual(world.edits,[[0,0,1,0]])
m.hp=10
mobs.remoteHit('guest',guest,m.home,undefined,25000)
assert.equal(m.hp,10)
guest.feet=[0,0,2]
guest.eye=[0,1.6,2]
mobs.remoteHit('guest',guest,m.home,undefined,26000)
mobs.remoteHit('guest',guest,m.home,undefined,26100)
assert.equal(m.hp,9)
console.log('Tactics, locked targets, dodges, cover, friendly fire, healing, theft, parry and guest reach passed')

// Openings last 15 to 50 percent longer than their base, and vary.
import { pursue, open } from '../libs/combat.js'
const roll=Math.random
try {
  for (const [r,exposed,ready] of [[0,1610,1860],[1,2100,2600]]) {
    Math.random=()=>r
    const ram={type:'ram',p:[0,0,0],charge:1,grounded:true}
    pursue(ram,1000,[0,0,5],5,0,false,clear,noop,noop)
    assert.equal(Math.round(ram.exposed-1000),exposed)
    assert.equal(Math.round(ram.ready-1000),ready)
    open(ram,0,1150,300)
    assert.equal(ram.exposed,ram.recover)
  }
} finally { Math.random=roll }
console.log('Openings widen by a random share and delay the next windup')
