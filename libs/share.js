import { advertise } from './profile.js'

// Only the host publishes world state. A guest listing points to the host's
// read-only room and identifies the initial camera target, never the build code.
export function share (coop, account, xr) {
  const guest = !coop.hosting
  const info = { type:'craft-view', xr, follow:true, seed:coop.room.info.seed, game:'Playground' }
  let room, opening, retry, stopped = false, unlist
  const off = []
  const guests = new Set()
  function listen (feed) {
    const ids = new Set()
    const unsubscribe = coop.subscribe(feed,ids)
    off.push(unsubscribe,feed.on('closed',unsubscribe))
    const remove = id => ids.delete(id)
    off.push(
      feed.on('message',(id,data)=>{
        if (!Number.isInteger(data?.follow)) return
        ids.add(id)
        coop.snapshot(feed,id,data.follow)
      }),
      feed.on('leave',remove), feed.on('away',remove),
      feed.on('reconnecting',()=>ids.clear())
    )
  }
  function publish () {
    room.setInfo({...info,host:room.id})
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
        room = null
        unlist?.()
        retry = setTimeout(open,3000)
      })
    } catch {
      if (!stopped) {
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
  }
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
    }),coop.room.on('reconnected',request),coop.room.on('back',id=>{ if (id===host) request() }))
    account.then(player => { if (player.owner) request() })
  } else {
    listen(coop.room)
    off.push(coop.room.on('message',(id,data)=>{
      if (!data?.requestWatch) return
      guests.add(id)
      if (room) coop.room.send(id,{watchRoom:room.code})
      else open()
    }),coop.room.on('leave',id=>guests.delete(id)))
  }
  return close
}
