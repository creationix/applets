import assert from 'node:assert/strict'
import { makePlayer, cometHeat, wakeHeat } from '../libs/player.js'
import { comet } from '../libs/comet.js'

for (const dt of [1/90,1/30,.1]) {
  const p=makePlayer((x,y)=>y<0,0,320,0)
  let peak=0
  for (let n=0;n<6/dt;n++) {
    const landed=p.move(dt,0,0,false)
    if (landed) break
    if (320-p.feet[1]<99.99) assert.equal(p.comet,0)
    if (320-p.feet[1]>100.01) assert.ok(p.comet>peak)
    peak=p.comet
  }
  assert.ok(peak>.5)
  assert.equal(p.comet,0)
}
assert.equal(cometHeat(200),0)
const dive = makePlayer(()=>false,0,400,0,-170)
dive.move(.05,0,0,false,-10)
assert.equal(dive.comet,0)
const draw = (speed,first=false,tail=[0,1,0]) => {
  const boxes=[]
  comet((...args)=>boxes.push(args),cometHeat(-speed),555,0,-1.62,first?0:6,tail,first)
  assert.ok(boxes.length<=72)
  if (tail[1]===1) assert.ok(boxes.some(([,y,,,h])=>y+h/2<=0))
  return boxes
}
const warm=draw(85), hot=draw(200)
assert.ok(hot.length>warm.length)
const reach = boxes=>Math.max(...boxes.map(b=>b[1]))
assert.ok(reach(hot)>reach(warm)*2)
for (const [x,y,z,w,h] of draw(200,true)) {
  assert.ok(y-h/2<1.1 || Math.hypot(x,z)-w>.5)
}
// The wake streams away from the motion: below the boots in a climb,
// and behind in level flight.
const span = (boxes,axis) => [Math.min(...boxes.map(b=>b[axis])),Math.max(...boxes.map(b=>b[axis]))]
const climb=draw(200,false,[0,-1,0])
assert.ok(span(climb,1)[0]<-6, 'A climb trails fire below the boots')
assert.ok(span(climb,1)[1]<2.2, 'A climb starts its fire at the head')
const east=draw(200,false,[-1,0,0])
assert.ok(span(east,0)[0]<-6 && span(east,0)[1]<1.5, 'Flight east trails fire to the west')
assert.ok(span(east,1)[0]>-2 && span(east,1)[1]<4, 'Level flight keeps its fire level')
for (const b of east) assert.ok(Math.abs(Math.cos(b[8]))<1e-9 && Math.abs(Math.sin(b[7])+1)<1e-9, 'Each ember lies along the tail')
// Looking ahead in first person, nothing burns against the eyes.
for (const tail of [[0,-1,0],[0,0,1],[.6,.64,.48]]) {
  for (const [x,y,z,,h] of draw(200,true,tail)) assert.ok(Math.hypot(x,y-1.62,z)+h/2>.52)
}
// Walking, sprinting and a plain boost stay dark. A gathered cruise burns.
for (const speed of [5.5,12,24]) assert.equal(wakeHeat(speed),0)
assert.ok(wakeHeat(30)>0 && wakeHeat(60)>wakeHeat(30) && wakeHeat(72)<.6)
console.log('Free-fall ignition, acceleration, flight, landing and close-view flames passed')
