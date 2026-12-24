import { stackLimit } from './salvage.js'
import { editable, floorY, ceiling } from './height.js'
import { appendBuild } from './build-save.js'
import { strikePose } from './held-tool.js'
import { handTools } from './gear.js'
import { share } from './share.js'
import { advertise, appearance } from './profile.js'
import { worldId } from './character-save.js'
import { roomCode } from './room-code.js'
import { maxCharges, craterRadius } from './blast.js'
import { materials } from './materials.js'
import { overlapsPlayer } from './player.js'

// Validate incoming work against the same coordinate domain as player poses.
const coordinateLimit = 1e7
const validImpact = r => Number.isInteger(r) && r > 0 && r <= craterRadius(coordinateLimit)
const validPoint = p => Array.isArray(p) && p.length === 3 && p.every(n => Number.isFinite(n) && Math.abs(n) < coordinateLimit)
const cell = p => validPoint(p) && p.every(Number.isInteger) && editable(p[1])
const validBlock = (kind, rotation) => materials.some(m => m.kind === kind && !m.liquid) &&
  Number.isInteger(rotation) && rotation >= 0 && rotation <= 24
const impactCell = p => validPoint(p) && p.every(Number.isInteger) && p[1]>floorY && p[1]<=ceiling
function validEdit (e) {
  if (!Array.isArray(e)) return false
  if (e[4]==='impact') {
    // A guest impact carries its sender so only that player skips the echoed hit.
    const guest = e.length===6 && (typeof e[5]==='string' || Number.isInteger(e[5]))
    return (e.length===5 || guest) && validImpact(e[3]) && impactCell(e.slice(0,3))
  }
  return cell(e.slice(0,3)) &&
    (e.length === 4 ? Number.isInteger(e[3]) && e[3] >= 0 && e[3] <= 4 : e.length === 6 && e[3] === 0 && validBlock(e[4], e[5]))
}

// Keep the original guest save for the first local guest. Other tabs need
// their own slots. Room seats can change when a player reconnects.
async function guestSlot (seed, seat) {
  const key = 'craft.guest.' + seed
  let preferred = 1
  try { preferred = Number(sessionStorage.getItem(key)) || 1 } catch {}
  const role = n => n === 1 ? 'guest' : 'guest'+n
  if (navigator.locks) {
    for (let i=0; i<32; i++) {
      const n = (preferred-1+i)%32+1
      let release
      const held = new Promise(resolve => { release = resolve })
      const acquired = await new Promise((resolve,reject) => {
        navigator.locks.request(key+'.'+n,{ ifAvailable:true },lock => {
          resolve(!!lock)
          if (lock) return held
        }).catch(reject)
      }).catch(()=>null)
      if (acquired === null) break
      if (!acquired) continue
      try { sessionStorage.setItem(key,String(n)) } catch {}
      return { role:role(n), release }
    }
  }
  return { role:role(seat) }
}

