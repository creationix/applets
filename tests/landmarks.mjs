import assert from 'node:assert/strict'
import terrain, { index } from '../libs/chunk-data.js'
import { blocks } from '../libs/blocks.js'
import { makePlayer } from '../libs/player.js'

const generate = terrain('craft')
const columns = new Map()
function at (x,y,z) {
  const id = [x>>4,z>>4].join()
  if (!columns.has(id)) columns.set(id,generate(x>>4,z>>4,[],[],[]))
  return (columns.get(id)[index(x,y,z)]>>5)-1
}
assert.notEqual(at(8,31,72),blocks.gold.index)
assert.notEqual(at(62,25,22),blocks.parquet.index)
const solid = (x,y,z) => at(x,y,z)>=0
solid.step = (x,y,z) => at(x,y,z)===blocks.stair.index
for (const side of [1,-1]) for (const end of [1,-1]) {
  const x=392-end*10,z=8+side*14
  const player = makePlayer(solid,x+end*4+.5,9,z+.5)
  function walk (dx,dz) {
    for (let j=0;j<16;j++) player.move(1/60,dx/16,dz/16,false)
  }
  walk(-end,0)
  walk(-end,0)
  const top = end===1 ? 16 : 19
  for (let i=0;i<top;i++) {
    const k = (i+2)%16
    const dx = k<4 ? 0 : k<8 ? -end : k<12 ? 0 : end
    const dz = k<4 ? side : k<8 ? 0 : k<12 ? -side : 0
    walk(dx,dz)
    assert.equal(player.feet[1],10+i,'step '+(i+1)+' near '+[x,z])
  }
  assert.equal(at(x,9+top,z-side),blocks.treasure.index)
}
for (let x=375;x<399;x++) assert.ok(!solid(x,9,8) && !solid(x,10,8))
for (let z=374;z<404;z++) assert.ok(!solid(8,9,z) && !solid(8,10,z))
assert.equal(at(8,10,404),blocks.treasure.index)
assert.equal(at(8,31,392),blocks.gold.index)
console.log('Walked all four castle spirals, checked both entrances, dome and rewards')
