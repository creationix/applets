import assert from 'node:assert/strict'
import { detectVR } from '../app/device.js'

const states = []
const record = state => states.push(state)
const xr = {requestSession () {}, isSessionSupported:async mode => mode==='immersive-vr'}
await detectVR({userAgent:'iPad'},record)
await detectVR({userAgent:'OculusBrowser',xr},record)
await detectVR({userAgent:'Desktop',xr},record)
xr.isSessionSupported = async () => false
await detectVR({userAgent:'Wolvic',xr},record)
xr.isSessionSupported = async () => { throw Error('Unavailable') }
await detectVR({userAgent:'PicoBrowser',xr},record)
assert.deepEqual(states,[false,true,true,false,true,true,false,true,false])
console.log('Headset hints, connected VR and screen fallback passed')
