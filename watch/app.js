import { roomCode, roomError } from '../libs/room-code.js'
import { setBusy } from '../update.js'
const get = selector => document.querySelector(selector)
const status = get('header span'), rooms = get('#rooms')
const test = new URLSearchParams(location.search).has('roomtest')
const canvas = get('canvas')
let room, stop, closeScene, pending = false
setBusy(() => !!room)
const api = import('/_revision/room.js')
async function discover () {
  try {
    const { nearby } = await api
    if (room) return
    stop = nearby(list => {
      rooms.textContent = ''
      for (const { code, info, members, away } of list) {
        if (info?.type !== 'craft-view' || !!info.test !== test || members === away) continue
        const button = document.createElement('button')
        button.textContent = (info.xr ? 'VR' : 'Screen') + ' · ' + info.game + ' · ' + (rooms.childElementCount+1)
        button.onclick = () => watch(code)
        rooms.append(button)
      }
      if (!rooms.children.length) rooms.textContent = get('main form').hidden ? 'No nearby games yet. Use a code in the lobby.' : 'No games nearby yet. You can also enter a code.'
    })
  } catch { rooms.textContent = 'Unable to connect to Revision rooms.' }
}
function leave (message = '') {
  const old = room
  room = null
  if (closeScene) closeScene()
  else old?.close()
  closeScene = null
  get('#switches').hidden = true
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{})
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
    let session = await (await api).join(code)
    let subject
    if (session.info?.type==='craft-view' && session.info.watchRoom) {
      const route = session.info
      session.close()
      subject = route.subject
      session = await (await api).join(roomCode(route.watchRoom))
    }
    const info = session.info
    if (!info?.follow || typeof info.seed!=='string' ||
        !(info.type==='craft-view' || (!subject && info.type==='craft-build')) ||
        !session.members.has(info.host)) {
      session.close()
      get('#error').textContent = info?.follow ? roomError('left') : 'Ask the host to update Craft for 3D watching.'
      return
    }
    stop?.()
    stop = null
    room = session
    get('main').hidden = true
    get('section').hidden = false
    status.textContent='Loading world…'
    try {
      const { followHost } = await import('./follow.js')
      if (room!==session) return
      const dispose = await followHost(canvas,session,subject,
        text=>{ if (room===session) status.textContent=text },
        ()=>{ if (room===session) leave('The host stopped sharing.') })
      if (room!==session) dispose()
      else closeScene=dispose
    } catch {
      if (room===session) leave('Could not render this world. Check WebGL 2 and try again.')
    }
  } catch (e) { get('#error').textContent = roomError(e?.reason) }
  finally { pending = false }
}
get('form').onsubmit = e => { e.preventDefault(); watch(get('input').value.trim()) }
get('#leave').onclick = () => {
  if (document.body.classList.contains('tv')) location.href = '/app/'
  else leave()
}
get('#full').hidden = !canvas.requestFullscreen
get('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : get('section').requestFullscreen()
document.onfullscreenchange = () => { get('#full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen' }
window.addEventListener('pagehide', () => { stop?.(); room?.close() })
discover()
const query = new URLSearchParams(location.search)
const code = query.get('coop') || location.hash.slice(1)
if (code) {
  history.replaceState(null,'',location.pathname+(test ? '?roomtest' : ''))
  get('input').value = code
  watch(code)
}
