import assert from 'node:assert/strict'
import { makeBlast } from '../libs/blast.js'
import { settlementLife } from '../libs/town.js'
import { makeTools } from '../xr/tools.js'
import { pages } from '../libs/quest-book.js'
import { mill, observatory } from '../libs/regional.js'

// An older world. The village is at spawn, a farmer keeps a windmill to
// the east and a scholar watches from a peak to the north.
const lots={'2,0':[{x:140,y:8,z:10,type:0,turn:0,build:mill}],'0,-2':[{x:12,y:20,z:-120,type:0,turn:0,build:observatory}]}
const gen={site:()=>({x:1e9,z:1e9,type:-1}),sites:(i,j)=>lots[i+','+j]||[]}
const world={loaded:()=>true,solid:()=>false,edits:[]}
const game=makeBlast(world)
const town=game.gear.town=game.town=settlementLife(game,world,gen)
const names=[0,1,2,3,4,5].map(i=>town.name(town.towns[0],i))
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
assert.equal(chat.current.name,names[0])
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
const baker=chat.current.line
town.complete({ticket:packet.ticket,result:'Done'})
assert.equal(chat.current.name,names[2])
assert.equal(chat.current.role,'Baker')
assert.equal(chat.current.line,baker)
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
assert.equal(chat.current.name,names[0])
press(0,4)
assert.equal(game.gear.earlier,1)
press(0,4)
assert.equal(game.gear.earlier,0)
press(0,5)
assert.equal(game.gear.open,false)
assert.equal(chat.current,null)
// The windmill route. A neighbor can describe what they saw and say
// where the farmer lives, without advancing the story.
town.reset()
town.action('bell',0)
const meet=resident=>chat.meet({resident,home:'Hearthvale/'+resident})
let clock=0
function visit (who) {
  const place=town.find(who)
  town.tick(clock+=600,place.stand,9)
  return chat.meet({role:who,place,home:'@'+place.key})
}
const home=()=>town.tick(clock+=600,feet,9)
const farmer=town.call(2), scholar=town.call(4)
meet(4)
assert.equal(chat.current.role,'Weaver')
assert.ok(chat.current.line.startsWith('The shuttle jumped out of my hand when the bell rang. '+farmer+' found a clue'))
assert.deepEqual(chat.current.answers.map(([label])=>label),[
  'Where do I find '+farmer+'?','Where did it land?','Let’s change the subject.','Goodbye'
])
reply(/Where did it land/)
assert.match(chat.current.line,/well bucket/)
reply(/Where do I find/)
assert.equal(chat.current.line,farmer+' is at a windmill, 127m away at X 140, Z 10. Visit by day.')
assert.equal(town.story().stage,1)
// The farmer greets visitors at the mill door and is named on arrival.
visit(2)
assert.equal(chat.current.name,farmer.split(' ')[0])
assert.match(chat.current.line,/supplies/)
reply(/I’ll help/)
assert.match(chat.current.line,/Deliver/)
assert.match(chat.current.note,/delivery/)
home()
meet(3)
reply(/I’ll help/)
assert.ok(town.view().favor.active)
game.gear.collect('Log',0,5)
town.action('supply',0)
meet(0)
reply(/Thank you/)
assert.equal(town.view().favor.active,false)
// Neighbors are "here", with no coordinates to walk to.
meet(1)
reply(/change the subject/)
reply(/planning a trip/)
reply(/Who else lives/)
assert.match(chat.current.line,/the farmer lives at a windmill, 127m away at X 140, Z 10\./)
chat.close()
visit(2)
assert.match(chat.current.line,/Which clue/)
reply(/light down/)
assert.ok(chat.current.line.startsWith(scholar+' saw stars in a well'))
// Distances are measured from where the player is standing, at the mill.
assert.equal(chat.current.note,scholar+' is on a mountain, 187m away at X 12, Z -120. Visit by day.')
visit(4)
assert.match(chat.current.line,/deep crystal/)
game.quest.state.tasks=192
visit(4)
assert.match(chat.current.line,/Who should see/)
reply(/copies/)
assert.equal(town.story().who,3)
// The engineer is a neighbor again, so the note says so.
assert.match(chat.current.note,new RegExp('^'+names[3]+' the engineer is in Hearthvale, 1[23]\\dm away at X 13, Z 15\\. Visit by day\\.$'))
home()
assert.equal(town.locate(3),names[3]+' the engineer is here in Hearthvale. Visit by day.')
chat.close()
console.log('In-world interactions, guest handoff, directions and XR replies passed')
