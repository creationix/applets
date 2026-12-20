import { detectVR } from '../app/device.js'
import { roomCode, roomError } from '../libs/room-code.js'
import { setBusy } from '../update.js'
const get = selector => document.querySelector(selector)
const video = get('img'), status = get('header span'), rooms = get('#rooms')
const test = new URLSearchParams(location.search).has('roomtest')
const canvas = get('canvas')
let room, stop, timer, closeScene, pending = false
setBusy(() => !!room)
const api = import('/_revision/room.js')
async function discover () {
  try {
    const { nearby } = await api
    stop = nearby(list => {
      rooms.textContent = ''
      for (const { code, info, members, away } of list) {
        if (info?.type !== 'craft-view' || !!info.test !== test || members === away) continue
        const button = document.createElement('button')
        button.textContent = (info.xr ? 'VR' : 'Screen') + ' · ' + info.game + ' · ' + (rooms.childElementCount+1)
        button.onclick = () => watch(code)
        rooms.append(button)
      }
      if (!rooms.children.length) rooms.textContent = 'No games nearby yet. You can also enter a code.'
    })
  } catch { rooms.textContent = 'Unable to connect to Revision rooms.' }
}
function leave (message = '') {
  const old = room
  room = null
  clearInterval(timer)
  if (closeScene) closeScene()
  else old?.close()
  closeScene = null
  canvas.hidden = true
  video.hidden = true
  video.removeAttribute('src')
  get('section').hidden = true
  get('main').hidden = false
  get('#error').textContent = message
  discover()
}
async function watch (code) {
  if (pending || room) return
  pending = true
  get('#error').textContent = 'Joining…'
  try {
    code = roomCode(code)
    const session = await (await api).join(code)
    const host = session.info?.host
    const shared = session.info?.type === 'craft-build' && session.info.video
    if ((!shared && session.info?.type !== 'craft-view') || !session.members.has(host)) {
      session.close()
      const error = get('#error')
      if (session.info?.type === 'craft-build' && session.members.has(host)) {
        error.textContent = 'This host needs to reload Craft to support watching. '
        const link = document.createElement('a')
        link.textContent = 'Join game'
        detectVR(navigator,vr => { link.href = (vr ? '/xr/' : '/fly/')+'?blast&coop='+code })
        error.append(link)
      } else error.textContent = roomError('left')
      return
    }
    stop?.()
    room = session
    get('main').hidden = true
    get('section').hidden = false
    if (session.info.follow && typeof session.info.seed==='string') {
      status.textContent='Loading world…'
      canvas.hidden=false
      try {
        const {followHost}=await import('./follow.js')
        if (room!==session) return
        const dispose=await followHost(canvas,session,
          text=>{ if (room===session) status.textContent=text },
          ()=>{ if (room===session) leave('The host stopped sharing.') })
        if (room!==session) dispose()
        else closeScene=dispose
        return
      } catch {
        if (room===session) leave('Could not render this world. Check WebGL 2 and try again.')
        return
      }
    }
    let connected = true, last = Date.now()
    const request = () => {
      if (room !== session || !connected) return
      if (session.members.get(host)?.away) {
        status.textContent = 'Player reconnecting…'
        return
      }
      session.send(host, 'watch')
    }
    status.textContent = 'Waiting for game…'
    session.on('message', (id, image) => {
      if (room !== session || id !== host || typeof image !== 'string' || !image.startsWith('data:image/jpeg;base64,')) return
      last = Date.now()
      video.src = image
    })
    video.onload = () => {
      if (room !== session) return
      video.hidden = false
      status.textContent = '● Live · ' + session.info.game
      request()
    }
    session.on('reconnecting', () => { connected = false; status.textContent = 'Reconnecting…' })
    session.on('reconnected', () => { connected = true; request() })
    session.on('away', id => { if (id === host) status.textContent = 'Player reconnecting…' })
    session.on('back', id => { if (id === host) request() })
    session.on('leave', id => { if (id === host && room === session) leave('The player stopped sharing.') })
    session.on('closed', () => { if (room === session) leave('Connection closed.') })
    timer = setInterval(() => {
      if (connected && Date.now() - last > 3000) {
        status.textContent = 'Waiting for player…'
        request()
      }
    }, 2000)
    request()
  } catch (e) { get('#error').textContent = roomError(e?.reason) }
  finally { pending = false }
}
get('form').onsubmit = e => { e.preventDefault(); watch(get('input').value.trim()) }
get('#leave').onclick = () => leave()
get('#full').hidden = !video.requestFullscreen
get('#full').onclick = () => { if (!canvas.hidden) canvas.requestFullscreen(); else if (!video.hidden) video.requestFullscreen() }
window.addEventListener('pagehide', () => { stop?.(); room?.close() })
discover()
const query = new URLSearchParams(location.search)
const code = query.get('coop') || location.hash.slice(1)
if (code) {
  history.replaceState(null,'',location.pathname+(test ? '?roomtest' : ''))
  get('input').value = code
  watch(code)
}
