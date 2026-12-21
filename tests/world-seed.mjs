import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { lastSeed, worldSeed } from '../libs/world-seed.js'

globalThis.crypto ??= webcrypto
globalThis.localStorage = {getItem:k=>localStorage[k],setItem:(k,v)=>{localStorage[k]=v}}
globalThis.location = {hash:''}
globalThis.history = {replaceState:(_,title,query)=>{location.search=query}}
const open = query => worldSeed(new URLSearchParams(query))
const seed = open('')
assert.match(seed,/^[a-f0-9]{8}$/)
assert.equal(open(location.search),seed)
assert.equal(open(''),seed)
const next = open('new&view=5')
assert.notEqual(next,seed)
assert.equal(location.search,'?view=5&seed='+next)
assert.equal(open('coop=friend'),undefined)
assert.notEqual(open('coop=new'),next)
assert.equal(lastSeed(),next)
assert.equal(open('seed=craft'),'craft')
assert.equal(open(''),'craft')
console.log('New seeds, reload, continue, explicit seeds and guest isolation passed')
