import assert from 'node:assert/strict'

// A hand-installed package: nothing is sent until the player says yes.
const kept = new Map(), listeners = {}
globalThis.localStorage = {getItem:k=>kept.has(k) ? kept.get(k) : null,setItem:(k,v)=>kept.set(k,v)}
globalThis.location = {protocol:'file:'}
globalThis.revisionChannel = 'test'
globalThis.window = {innerWidth:1024,innerHeight:768,devicePixelRatio:2,addEventListener:(type,f)=>{ listeners[type]=f }}
globalThis.document = {visibilityState:'visible',addEventListener:(type,f)=>{ listeners[type]=f },querySelector:()=>({content:'abc1234'})}
let real = 0
performance.now = () => real
const requests = []
globalThis.fetch = async (url,init) => { requests.push({url,...init,body:JSON.parse(init.body)}) }
const { playLog } = await import('../libs/play-log.js')
const { sharing } = await import('../libs/sharing.js')

const state = {tasks:0,towers:0,wins:0,hp:12}
const stats = {hearts:5,respawn:0}
const quest = {state,title:'Find the smith',fight:{active:false}}
const gear = {survival:true,record:{placed:3,badges:['pick']}}
const game = {quest,gear,mobs:{stats},town:{shared:{towns:[{}],lost:['mill']}},seed:'My Secret Base',open:true,page:'fly',coop:null}
assert.equal(sharing.on,false)
assert.equal(sharing.choice,null)
sharing.set(true)
const log = playLog(game)
const feet = [14,12,23]
let now = 5000
function run (seconds,each = () => {}) {
  for (let i=0;i<seconds*10;i++) {
    now += 100
    real += 20
    each(i)
    log.tick(now,feet)
  }
}
run(5)
assert.equal(log.send(),undefined,'A session under ten seconds is not worth sending')
listeners.keydown()
listeners.touchstart()
listeners.touchstart()
run(20,() => { feet[0] += .1 })
state.tasks = 3
run(10)
// A fight: two hits landed, one and a half hearts lost, then the player dies.
quest.fight.active = true
run(3)
state.hp = 10
stats.hearts = 3.5
run(3)
stats.cause = 'guardian'
stats.hearts = 0
stats.respawn = now+1300
run(1)
stats.respawn = 0
stats.hearts = 5
quest.fight.active = false
run(2)
// A second try wins.
quest.fight.active = true
run(5)
// The winning blow arrives as the next guardian's full health.
state.wins = 1
state.hp = 14
run(1)
quest.fight.active = false
gear.record.placed = 10
gear.record.badges.push('guardian')
listeners.error({message:'x is not a function',filename:'https://craft.revision.site/libs/a.js?seed=Secret',lineno:7})
run(1)

const sent = log.send()
assert.ok(sent)
const post = requests.at(-1)
assert.equal(post.url,'https://craft.revision.site/_revision/call/submit_play')
assert.equal(post.credentials,'omit')
assert.equal(post.keepalive,true)
assert.equal(post.body.id,log.id)
assert.equal(post.body.build,'abc1234')
assert.equal(post.body.channel,'test')
const play = JSON.parse(post.body.log)
assert.equal(play.secs,51)
assert.deepEqual(play.world,{seed:'custom',open:true,role:'solo',players:1,survival:true},'A typed seed is never sent')
assert.deepEqual(play.device.inputs,{keys:1,touch:2})
assert.deepEqual(play.speed,{fps:50,slow:0,worst:20})
assert.deepEqual(play.quest,{from:[0,0,0],to:[3,0,1],title:'Find the smith',steps:[[25,3,0,0],[49,3,0,1]]})
assert.deepEqual(play.fights,[[0,35,6,2,5,'died'],[0,44,5,10,0,'won']])
assert.deepEqual(play.deaths,[[41,'guardian',12]])
assert.deepEqual(play.moved,{walked:20,far:20})
assert.equal(play.built,7)
assert.deepEqual(play.badges,['guardian'])
assert.deepEqual(play.places,{towns:1,lost:1})
assert.deepEqual(play.errors,[[50,'x is not a function','https://craft.revision.site/libs/a.js:7']])
assert.ok(!post.body.log.includes('Secret'))

// The same id goes again as the session goes on, and when the page hides.
const before = requests.length
state.tasks = 7
run(125)
assert.equal(requests.length,before+1,'A changed session sends itself after two minutes')
assert.equal(requests.at(-1).body.id,log.id)
listeners.pagehide()
assert.equal(requests.length,before+2)
// Off means nothing leaves, at once. A store build is off until asked.
sharing.set(false)
listeners.pagehide()
assert.equal(log.send(),undefined)
assert.equal(requests.length,before+2)
kept.clear()
globalThis.revisionChannel = 'store'
assert.equal(sharing.on,false)
assert.equal(log.send(),undefined)
sharing.set(true)
assert.ok(log.send())
// A very long session stays under the action's limit.
for (let i=0;i<3000;i++) {
  state.tasks = i
  stats.respawn = i%2
  stats.cause = 'a rather long name for a cause of death '+i
  now += 100
  log.tick(now,feet)
}
assert.ok(log.send()[1].body.length<12400)
console.log('Play summary, fights, deaths, typed seeds, the switch, store builds and the size limit passed')
