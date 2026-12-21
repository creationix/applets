import { floorY } from './height.js'
import { maxHearts } from './mobs.js'

// Store remaining durations. Desktop and XR clocks have different epochs
// and time spent away from a world should not advance drowning or burning.
export function checkpoint (storage, key, game, failed, remote) {
  const stats = game.mobs.stats
  const saved = remote ? remote.saved : JSON.parse(storage.getItem(key))
  const valid = Array.isArray(saved?.feet) && saved.feet.length===3 &&
    saved.feet.every(n=>Number.isFinite(n) && Math.abs(n)<1e7) && saved.feet[1]>floorY &&
    Number.isFinite(saved.velocity) && saved.velocity<=10 &&
    Number.isFinite(saved.hearts) && saved.hearts>=0 && saved.hearts<=maxHearts
  const resume = valid ? saved : null
  if (resume?.hearts) stats.hearts = resume.hearts
  let restoring = !!resume, active = false, disabled = false, next = 0, hour
  const timers = ['burning','nextBurn','immune','respawn','airUntil']
  function start (now) {
    if (!restoring) return
    restoring = false
    stats.hearts = resume.hearts
    for (const name of timers) {
      const left = resume[name]
      stats[name] = left > 0 && Number.isFinite(left) ? now+left : 0
    }
    if (!stats.hearts && !stats.respawn) stats.respawn = now+1
    if (resume.airUntil == null) stats.airUntil = null
    else stats.airUntil = now+Math.max(0,resume.airUntil)
    game.gear.ready = now+(resume.shield || 0)
  }
  function flush () {
    if (!active || disabled || !api.capture) return
    const state = api.capture()
    state.hearts = stats.hearts
    if (remote) state.pack = game.gear.snapshot()
    else state.hour = hour
    for (const name of timers) {
      if (stats[name]!=null) state[name] = Math.max(0,stats[name]-game.now)
    }
    state.shield = Math.max(0,game.gear.ready-game.now)
    if (remote) return remote.save(state)
    try { storage.setItem(key,JSON.stringify(state)) }
    catch { disabled = true; failed() }
  }
  function tick (now,time) {
    active = true
    hour = time
    if (now < next) return
    next = now+1500
    flush()
  }
  function reset () {
    active = restoring = false
    next = 0
    if (!remote) try { storage.removeItem(key) } catch { failed() }
  }
  function hide () {
    if (document.hidden) flush()
  }
  window.addEventListener('pagehide',flush)
  document.addEventListener('visibilitychange',hide)
  function dispose () {
    flush()
    window.removeEventListener('pagehide',flush)
    document.removeEventListener('visibilitychange',hide)
  }
  const api = { resume, start, tick, reset, dispose }
  return api
}
