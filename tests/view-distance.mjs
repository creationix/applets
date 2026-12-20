import assert from 'node:assert/strict'
import { viewDistance } from '../libs/view-distance.js'
import { createWorld } from '../libs/world.js'
function frames (range,dt) {
  let r
  for (let i=0;i<=300;i++) r=range(i*dt)
  return r
}
const range = viewDistance(null,false,8,8)
assert.equal(frames(range,16.67),12)
assert.equal(frames(range,33),5)
assert.equal(frames(range,16),5)
assert.equal(frames(viewDistance(null,true,8,8),13),8)
assert.equal(frames(viewDistance(null,false,4,4),15),5)
assert.equal(frames(viewDistance('10',false,4,4),15),10)
const next = createWorld('craft',()=>null)
for (const [radius,count] of [[5,81],[12,360],[5,0],[12,328]]) {
  let n=0
  while (next([0,10,0],false,false,[],true,radius)) n++
  assert.equal(n,count)
}
console.log('Adaptive range, fallback, manual override and chunk recentering passed')
