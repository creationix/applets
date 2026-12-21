import assert from 'node:assert/strict'
import terrain, { index } from '../libs/chunk-data.js'
import { mill, lodge, observatory, chalet } from '../libs/regional.js'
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
solid.step = (x,y,z)=>kind(x,y,z)===blocks.stair.index && (columns.get([x>>4,z>>4].join())[index(x,y,z)]&31)
const turns = new Set()
for (const [x,z,build] of [[127,21,mill],[11,118,lodge],[-122,-58,observatory],[-109,5,lodge],[102,-41,chalet]]) {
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

for (const seed of ['craft','honey','cinder','marigold']) {
  const gen=terrain(seed), lots=[], counts=new Set(), crates=[]
  for (let i=-5;i<=5;i++) for (let j=-5;j<=5;j++) {
    const group=gen.sites(i,j)
    if (i || j) counts.add(group.length)
    lots.push(...group)
    gen.powder(i,j,(x,y,z)=>crates.push([x,y,z]))
  }
  assert.ok(counts.has(0) && Math.max(...counts)>=3)
  const peaks=lots.filter(s=>s.build===observatory || s.build===chalet)
  for (const s of peaks) for (const t of peaks) {
    if (s===t) continue
    const separation = s.build===observatory && t.build===observatory ? 224 : 64
    assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>=separation,seed+' mountain spacing')
  }
  for (const s of lots) {
    const r=s.type>=3 ? 18 : s.build ? 7 : 6
    for (const a of [-r,r]) for (const b of [-r,r]) {
      assert.deepEqual(gen.site(s.x+a,s.z+b),s,seed+' clipped lot '+[s.x,s.z])
    }
  }
  for (const [x,y,z] of crates) {
    const data=gen(x>>4,z>>4,[],[],[])
    assert.equal(data[index(x,y,z)],0,seed+' blocked crate '+[x,y,z])
    assert.ok(data[index(x,y-1,z)] || crates.some(([a,b,c])=>a===x && b===y-1 && c===z),
      seed+' unsupported crate '+[x,y,z])
  }
}
