import assert from 'node:assert/strict'
import { cruise, cruiseLimit, moveSpeed } from '../libs/player.js'

// Creative flight: steady for a second, then a slow build to a top speed.
const gather = cruise()
const fly = (seconds,heading) => { let extra; for (let i=0;i<seconds*60;i++) extra = gather(1/60,heading); return extra }
const near = (a,b) => assert.ok(Math.abs(a-b)<.2,a+' is not '+b)
assert.equal(fly(.9,[0,1,0]),0,'No change in the first second')
near(fly(2.1,[0,1,0]),12)
near(fly(3,[0,1,0]),30)
assert.equal(fly(20,[0,1,0]),cruiseLimit,'It tops out')
assert.equal(moveSpeed(true,false,false)+cruiseLimit,60)
// Far gentler than falling, which gains 33 blocks a second each second.
assert.ok(fly(1/60,[0,1,0])-fly(1/60,[0,1,0])===0)
// Steering keeps the speed. So does a camera turn, a little each frame.
let turned
for (let i=0;i<120;i++) turned = gather(1/60,[Math.sin(i*.02),Math.cos(i*.02),0])
assert.equal(turned,cruiseLimit)
// Letting go sheds it within a second, and so does doubling back.
near(fly(.5,null),18)
assert.equal(fly(.5,null),0)
fly(5,[1,0,0])
assert.ok(gather(1/60,[1,0,0])>20)
assert.ok(fly(.2,[-1,0,0])<15)
assert.equal(fly(.8,[-1,0,0]),0)
// A light push on a stick doesn't count as holding a course.
assert.equal(fly(5,[.3,0,0]),0)
console.log('Flight cruise build-up, top speed, steering and release passed')
