import { advertise } from './profile.js'

// Playground followers request a world snapshot. Only video clients ask for
// JPEG frames. Nearby discovery never publishes the editable game code.
export function share (xr, nearby, status, coop, account) {
  let room, unlist, retry, stopped = false, next = 0, encoding = false
  const feeds = new Map()
  const test = new URLSearchParams(location.search).has('roomtest')
  const info = { type: 'craft-view', xr, test, game: location.search.includes('blast') ? 'Playground' :
    location.search.includes('hunt') ? 'Star Hunt' : 'Fly' }
  if (coop?.hosting) Object.assign(info,{follow:true,seed:coop.seed})
  function update () {
    if (stopped) return
    let count = 0
    for (const feed of feeds.values()) count += feed.viewers.size
    if (coop) status(count+' watching')
    else status(room && feeds.get(room)?.online ? room.code+' · '+count+' watching' : 'Connecting…')
  }
  function listen (host, listed) {
    const viewers = new Set(), ready = new Set()
    const feed = { viewers, ready, online:true, off:[] }
    feeds.set(host,feed)
    const followers = new Set()
    const unsubscribe = coop?.hosting && coop.subscribe(host,followers)
    if (unsubscribe) feed.off.push(unsubscribe)
    function remove (id) {
      followers.delete(id)
      ready.delete(id)
      if (viewers.delete(id)) update()
    }
    function connected () {
      feed.online = true
      update()
      if (listed) host.announce().catch(() => {
        if (!coop && room === host && feed.online) status(host.code+' · Code only')
      })
    }
    feed.off.push(
      host.on('message', (id, data) => {
        if (!feed.online) return
        if (coop?.hosting && Number.isInteger(data?.follow)) {
          followers.add(id)
          coop.snapshot(host,id,data.follow)
        } else if (data === 'watch') ready.add(id)
        else return
        if (!viewers.has(id)) {
          viewers.add(id)
          update()
        }
      }),
      host.on('leave',remove),
      host.on('away',remove),
      host.on('reconnecting', () => {
        feed.online = false
        followers.clear()
        ready.clear()
        viewers.clear()
        update()
      }),
      host.on('reconnected',connected),
      host.on('closed', () => {
        if (unsubscribe) unsubscribe()
        feeds.delete(host)
        if (host === room) reconnect()
        else update()
      })
    )
    connected()
  }
  async function open () {
    update()
    try {
      const { create } = await import('/_revision/room.js')
      if (stopped) return
      const code = Array.from(crypto.getRandomValues(new Uint8Array(6)),
        n => 'BCDFGHJKLMNPQRSTVWXZ23456789'[n % 28]).join('')
      const host = await create({ code, info })
      if (stopped) return host.close()
      room = host
      host.setInfo({ ...info, host: host.id })
      if (!coop?.hosting && account) unlist = advertise(account,host,coop ? 'Guest' : info.game, xr)
      listen(host, nearby)
    } catch { reconnect() }
  }
  function reconnect () {
    if (stopped) return
    room = null
    if (!coop) status('Offline · Retrying')
    retry = setTimeout(open, 5000)
  }
  function close () {
    stopped = true
    clearTimeout(retry)
    for (const feed of feeds.values()) for (const off of feed.off) off?.()
    feeds.clear()
    unlist?.()
    room?.close()
    window.removeEventListener('pagehide', close)
  }
  window.addEventListener('pagehide', close)
  if (coop?.hosting) listen(coop.room,false)
  if (!coop?.hosting || nearby) open()
  let small
  function capture (source) {
    if (!xr) {
      small ??= document.createElement('canvas')
      const scale = Math.min(1, 640 / Math.max(source.width, source.height))
      const w = Math.round(source.width * scale), h = Math.round(source.height * scale)
      if (small.width !== w || small.height !== h) {
        small.width = w
        small.height = h
      }
      small.getContext('2d').drawImage(source, 0, 0, w, h)
      source = small
    }
    encoding = true
    source.toBlob(blob => {
      if (!blob || blob.size > 700000 || stopped) {
        encoding = false
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        encoding = false
        if (stopped || !reader.result) return
        for (const [host,feed] of feeds) {
          if (!feed.online) continue
          for (const id of feed.ready) host.send(id, reader.result)
          feed.ready.clear()
        }
      }
      reader.readAsDataURL(blob)
    }, 'image/jpeg', 0.68)
  }
  function due (now) {
    if (encoding || now < next) return false
    for (const feed of feeds.values()) {
      if (feed.online && feed.ready.size) {
        next = now + (xr ? 150 : 100)
        return true
      }
    }
    return false
  }
  return { close, due, capture }
}
