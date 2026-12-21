import assert from 'node:assert/strict'
import { makePlayer } from '../libs/player.js'
import { makeMovement } from '../xr/movement.js'

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.00001, actual + ' != ' + expected)
const floor = (x, y) => y < 0
const player = makePlayer((x, y) => floor(x, y) || x === 16 || x === -2, 15, 8, 0)
for (let i = 0; i < 15; i++) player.move(0.1, 0, 0, false)
near(player.eye[1], 1.62)
player.move(0.1, 4, 1, false)
near(player.eye[0], 15.72)
near(player.eye[2], 1)
player.move(0.1, -30, 0, false, -5)
near(player.eye[0], -0.72)
near(player.eye[1], 1.62)

for (const fps of [15, 60, 72]) {
  const p = makePlayer(floor, 0, 0, 0)
  p.move(1 / fps, 0, 0, false)
  let peak = 0, landed = 0
  for (let i = 0; i < 2 * fps; i++) {
    p.move(1 / fps, 0, 0, true)
    peak = Math.max(peak, p.eye[1] - 1.62)
    if (!landed && p.eye[1] === 1.62) landed = (i + 1) / fps
    if (i > fps) near(p.eye[1], 1.62)
  }
  assert.ok(peak > 1.2 && peak < 1.3)
  assert.ok(landed >= 0.55 && landed < 0.56 + 1 / fps)
}
const tap = makePlayer(floor, 0, 0, 0)
tap.queueJump()
tap.move(1 / 60, 0, 0, false)
assert.ok(tap.eye[1] > 1.76)
const landing = makePlayer(floor, 0, 0.05, 0)
landing.queueJump()
landing.move(0.1, 0, 0, false)
assert.ok(landing.eye[1] > 1.9)
const ledge = makePlayer((x, y) => x < 0 && y < 0, -0.4, 0, 0)
ledge.move(0.05, 0.8, 0, false)
ledge.move(0.02, 0, 0, true)
assert.ok(ledge.eye[1] > 1.7)

const ceiling = makePlayer((x, y) => y === 2 || y < 0, 0, 0, 0)
ceiling.move(0.1, 0, 0, false)
ceiling.move(0.1, 0, 0, true)
assert.ok(ceiling.eye[1] <= 1.84)
ceiling.move(0.1, 0, 0, false, 8)
near(ceiling.eye[1], 1.84)

const walk = makeMovement((x, y) => y < 9 || x === 10, {gear:{survival:true}})
const matrix = new Float32Array(16)
matrix[0] = 1
matrix[13] = 1.6
const pose = { transform: { matrix } }
const pad = { mapping: 'xr-standard', axes: [0, 0, 0, -1], buttons: [] }
const sources = [{ handedness: 'left', gamepad: pad }]
walk(0, pose, sources)
near(walk(100, pose, sources)[2], 20.2)
pad.buttons[3] = { pressed: true }
near(walk(200, pose, sources)[2], 19.5)
matrix[12] = 3
near(walk(300, pose, sources)[0] + 3, 9.72)
pad.buttons[4] = { pressed: true }
sources.push({ handedness: 'right', gamepad: pad })
assert.ok(walk(400, pose, sources)[1] > 9.4)
console.log('Player and XR movement checks passed')

const sneaking = makePlayer((x, y) => x < 1 && y < 0, 0.5, 0, 0)
for (let i = 0; i < 20; i++) sneaking.move(0.1, 0.13, 0.05, false, null, 1.32, true)
assert.ok(sneaking.feet[0] < 1.28)
near(sneaking.feet[1], 0)
near(sneaking.feet[2], 1)
near(sneaking.eye[1], 1.32)
sneaking.move(0.1, 0.4, 0, false)
assert.ok(sneaking.feet[1] < 0)

for (const fps of [15,60,90]) {
  for (const mode of ['enabled','off','ceiling','wall','sneak','swim','fly','current','stairs']) {
    const terrain=(x,y)=>y<0 || (x>=1 && y<(mode==='wall'?2:1)) || (mode==='ceiling' && y===2)
    terrain.step=(x,y)=>mode==='stairs' && x===1 && y===0 && 8
    const walker=makePlayer(terrain,.5,0,.5)
    let peak=0
    for (let i=0;i<fps;i++) {
      walker.move(1/fps,mode==='current'?0:4/fps,0,false,mode==='fly'?0:null,1.62,
        mode==='sneak',mode==='current'?[4,0,0]:null,mode==='swim',mode!=='off')
      peak=Math.max(peak,walker.feet[1])
    }
    if (mode==='enabled') assert.ok(peak>1.2 && walker.feet[0]>2)
    else near(peak,mode==='stairs'?1:0)
  }
}
console.log('Automatic one-block jumps and headroom checks passed')
