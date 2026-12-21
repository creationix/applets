import assert from 'node:assert/strict'
import terrain, { index } from '../libs/chunk-data.js'
import { mill, lodge, observatory } from '../libs/regional.js'
import { makePlayer } from '../libs/player.js'
import { blocks } from '../libs/blocks.js'

const generate = terrain('craft')
const columns = new Map()
function kind (x,y,z) {
  if (y>=64) return -1
  const a=x>>4, b=z>>4, id=[a,b].join()
  if (!columns.has(id)) columns.set(id,generate(a,b,[],[],[]))
  return (columns.get(id)[index(x,y,z)]>>5)-1
}
const solid = (x,y,z)=>kind(x,y,z)>=0
solid.step = (x,y,z)=>kind(x,y,z)===blocks.stair.index
const turns = new Set()
for (const [x,z,build] of [[-49,9,mill],[74,-51,observatory],[1,-125,lodge],[-108,-44,observatory]]) {
  const site = generate.site(x,z)
  assert.equal(site.build,build)
  const {y,turn} = site
  turns.add(turn)
  const [dx,dz]=[[0,1],[1,0],[0,-1],[-1,0]][turn]
  const player=makePlayer(solid,x+.5+dx*8,y+1,z+.5+dz*8)
  for (let i=0;i<105;i++) player.move(1/60,-dx/15,-dz/15,false)
  assert.ok(Math.abs(player.feet[0]-x-.5-dx)<.01 && Math.abs(player.feet[2]-z-.5-dz)<.01,build.name)
  assert.equal(player.feet[1],y+(build===lodge ? 5 : 1))
  let treasure=0
  for (let a=-6;a<=6;a++) for (let b=-6;b<=6;b++) for(let h=1;h<=16;h++) {
    if (kind(x+a,y+h,z+b)===blocks.treasure.index) treasure++
  }
  assert.equal(treasure,1)
}
assert.equal(turns.size,4)
const again = terrain('craft')
for (const [id,data] of [...columns].reverse()) {
  assert.deepEqual(again(...id.split(',').map(Number),[],[],[]),data)
}
console.log('Regional entrances, stairs, rewards and reverse streaming order passed')
