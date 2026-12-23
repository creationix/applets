import { sharing, hosted } from './sharing.js'

// A short summary of each session, sent to Tim to fix and balance the game:
// where the story stalls, how fights and deaths go, how fast it ran and
// what broke. It holds no name, account or typed text, and nothing leaves
// unless sharing is on when it's sent. See _sql/actions/submit-play.sql.
const home = 'https://craft.revision.site'
const limit = 12000
const round = n => Math.round(n*10)/10

export function playLog (game) {
  const { quest, gear, town } = game
  const stats = game.mobs.stats
  const id = crypto.randomUUID()
  const steps = [], fights = [], deaths = [], errors = [], inputs = {}
  let start, clock = 0, loaded = 0, from, seen, spot, origin, walked = 0, far = 0
  let frames = 0, span = 0, slow = 0, worst = 0, last = 0, sent = 0, fight, hearts, dead = false
  let players = 0, placed = 0, badges = 0, dirty = false

  const view = globalThis.window
  if (view) {
    for (const [type,kind] of [['touchstart','touch'],['keydown','keys'],['mousedown','mouse'],['gamepadconnected','pad']]) {
      view.addEventListener(type,() => { inputs[kind] = (inputs[kind] || 0)+1 },{capture:true,passive:true})
    }
    const failed = (message,where) => {
      if (errors.length<6) errors.push([Math.round(clock),String(message).slice(0,160),String(where || '').slice(-80)])
      dirty = true
    }
    view.addEventListener('error',e => failed(e.message,e.filename && e.filename+':'+e.lineno))
    view.addEventListener('unhandledrejection',e => failed(e.reason?.message || e.reason,''))
    view.addEventListener('pagehide',() => send())
    document.addEventListener('visibilitychange',() => { if (document.visibilityState==='hidden') send() })
  }
  const progress = () => {
    const { tasks, towers, wins } = quest.state
    return [tasks,towers,wins]
  }

  function tick (now, feet) {
    const real = performance.now()
    if (start===undefined) {
      start = now
      loaded = Math.round(real)
      from = seen = progress()
      spot = origin = [feet[0],feet[2]]
      hearts = stats.hearts
      placed = gear.record.placed
      badges = gear.record.badges.length
    }
    const gap = real-last
    last = real
    // A long gap is a pause or a hidden page, not a slow frame.
    if (gap>0 && gap<1000) {
      frames++
      span += gap
      if (gap>50) slow++
      worst = Math.max(worst,gap)
    }
    clock = (now-start)/1000
    const step = Math.hypot(feet[0]-spot[0],feet[2]-spot[1])
    if (step<3) walked += step
    spot = [feet[0],feet[2]]
    far = Math.max(far,Math.hypot(feet[0]-origin[0],feet[2]-origin[1]))
    players = Math.max(players,game.coop?.players.size || 0)

    const state = progress()
    if (state.some((n,i) => n!==seen[i])) {
      if (steps.length<120) steps.push([Math.round(clock),...state])
      seen = state
      dirty = true
    }
    // One entry for each try at a guardian. In a shared world the hits
    // landed are the whole party's.
    const active = quest.fight.active && !stats.respawn
    if (fight) {
      // The winning blow arrives as the next guardian's full health, so it counts for what was left.
      if (quest.state.wins>fight.id) fight.dealt += fight.hp
      else if (quest.state.hp<fight.hp) fight.dealt += fight.hp-quest.state.hp
      fight.hp = quest.state.hp
      if (stats.hearts<hearts) fight.taken += hearts-stats.hearts
    }
    if (fight && (!active || quest.state.wins!==fight.id)) {
      const end = quest.state.wins>fight.id ? 'won' : stats.respawn ? 'died' : 'left'
      if ((fight.dealt || fight.taken || end!=='left') && fights.length<60) {
        fights.push([fight.id,Math.round(fight.at),Math.round(clock-fight.at),fight.dealt,round(fight.taken),end])
      }
      fight = null
      dirty = true
    }
    if (active && !fight) fight = {id:quest.state.wins,at:clock,hp:quest.state.hp,dealt:0,taken:0}
    hearts = stats.hearts
    if (stats.respawn && !dead && deaths.length<80) {
      deaths.push([Math.round(clock),stats.cause || 'unknown',Math.round(feet[1])])
      dirty = true
    }
    dead = !!stats.respawn
    // A session has no end, so it sends what it has every two minutes.
    if (dirty && clock-sent>120) send()
  }

  function summary () {
    const shared = town.shared
    return {
      v:1, page:game.page, secs:Math.round(clock), load:loaded,
      world:{seed:/^[0-9a-f]{8}$/.test(game.seed) || game.seed==='craft' ? game.seed : 'custom',open:!!game.open,
        role:game.coop ? game.coop.hosting ? 'host' : 'guest' : 'solo',players:players+1,survival:!!gear.survival},
      device:{w:view?.innerWidth,h:view?.innerHeight,dpr:round(view?.devicePixelRatio || 1),
        touch:(globalThis.navigator?.maxTouchPoints || 0)>0,app:globalThis.navigator?.userAgent.match(/\bCraft(Pad|Mac|Phone|TV)\b/)?.[1] || null,inputs},
      speed:frames ? {fps:Math.round(1000*frames/span),slow:round(100*slow/frames),worst:Math.round(worst)} : null,
      quest:{from,to:seen,title:quest.title,steps},
      fights, deaths,
      moved:{walked:Math.round(walked),far:Math.round(far)},
      built:gear.record.placed-placed,
      badges:gear.record.badges.slice(badges),
      places:shared ? {towns:shared.towns.length,lost:shared.lost.length} : null,
      errors
    }
  }

  // Returns the request it made, or nothing if it sent none.
  function send () {
    // A page that broke before the game began still says so.
    if (!sharing.on || (clock<10 && !errors.length)) return
    let log
    try {
      const play = start===undefined ? {v:1,page:game.page,secs:0,errors} : summary()
      log = JSON.stringify(play)
      // The oldest steps go first if a very long session outgrows the limit.
      while (log.length>limit && (play.quest?.steps.length || play.deaths?.length || play.fights?.length)) {
        const longest = [play.quest.steps,play.deaths,play.fights].sort((a,b) => b.length-a.length)[0]
        longest.splice(0,Math.ceil(longest.length/4))
        log = JSON.stringify(play)
      }
    } catch { return }
    if (log.length>limit) return
    sent = clock
    dirty = false
    const build = (globalThis.document?.querySelector('meta[name="version"]')?.content || 'unknown').slice(0,64)
    const request = [(hosted() ? '' : home)+'/_revision/sql/submit-play',{
      method:'POST', keepalive:true, credentials:hosted() ? 'same-origin' : 'omit',
      headers:{'content-type':'application/json'}, body:JSON.stringify({id,build,channel:sharing.channel,log})
    }]
    // It's lost if it fails: never hold up the game for this.
    try { fetch(...request).catch(() => {}) } catch {}
    return request
  }

  return { id, tick, send, summary }
}
