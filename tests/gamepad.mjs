import assert from 'node:assert/strict'
import { makeGamepad } from '../fly/gamepad.js'

const pad = { id:'Standard', index:0, connected:true, mapping:'standard',
  axes:[0,0,0,0], buttons:Array.from({length:17},()=>({pressed:false})) }
const views = {dialogue:{open:false},palette:{hidden:true},workbench:{open:false},pause:{open:false}}
globalThis.document = {body:{classList:{contains:name=>name==='playground'}},getElementById:id=>views[id]}
globalThis.window = {addEventListener () {}}
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[pad]},configurable:true})
const {poll} = makeGamepad({querySelectorAll:()=>Array.from({length:14},()=>({})),querySelector:()=>({})})
function button (i,pressed=true) { pad.buttons[i].pressed=pressed }
button(5)
assert.equal(poll(0).step,1)
assert.equal(poll(10).step,0)
views.palette.hidden=false
button(5,false)
button(4)
assert.equal(poll(20).step,-1)
button(4,false)
button(0)
assert.equal(poll(30).confirm,true)
views.palette.hidden=true
assert.equal(poll(40).lift,0)
button(0,false)
button(9)
assert.equal(poll(50).pause,true)
views.pause.open=true
assert.equal(poll(60).pause,false)
button(9,false)
button(13)
assert.equal(poll(70).navigate,4)
assert.equal(poll(110).navigate,0)
assert.equal(poll(470).navigate,4)
button(13,false)
button(1)
assert.equal(poll(480).cancel,true)
views.pause.open=false
assert.equal(poll(490).sneak,false)
button(1,false)
button(0)
assert.equal(poll(500).jump,true)
button(0,false)
poll(550,false)
button(0)
assert.equal(poll(600,false).jump,true)
button(0,false)
poll(1000,true)
button(0)
assert.equal(poll(1100,true).jump,true)
button(0,false)
poll(1150,true)
button(0)
assert.equal(poll(1200,true).toggle,true)
views.dialogue.open=true
button(0,false)
button(13)
assert.equal(poll(1300).navigate,4)
button(13,false)
button(0)
assert.equal(poll(1320).confirm,true)
views.dialogue.open=false
assert.equal(poll(1340).jump,false)
console.log('Gamepad shoulder edges, menu repeat and held action suppression passed')
