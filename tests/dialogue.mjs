import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { settlementLife } from '../libs/town.js'
import { makeTools } from '../xr/tools.js'
import { pages } from '../libs/quest-book.js'

const world={loaded:()=>true,solid:()=>false,edits:[]}
const game=makeBlast(world)
const town=game.gear.town=game.town=settlementLife(game,world,{})
game.quest={chapter:()=>0,state:{tasks:0},fight:{attack:()=>false}}
const {chat}=town
const feet=[13.5,9,18.5],eye=[13.5,10.5,18.5]
const direction=[0,0,-1]
town.tick(0,feet,9)
assert.ok(!pages.includes('Talk'))
const talk=()=>game.mobs.interact(eye,direction,null,10)
game.mobs.interact([13.5,10.5,22],direction,null,1)
assert.equal(chat.current,undefined)
game.mobs.interact(eye,direction,{p:[13,10,17],near:[13,10,18]},2)
assert.equal(chat.current,undefined)
let openedPack=false
game.update(3,{origin:eye,direction,build:true,empty:()=>{openedPack=true}},feet,eye)
assert.equal(openedPack,false)
assert.equal(chat.current.name,'Bran')
assert.equal(chat.current.answers.length,4)
chat.choose(2)
chat.choose(2)
chat.choose(0)
chat.choose(0)
assert.match(chat.current.line,/wood/)
chat.choose(0)
assert.match(chat.current.line,/logs/i)
assert.equal(chat.current.history.length,5)
chat.close()

// A delayed decision must not replace a new conversation.
let packet
game.coop={hosting:false,council:data=>packet=data}
talk()
chat.choose(0)
assert.equal(packet.op,'bell')
chat.close()
chat.meet({home:'Hearthvale/2',resident:2})
const bea=chat.current.line
town.complete({ticket:packet.ticket,result:'Done'})
assert.equal(chat.current.name,'Bea')
assert.equal(chat.current.line,bea)
chat.close()

// XR controls use the same active conversation and leave the journal closed.
game.coop=null
const tools=makeTools(game.gear)
const sources=['left','right'].map(handedness=>({handedness,gamepad:{mapping:'xr-standard',buttons:[]}}))
function press (side,i) {
  const button=sources[side].gamepad.buttons[i]={pressed:true}
  const run=()=>tools({session:{inputSources:sources},getPose:()=>null},{},{},0)
  run()
  button.pressed=false
  run()
}
talk()
assert.equal(game.gear.open,true)
assert.equal(game.gear.reading,false)
press(0,0)
assert.equal(game.gear.line,1)
press(1,0)
assert.equal(town.story().who,1)
assert.equal(chat.current.name,'Bran')
press(0,4)
assert.equal(game.gear.earlier,1)
press(0,4)
assert.equal(game.gear.earlier,0)
press(0,5)
assert.equal(game.gear.open,false)
assert.equal(chat.current,null)
console.log('In-world interactions, guest handoff and XR replies passed')
