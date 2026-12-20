// Use the same image for all spectators. A viewer requests another frame
// only after displaying the last one, so slow connections can't build a queue.
export function share (xr, nearby, status) {
  let room, retry, stopped = false, online = false, next = 0, encoding = false
  const viewers = new Set()
  const ready = new Set()
  const test = new URLSearchParams(location.search).has('roomtest')
  const info = { type: 'craft-view', xr, test, game: location.search.includes('blast') ? 'Playground' :
    location.search.includes('hunt') ? 'Star Hunt' : 'Explore' }
  const update = () => status(online ? room.code + ' · ' + viewers.size + ' watching' : 'Connecting…')
  function remove (id) {
    ready.delete(id)
    if (viewers.delete(id)) update()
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
      host.on('message', (id, data) => {
        if (data !== 'watch' || !online) return
        ready.add(id)
        if (!viewers.has(id)) {
          viewers.add(id)
          update()
        }
      })
      host.on('leave', remove)
      host.on('away', remove)
      host.on('reconnecting', () => {
        online = false
        ready.clear()
        viewers.clear()
        update()
      })
      function connected () {
        online = true
        update()
        if (nearby) host.announce().catch(() => {
          if (room === host && online) status(host.code + ' · Code only')
        })
      }
      host.on('reconnected', connected)
      host.on('closed', reconnect)
      connected()
    } catch { reconnect() }
  }
  function reconnect () {
    if (stopped) return
    online = false
    ready.clear()
    viewers.clear()
    status('Offline · Retrying')
    retry = setTimeout(open, 5000)
  }
  function close () {
    stopped = true
    online = false
    clearTimeout(retry)
    room?.close()
    window.removeEventListener('pagehide', close)
  }
  window.addEventListener('pagehide', close)
  open()
  let small
  function capture (source) {
    const host = room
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
      if (!blob || blob.size > 700000 || !online || host !== room) {
        encoding = false
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        encoding = false
        if (!online || host !== room || !reader.result) return
        for (const id of ready) host.send(id, reader.result)
        ready.clear()
      }
      reader.readAsDataURL(blob)
    }, 'image/jpeg', 0.68)
  }
  function due (now) {
    if (!online || !ready.size || encoding || now < next) return false
    next = now + (xr ? 150 : 100)
    return true
  }
  return { close, due, capture }
}
