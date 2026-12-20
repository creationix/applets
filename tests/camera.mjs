import assert from 'node:assert/strict'
import { followCamera, facing, spectatorRotation } from '../fly/camera.js'
import { makeBlast } from '../libs/blast.js'

const eye = [.5, 2.5, .5]
const basis = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
let wall = 9
const follow = followCamera((x,y,z) => z >= wall)
for (let i = 0; i < 30; i++) follow(eye,basis,16,1.6)
assert.ok(follow(eye,basis,16,1.6)[2] > 5)
assert.equal(follow(eye,basis,16,1.6)[0],eye[0])
const strafe = followCamera(()=>false)
for (const aspect of [.6,1.6,2.4]) {
  for (let i=0; i<40; i++) {
    const moving = [i*.1,2.5,.5]
    const camera = strafe(moving,basis,16,aspect)
    if (i>2) {
      assert.equal(camera[0],moving[0])
      assert.ok(camera[1]>moving[1])
    }
  }
}
wall = 3
const close = follow(eye,basis,16,1.6)[2]
assert.ok(close < 2.9 && close > 2)
wall = 9
const easing = follow(eye,basis,16,1.6)[2]
assert.ok(easing > close && easing < close+.3)
wall = 1
assert.equal(follow(eye,basis,16,1.6),eye)

let blocked = false
const game = makeBlast({
  solid: (x,y,z) => z === -4 || (blocked && x === 0 && z === -1),
  loaded: () => true, edits: []
})
const action = { origin: eye, camera: [1.5,2.5,4.5], direction: [0,0,-1] }
game.update(0,action)
assert.deepEqual(game.target,[1,2,-4])
blocked = true
game.update(100,action)
assert.deepEqual(game.target,[0,2,-1])
console.log('Follow distance, wall retraction, cursor alignment and blocked reach passed')

const face = facing()
assert.equal(face(0,16,0,true,[0,0,0]),0)
assert.equal(face(100,100,1.5,true,[0,0,0]),0, 'orbit while idle')
const turn = face(200,100,1.5,true,[-1,0,0])
assert.ok(turn > 0 && turn < Math.PI/2)
assert.ok(face(300,100,1.5,true,[-1,0,0],{ mine:true, direction:[0,0,1] }) < turn)
assert.equal(face(400,100,1.5,false,[-1,0,0]),1.5)
const jump = followCamera(()=>false)
for(let i=0;i<50;i++) jump(eye,basis,16,1.6)
const beforeJump = jump(eye,basis,16,1.6)[1]
const lifted = jump([.5,3,.5],basis,16,1.6)[1]
assert.ok(lifted > beforeJump && lifted < beforeJump+.5)
console.log('Independent orbit, tool facing and jump damping passed')

const watch = spectatorRotation()
const look = { viewYaw:Math.PI-.1, viewPitch:-.25, yaw:0 }
watch(look,0)
assert.deepEqual(watch({...look,yaw:Math.PI},1),{yaw:look.viewYaw,pitch:look.viewPitch})
const across = {...look, viewYaw:-Math.PI+.1, viewPitch:.25}
assert.ok(Math.abs(watch(across,.5).yaw-Math.PI)<1e-6)
assert.equal(watch(across,.5).pitch,0)
assert.equal(watch(look,0).pitch,0)
assert.equal(watch(look,1).pitch,-.25)
console.log('Spectator ignores body turns, interpolates pitch and crosses yaw wrap smoothly')
