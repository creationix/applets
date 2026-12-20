import assert from 'node:assert/strict'
import { pushStick } from '../fly/touch.js'

const move={cx:80,cy:100}, aim={cx:800,cy:300}
pushStick(move,85,100,50,false)
assert.equal(move.x,0)
pushStick(move,80,23,50,false)
assert.equal(move.fast,true)
assert.equal(move.y,-1)
pushStick(move,80,31,50,false)
assert.equal(move.fast,true)
pushStick(move,80,41,50,false)
assert.equal(move.fast,false)
pushStick(aim,811,300,50,true)
assert.equal(aim.x,0)
pushStick(aim,950,300,50,true)
assert.equal(aim.x,1)
assert.equal(aim.fast,false)
assert.equal(aim.cx,857.5)
assert.equal(move.cx,80)
console.log('Floating sticks, independent dead zones, drift and sprint thresholds passed')