// The game code grants editing rights. Guest listings use a separate read-only feed.
export async function connect (code, seed, observer, shared = true, open = false) {
  const { create, join } = await import('/_revision/room.js')
  const hosting = !observer && code === 'new'
  const info = { type: 'craft-build', game:'Playground', follow:true, seed, open }
  if (hosting) info.world = worldId(seed,shared)
  const room = observer?.room ?? (hosting ? await create({ info }) : await join(roomCode(code)))
  if (hosting) room.setInfo({ ...info, host: room.id })
  if ((!observer && room.info?.type !== info.type) || typeof room.info.seed !== 'string' ||
      (!hosting && !room.members.has(room.info.host))) {
    room.close()
    const reason = room.info?.type === 'craft-view' ? 'watch' : 'left'
    throw Object.assign(new Error('No shared world'), { reason })
  }
  const host = room.info.host
  const seat = hosting ? 0 : Math.max(1, room.members.size - 1)
  const slot = observer ? {role:'observer'} : hosting ? { role:'host' } : await guestSlot(room.info.seed,seat)
  let ended, retry
  let online = true, synced = hosting, closed = false, next = 0, version = -1
  let unlist, closeView, world, game, local, lastState, hostHour, offset = 0
  let townVersion=-1, sentHeight=0
  const tickets=new Map()
  const players = new Map(), log = []
  const roster = document.querySelector('#peer-modes')
  function showModes () {
    if (!roster) return
    roster.textContent = Array.from(players.values(),p => {
      const name = p.look?.name || (p.seat ? 'Player '+(p.seat+1) : 'Host')
      return name+' · '+(p.survival === undefined ? 'Connected' : p.survival ? 'Survival' : 'Creative')
    }).join('   /   ')
    roster.hidden = !players.size
  }
  const badge = document.querySelector('#players')
  function status (text) {
    if (observer) return text && observer.status(text)
    showModes()
    badge.hidden = false
    badge.textContent = text || 'Game ' + room.code + ' · ' + (players.size + 1)
  }
  status(hosting ? '' : 'Joining…')
  const close = event => {
    if (closed || event?.persisted) return
    closed = true
    clearTimeout(retry)
    synced = false
    online = false
    players.clear()
    showModes()
    closeView?.()
    unlist?.()
    slot.release?.()
    room.close()
    window.removeEventListener('pagehide', close)
  }
  window.addEventListener('pagehide', close)
  function finish (reason) {
    if (closed) return
    console.warn('Craft room',hosting ? 'host' : 'guest',reason,document.visibilityState,navigator.onLine)
    ended = reason
    close()
    if (observer) observer.end()
    else {
      status(reason)
      // Revision already tried to resume our seat for a minute. Rejoin as
      // a new member and fetch a full snapshot once the device is online.
      if (!hosting && reason==='Connection expired') {
        if (navigator.onLine) location.reload()
        else window.addEventListener('online',()=>location.reload(),{once:true})
      }
    }
  }
  function away (id) {
    players.delete(id)
    tickets.delete(id)
    game?.mobs.leave?.(id)
    if (id === host) {
      synced = false
      clearTimeout(retry)
    }
    status(synced ? '' : 'Waiting for host…')
  }
  function sync () {
    clearTimeout(retry)
    if (hosting || !online || !game || room.members.get(host)?.away) return
    synced = false
    status('Syncing…')
    room.send(host, observer ? { follow:offset } : { sync:offset })
    retry = setTimeout(sync,3000)
  }
  room.on('away', away)
  room.on('leave', id => id === host ? finish('Host left the game') : away(id))
  room.on('back', id => { if (id === host) sync() })
  room.on('closed', () => finish('Connection expired'))
  room.on('reconnecting', () => {
    console.info('Craft reconnecting',document.visibilityState,navigator.onLine)
    online = false
    players.clear()
    synced = hosting
    status('Reconnecting…')
  })
  room.on('reconnected', () => {
    online = true
    if (!hosting && !room.members.has(host)) return finish('Host left the game')
    status(hosting ? '' : 'Syncing…')
    sync()
  })
  // Viewers following a guest use a distinct room with no path to command().
  const feeds = new Map()
  const watching = () => [...feeds.values()].some(ids => ids.size)
  function mirror (message) {
    for (const [feed,ids] of feeds) if (ids.size && feed !== room) feed.broadcast(message)
  }
  function subscribe (feed, ids) {
    feeds.set(feed,ids)
    return () => { if (feeds.get(feed) === ids) feeds.delete(feed) }
  }
  function snapshot (feed,id,start) {
    if (!hosting || !Number.isInteger(start) || start<0 || start>log.length) return
    for (let i=start;i<log.length;i+=512) feed.send(id,{start:i,edits:log.slice(i,i+512)})
    feed.send(id,{...state(true),ready:true,count:log.length})
  }
  function record (edits,from=0) {
    if (!hosting || from>=edits.length) return
    const start = log.length
    for (let i=from;i<edits.length;i++) {
      const e=edits[i]
      log.push(e.length === 6 && e[5] === undefined ? [...e.slice(0,5),24] : e)
    }
    if (online) {
      for (let i = start; i < log.length; i += 512) {
        const message = { start:i, edits:log.slice(i,i+512) }
        room.broadcast(message)
        mirror(message)
      }
    }
  }
  function state (full) {
    const data = {
      piles: game.piles.map(({kind,p,count})=>({kind,p,count})),
      charges: game.charges.map(q => [q.p, Number.isFinite(q.due) ? q.due - game.now : null, !!q.sweep]),
      flames: Array.from(game.flames.values(), f => [f.p, game.now - f.start, f.surface])
    }
    if (game.town && (full || townVersion!==game.town.version)) data.towns=game.town.shared
    if (full || version !== game.liquids.version) {
      data.water = Array.from(game.liquids.cells.values()).filter(cell => !cell.natural)
      data.drained = Array.from(game.liquids.drained)
    }
    return data
  }
  function receiveState (data) {
    if (data.towns) game.town?.receive(data.towns)
    if (!Array.isArray(data.charges) || !Array.isArray(data.flames)) return
    const now = game.now || 0
    if (Array.isArray(data.piles)) {
      game.piles.length = 0
      for (const d of data.piles.slice(0,stackLimit)) {
        if (cell(d?.p) && validBlock(d.kind,24) && Number.isSafeInteger(d.count) && d.count>0) game.piles.push(d)
      }
    }
    game.charges.length = 0
    for (const q of data.charges.slice(0,maxCharges)) {
      if (validPoint(q?.[0])) game.charges.push({ p: q[0], due: Number.isFinite(q[1]) ? now + q[1] : Infinity, sweep: !!q[2] })
    }
    game.flames.clear()
    for (const f of data.flames.slice(0,192)) {
      if (cell(f?.[0]) && Number.isFinite(f[1])) game.flames.set(f[0].join(), { p: f[0], start: now-f[1], surface: validPoint(f[2]) ? f[2] : null })
    }
    if (Array.isArray(data.water)) {
      game.liquids.replace(Array.isArray(data.drained) ? data.drained : [])
      for (const w of data.water.slice(0,3072)) {
        if (game.liquids.cells.size >= 3072) break
        if (w && cell([w.x,w.y,w.z]) && Number.isFinite(w.level)) game.liquids.cells.set([w.x,w.y,w.z].join(), w)
      }
    }
  }
  function command (op, p, a, b) {
    if (observer) return
    if (!hosting) {
      if (!online || !synced) return
      room.send(host, { op, p, a, b })
      // The local fall already dealt damage. Play feedback on contact,
      // but wait for the host's ordered edit to cut the actual terrain.
      if (op==='impact') {
        if (a>=16) world.predict([...p,a,'impact'])
        game.detonate(p,game.now,a,false)
      }
      return
    }
    if (!(op==='impact' && a===1 ? impactCell : cell)(p)) return
    const [x,y,z] = p
    if (op === 'place' || op === 'plant') {
      for (const player of [local, ...players.values()]) {
        if (player && overlapsPlayer(x,y,z,player.feet,player.eye)) return
      }
    }
    if (op === 'place' && !validBlock(a,b)) return
    if (op === 'pour' && a !== 'water' && a !== 'lava') return
    if (op === 'fire' && (!validPoint(a) || !a.every(Number.isInteger) ||
      Math.abs(a[0]-x)+Math.abs(a[1]-y)+Math.abs(a[2]-z) !== 1)) return
    if (!world.loaded(x,z)) {
      if (op === 'impact' || op === 'light' || op === 'recover') game.apply(op,p,a,b)
      if (op === 'mine') world.edits.push([...p,0])
      if (op === 'place') world.edits.push([...p,0,a,b])
      return
    }
    game.apply(op, p, a, b)
  }
  function receivePose (id, data) {
    if (!validPoint(data?.feet) || !validPoint(data.eye) || !Number.isFinite(data.yaw)) return
    const old = players.get(id)
    const hands = Array.isArray(data.hands) ? data.hands.slice(0,2).map(h =>
      Array.isArray(h) && h.length === 6 && h.every(Number.isFinite) &&
      Math.hypot(h[0]-data.eye[0], h[1]-data.eye[1], h[2]-data.eye[2]) < 3 ? h : null) : null
    const viewYaw = Number.isFinite(data.viewYaw) ? data.viewYaw : data.yaw - Math.PI
    const viewPitch = Number.isFinite(data.viewPitch) ? Math.max(-Math.PI/2,Math.min(Math.PI/2,data.viewPitch)) : -.32
    const hit = data.strike
    const strike = hit && [hit.phase,hit.pitch,hit.aim].every(Number.isFinite) && {
      phase:hit.phase, pitch:hit.pitch, aim:hit.aim, tool:handTools.find(t=>t.id===hit.tool)?.id
    }
    players.set(id, { strike, viewYaw,viewPitch, feet: data.feet, eye: data.eye, yaw: data.yaw, at: performance.now(),
      from: old?.feet || data.feet, oldEye: old?.eye || data.eye, oldYaw: old?.yaw ?? data.yaw,
      hands, oldHands: old?.hands, seat: Number.isInteger(data.seat) ? Math.abs(data.seat) : 0,
      look: data.look ? appearance(data.look) : undefined,
      survival: typeof data.survival === 'boolean' ? data.survival : undefined,
      level: [0,1,2].includes(data.level) ? data.level : 1,
      comet: Number.isFinite(data.comet) ? Math.max(0,Math.min(1,data.comet)) : 0,
      magnet: !!data.magnet, respawning: !!data.respawning,
      using: !!data.using, burning: !!data.burning })
    if (!old && !observer) status()
    else if (old && (old.survival !== data.survival || old.look?.name !== data.look?.name)) showModes()
    return true
  }
  room.on('message', (id, data) => {
    if (!game || !online || !data) return
    if (observer && room.info.type==='craft-view' && id!==host) return
    if (observer && id===host && data.resetView) {
      offset = 0
      game.rebuild()
      return
    }
    if (id===host && synced && (data.count>offset || data.start>offset)) sync()
    if (data.feet) {
      if (!receivePose(id,data)) return
      if (id===host && data.story) game.quest?.receive(data.story,!!observer)
      if (id === host && Number.isFinite(data.hour)) hostHour = data.hour
      if (id===host && Array.isArray(data.animals)) {
        const animals=game.mobs.animals
        const incoming=data.animals.slice(0,24).filter(m=>validPoint(m?.p) && typeof m.home==='string')
        for (const m of incoming) {
          const old=animals.find(a=>a.home===m.home)
          m.from=old?.p
          m.arrival=performance.now()
          m.petUntil=old?.petUntil||0
          m.heartUntil=Math.max(old?.heartUntil||0,game.now+(m.healing?300:0))
        }
        animals.splice(0,animals.length,...incoming)
      }
      if (observer && id===host && Array.isArray(data.loot)) {
        game.drops.length = 0
        for (const d of (Array.isArray(data.loot) ? data.loot.slice(0,32) : [])) {
          if (validPoint(d?.p)) game.drops.push(d)
        }
      }
      if (observer && id===host && room.info.type==='craft-view' && Array.isArray(data.peers)) {
        const present = new Set([host])
        for (const peer of data.peers.slice(0,31)) {
          if (typeof peer?.id!=='string' || present.has(peer.id)) continue
          present.add(peer.id)
          receivePose(peer.id,peer)
        }
        for (const key of players.keys()) if (!present.has(key)) players.delete(key)
      }
    } else if (hosting) {
      const peer=players.get(id)
      if (data.council && peer && !peer.respawning) {
        const {id:index,op,n,ticket}=data.council
        if (!Number.isSafeInteger(ticket) || ticket<1 || !Number.isInteger(index) || ticket<=(tickets.get(id)||0)) return
        tickets.set(id,ticket)
        const result=!peer.survival && ['supply','bell','favor','letter','deliver'].includes(op) ? 'Switch to Survival' :
          game.town.decide(index,op,n,peer.feet,peer.look?.name||'Explorer')
        room.send(id,{councilReply:{ticket,...(typeof result==='string'?{error:result}:result)},towns:game.town.shared})
      } else if (typeof data.attack==='string' && peer) {
        game.mobs.remoteHit(id,peer,data.attack,handTools.find(t=>t.id===data.tool)?.id,game.now)
      } else if (data.quest && peer?.survival) {
        game.quest?.accept(data.quest,data.value,players.get(id).feet,id)
      } else if (Number.isInteger(data.sync) && data.sync >= 0 && data.sync <= log.length) {
        snapshot(room,id,data.sync)
      } else if (data.op && (data.op==='impact' ? impactCell : cell)(data.p)) {
        if (data.op === 'impact' && !validImpact(data.a)) return
        const player = players.get(id)
        if (player && Math.hypot(...data.p.map((n,i) => n-player.eye[i])) < 27) command(data.op, data.p, data.a, data.op==='impact' ? id : data.b)
      }
    } else if (id === host) {
      if (!observer && synced) {
        if (data.hit>0 && data.hit<=5 && Number.isFinite(data.hit)) {
          game.mobs.hurtPlayer(game.now,data.hit)
          if (Array.isArray(data.pull) && data.pull.length===4 && data.pull.every(Number.isFinite)) game.gear.pull=data.pull
        }
        if (handTools.some(t=>t.id===data.wear)) game.gear.wear(game.now,data.wear)
        if (typeof data.feedback==='string') game.gear.notice(data.feedback,game.now)
        if (data.gems===1 || data.gems===2) for(let i=0;i<data.gems;i++) game.mobs.collect(game.now)
      }
      if (!observer && data.award) game.grant(data.award.kind,data.award.count)
      if (Array.isArray(data.edits) && data.start === offset && data.edits.every(validEdit)) {
        for (const e of data.edits) {
          world.edits.push(e)
          if (!observer && e.length===4 && e[3]===0) game.confirmMine(e)
          if (e[3]) {
            if (synced && e[4]==='impact' && e[5]===room.id && e[3]>=16) world.confirmImpact(e)
            game.liquids.blast(e,e[3])
            if (synced && observer) game.burst(e.slice(0,3),game.now,true)
            else if (synced && e[5]!==room.id) game.detonate(e.slice(0,3),game.now,e[3])
          }
        }
        offset += data.edits.length
      }
      if (data.ready && offset === data.count) {
        clearTimeout(retry)
        synced = true
        status()
      }
      if (synced) receiveState(data)
      if (!observer && data.councilReply) game.town.complete(data.councilReply)
    }
  })
  function update (eye, feet, yaw, hands, using, hour, viewYaw, viewPitch) {
    if (observer) return
    local = { eye, feet }
    const now = performance.now()
    // During a high-speed dive a guest can cross the 27-block interaction
    // range in one pose interval. Send the landing pose before its impact.
    if (!online || !synced || (now<next && (hosting || Math.abs(eye[1]-sentHeight)<12))) return
    const watched = hosting && watching()
    if (hosting && room.members.size===1 && !watched) return
    next = now + 100
    sentHeight=eye[1]
    const pose = { count:hosting ? log.length : undefined, strike:strikePose(game,eye,yaw), hour, viewYaw, viewPitch, look:game.look, survival:game.gear.survival, level:game.gear.level, eye: Array.from(eye), feet: Array.from(feet), yaw, hands, seat, using, burning: game.mobs.stats.burning > game.now }
    if (hosting) pose.story=game.quest?.state
    // Peers draw the wake of a fall or of fast flight from one figure.
    const heat = Math.max(game.comet || 0,game.wake || 0)
    if (heat) pose.comet = heat
    pose.magnet = game.gear.equipped.has('magnet')
    pose.respawning = !!game.mobs.stats.respawn
    if (watched || (hosting && players.size)) {
      pose.animals = game.mobs.animals.filter(m=>!m.dead).map(m=>({
        home:m.home,resident:m.resident,role:m.role,name:m.name,goal:m.goal,ward:m.ward>game.now?1e12:0,healing:m.heartUntil>game.now,shot:m.shot>game.now?1e12:0,
        p:m.p, type:m.type, x:m.x, yaw:m.yaw, stride:m.stride, speed:m.speed,
        hostile:m.hostile, aquatic:m.aquatic, grounded:m.grounded, hp:m.hp, r:m.r, height:m.height,
        aim:m.aim, fuse:!!m.fuse, charge:m.charge>game.now ? 1e12 : 0, exposed:m.exposed>game.now ? 1e12 : 0,
        burning:m.burning>game.now ? 1e12 : 0, warning:m.warning>game.now ? 1e12 : 0
      }))
      if (watched) pose.loot = game.drops.map(({item,p})=>({item,p}))
      // Build-room spectators already hear each player. A read-only room
      // receives the roster through the host, without any editing credentials.
      if (feeds.size>1) {
        const peers = []
        for (const [id,p] of players) {
          const {eye,feet,yaw,viewYaw,viewPitch,look,hands,seat,using,burning,survival,strike,comet} = p
          peers.push({id,eye,feet,yaw,viewYaw,viewPitch,look,hands,seat,using,burning,survival,strike,comet})
        }
        mirror({...pose,peers})
      }
    }
    if (room.members.size>1) room.broadcast(pose)
    if (hosting && (players.size || watched)) {
      const data = state(false)
      const key = JSON.stringify([data.charges,data.flames,data.piles])
      if (key !== lastState || data.water || data.towns) {
        if (room.members.size>1) room.broadcast(data)
        mirror(data)
      }
      townVersion=game.town?.version
      lastState = key
      version = game.liquids.version
    }
  }
  function attach (terrain, blast, saved = terrain.saved) {
    world = terrain
    game = blast
    world.remote = !hosting
    game.coop = { hosting, players, command, seat,
      attack (attack,tool) { if (!observer && online && synced) room.send(host,{attack,tool}) },
      council (council) { if (!observer && online && synced) room.send(host,{council}) },
      hurt (id,hit,pull) { room.send(id,{hit,pull}) },
      reward (id,gems) { room.send(id,{gems}) },
      feedback (id,feedback) { room.send(id,{feedback}) },
      wear (id,wear) { room.send(id,{wear}) },
      quest (quest,value) { if (!observer && online && synced) room.send(host,{quest,value}) },
      award (id,kind,count) { room.send(id,{award:{kind,count}}) },
      get waiting () { return !hosting && !synced }
    }
    const xr = location.pathname.startsWith('/xr/')
    if (!observer) closeView = share({room,hosting,subscribe,snapshot},game.account,xr)
    if (hosting) {
      unlist = advertise(game.account,room,'Playground',xr)
      world.record = record
      appendBuild(log,saved)
    }
    sync()
  }
  function clearLog () {
    log.length = 0
    if (watching()) {
      room.broadcast({resetView:true})
      mirror({resetView:true})
    }
  }
  return { room, players, clearLog,
    host, get ended () { return ended }, get synced () { return synced },
    role:slot.role, seed: room.info.seed, open: !!room.info.open, attach, update, close, hosting,
    get hostHour () { return hostHour },
    get label () { return badge.textContent } }
}
