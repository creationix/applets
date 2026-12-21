import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
import { maxHearts } from '../libs/mobs.js'

const kinds = new Uint8Array(8192)
kinds.fill(blocks.grass.index + 1, 8*256, 9*256)
const occupancy = new Uint32Array(256).fill(511)
const world = {
  columns: new Map([['0,0', { kinds, occupancy }]]),
  solid: (x,y,z) => y <= 8,
  loaded: () => true,
  edits: [],
  rebuild () {}
}
const game = makeBlast(world)
game.night = true
const { stats, animals } = game.mobs
const eye = [14.5,10.62,23.5], feet = [14.5,9,23.5]
const tick = (now, input = null) => game.update(now, input, feet, eye)
tick(0)
const hopper = animals.find(m => m.type === 'hopper')
assert.ok(hopper)
hopper.loot=1
let warning = false, now = 0
for (; now < 10000 && stats.hearts === maxHearts; now += 50) {
  tick(now)
  if (hopper.warning) warning = true
}
assert.ok(warning)
assert.equal(stats.hearts, maxHearts-1)
const strike = () => {
  const delta = hopper.p.map((v,i) => v-eye[i]+(i === 1 ? .55 : 0))
  tick(now, { mine:true, origin:eye, direction:delta.map(v => v/Math.hypot(...delta)) })
}
strike()
assert.equal(hopper.hp, 5)
now += 100
strike()
assert.equal(hopper.hp, 5, 'cooldown')
// The next windup guards against spam. Move out of the marked circle
// and wait to counter instead of taking a second hit.
while (!hopper.warning && now<12000) { now+=50; strike() }
assert.ok(hopper.warning)
const guarded = hopper.hp
feet[0] = eye[0] = 17
for (let k=0;k<8;k++) { now+=50; strike() }
assert.equal(hopper.hp,guarded)
while (!hopper.exposed && now<14500) { now+=50; tick(now) }
assert.ok(hopper.exposed)
assert.equal(stats.hearts,maxHearts-1)
now+=50
strike()
assert.equal(hopper.hp,guarded-3)
while (!hopper.dead && now<16000) { now+=50; strike() }
assert.ok(hopper.dead)
assert.equal(game.drops.length, 1)
assert.equal(game.drops[0].item, 'gem')
assert.equal(game.mining, null)
tick(now+600)
assert.ok(!animals.includes(hopper))
if (game.drops.length) {
  const p = game.drops[0].p
  feet[0] = p[0]+.5
  feet[2] = p[2]+.5
  tick(now+800)
}
assert.equal(stats.hearts, maxHearts)
assert.equal(stats.gems, 1)
game.rebuild()
assert.equal(stats.gems, 0)
feet[0] = eye[0] = 14.5
feet[2] = eye[2] = 23.5
tick(12000)
const second=animals.find(m=>m.type==='hopper')
second.loot=0
game.mobs.frighten([14,9,13],12001)
assert.equal(second.hp,3)
game.mobs.frighten([14,9,13],12002)
assert.ok(second.dead)
assert.equal(game.drops.length,0)
game.rebuild()
for (let t=0; t<25000 && !stats.respawn; t+=50) tick(t)
assert.ok(stats.respawn)
assert.equal(stats.hearts, 0)
console.log('Chase, warning, damage, cooldown, drops, healing and defeat passed')

game.rebuild()
game.night = true
feet.splice(0,3,14.5,9,23.5)
eye.splice(0,3,14.5,10.62,23.5)
tick(30000)
const enemy = animals.find(m=>m.type==='hopper')
enemy.p.splice(0,3,14.5,9,22)
enemy.ready = 0
enemy.grounded = true
enemy.think = Infinity
tick(30050)
assert.ok(enemy.warning)
game.gear.toggleMode(30100)
for (now=30100; now<31500; now+=50) {
  tick(now)
  assert.equal(enemy.warning,0)
  assert.equal(enemy.charge,0)
}
assert.equal(stats.hearts,maxHearts)
assert.ok(game.mobs.interact([14.5,9.5,23.5],[0,0,-1],null,now))
assert.equal(enemy.hp,5)
assert.equal(enemy.angry,true)
for (;now<35000 && stats.hearts===maxHearts;now+=50) tick(now)
assert.equal(stats.hearts,maxHearts-.25)
console.log('Creative cancels unprovoked attacks and allows retaliation after a direct hit')
enemy.p.splice(0,3,14.5,9,7.5)
enemy.recoil = enemy.charge = enemy.warning = enemy.speed = 0
enemy.yaw = enemy.goal = 0
enemy.moving = false
enemy.think = Infinity
tick(now)
assert.equal(enemy.moving,false)
game.gear.toggleMode(now+50)
tick(now+50)
assert.equal(enemy.angry,true)
assert.equal(enemy.moving,true)
assert.ok(enemy.speed > 0)
game.gear.toggleMode(now+100)
tick(now+100)
assert.equal(enemy.angry,true)
assert.equal(enemy.charge,0)
console.log('Anger survives mode changes and extends pursuit in Survival')

// Run full movement, attack and weapon loops at several frame rates.
// A player holding a sword on target must still face the first attack.
function duel (type,dodge,dt,hold=false) {
  const arena = makeBlast({...world,edits:[]})
  arena.night = true
  const pos = [14.5,9,23.5], view = [14.5,10.62,23.5]
  const {animals,stats,gear} = arena.mobs
  arena.update(0,null,pos,view)
  const m = animals[0]
  m.type=type
  m.hp=type==='ram' ? 10 : type==='bandit' ? 8 : 6
  m.ready=0
  m.grounded=true
  m.p.splice(0,3,14.5,9,20.5)
  m.yaw=0
  gear.durability.sword=64
  gear.hold('sword')
  const hp=m.hp
  let warning=false
  for (let t=dt;t<=2300;t+=dt) {
    if (dodge && warning && t>=200 && t<700) {
      const axis=type==='bandit' ? 2 : 0
      view[axis]=pos[axis]+=5*dt/1000
    }
    const v=m.p.map((x,i)=>x-view[i]+(i===1 ? .5 : 0))
    const attack={origin:view,mine:true,direction:v.map(n=>n/Math.hypot(...v))}
    arena.update(t,hold ? attack : null,pos,view)
    if (m.warning) warning=true
    if (m.warning || m.charge) assert.equal(m.hp,hp)
    if (stats.hearts<maxHearts || m.exposed>t) {
      assert.ok(warning)
      assert.equal(stats.hearts===maxHearts,dodge,type+' dodge at '+dt+'ms')
      if (dodge && !hold) {
        const delta=m.p.map((x,i)=>x-view[i]+(i===1 ? .5 : 0))
        const length=Math.hypot(...delta)
        if (length>4) for (const axis of [0,2]) view[axis]=pos[axis]+=delta[axis]*.5
        assert.ok(arena.mobs.interact(view,delta.map(n=>n/length),null,t+50,false,4))
        assert.equal(m.hp,hp-6)
        assert.equal(m.exposed,0)
      }
      return
    }
  }
  assert.fail(type+' never resolved its attack')
}
for (const type of ['hopper','ram','bandit']) for (const dt of [16,50,100]) {
  duel(type,false,dt,true)
  duel(type,true,dt)
}
console.log('Held sword, dodges and timing counters passed at 16, 50 and 100 ms')
