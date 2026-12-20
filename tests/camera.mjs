import assert from 'node:assert/strict'
import { followCamera } from '../fly/camera.js'
import { makeBlast } from '../libs/blast.js'

const eye = [.5, 2.5, .5]
const basis = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
let wall = 9
const follow = followCamera((x,y,z) => z >= wall)
for (let i = 0; i < 30; i++) follow(eye,basis,16,1.6)
assert.ok(follow(eye,basis,16,1.6)[2] > 5)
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
