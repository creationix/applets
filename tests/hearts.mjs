import assert from 'node:assert/strict'
import { paintHearts } from '../libs/hunt-view.js'
import { maxHearts } from '../libs/mobs.js'
const columns = new Map()
const ctx = {
  fillRect(x,y,w,h) {
    assert.ok(h>0 && w===5)
    if (h>2) columns.set(x,this.fillStyle)
  }
}
for (const health of [5,4.875,4.5,4.75,2,0,5,...Array.from({length:41},(_,i)=>i/8)]) {
  paintHearts(ctx,health,maxHearts,35,38,48)
  assert.equal(columns.size,40)
  assert.equal([...columns.values()].filter(c=>c==='#ff6079').length,8*health)
}
console.log('All 41 health levels redraw to the nearest eighth')
