import assert from 'node:assert/strict'
import { makeMovement } from '../xr/movement.js'
import { makeTools } from '../xr/tools.js'
import { choices, makeGear } from '../libs/gear.js'

const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 2,1.6,3,1]
const pose = { transform: { matrix } }
const sources = ['left', 'right'].map(handedness => ({
  handedness, gamepad: { mapping: 'xr-standard', axes: [0,0,0,0], buttons: [] }
}))
const [left, right] = sources.map(s => s.gamepad.buttons)
const press = { pressed: true }
const creative=makeGear({},()=>{})
creative.toggleMode(0)
const move = makeMovement((x,y) => y < 9, {gear:creative})
const turn = sources[1].gamepad.axes
const near = (a,b) => assert.ok(Math.abs(a-b) < 0.00001, a + ' != ' + b)
turn[2] = 1
move(0, pose, sources)
move(10, pose, sources)
near(move.yaw, -Math.PI / 6)
near(move.ray(matrix)[0], 0.5)
const eye = move.point([], matrix)
near(eye[0], 8.5)
near(eye[2], 20.5)
const other = matrix.slice()
other[12] += 0.06
near(move.point([], other)[2], 20.53)
turn[2] = 0
right[5] = press
near(move(20, pose, sources)[1], 8.75)
right[5] = null
right[4] = press
move(30, pose, sources)
right[4] = null
move(60, pose, sources)
right[4] = press
const before = move.feet[1]
move(160, pose, sources)
near(move.feet[1], before + 0.6)
right[4] = null
right[5] = press
move(260, pose, sources)
near(move.feet[1], before)

left[3] = press
move(360, pose, sources)
near(move.feet[1], Math.max(9,before-1.2))
left[3] = null
right[5] = null
sources[0].gamepad.axes[3] = -1
const z = move.feet[2]
move(460,pose,sources)
near(z-move.feet[2],1.2*Math.cos(move.yaw))
sources[0].gamepad.axes[3] = 0

const boots=makeGear({},()=>{})
boots.gem(0,0)
boots.record.kit.push('comet')
const fly=makeMovement((x,y)=>y<9,{gear:boots,now:0})
for (const t of [0,100,200,300,400,500,600]) {
  right[4]=t%200===0 ? press : null
  fly(t,pose,sources)
  assert.equal(fly.snapshot().flying,t>=200 && t<600)
  assert.equal(boots.stats.gems,t<200 ? 1 : 0)
}
right[4]=null

const gear = makeGear({}, () => {})
gear.toggleMode(0)
gear.stats.wood = 2
const tools = makeTools(gear)
const frame = { session: { inputSources: sources }, getPose: () => pose }
const read = (now = 0) => tools(frame, {}, move, now)
right[1] = press
assert.ok(read().plant)
assert.ok(!read().plant)
right[1] = null
left[0] = press
read()
assert.equal(gear.selected, 'Fire')
right[1] = press
assert.ok(read().ignite)
right[1] = left[0] = null
left[4] = press
read().pick(0)
assert.equal(gear.selected, 'Planks')
left[4] = null
left[5] = press
assert.equal(read(), null)
left[5] = null
right[0] = press
read()
assert.equal(gear.status(choices.find(r=>r.id==='pick')),'Unlimited')
left[5] = press
read()
assert.equal(read().mine, false)
right[0] = null
read()
right[0] = press
assert.ok(read().mine)
right[3] = press
assert.ok(!read().reset)
assert.ok(read(1200).reset)
assert.ok(!read(2500).reset)
console.log('XR pose, flight, tools and menu passed')
