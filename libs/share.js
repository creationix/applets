import { advertise } from './profile.js'

// Only the host publishes world state. A guest listing points to the host's
// read-only room and identifies the initial camera target, never the build code.
export function share (xr, nearby, status, scene) {
  const { coop, account, seed } = scene
  const guest = !coop.hosting
  const info = { type:'craft-view', xr, follow:true, seed,
    test:new URLSearchParams(location.search).has('roomtest'),
    game:'Playground' }
  let room, opening, retry, stopped = false, unlist
  const off = [], feeds = new Map()
  const guests = new Set()
  function update () {
    let count = 0
    for (const ids of feeds.values()) count += ids.size
    status(count+' watching')
  }
  function listen (feed) {
    const ids = new Set()
    feeds.set(feed,ids)
    const unsubscribe = coop.subscribe(feed,ids)
    off.push(unsubscribe,feed.on('closed',unsubscribe))
    const remove = id => { if (ids.delete(id)) update() }
    off.push(
      feed.on('message',(id,data)=>{
        if (!Number.isInteger(data?.follow)) return
        ids.add(id)
        coop.snapshot(feed,id,data.follow)
        update()
      }),
      feed.on('leave',remove), feed.on('away',remove),
      feed.on('reconnecting',()=>{ ids.clear(); update() })
    )
  }
  function publish () {
    room.setInfo({...info,host:room.id})
    if (nearby) room.announce().catch(()=>status('Nearby unavailable'))
    for (const id of guests) coop.room.send(id,{watchRoom:room.code})
  }
  async function open () {
    if (opening || stopped || room) return
    opening = true
    try {
      const { create } = await import('/_revision/room.js')
      if (stopped) return
      const feed = await create({info})
      if (stopped) return feed.close()
      room = feed
      if (!guest) listen(feed)
      publish()
      if (guest) unlist = advertise(account,feed,'Guest',xr)
      feed.on('reconnected',publish)
      feed.on('closed',()=>{
        if (stopped) return
        feeds.delete(feed)
        room = null
        unlist?.()
        retry = setTimeout(open,3000)
      })
      if (!guest) update()
    } catch {
      if (!stopped) {
        status('Offline · Retrying')
        retry = setTimeout(open,3000)
      }
    } finally { opening = false }
  }
  function close () {
    if (stopped) return
    stopped = true
    clearTimeout(retry)
    for (const fn of off) fn?.()
    unlist?.()
    room?.close()
    window.removeEventListener('pagehide',hide)
  }
  window.addEventListener('pagehide',hide)
  function hide (event) { if (!event.persisted) close() }
  off.push(coop.room.on('closed',close))
  if (guest) {
    const host = coop.room.info.host
    function request () {
      clearTimeout(retry)
      if (stopped) return
      coop.room.send(host,{requestWatch:true})
      retry = setTimeout(request,3000)
    }
    off.push(coop.room.on('message',(id,data)=>{
      if (id!==host || typeof data?.watchRoom!=='string') return
      clearTimeout(retry)
      info.watchRoom = data.watchRoom
      info.subject = coop.room.id
      if (room) publish()
      else open()
      status('Shared')
    }),coop.room.on('reconnected',request),coop.room.on('back',id=>{ if (id===host) request() }))
    request()
  } else {
    listen(coop.room)
    off.push(coop.room.on('message',(id,data)=>{
      if (!data?.requestWatch) return
      guests.add(id)
      if (room) coop.room.send(id,{watchRoom:room.code})
      else open()
    }),coop.room.on('leave',id=>guests.delete(id)))
    if (nearby) open()
    update()
  }
  function setNearby (enabled) {
    nearby = enabled
    if (!room && nearby) open()
    else if (room && nearby) publish()
    else if (room) room.hide()
  }
  return { close, setNearby }
}
