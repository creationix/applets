import assert from 'node:assert/strict'
import { makeFire } from '../libs/fire.js'
import { blocks } from '../libs/blocks.js'
import { index, bit, word, maskSize, layers, floorY } from '../libs/height.js'
import { createWorld } from '../libs/world.js'
import { maxFragments } from '../libs/crater.js'

// Exercise the actual column masks, including negative coordinates, the
// boundary between underground slices, ice on the shell and a distant fire.
const columns=new Map()
const column=(x,z)=>columns.get((x>>4)+','+(z>>4))
for (let cx=-1;cx<=0;cx++) for (let cz=-1;cz<=0;cz++) {
  columns.set(cx+','+cz,{fuel:new Uint32Array(maskSize),kinds:new Uint8Array(layers*256)})
}
const world={
  columns, loaded:()=>true,
  kindAt:(x,y,z)=>column(x,z).kinds[index(x,y,z)]-1,
  flammable (x,y,z) {
    const i=index(x,y,z)
    return !!(column(x,z).fuel[word(i)]&bit(i))
  }
}
const melted=[]
world.melt=(...p)=>melted.push(p)
const fire=makeFire(world,[],()=>{},{wet:()=>false,pour:()=>{}})
for (const [x,y,z] of [[-1,-16,0],[1,-17,-1],[-4,-16,0],[0,-12,0],[0,-20,0],[0,-16,6]]) {
  const i=index(x,y,z)
  column(x,z).fuel[word(i)]|=bit(i)
}
column(4,0).kinds[index(4,-16,0)]=blocks.ice.index+1
fire.ignite(-1,-16,0,0)
fire.ignite(0,-16,6,0)
fire.blast([0,-16,0],3,100)
assert.deepEqual(melted,[[4,-16,0]])
assert.ok(!world.flammable(-1,-16,0) && !world.flammable(1,-17,-1))
assert.deepEqual(new Set(fire.flames.keys()),new Set(['0,-16,6','-4,-16,0','0,-12,0','0,-20,0']))

// Drain multiple drawn columns. The budget applies across the request,
// while loot and destructive edits still cover the whole sphere.
const next=createWorld('dive',()=>null)
const eye=[-1,8,-1]
while (next(eye,[],2).more) {}
const piles=[]
let row=next(eye,[[-1,8,-1,39,'impact']],2,piles)
assert.deepEqual([row.x,row.z],[-1,-1],'the jumper gets the crater floor before the rim')
const removed=new Map()
let fragments=0
while (row) {
  fragments+=(row.fragments?.length||0)/6
  removed.set(row.x+','+row.z,row.kinds)
  if (!row.more) break
  row=next(eye,[],2)
}
assert.equal(fragments,maxFragments)
assert.ok(piles.reduce((n,p)=>n+p.count,0)>maxFragments)
assert.equal(removed.get('-1,-1')[index(-1,floorY+1,-1)],0)
assert.ok(removed.get('-1,-1')[index(-1,floorY,-1)])
next([500,8,500],[],0)
do {
  row=next(eye,[],2)
  assert.deepEqual(row.kinds,removed.get(row.x+','+row.z))
  assert.ok(!row.fragments)
} while (row.more)
// A remote guest can defer a blast across unloaded columns without
// losing the rim or applying it again to a later placement.
const distant=new Map()
const guest=createWorld('dive',()=>null,distant)
const far=[-1,8,-1,39,'impact']
guest([500,8,500],[far],0)
assert.deepEqual(distant.get('-1,-1'),[far])
const barrel=[-1,8,-1,0,blocks.barrel.index,24]
const revisit=guest(eye,[barrel],0)
assert.equal(revisit.kinds[index(-1,8,-1)],blocks.barrel.index+1)
assert.equal(revisit.kinds[index(-1,0,-1)],0)
assert.ok(!revisit.fragments)
console.log('Fire masks, ice, shared fragment budget, salvage and live crater eviction passed')
