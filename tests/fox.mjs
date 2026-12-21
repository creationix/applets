import assert from 'node:assert/strict'
import {createWorld} from '../libs/world.js'
import {index} from '../libs/height.js'
import {makeBlast} from '../libs/blast.js'
import {blocks} from '../libs/blocks.js'
import {fox} from '../libs/fox.js'

for (const [x,z] of [[14,20],[-49,9],[74,-51],[1,-125]]) {
  const columns = new Map(), eye=[x,12,z]
  const seed='craft', next=createWorld(seed,()=>null)
  const at = (a,b)=>columns.get([a>>4,b>>4].join())
  const kindAt=(a,y,b)=>y>=64 ? -1 : at(a,b)?.kinds[index(a,y,b)]-1
  const solid=(a,y,b)=>!at(a,b) || kindAt(a,y,b)>=0
  const game=makeBlast({seed,columns,kindAt,solid,loaded:(a,b)=>!!at(a,b),edits:[]})
  for (;;) {
    const c=next(eye,false,false,[],true,4)
    if (!c) break
    columns.set([c.x,c.z].join(),c)
    game.columnReady(c.x,c.z,0,c.pond,c.lava)
  }
  const {animals,stats,interact,update}=game.mobs
  update(0,eye,false,null,false,true)
  const guide=animals.find(m=>m.type==='fox')
  assert.ok(guide,'fox at '+[x,z])
  assert.ok(animals.every(m=>!m.hostile))
  const p=guide.p
  stats.hearts=4
  assert.ok(interact([p[0],p[1]+.6,p[2]+1],[0,0,-1],null,1))
  assert.equal(stats.hearts,4.5)
  assert.ok(stats.trail,'trail at '+[x,z])
  const {chest,path}=stats.trail
  assert.ok(path.length>1 && path.length<=80)
  if (x===14) assert.deepEqual(chest,[29,4,-20])
  else assert.ok(Math.hypot(chest[0]-x,chest[2]-z)<5)
  assert.equal(kindAt(...chest),blocks.treasure.index)
  for (const [a,b,c] of path) {
    assert.ok(!solid(a,b,c) && !solid(a,b+1,c) && solid(a,b-1,c))
    assert.ok(!game.liquids.get(a,b,c))
  }
  console.log('Fox near',x,z,'led to',chest,'in',path.length,'steps')
  const [a,b,c]=chest
  at(a,c).kinds[index(a,b,c)]=0
  update(100,eye,false,null,false,true)
  assert.equal(stats.trail,null)
  const parts=[]
  fox((...args)=>parts.push(args),guide,.5,false,100)
  assert.ok(parts.flat().every(Number.isFinite) && parts.length<30)
}
