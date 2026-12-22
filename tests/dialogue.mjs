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
const reply=pattern=>{
  const i=chat.current.answers.findIndex(([label])=>pattern.test(label))
  assert.ok(i>=0,pattern)
  chat.choose(i)
}
reply(/change the subject/)
reply(/looking for work/)
reply(/bring timber/)
assert.match(chat.current.note,/5 wood/)
assert.match(chat.current.line,/logs/i)
assert.equal(chat.current.history.length,3)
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
// The garden route in the screenshot. A witness can explain their own
// clue or direct you to the farmer without advancing the story.
town.reset()
town.action('bell',0)
const meet=resident=>chat.meet({resident,home:'Hearthvale/'+resident})
meet(4)
assert.match(chat.current.line,/star vanished.*Bea/)
assert.deepEqual(chat.current.answers.map(([label])=>label),[
  'I’ll go see Bea.','Which star vanished?','Let’s change the subject.','Goodbye'
])
reply(/Which star/)
assert.match(chat.current.line,/Lantern/)
reply(/go see Bea/)
assert.match(chat.current.line,/Bea.*X .*Z /)
assert.equal(town.story().stage,1)
meet(2)
assert.match(chat.current.line,/supplies/)
reply(/I’ll help/)
assert.match(chat.current.line,/Deliver/)
assert.match(chat.current.note,/delivery/)
meet(3)
reply(/I’ll help/)
assert.ok(town.view().favor.active)
game.gear.collect('Log',0,5)
town.action('supply',0)
meet(0)
reply(/Thank you/)
assert.equal(town.view().favor.active,false)
meet(2)
assert.match(chat.current.line,/Which clue/)
reply(/light down/)
assert.match(chat.current.line,/Sol/)
assert.match(chat.current.note,/Sol/)
meet(4)
assert.match(chat.current.line,/deep crystal/)
game.quest.state.tasks=192
meet(4)
assert.match(chat.current.line,/Who should see/)
reply(/copies/)
assert.equal(town.story().who,3)
chat.close()
console.log('In-world interactions, guest handoff and XR replies passed')
