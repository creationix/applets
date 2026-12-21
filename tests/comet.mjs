import assert from 'node:assert/strict'
import { makePlayer, cometHeat } from '../libs/player.js'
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
const draw = (speed,first=false) => {
  const boxes=[]
  comet((...args)=>boxes.push(args),cometHeat(-speed),555,0,-1.62,first?0:6,0,0,first)
  assert.ok(boxes.length<=72)
  assert.ok(boxes.some(([,y,,,h])=>y+h/2<=0))
  return boxes
}
const warm=draw(85), hot=draw(200)
assert.ok(hot.length>warm.length)
const reach = boxes=>Math.max(...boxes.map(b=>b[1]))
assert.ok(reach(hot)>reach(warm)*2)
for (const [x,y,z,w,h] of draw(200,true)) {
  assert.ok(y-h/2<1.1 || Math.hypot(x,z)-w>.5)
}
console.log('Free-fall ignition, acceleration, flight, landing and close-view flames passed')
