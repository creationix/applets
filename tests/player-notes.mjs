import assert from 'node:assert/strict'
import { sendNote, answers } from '../libs/player-notes.js'

// The offline package is a local file. It posts to the game's own address
// and never asks for answers.
globalThis.location = {protocol:'file:'}
let request, reply = {ok:true,json:async()=>({id:'fb_1'})}
globalThis.fetch = async (url,init) => {
  request = {url,...init,body:JSON.parse(init.body)}
  if (reply instanceof Error) throw reply
  return reply
}
// A wrapper installed by hand says test. One that doesn't say is a store build.
globalThis.revisionChannel = 'test'
assert.deepEqual(await sendNote('  More dragons, please  ',4),{ok:true,id:'fb_1'})
assert.equal(request.url,'https://craft.revision.site/_revision/feedback')
assert.equal(request.method,'POST')
assert.equal(request.credentials,'omit')
assert.deepEqual(request.body,{text:'More dragons, please',rating:4,channel:'test'})
// Stars alone still make a note. No stars sends no rating.
await sendNote('',5)
assert.deepEqual(request.body,{text:'Rated 5 of 5',rating:5,channel:'test'})
await sendNote('Hello',0)
assert.deepEqual(request.body,{text:'Hello',channel:'test'})
delete globalThis.revisionChannel
await sendNote('Hello',0,'play-1234')
assert.deepEqual(request.body,{text:'Hello',play:'play-1234',channel:'store'})
// The server's own words reach the player. A lost connection gets ours.
reply = {ok:false,status:429,json:async()=>({error:'That’s a lot of notes. Try again in an hour.'})}
assert.deepEqual(await sendNote('Again',0),{ok:false,error:'That’s a lot of notes. Try again in an hour.'})
reply = {ok:false,status:500,json:async()=>{ throw new Error('not json') }}
assert.deepEqual(await sendNote('Again',0),{ok:false,error:'The server answered 500.'})
reply = new Error('offline')
assert.deepEqual(await sendNote('Again',0),{ok:false,error:'Couldn’t reach Tim. Try again when you’re online.'})
assert.deepEqual(await answers(),[])
console.log('Offline notes, ratings, channel, server errors and lost connections passed')
