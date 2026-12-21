import assert from 'node:assert/strict'
import { pushStick, onMoveStick } from '../fly/touch.js'

const bounds={left:40,top:110,width:100,height:100}
for (const [x,y,expected] of [[90,160,true],[90,85,true],[157,190,true],[180,160,false],[15,85,false]]) {
  assert.equal(onMoveStick(bounds,{clientX:x,clientY:y}),expected)
}

const move={cx:80,cy:100}, aim={cx:800,cy:300}
pushStick(move,85,100,50,false)
assert.equal(move.x,0)
for (const [distance,slow] of [[20,true],[30,true],[35,false],[30,false],[20,true],[0,false]]) {
  pushStick(move,80,100-distance,50,false)
  assert.equal(move.slow,slow)
}
pushStick(move,80,23,50,false)
assert.equal(move.fast,true)
assert.equal(move.y,-1)
pushStick(move,80,31,50,false)
assert.equal(move.fast,true)
pushStick(move,80,41,50,false)
assert.equal(move.fast,false)
pushStick(aim,811,300,50,true)
assert.equal(aim.x,0)
pushStick(aim,950,300,50,true)
assert.equal(aim.x,1)
assert.equal(aim.fast,false)
assert.equal(aim.cx,857.5)
assert.equal(move.cx,80)
console.log('Floating sticks, independent dead zones, drift and sprint thresholds passed')

// A hold can wobble within a block. Crossing a face or lifting cancels
// the job, even on the frame it would otherwise have completed.
import { makeBlast } from '../libs/blast.js'
import { blocks } from '../libs/blocks.js'
for (const survival of [true,false]) {
  const world = {solid:(x,y,z)=>y<=8,loaded:()=>true,edits:[],kindAt:()=>blocks.dirt.index}
  const game = makeBlast(world)
  game.gear.survival = survival
  const finger = {}
  const hold = (now,x,contact=finger)=>game.update(now,{finger:contact,mine:true,origin:[x,11,4.5],direction:[0,-1,0]})
  hold(0,3.5)
  const job=game.mining
  hold(100,3.8)
  assert.equal(game.mining,job)
  hold(job.duration,4.1)
  assert.equal(game.mining,null)
  hold(1000,3.5)
  assert.equal(game.mining,null)
  hold(1200,3.5,{})
  game.update(1300,null)
  assert.equal(game.mining,null)
  assert.equal(world.edits.length,0)
  const retry={}
  hold(1500,3.5,retry)
  hold(1500+job.duration,3.6,retry)
  assert.equal(world.edits.length,1)
}
console.log('Touch mining holds, cancellation and retries passed')
