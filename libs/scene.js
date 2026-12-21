import { identity } from './profile.js'
import { showJoinError } from './room-code.js'
import { resumeCharacter } from './character-save.js'
import { checkpoint } from './checkpoint.js'
import { buildSave } from './build-save.js'
import { makeDay } from './day.js'
import { makeFeedback } from './feedback.js'
import { maxHearts } from './mobs.js'
import { makeMobView } from './mob-view.js'
import { makeLiquidView } from './liquid-view.js'
import { makeBlast } from './blast.js'
import { makeBlastView } from './blast-view.js'
import { effects } from './blast-audio.js'
import makeSky from './sky.js'
import makeWorld from './chunk.js'
import { makeHunt } from './hunt.js'
import { makeHuntView, makeCombatView } from './hunt-view.js'

// Ctrl is sprint. Keep modified wheel input in the game on both pages.
window.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey) event.preventDefault()
}, { passive: false, capture: true })

export default async function makeScene (gl, observer) {
  const account = observer ? null : identity()
  const sky = await makeSky(gl, '../imgs/blue-sky.webp')
  const params = new URLSearchParams(location.search)
  const mode = observer?.room.info.game
  const game = (observer ? mode==='Star Hunt' : params.has('hunt')) ? makeHunt() : null
  const playground = observer ? mode==='Playground' : !game && params.has('blast')
  const hour = Number(params.get('hour') ?? 8)
  let day = makeDay(hour >= 0 && hour < 24 ? hour : 8)
  const seed = params.get('seed') || 'craft'
  let coop = observer
  if (!observer && playground && params.has('coop')) {
    try {
      const { connect } = await import('./coop.js')
      coop = await connect(params.get('coop'), seed)
    } catch (error) {
      showJoinError(error,params.get('coop'))
      return null
    }
  }
  const world = await makeWorld(gl, !!game, playground, coop?.seed || seed)
  const audio = playground && !observer ? effects() : null
  const blast = playground && makeBlast(world, audio?.play)
  let state, warned = false
  let notice
  function syncNotice (message) {
    if (!message) return notice?.remove()
    notice ??= document.createElement('div')
    notice.setAttribute('role','status')
    notice.style.cssText='position:fixed;bottom:20%;left:50%;transform:translateX(-50%);z-index:150;background:#712;color:white;padding:8px'
    notice.textContent=message
    document.body.append(notice)
  }
  function saveFailed () {
    if (warned) return
    warned = true
    const warning = document.createElement('div')
    warning.style.cssText = 'position:fixed;top:0;left:0;z-index:150;background:#712;color:white;padding:8px'
    warning.textContent = 'Some changes cannot be saved. Check browser storage before leaving.'
    document.body.append(warning)
  }
  if (playground && !observer && (!params.has('coop') || coop?.hosting)) {
    try { world.save = buildSave(localStorage, seed, !!coop, world, blast.liquids) }
    catch { saveFailed() }
  }
  if (playground && !observer) {
    const {owner,localOwner,slot,look} = await account
    const saveOwner = owner || localOwner
    blast.account = account
    blast.look = look
    const role = owner && coop && !coop.hosting ? 'guest' : coop?.role || 'solo'
    const playerKey = saveOwner ? [saveOwner,slot] : slot>1 ? ['guest',slot] : []
    const suffix = JSON.stringify([coop?.seed || seed,role,...playerKey])
    const key = 'craft.pack.1.' + suffix
    let remote
    if (owner && coop && !coop.hosting) {
      try {
        const { info, code } = coop.room
        remote = await resumeCharacter(owner,slot,info.world || 'session:'+code+':'+info.host,syncNotice)
      } catch {
        coop.close()
        world.dispose()
        sky.dispose()
        audio?.dispose()
        showJoinError({reason:'checkpoint'},params.get('coop'))
        return null
      }
    }
    try {
      state = checkpoint(remote ? null : localStorage,'craft.player.1.'+suffix,blast,saveFailed,remote)
      if (!params.has('hour') && Number.isFinite(state.resume?.hour)) day = makeDay(state.resume.hour)
    } catch { saveFailed() }
    try {
      if (remote) blast.gear.bind(remote.saved?.pack)
      else blast.gear.bind(JSON.parse(localStorage.getItem(key)), data => {
        try { localStorage.setItem(key,JSON.stringify(data)) }
        catch { saveFailed() }
      })
    } catch { saveFailed() }
  }
  const actors = blast || (observer ? {mobs:{animals:[]},drops:[]} : undefined)
  coop?.attach(world, actors, world.saved, game)
  // A solo game can start hosting after the worker has consumed world.saved.
  // Replay its current build in the same way as an explicitly hosted world.
  let disposed = false
  async function host () {
    if (coop) return coop
    const { connect } = await import('./coop.js')
    const session = await connect('new',seed,null,false)
    if (disposed) { session.close(); return }
    try {
      session.attach(world,blast,world.saved ?? world.save?.snapshot())
      coop = session
      return session
    } catch (error) {
      session.close()
      throw error
    }
  }
  function stopHosting () {
    coop?.close()
    coop = null
    world.record = null
    blast.coop = null
    document.querySelector('#players').hidden = true
  }
  const view = playground && makeBlastView(gl, blast, world.blocks)
  const combat = playground && !observer ? makeCombatView(gl, blast) : null
  const mobs = makeMobView(gl, actors)
  const liquids = playground && makeLiquidView(gl, blast, world)
  const feedback = !observer && (blast || game) && makeFeedback(gl, blast, game)
  const hunt = game && makeHuntView(gl, game)
  return {
    game, blast, account, seed, get hour () { return day.hour }, host, stopHosting, get coop () { return coop }, feedback, state, unlockAudio: audio?.unlock,
    update (eye, feet, replay, action, now = performance.now(), yaw = 0, hands, landing, framebuffer = null, viewYaw, viewPitch) {
      day.update(now, coop?.hostHour)
      if (observer) {
        actors.now = now
        if (!blast) {
          world.update(eye)
          hunt?.update()
          return
        }
        while (blast.fragments.length && now-blast.fragments[0].born>1400) blast.fragments.shift()
        while (blast.debris.length && now-blast.debris[0].born>1100) blast.debris.shift()
        world.update(eye,blast.scatter,blast.columnReady,blast.liquids.columnGone)
        world.cast?.(now,day,{feet,observer:true},framebuffer,mobs)
        return
      }
      coop?.update(eye, feet, yaw, hands, !!(action?.mine || action?.build), day.hour, viewYaw, viewPitch)
      if (blast) blast.night = day.night
      if (coop && action?.reset) {
        if (params.has('coop') || coop.players.size) action = null
        else coop.clearLog()
      }
      if (blast && action?.reset) {
        try { world.save?.reset() } catch { saveFailed() }
        state?.reset()
        day = makeDay(hour>=0 && hour<24 ? hour : 8)
        blast.rebuild()
        return true
      }
      const ready = state && world.loaded(feet[0],feet[2])
      if (ready) state.start(now)
      if (blast) blast.update(now, action, feet, eye, landing)
      if (ready) state.tick(now,day.hour)
      try { world.save?.flush() } catch { world.save = world.sourceChanged = null; saveFailed() }
      world.update(eye, blast?.scatter, blast?.columnReady, blast?.liquids?.columnGone)
      if (blast) {
        const stats = blast.mobs.stats
        if (stats.respawn && now >= stats.respawn) {
          stats.hearts = maxHearts
          stats.immune = now + 5000
          stats.respawn = 0
          return true
        }
      }
      world.cast?.(now,day,{feet,eye,yaw,hands,seat:blast?.coop?.seat || 0,
        using:action?.mine || action?.build},framebuffer,mobs)
      if (!game) return false
      const reset = game.update(world.columns, feet, performance.now(), replay)
      hunt.update()
      return reset
    },
    serviceRoom (eye) {
      if (!coop?.hosting || !coop.players.size) return
      // The local menu pauses the host's character, not other players' edits.
      try { world.save?.flush() } catch { world.save = world.sourceChanged = null; saveFailed() }
      world.update(eye,blast.scatter,blast.columnReady,blast.liquids.columnGone)
    },
    solid: world.solid,
    draw (viewProjection, positions) {
      world.draw(viewProjection, positions, day)
      sky.draw(viewProjection, day)
      mobs.draw(viewProjection, positions, day)
      if (view) {
        view.draw(viewProjection, positions)
        liquids.draw(viewProjection, positions, day)
      }
      if (feedback) feedback.draw(positions.projection)
      if (combat) combat.draw(viewProjection, positions)
      hunt?.draw(viewProjection, positions)
    },
    dispose () {
      disposed = true
      state?.dispose()
      coop?.close()
      if (feedback) feedback.dispose()
      mobs.dispose()
      if (view) {
        combat?.dispose()
        liquids.dispose()
        view.dispose()
        audio?.dispose()
      }
      hunt?.dispose()
      world.dispose()
      sky.dispose()
    }
  }
}
