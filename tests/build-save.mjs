import { makeBlast } from '../libs/blast.js'
import assert from 'node:assert/strict'
import { buildSave } from '../libs/build-save.js'
import { makeLiquids } from '../libs/liquids.js'
import { blocks } from '../libs/blocks.js'
import { index } from '../libs/chunk-data.js'
import { makePlayer } from '../libs/player.js'

const data = new Map()
const storage = {
  get length () { return data.size },
  key: i => Array.from(data.keys())[i],
  getItem: k => data.get(k), setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k)
}
function load (seed='craft', shared=false) {
  const world = { edits: [], solid: () => false, loaded: () => true }
  const liquids = makeLiquids(world)
  const save = buildSave(storage, seed, shared, world, liquids)
  return {world, liquids, save}
}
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
assert.equal(b.world.saved.get('-1,-1').get(index(-1,8,-1)), ((blocks.barrel.index+1)<<5)|12)
assert.equal(b.world.saved.get('-1,-1').get(index(-1,-28,-1)), ((blocks.gabbro.index+1)<<5)|24)
assert.equal(b.world.saved.get('0,0').get(index(0,8,0)),0)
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
const after = load('dive').world.saved
assert.equal(after.get('1,0').get(index(27,8,15)),0)
assert.equal(after.get('1,0').get(index(28,8,15)),((blocks.dirt.index+1)<<5)|24)
assert.equal(after.get('0,0').get(index(15,0,15)),0)
assert.equal(after.get('0,0').get(index(15,-5,15)),((blocks.cobblestone.index+1)<<5)|24)
assert.equal(after.get('0,0').get(index(15,-6,15)),undefined)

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
