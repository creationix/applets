import assert from 'node:assert/strict'
import { appearance, defaults, colors, hats, packs } from '../libs/profile.js'
import { explorer } from '../libs/avatar.js'

assert.deepEqual(appearance({name:' ',coat:99,hat:-1,pack:'2',trim:null}),defaults)
assert.equal(appearance({name:'   Tiny\u0000\nTurtle   '}).name,'TinyTurtle')
assert.equal(appearance({name:'a'.repeat(30)}).name.length,18)
assert.equal('owner' in appearance({owner:'private'}),false)
const body = {feet:[0,0,0],eye:[0,1.62,0],seat:0,yaw:0}
for (let hat=0;hat<hats.length;hat++) for (let pack=0;pack<packs.length;pack++) {
  const look = appearance({coat:8,trim:9,hat,pack})
  const boxes = []
  explorer((...args)=>boxes.push(args),{...body,look},0,false,{phase:0,amount:0})
  assert.ok(boxes.some(box=>box[6]===colors[8]))
  assert.ok(boxes.some(box=>box[6]===colors[9]))
  assert.ok(boxes.length+6<=48)
  assert.ok(boxes.flat().every(Number.isFinite))
}
console.log('Avatar colors, accessory combinations, instance budget and profile filtering passed')

import { handTools } from '../libs/gear.js'
for (const {id} of handTools) {
  const draw = (phase,armOnly) => {
    const boxes = []
    explorer((...part)=>boxes.push(part),{...body,phase,armOnly,tool:id,pitch:-.6},0,false,{phase:0,amount:0})
    assert.ok(boxes.flat().every(Number.isFinite))
    assert.ok(boxes.length+6<=64)
    return boxes
  }
  assert.notDeepEqual(draw(0,true),draw(.32,true))
  assert.ok(draw(.32,false).length>draw(.32,true).length)
}
