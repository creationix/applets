import { createWorld } from '../libs/world.js'
import { makeBlast } from '../libs/blast.js'
import assert from 'node:assert/strict'
import { buildSave, appendBuild, buildPrefix } from '../libs/build-save.js'
import { makeLiquids } from '../libs/liquids.js'
import { blocks } from '../libs/blocks.js'
import { index } from '../libs/chunk-data.js'
import { makePlayer } from '../libs/player.js'

const data = new Map()
const storage = {
  keys: () => data.keys(),
  getItem: k => data.get(k), setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k)
}
function load (seed='craft', shared=false) {
  const world = { edits: [], solid: () => false, loaded: () => true }
  const liquids = makeLiquids(world)
  const save = buildSave(storage, seed, shared, world, liquids)
  return {world, liquids, save}
}
// Missing epochs are legacy edits before the first impact. An explicit
// epoch must identify an existing stage, even for a liquid-only slot.
const corrupt=buildPrefix('corrupt',false)+'0,0'
for (const epoch of [-1,1,0.5,'0',null,'length']) {
  data.set(corrupt,JSON.stringify({0:['',24,null,epoch]}))
  assert.throws(()=>load('corrupt'),/^Error: Invalid epoch$/)
}
data.delete(corrupt)
const a = load()
a.world.edits.push([0,8,0,2],[-1,-28,-1,0,blocks.gabbro.index])
a.save.flush()
a.world.edits.push([-1,8,-1,0,blocks.barrel.index,12])
a.liquids.pour(-2,10,-3,'water')
a.save.flush()
assert.equal(load('other').world.saved.size,0)
assert.equal(load('craft',true).world.saved.size,0)
const b = load()
assert.deepEqual(a.save.snapshot(),b.world.saved,'Hosting mid-game includes edits made since loading')
assert.equal(b.world.saved[1].columns.get('-1,-1').get(index(-1,8,-1)), ((blocks.barrel.index+1)<<5)|12)
assert.equal(b.world.saved[1].columns.get('-1,-1').get(index(-1,-28,-1)), ((blocks.gabbro.index+1)<<5)|24)
assert.deepEqual(b.world.saved[1].impact,[0,8,0,2])
const tunnel=createWorld('craft',()=>null,b.world.saved)([0,9,0],[],0)
assert.equal(tunnel.kinds[index(0,8,0)],0)
assert.equal(tunnel.kinds[index(0,5,0)],blocks.stone.index+1)
b.liquids.columnReady(-1,-1)
assert.ok(b.liquids.source(-2,10,-3))
b.liquids.remove(-2,10,-3)
b.save.flush()
const c = load()
c.liquids.columnReady(-1,-1)
assert.ok(!c.liquids.source(-2,10,-3))
c.save.reset()
assert.equal(load().world.saved.size,0)
const player = makePlayer((x,y) => y>=10 && y<=16, 8.5,9,20.5)
player.move(.1,0,0,false)
assert.equal(player.feet[1],17)
console.log('Build saves, rotation, crater, fluid, seed isolation, spawn and rebuild passed')

const crater = load('dive')
crater.world.edits.push([15,8,15,12,'impact'])
crater.save.flush()
const after = createWorld('dive',()=>null,load('dive').world.saved)
const east = after([27,8,15],[],0)
assert.equal(east.kinds[index(27,8,15)],0)
assert.equal(east.kinds[index(28,8,15)],blocks.dirt.index+1)
const west = after([15,8,15],[],0)
assert.equal(west.kinds[index(15,0,15)],0)
assert.equal(west.kinds[index(15,-5,15)],blocks.cobblestone.index+1)
assert.equal(west.kinds[index(15,-6,15)],createWorld('dive',()=>null)([15,8,15],[],0).kinds[index(15,-6,15)])

