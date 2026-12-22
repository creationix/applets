import assert from 'node:assert/strict'
import terrain,{index} from '../libs/chunk-data.js'
import { blocks } from '../libs/blocks.js'
import { adventure } from '../libs/quest.js'
import { makeBlast } from '../libs/blast.js'
import { makePlayer } from '../libs/player.js'

const seed='craft', generate=terrain(seed)
const x=-368,z=25, y=58
const map=new Map()
function at (a,b,c) {
  const key=[a>>4,c>>4].join()
  if (!map.has(key)) map.set(key,generate(a>>4,c>>4,[],[],[]))
  return (map.get(key)[index(a,b,c)]>>5)-1
}
const solid = (a,b,c)=>b<64 && at(a,b,c)>=0
assert.equal(at(x,y,z),blocks.gold.index)
assert.equal(at(x+6,y,z),blocks.quartz.index)
assert.equal(at(x+8,y,z),blocks.ruby.index)
for (const i of [-6,6]) {
  let count=0
  generate.powder(i,0,(a,b,c)=>{
    count++
    assert.equal(at(a,b,c),-1,[a,b,c].join())
    assert.ok(solid(a,b-1,c),[a,b,c].join())
  })
  assert.equal(count,i===6 ? 8 : 34)
}
function land (height, dx, leave=false, creative=false) {
  const world={seed,edits:[],loaded:()=>true,solid,kindAt:at}
  const game=makeBlast(world)
  const quest=game.quest=adventure(game,world,{...generate.sky,site:generate.site},()=>{})
  const {gear}=game
  if (creative) gear.toggleMode(0)
  gear.record.kit.push('comet')
  const player=makePlayer(solid,x+.5+dx,y+1+height,z+.5)
  let landing
  for(let i=0;!landing && i<100;i++) landing=player.move(.05,0,0,false)
  assert.ok(landing)
  game.update(0,null,player.feet,player.eye,landing)
  assert.equal(gear.stats.hearts,5)
  assert.equal(gear.record.badges.includes('target'),dx===0)
  assert.equal(gear.record.badges.includes('strike'),!creative && dx===0 && height>=32)
  quest.event('impact',{x,y:y-5,z,radius:10})
  assert.equal(gear.record.badges.includes('strike'),!creative && dx===0 && height>=32)
  for(let now=100;now<=16500;now+=100) game.update(now,null,leave ? [8,9,8] : undefined)
  return world.edits.filter(e=>e[3]===4 && e.length===4)
}
assert.equal(land(31,0).length,0)
assert.equal(land(32,6).length,0)
assert.equal(land(128,0,false,true).length,34)
const chain=land(32,0)
assert.equal(land(32,0,true).length,34)
assert.equal(chain.length,34)
assert.equal(land(128,0).length,34,'high-speed hits still trigger the full tower')
assert.ok(chain.some(e=>e[1]===9))
console.log('Target rings, supported crates, castle stores, glancing hits and 34-charge TNT network passed')
