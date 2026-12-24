import assert from 'node:assert/strict'
import { wristPanel } from '../xr/wrist.js'
import { makeTools } from '../xr/tools.js'
import { choices, makeGear, handTools } from '../libs/gear.js'
import { materials } from '../libs/materials.js'
import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'

const wrist=wristPanel(),head=mat4.create(),hand=mat4.create()
head[13]=1.6
hand[12]=-.25
hand[13]=1.35
hand[14]=-.42
const plane=wrist(head,hand,0)
assert.ok(plane[10]>0,'the visible side faces the viewer')
assert.ok(plane[12]<0 && plane[13]<head[13])
assert.ok(Math.abs(Math.hypot(plane[12],plane[13]-head[13],plane[14])-1.8)<1e-5)
const x=plane[12]
hand[12]=.23
assert.ok(wrist(head,hand,100)[12]>x)
assert.equal(wrist(head,null,120),null)
hand[14]=.2
assert.equal(wrist(head,hand,140),null)

const gear=makeGear({},()=>{})
const read=makeTools(gear)
const sources=['left','right'].map(handedness=>({handedness,gamepad:{mapping:'xr-standard',buttons:[],axes:[0,0,0,0]}}))
const frame={session:{inputSources:sources},getPose:()=>null}
function press (side,i) {
  const b=sources[side].gamepad.buttons[i]={pressed:true}
  read(frame,null,null,0)
  b.pressed=false
  read(frame,null,null,5)
}
const trigger=()=>press(1,0)
gear.collect('Log',1,5)
gear.collect('Leaves',1,3)
press(0,5)
gear.cursor=choices.findIndex(r=>r.id==='pick')
for (const id of ['handle','cord','handle','pick']) {
  trigger()
  assert.equal(choices[gear.cursor].id,id)
}
trigger()
assert.equal(gear.durability.pick,64)
press(1,1)
assert.ok(gear.workshop.browsing)
press(0,0)
trigger()
assert.equal(gear.open,false)
assert.equal(gear.selected,'Pickaxe')
assert.equal(gear.held,'pick')

gear.toggleMode(0)
press(0,5)
press(1,1)
const expected=new Set(['Fire','Bucket','TNT',...materials.map(m=>m.name),...handTools.map(t=>t.name)])
const seen=new Set()
const ctx={fillRect(){},fillText(t){if(expected.has(t)) seen.add(t)}}
for (let i=0;i<6;i++) {
  gear.workshop.draw(ctx)
  press(1,1)
}
assert.deepEqual(seen,expected)
press(0,4)
assert.ok(!gear.workshop.browsing)
// Monsters is the last row, one step back from the first.
gear.cursor=0
press(0,1)
const shown=()=>{
  const lines=[]
  gear.workshop.draw({fillRect(){},fillText:t=>lines.push(t)})
  return lines
}
for (const level of ['Normal','Hard','Easy','Normal']) {
  assert.ok(shown().includes('Monsters') && shown().includes(level))
  trigger()
}
assert.equal(gear.level,2)
press(0,0)
assert.equal(gear.cursor,0)
console.log('Wrist placement, crafting dependencies, tool equip, all pack groups and the monster level passed')
