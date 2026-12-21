import assert from 'node:assert/strict'
import { makePlayer } from '../libs/player.js'
import { aim } from '../libs/ray.js'
import { stairRotation, orientation } from '../libs/orientation.js'
import { blocks } from '../libs/blocks.js'

for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
  const rotation = stairRotation(dx,dz)
  const start = [14.5,9,23.5]
  const at = (distance,y) => [start[0]+dx*distance,y,start[2]+dz*distance]
  const steps = new Set([0,1,2].map(i=>at(i+2,9+i).map(Math.floor).join()))
  const solid = (x,y,z)=>y<9 || steps.has([x,y,z].join())
  solid.step=(x,y,z)=>steps.has([x,y,z].join()) && rotation
  const first = at(2,9).map(Math.floor)
  assert.equal(orientation(at(2,8).map(Math.floor),first,start,blocks.stair.index),rotation)
  const p = makePlayer(solid,...start)
  const heights = new Set()
  for (let i=0;i<66;i++) {
    p.move(1/60,.06*dx,.06*dz,false)
    heights.add(p.feet[1])
  }
  assert.deepEqual([...heights],[9,9.5,10,10.5,11,11.5,12])
  for (let i=0;i<180;i++) p.move(1/60,-.02*dx,-.02*dz,false)
  assert.equal(p.feet[1],9)
  const riser=aim(at(0,9.75),[dx,0,dz],solid)
  assert.equal(riser.distance,2)
  assert.deepEqual(riser.p,first)
  const tread=aim(at(1.75,11),[0,-1,0],solid)
  assert.equal(tread.distance,1.5)
  assert.deepEqual(tread.p,first)
  assert.equal(aim(at(1.75,9.75),[dz,0,-dx],solid),null)
}
console.log('All stair directions, ascent, descent, placement and partial targeting passed')
