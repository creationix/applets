import assert from 'node:assert/strict'
import { pose } from '../app/portrait.js'
import { explorer } from '../libs/avatar.js'

for (const action of ['walk','look','inspect','wave']) {
  for (const side of [-1,1]) {
    for (let frame=0; frame<=130; frame++) {
      const body = pose(action,frame/24,side)
      body.look = {coat:0,trim:3,hat:5,pack:4,skin:1,hair:5}
      assert.ok(Math.abs(body.feet[0]) <= .38)
      explorer((...box)=>assert.ok(box.every(Number.isFinite)),body,0,false,body.stride)
      if (frame===0 || frame===130) {
        assert.ok(Math.abs(body.yaw-.38)<1e-6)
        assert.ok(body.feet[0]===0)
        assert.equal(body.eye[1],1.62)
        assert.ok(Math.abs(body.glance)<1e-6)
      }
    }
  }
}
console.log('Lobby actions return to center with finite avatar geometry')
