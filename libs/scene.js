import { settlementLife } from './town.js'
import { adventure } from './quest.js'
import terrain from './chunk-data.js'
import { worldSeed, openLayout, markOpen } from './world-seed.js'
import { identity } from './profile.js'
import { showJoinError } from './room-code.js'
import { resumeCharacter } from './character-save.js'
import { checkpoint } from './checkpoint.js'
import { saveStore } from './save-store.js'
import { buildPrefix, buildSave } from './build-save.js'
import { makeDay } from './day.js'
import { makeFeedback } from './feedback.js'
import { playLog } from './play-log.js'
import { maxHearts } from './mobs.js'
import { makeMobView } from './mob-view.js'
import { makeLiquidView } from './liquid-view.js'
import { makeBlast } from './blast.js'
import { makeBlastView } from './blast-view.js'
import { effects } from './blast-audio.js'
import makeSky from './sky.js'
import makeWorld from './chunk.js'
import { makeCombatView } from './hud.js'

// Ctrl is sprint. Keep modified wheel input in the game on both pages.
window.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey) event.preventDefault()
}, { passive: false, capture: true })

export default async function makeScene (gl, observer) {
  const account = observer ? null : identity()
  const sky = await makeSky(gl, '../imgs/blue-sky.webp')
  const params = new URLSearchParams(location.search)
  const hour = Number(params.get('hour') ?? 8)
  let day = makeDay(hour >= 0 && hour < 24 ? hour : 8)
  let seed = observer?.seed ?? worldSeed(params)
  let coop = observer
  let open = !observer && openLayout(seed,params.has('coop'))
  if (!observer && params.has('coop')) {
    try {
      const { connect } = await import('./coop.js')
      coop = await connect(params.get('coop'), seed, undefined, true, open)
    } catch (error) {
      showJoinError(error,params.get('coop'))
      return null
    }
  }
  seed = coop?.seed ?? seed
  if (coop && !coop.hosting) open = !!coop.open
  const world = await makeWorld(gl, seed, open)
  const audio = !observer ? effects() : null
  const blast = makeBlast(world, audio?.play)
  const gen=terrain(seed,open)
  const town=blast.town=blast.gear.town=settlementLife(blast,world,gen)
  const quest=blast.quest=adventure(blast,world,{...gen.sky,site:gen.site,cave:gen.cave,portal:open ? [11,gen.height(11,18)+1,18] : null},audio?.play || (()=>{}))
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
  if (!observer) {
    const {owner,localOwner,slot,look} = await account
    const saveOwner = owner || localOwner
    blast.account = account
    blast.look = look
    const role = owner && coop && !coop.hosting ? 'guest' : coop?.role || 'solo'
    const identityKey = saveOwner ? [saveOwner,slot] : slot>1 ? ['guest',slot] : []
    const suffix = JSON.stringify([seed,role,...identityKey])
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
    const playerKey = 'craft.player.1.'+suffix
    let storage
    const campaign='craft.sky.'+JSON.stringify([seed,!!coop])
    const valley='craft.valley.'+JSON.stringify([seed,!!coop])
    const medals='craft.medals.'+JSON.stringify(identityKey)
    if (!remote) {
      const prefix = !coop || coop.hosting ? buildPrefix(seed,!!coop) : null
      try {
        storage = await saveStore(prefix,[key,playerKey,medals,campaign,valley],syncNotice)
        if (prefix) {
          world.save = buildSave(storage,seed,!!coop,world,blast.liquids)
          town.bind(JSON.parse(storage.getItem(valley)),data=>{
            try { storage.setItem(valley,JSON.stringify(data)) } catch { saveFailed() }
          })
          quest.bind(JSON.parse(storage.getItem(campaign)),data=>storage.setItem(campaign,JSON.stringify(data)))
        }
      } catch (error) {
        console.error('Could not open Craft save',error)
        saveFailed()
      }
    }
    try {
      state = checkpoint(storage,playerKey,blast,saveFailed,remote)
      if (!params.has('hour') && Number.isFinite(state.resume?.hour)) day = makeDay(state.resume.hour)
    } catch { saveFailed() }
    try {
      if (remote) blast.gear.bind(remote.saved?.pack)
      else {
        blast.gear.bind(JSON.parse(storage.getItem(key)),data=>{
          storage.setItem(key,JSON.stringify(data))
          storage.setItem(medals,JSON.stringify(data.record.badges))
        })
        const badges = JSON.parse(storage.getItem(medals))
        if (badges) blast.gear.record.badges=badges
      }
    } catch { saveFailed() }
  }
  coop?.attach(world, blast)
  // A solo game can start hosting after the worker has consumed world.saved.
  // Replay its current build in the same way as an explicitly hosted world.
  let disposed = false
  async function host () {
    if (coop) return coop
    const { connect } = await import('./coop.js')
    const session = await connect('new',seed,null,false,open)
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
  const view = makeBlastView(gl, blast, world.blocks)
  const combat = !observer ? makeCombatView(gl, blast, seed) : null
  const mobs = makeMobView(gl, blast)
  const liquids = makeLiquidView(gl, blast, world)
  const feedback = !observer && makeFeedback(gl, blast)
  const log = !observer && playLog({quest,gear:blast.gear,town,mobs:blast.mobs,seed,open,
    page:location.protocol==='file:' ? 'package' : location.pathname.split('/')[1],get coop () { return coop }})
  return {
    blast, account, seed, log, get hour () { return day.hour }, host, get coop () { return coop }, feedback, state, unlockAudio: audio?.unlock,
    update (eye, feet, action, now = performance.now(), yaw = 0, hands, landing, framebuffer = null, viewYaw, viewPitch) {
      day.update(now, coop?.hostHour)
      if (observer) {
        quest.observe(now)
        day.restored=quest.chapter()===5
        blast.now = now
        while (blast.fragments.length && now-blast.fragments[0].born>1400) blast.fragments.shift()
        while (blast.debris.length && now-blast.debris[0].born>1100) blast.debris.shift()
        world.update(eye,blast.scatter,blast.columnReady,blast.liquids.columnGone)
        world.cast?.(now,day,{feet,observer:true},framebuffer,mobs)
        return
      }
      coop?.update(eye, feet, yaw, hands, !!(action?.mine || action?.build), day.time, viewYaw, viewPitch)
      blast.night = day.night
      blast.sun = day.sun
      if (coop && action?.reset) {
        if (params.has('coop') || coop.players.size) action = null
        else coop.clearLog()
      }
      if (action?.reset) {
        try { world.save?.reset() } catch { saveFailed() }
        state?.reset()
        day = makeDay(hour>=0 && hour<24 ? hour : 8)
        town.reset()
        town.save()
        blast.rebuild()
        if (!open) {
          // An older world moves to the open layout. Let the erased save
          // commit, then load the new ground.
          markOpen(seed,params.has('coop'))
          syncNotice('Building a new world…')
          setTimeout(()=>location.reload(),700)
        }
        return true
      }
      const ready = state && world.loaded(feet[0],feet[2])
      if (ready) state.start(now)
      if (world.loaded(feet[0],feet[2])) log.tick(now,feet)
      if (world.loaded(feet[0],feet[2]) && !blast.coop?.waiting) {
        town.tick(now,feet,day.hour)
        quest.tick(now,feet,viewYaw??yaw-Math.PI)
      }
      blast.update(now, action, feet, eye, landing)
      town.save()
      if (ready) state.tick(now,day.time)
      try { world.save?.flush() } catch { world.save = world.sourceChanged = null; saveFailed() }
      world.update(eye, blast.scatter, blast.columnReady, blast.liquids.columnGone)
      const stats = blast.mobs.stats
      if (stats.respawn && now >= stats.respawn) {
        stats.hearts = maxHearts
        stats.immune = now + 5000
        stats.respawn = 0
        return true
      }
      world.cast?.(now,day,{feet,eye,yaw,hands,seat:blast.coop?.seat || 0,
        using:action?.mine || action?.build},framebuffer,mobs)
      return false
    },
    serviceRoom (eye) {
      if (!coop?.hosting || !coop.players.size) return
      // The local menu pauses the host's character, not other players' edits.
      try { world.save?.flush() } catch { world.save = world.sourceChanged = null; saveFailed() }
      world.update(eye,blast.scatter,blast.columnReady,blast.liquids.columnGone)
    },
    solid: world.solid,
    draw (viewProjection, positions) {
      day.restored=quest.chapter()===5
      day.lamp=blast.gear.tier>=3
      world.draw(viewProjection, positions, day)
      sky.draw(viewProjection, day)
      mobs.draw(viewProjection, positions, day)
      view.draw(viewProjection, positions)
      liquids.draw(viewProjection, positions, day)
      if (positions.dialogue) return
      if (feedback) feedback.draw(positions.projection)
      if (combat && !positions.hideHud) combat.draw(positions)
    },
    dispose () {
      disposed = true
      state?.dispose()
      coop?.close()
      if (feedback) feedback.dispose()
      mobs.dispose()
      combat?.dispose()
      liquids.dispose()
      view.dispose()
      audio?.dispose()
      world.dispose()
      sky.dispose()
    }
  }
}
