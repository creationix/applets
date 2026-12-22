import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { openFloor } from '../libs/crater.js'
import { index } from '../libs/height.js'

// Exercise the production worker with its real mesher and transferred buffers.
const replies=[]
globalThis.self={postMessage:(reply,transfer)=>replies.push(structuredClone(reply,{transfer}))}
globalThis.fetch=async url=>new Response(await readFile(url))
await import('../libs/terrain-worker.js')
const impact=[12,8,23,39,'impact']
const request=async (edits=[],prediction,salvage=false)=>{
  replies.length=0
  await self.onmessage({data:{seed:'dive',eye:[12,10,23],edits,radius:3,prediction,salvage}})
  assert.ok(replies.length<=16)
  assert.ok(replies.every((r,i)=>r.streaming===(i<replies.length-1)))
  return replies[0].result
}
const original=await request()
assert.equal(original.x,0)
assert.equal(original.z,1)
assert.ok(original.kinds[index(12,8,23)])
while (replies.at(-1).result.more) {
  await request()
  assert.equal(replies.length,1,'ordinary streaming stays one column per request')
}

const preview=await request([],impact)
assert.ok(replies.length>1)
assert.notDeepEqual(preview.meshes,original.meshes)
assert.deepEqual(preview.occupancy,original.occupancy)
assert.deepEqual(preview.kinds,original.kinds)
assert.ok(replies.every(r=>!r.salvage && !r.result.fragments))
const canceled=await request([],null)
assert.deepEqual(canceled.meshes,original.meshes)
while (replies.at(-1).result.more) await request()

// Confirmation clears collision immediately and the normal worker result
// must match that mask. Replaying the preview must never consume salvage.
const second=await request([],impact)
openFloor(second,impact)
assert.equal(second.kinds[index(12,8,23)],0)
const confirmed=await request([impact],undefined,true)
assert.deepEqual(confirmed.occupancy,second.occupancy)
assert.deepEqual(confirmed.meshes,second.meshes)
assert.ok(replies[0].salvage.length)
assert.ok(replies.slice(1).every(r=>!r.salvage))
const ids=new Set()
for (;;) {
  for (const {result:{x,z}} of replies) {
    assert.ok(!ids.has(x+','+z))
    ids.add(x+','+z)
  }
  if (!replies.at(-1).result.more) break
  await request()
}
assert.ok(ids.size>16)
console.log('Batched crater meshes, visual prediction, timeout, collision and single salvage passed')