// A crash immediately after the impact must leave a complete event. Later
// edits in the same column must survive a second, overlapping impact.
const huge=load('huge')
const impact=[-1,8,-1,39,'impact']
const size=data.size
huge.world.edits.push([...impact,'guest'])
huge.save.flush()
assert.equal(data.size,size+1)
assert.deepEqual([...data.values()].at(-1),JSON.stringify(impact))
assert.ok(huge.save.changed(8,9,15))
const restart=load('huge')
assert.deepEqual(huge.save.snapshot(),restart.world.saved)
const before= createWorld('huge',()=>null,restart.world.saved)
assert.equal(before([-1,9,-1],[],0).kinds[index(-1,-30,-1)],0)
const more=[
  [-1,8,-1,0,blocks.barrel.index,12],[-4,8,-1,0,blocks.basalt.index],
  [-1,8,-1,2,'impact'],[-1,8,-1,0,blocks.stair.index,10],
  [-1,8,-1,2,'impact'],[-2,8,-1,0,blocks.stair.index,9]
]
restart.world.edits.push(...more)
restart.liquids.pour(-3,8,-1,'water')
restart.save.flush()
restart.save.flush()
assert.equal(restart.save.snapshot().length,4)
const reload=load('huge')
reload.liquids.columnReady(-1,-1)
assert.ok(reload.liquids.source(-3,8,-1))
const loaded=createWorld('huge',()=>null,structuredClone(reload.world.saved))
const actual=loaded([-1,9,-1],[],0)
assert.equal(actual.kinds[index(-1,8,-1)],0)
assert.equal(actual.kinds[index(-4,8,-1)],blocks.cobblestone.index+1)
assert.equal(actual.stairs.get(index(-2,8,-1)),9)
assert.ok(!actual.fragments)
const log=[]
appendBuild(log,reload.world.saved)
assert.equal(log.filter(e=>e[4]==='impact').length,3)
assert.ok(log.length<12)
const guest=createWorld('huge',()=>null)([-1,9,-1],log,0)
assert.deepEqual(guest.kinds,actual.kinds)
assert.deepEqual(guest.stairs,actual.stairs)
loaded([200,8,200],[],0)
assert.deepEqual(loaded([-1,8,-1],[],0).kinds,actual.kinds)
reload.save.reset()
assert.equal(load('huge').world.saved.size,0)

// A dormant placed source, an active source and an unseen pond are
// all inside the same blast. Later bucket placements survive the replay.
for (const e of [[-1,8,0,4],[-1,8,0,4,'impact']]) {
  const seed=e[4] || 'tnt'
  const {world,liquids,save}=load(seed)
  const pond=[index(2,8,0),index(4,8,0)]
  const lava=[index(0,7,0)]
  liquids.pour(1,8,0,'lava')
  liquids.columnGone(0,0)
  liquids.pour(-3,8,0,'water')
  liquids.blast(e,e[3])
  world.edits.push(e)
  save.flush()
  liquids.columnReady(0,0,pond,lava)
  assert.equal(liquids.cells.size,1)
  assert.ok(liquids.source(4,8,0))
  liquids.pour(2,8,0,'lava')
  save.flush()
  const copy=load(seed).liquids
  copy.columnReady(-1,0)
  copy.columnReady(0,0,pond,lava)
  assert.equal(copy.cells.size,2)
  assert.equal(copy.get(2,8,0).type,'lava')
  assert.equal(copy.get(4,8,0).type,'water')
  copy.columnGone(0,0)
  copy.columnReady(0,0,pond,lava)
  assert.equal(copy.cells.size,2)
  copy.reset()
  copy.columnReady(0,0,pond,lava)
  assert.equal(copy.cells.size,3)
}

// A new host or solo session must respect spent starter crates before
// the first frame, even if the previous session ended during a fuse.
for (const shared of [false,true]) {
  function restart () {
    const {world,save} = load('starter',shared)
    world.seed = 'starter'
    world.save = save
    const game = makeBlast(world)
    game.update(0,null,[8,9,18])
    const crates = game.charges.filter(q=>q.store==='0,0').map(q=>q.p)
    return {game,save,crates}
  }
  const {game,save,crates} = restart()
  assert.equal(crates.length,12)
  game.apply('recover',[8,9,15])
  game.apply('light',[8,9,12])
  save.flush()
  const resumed = restart()
  assert.deepEqual(resumed.crates,crates.slice(2))
  resumed.save.reset()
  assert.deepEqual(restart().crates,crates)
}
