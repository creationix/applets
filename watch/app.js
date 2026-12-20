import { roomCode, roomError } from '../libs/room-code.js'
import { setBusy } from '../update.js'
const get = selector => document.querySelector(selector)
const video = get('img'), status = get('header span'), rooms = get('#rooms')
const test = new URLSearchParams(location.search).has('roomtest')
let room, stop, timer, pending = false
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
  old?.close()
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
        for (const [path,text] of [['fly','Join on screen'],['xr','Join in VR']]) {
          const link = document.createElement('a')
          link.href = '/'+path+'/?blast&coop='+code
          link.textContent = text
          error.append(link,' ')
        }
      } else error.textContent = roomError('left')
      return
    }
    stop?.()
    room = session
    get('main').hidden = true
    get('section').hidden = false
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
get('#full').onclick = () => { if (!video.hidden) video.requestFullscreen() }
window.addEventListener('pagehide', () => { stop?.(); room?.close() })
discover()
const query = new URLSearchParams(location.search)
const code = query.get('coop') || location.hash.slice(1)
if (code) {
  history.replaceState(null,'',location.pathname+(test ? '?roomtest' : ''))
  get('input').value = code
  watch(code)
}
