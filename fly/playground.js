import { blocks as tiles } from '../libs/blocks.js'
import { handTools, levels } from '../libs/gear.js'
import { toolArt } from './tool-art.js'
import { mouseLook } from './mouse.js'
import { tileIcon } from '../libs/tiles.js'
import { dialogue } from './dialogue.js'
import { workbench } from './workbench.js'
import { feedbackForm } from '../libs/player-notes.js'
import { sharing, sharingSwitch, words } from '../libs/sharing.js'
import { materials as blocks } from '../libs/materials.js'
import * as vec3 from '../vendor/gl-matrix-3.3.0/vec3.js'

export function controls (canvas, scene, drag) {
  document.body.classList.add('playground')
  const bar = document.getElementById('tools')
  const pack = document.getElementById('pack')
  const fire = bar.querySelector('#fire')
  const hint = bar.querySelector('#tool-hint')
  const center = document.getElementById('aim')
  const palette = bar.querySelector('#palette')
  const gear = scene.blast.gear
  const materials = [...blocks, {name:'Bucket',symbol:'🪣'}, {name:'TNT',symbol:'🧨'},
    ...handTools.map(r => ({name:r.name, symbol:r.icon, id:r.id}))]
  const available = item => !gear.survival || (item.id ? !!gear.durability[item.id] : gear.count(item.name)>0)
  const empty = document.createElement('span')
  empty.className = 'empty-pack'
  empty.textContent = 'Empty pack · Hold a block to mine it and walk over the drop.'
  const options = () => [...palette.querySelectorAll('button:not([hidden])')]
  let shownMode, creativeSlots, survivalSlots
  let shownVersion = -1
  const slots = ['Pickaxe', 'TNT', 'Planks', 'Log', 'Glass', 'Stone', 'Water', 'Lava'].map(name => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-controls', 'palette')
    const icon = document.createElement('span')
    icon.className = 'tile'
    const label = document.createElement('span')
    button.append(icon, label)
    bar.insertBefore(button, fire)
    return { button, icon, label, material: materials.findIndex(m => m.name === name) }
  })
  let active = 0
  function assign (slot, index) {
    slot.material = index
    shownVersion = -1
    slot.filled = false
    if (index===undefined) {
      slot.icon.className = 'empty-slot'
      slot.icon.style.cssText = ''
      slot.icon.textContent = '+'
      slot.label.textContent = 'Empty'
      slot.button.title = 'Choose a collected item'
      return
    }
    tile(slot.icon, index)
    slot.label.textContent = materials[index].name
    slot.button.title = materials[index].name + ' · Select again to change item'
  }
  let cursor = 0
  function pointAtMaterial (index) {
    const items = options()
    if (!items.length) return
    items[cursor]?.classList.remove('cursor')
    cursor = (index + items.length) % items.length
    const button = items[cursor]
    button.classList.add('cursor')
    button.scrollIntoView({ block: 'nearest' })
  }
  function moveCursor (step) {
    const count = options().length
    if (!count) return
    const columns = getComputedStyle(palette).gridTemplateColumns.split(' ').length
    if (Math.abs(step)===1 || count<=columns) return pointAtMaterial(cursor+Math.sign(step))
    const row = Math.floor(cursor/columns)
    const rows = Math.ceil(count/columns)
    const next = (row+Math.sign(step)+rows)%rows
    pointAtMaterial(Math.min(count-1,next*columns+cursor%columns))
  }
  function showPalette (show, keepCursor = false) {
    if (!show && !palette.hidden) {
      // Clicking a hotbar slot can also close the pack or open another menu.
      queueMicrotask(() => {
        if (palette.hidden && !pause.open && !bench.dialog.open) mouse.resume(!padMode)
      })
    }
    palette.hidden = !show
    pack.setAttribute('aria-expanded',String(show))
    slots[active].button.setAttribute('aria-expanded', String(show))
    if (show) {
      palette.dataset.slot = 'Slot ' + (active + 1) + ' / ' + slots.length + (padMode ? ' · LB/RB to switch' : '')
      if (!keepCursor) cursor = Math.max(0,options().indexOf(palette.children[slots[active].material]))
      if (padMode) pointAtMaterial(cursor)
      else if (!keepCursor) palette.scrollTop = 0
      for (let i = 0; i < palette.children.length; i++) {
        palette.children[i].setAttribute('aria-pressed', String(i === slots[active].material))
      }
    }
    if (!show) palette.querySelector('.cursor')?.classList.remove('cursor')
    hint.hidden = show
  }
  function tile (el, index) {
    const { faces, liquid, symbol } = materials[index]
    el.textContent = symbol || ''
    if (materials[index].id) el.innerHTML = toolArt(materials[index].id)
    if (symbol) {
      el.className = 'empty-slot'
      el.style.cssText = ''
      return
    }
    el.className = 'tile' + (liquid ? ' ' + liquid : '')
    if (faces===tiles.stair) el.classList.add('stair')
    if (liquid) {
      el.style.cssText = ''
      return
    }
    const texture = faces[5]
    el.style.backgroundPosition = '0 ' + (100 * texture / 31) + '%'
    el.style.backgroundImage = texture >= 32 ? tileIcon(texture) : ''
    el.style.backgroundSize = texture >= 32 ? '100% 100%' : ''
  }
  function selectSlot (index) {
    active = index
    select('build')
  }
  for (const [i, { name }] of materials.entries()) {
    const button = document.createElement('button')
    const icon = document.createElement('span')
    icon.className = 'tile'
    tile(icon, i)
    button.append(icon, name)
    button.onclick = () => {
      assign(slots[active], i)
      select('build')
      closePalette()
    }
    palette.appendChild(button)
  }
  palette.appendChild(empty)
  const selected = () => materials[slots[active].material]
  let tool = 'build'
  let pointer, tap, reset = false, padMode = false
  let x = 0, y = 0
  function select (name) {
    tool = name
    showPalette(false)
    slots.forEach(({ button }, i) => {
      button.setAttribute('aria-pressed', String(tool === 'build' && active === i))
      button.setAttribute('aria-expanded', 'false')
    })
    fire.setAttribute('aria-pressed', String(tool === 'fire'))
    const focused = document.activeElement
    if (quickbar.includes(focused) && focused.getAttribute('aria-pressed') === 'false') focused.blur()
    updateHint()
  }
  const quickbar = [...slots.map(slot => slot.button), fire]
  function selectItem (index) {
    if (index === slots.length) select('fire')
    else selectSlot(index)
  }
  function togglePack () {
    if (!palette.hidden) return closePalette()
    release()
    selectSlot(active)
    showPalette(true)
  }
  pack.onclick = togglePack
  function pickItem (index) {
    if (index === 'tnt') index = blocks.length + 1
    if (!available(materials[index])) return
    const match = slots.findIndex(slot => slot.material === index)
    if (match < 0) assign(slots[active], index)
    selectSlot(match < 0 ? active : match)
  }
  function cycleItem (step, includeEmpty = false) {
    const index = tool === 'build' ? active : slots.length
    for (let n=1;n<=quickbar.length;n++) {
      const next = (index+step*n+quickbar.length)%quickbar.length
      if (gear.survival && !includeEmpty && slots[next] && slots[next].material===undefined) continue
      selectItem(next)
      return
    }
  }
  // Three wheel ticks per slot. Cap large deltas so accelerated scrolling
  // can't skip ahead, and accumulate small trackpad movements proportionally.
  let wheel = 0, lastWheel = -Infinity
  window.addEventListener('wheel', e => {
    if (talk.open || pause.open || bench.dialog.open || !palette.hidden || !e.deltaY || e.metaKey) return
    e.preventDefault()
    if (e.timeStamp - lastWheel > 600 || wheel * e.deltaY < 0) wheel = 0
    lastWheel = e.timeStamp
    wheel += e.deltaMode === 0 ? Math.max(-1, Math.min(1, e.deltaY / 32)) : Math.sign(e.deltaY)
    if (Math.abs(wheel) < 3) return
    padMode = false
    cycleItem(Math.sign(wheel))
    wheel = 0
  }, { passive: false })
  quickbar.forEach((button, i) => {
    button.dataset.key = i + 1
    button.setAttribute('aria-keyshortcuts', String(i + 1))
  })
  slots.forEach((slot, i) => {
    assign(slot, slot.material)
    slot.button.onclick = () => {
      const open = (slot.material===undefined || (tool==='build' && active===i)) && palette.hidden
      selectSlot(i)
      if (open) showPalette(true)
    }
  })
  const pause = document.getElementById('pause')
  const bench = workbench(scene, () => {
    release()
    showPalette(false)
  }, () => mouse.resume(!padMode), () => active+1, recipe => {
    refreshSlots()
    assign(slots[active],materials.findIndex(m=>m.name===recipe.name))
    selectSlot(active)
    gear.notice(recipe.name+' · Slot '+(active+1),scene.blast.now)
  })
  const resume = pause.querySelector('#resume')
  const restart = pause.querySelector('#restart')
  // Players can write to Tim from the pause menu. After the sky is
  // restored a button offers a rating for a minute.
  // A note names its session only when the session is shared too.
  const note = feedbackForm(pause.querySelector('#feedback'),() => sharing.on && scene.log?.send() ? scene.log.id : undefined)
  sharingSwitch(pause.querySelector('#share-play'))
  // Easy, Normal or Hard monsters and guardians, for this player alone.
  const monsters = pause.querySelector('#monsters')
  const showLevel = () => { monsters.textContent = 'Monsters · '+levels[gear.level] }
  monsters.onclick = () => {
    gear.setLevel((gear.level+1)%levels.length,scene.blast.now)
    showLevel()
  }
  pause.querySelector('#share-words').textContent = 'Tells Tim, who makes Craft, how your games go. '+words
  const rate = document.getElementById('rate')
  let celebrated = false, rateUntil = 0
  const hosted = !!scene.coop
  function updateReset () {
    const display = hosted || scene.coop?.players.size ? 'none' : ''
    if (restart.style.display !== display) restart.style.display = display
  }
  updateReset()
  let desktop = matchMedia('(any-pointer:fine)').matches
  const mouse = mouseLook(canvas, {
    change:updateHint, lost:openPause, clear:clearInput,
    blocked:()=>talk.open || pause.open || bench.dialog.open || !palette.hidden
  })
  const talk=dialogue(gear.town.chat,mouse,()=>!padMode)
  read.dialogue=talk
  const {locked, suspend:release} = mouse
  let mining = false, drop = false
  let repeatAt = Infinity
  function clearInput () {
    pointer = tap = null
    mining = drop = false
    repeatAt = Infinity
  }
  function updateHint () {
    if (tool==='build' && !selected()) {
      hint.textContent = 'Empty slot · Open your pack to choose an item'
    } else if (tool === 'build' && selected()?.name === 'Grass') {
      hint.textContent = 'Grass · Nearby animals will follow you'
    } else if (desktop && !padMode) {
      hint.textContent = locked()
        ? 'Left click to mine, fight or pet · Right click to use · E inventory · Esc pause'
        : mouse.free ? 'Drag to look · Left click to mine · Right click to use · Esc pause'
          : 'Click to capture mouse · E inventory · Esc pause'
    } else if (padMode) {
      hint.textContent = tool === 'build' ? selected()?.name : tool
    } else if (tool==='fire') hint.textContent = 'Light wood or TNT · Other blocks burn for 1 second'
    else hint.textContent = selected().name + (selected().liquid
      ? ' · Tap to pour'
      : ' · Tap a face to place · Tap slot again to swap')
  }
  function openPause (confirming = false, noting = '') {
    showPalette(false)
    release()
    pause.classList.toggle('confirming', confirming)
    pause.classList.toggle('noting', !!noting)
    note.clear()
    pause.querySelector('h2').textContent = noting || (confirming ? 'Rebuild the world?' : 'Paused')
    pause.querySelector('p').textContent = confirming
      ? 'Your buildings and all other changes will be erased.'
      : document.body.classList.contains('touch') ? 'Left stick to sneak, walk or sprint · Tap Sneak to lock · Drag right to look · Tap a block to use · Hold to mine' +
          (gear.flight ? ' · Double-tap Jump or Rise to toggle flight · Slide off Rise or Lower to boost' : '')
        : !gear.flight ? 'Space to jump · Mine and collect blocks · C to craft or change mode'
        : 'WASD to move · Ctrl to sprint · Shift to sneak or descend · Double-tap Space to toggle flight'
    resume.textContent = noting ? 'Back' : confirming ? 'Cancel' : 'Back to game'
    showLevel()
    restart.textContent = confirming ? 'Erase and rebuild' : 'Rebuild world'
    if (!pause.open) pause.showModal()
    resume.focus()
  }
  pause.querySelector('#send-feedback').onclick = () => openPause(false,'Send feedback')
  rate.onclick = () => {
    rate.hidden = true
    openPause(false,'You restored the sky! How was it?')
  }
  function closePause () {
    pause.close()
    mouse.resume(!padMode)
  }
  const guide = document.getElementById('guide-dialog')
  const frame = document.getElementById('field-guide')
  const help = document.getElementById('read-guide')
  if (location.protocol==='file:') help.remove()
  else help.onclick = e => {
    e.preventDefault()
    frame.src = help.href
    guide.showModal()
  }
  document.getElementById('close-guide').onclick = () => guide.close()
  guide.onclose = () => frame.removeAttribute('src')
  function backGuide () {
    if (frame.contentWindow.guideInput) frame.contentWindow.guideInput(0,false,true)
    else guide.close()
  }
  guide.oncancel = e => { e.preventDefault(); backGuide() }
  resume.onclick = () => {
    if (pause.classList.contains('noting')) openPause()
    else if (pause.classList.contains('confirming')) {
      openPause()
      restart.focus()
    } else closePause()
  }
  pause.oncancel = e => { e.preventDefault(); resume.click() }
  restart.onclick = () => {
    if (!pause.classList.contains('confirming')) return openPause(true)
    reset = true
    closePause()
  }
  mouse.display()
  document.addEventListener('mousemove', e => {
    if (!locked() || pause.open || bench.dialog.open || !palette.hidden) return
    padMode = false
    drag(e.movementX * 0.375, e.movementY * 0.3)
  })
  function closePalette () { showPalette(false) }
  window.addEventListener('keydown', e => {
    // Consume the key before the browser also cancels the underlying dialog.
    if (talk.open || e.defaultPrevented || e.isComposing) return
    if (e.key === 'Escape' || e.code === 'Escape') {
      e.preventDefault()
      if (e.repeat) return
      if (guide.open) backGuide()
      else if (pause.open) resume.click()
      else if (bench.dialog.open) bench.toggle()
      else if (!palette.hidden) closePalette()
      else openPause()
      return
    }
    if (pause.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code==='KeyJ') return bench.read()
    if (e.code === 'KeyC') {
      bench.toggle()
      return
    }
    if (bench.dialog.open) return
    if (e.code === 'KeyE') return togglePack()
    if (!palette.hidden) {
      const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.code]
      if (step) {
        e.preventDefault()
        moveCursor(step)
      } else if (e.code==='Enter' && palette.querySelector('.cursor')) {
        e.preventDefault()
        options()[cursor]?.click()
      }
      return
    }
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (digit) selectItem(Number(digit[1]) - 1)
    if (e.code === 'KeyQ') drop = true
  })
  const saved = scene.state?.resume?.desktop
  const slotNames = () => slots.map(s=>materials[s.material]?.name)
  creativeSlots = saved?.creativeSlots ?? saved?.slots ?? slotNames()
  survivalSlots = saved?.survivalSlots ?? []
  function refreshSlots () {
    if (shownMode!==gear.survival) {
      if (shownMode===true) survivalSlots=slotNames()
      if (shownMode===false) creativeSlots=slotNames()
      shownMode = gear.survival
      const names = shownMode ? survivalSlots : creativeSlots
      slots.forEach((slot,i)=>{
        const index=materials.findIndex(m=>m.name===names[i] && available(m))
        assign(slot,index<0 ? undefined : index)
        slot.filled = !!saved?.filled?.[i] && !!materials[index]?.liquid
      })
    }
    for (const slot of slots) {
      if (slot.material!==undefined && !available(materials[slot.material])) assign(slot,undefined)
    }
  }
  refreshSlots()
  gear.onCollect = name => {
    const index = materials.findIndex(m => m.name===name && (m.kind!==undefined || name==='TNT'))
    if (index<0) return
    // A stack may have run out earlier in this frame.
    refreshSlots()
    if (slots.some(slot => slot.material===index)) return
    const emptySlot = slots.find(slot => slot.material===undefined)
    if (emptySlot) assign(emptySlot,index)
  }
  selectItem(quickbar[saved?.item] ? saved.item : 0)
  read.selection = () => ({
    item:tool==='build' ? active : slots.length,
    survivalSlots:shownMode ? slotNames() : survivalSlots,
    creativeSlots:shownMode ? creativeSlots : slotNames(), filled:slots.map(s=>s.filled)
  })
  fire.onclick = () => select('fire')
  canvas.oncontextmenu = e => e.preventDefault()
  function point (e) {
    x = e.clientX * 2 / canvas.clientWidth - 1
    y = 1 - e.clientY * 2 / canvas.clientHeight
    padMode = false
  }
  canvas.onpointerdown = e => {
    if (pause.open || pointer) return
    if (!palette.hidden) {
      closePalette()
      return
    }
    if (e.pointerType === 'touch') return
    desktop = e.pointerType === 'mouse'
    padMode = false
    updateHint()
    if (desktop && !mouse.free) {
      scene.unlockAudio()
      if (!locked()) {
        mouse.capture()
        return
      }
      if (e.button === 1) tap = { action: 'pick', x: 0, y: 0 }
      if (e.button === 0) mining = true
      if (e.button === 2 && tool === 'build' && selected()?.kind!==undefined) repeatAt = performance.now() + 350
      if (e.button === 0 || e.button === 2) {
        tap = { action: e.button === 0 ? 'mine' : tool, x: 0, y: 0, material: slots[active].material }
      }
      return
    }
    scene.unlockAudio()
    canvas.setPointerCapture(e.pointerId)
    point(e)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now(),
      action: desktop && e.button === 0 ? 'mine' : e.button === 1 ? 'pick' : tool, drag: false, digging: false }
  }
  canvas.onpointermove = e => {
    if (locked()) return
    if (!pointer) {
      if (e.pointerType === 'mouse') point(e)
      return
    }
    if (pointer.id !== e.pointerId) return
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y
    if (!pointer.drag && Math.hypot(dx, dy) < 7) return
    pointer.drag = true
    drag(dx, dy)
    pointer.x = e.clientX
    pointer.y = e.clientY
    point(e)
  }
  canvas.onpointerup = e => {
    if (e.button === 0) mining = false
    if (e.button === 2) repeatAt = Infinity
    if (pointer?.id !== e.pointerId) return
    if (!pointer.drag && !pointer.digging) {
      // A mouse move or slot switch can arrive before the next frame.
      tap = { action: pointer.action, x, y, material: slots[active].material }
    }
    pointer = null
  }
  canvas.onpointercancel = clearInput
  window.addEventListener('blur', clearInput)

  const direction = vec3.create()
  read.pause = () => openPause()
  read.menu = pad => {
    if (scene.coop?.ended) {
      if (!pause.dataset.ended) {
        if (talk.open) gear.town.chat.close()
        if (bench.dialog.open) bench.toggle()
        openPause(false)
        if (guide.open) guide.close()
        pause.dataset.ended = 'true'
        pause.querySelector('h2').textContent = scene.coop.ended
        pause.querySelector('p').textContent = 'Play stopped. Choose a live game in the lobby or start another one.'
        for (const el of pause.querySelectorAll('button')) el.hidden = el!==resume
        resume.textContent = 'Find a game'
        resume.onclick = () => { location.href='/app/' }
        resume.focus()
      }
      if (pad.confirm || pad.cancel || pad.pause) resume.click()
      return true
    }
    if (talk.open) {
      talk.input(pad)
      return true
    }
    if (!padMode && (pad.pause || pad.reset || pad.craft || pad.navigate || pad.confirm || pad.cancel)) {
      padMode = true
      updateHint()
    }
    if (guide.open) {
      if (pad.pause) guide.close()
      else if (pad.cancel) backGuide()
      else frame.contentWindow.guideInput?.(pad.navigate,pad.confirm,false)
      return true
    }
    if (pause.open) {
      if (pad.pause || pad.cancel) resume.click()
      else if (pad.navigate || pad.confirm) {
        const items = [...pause.querySelectorAll('a,button')].filter(el => !el.disabled && el.getClientRects().length)
        const i = items.indexOf(document.activeElement)
        if (i < 0) resume.focus()
        else if (pad.navigate) items[(i + Math.sign(pad.navigate) + items.length) % items.length].focus()
        else items[i].click()
      }
      return true
    }
    if (pad.pause || (pad.reset && !hosted && !scene.coop?.players.size)) {
      if (bench.dialog.open) bench.toggle()
      openPause(pad.reset)
      return true
    }
    return bench.handle(pad)
  }
  read.blocked = () => talk.open || pause.open || bench.dialog.open || !palette.hidden
  return read
  function read (pad, origin, rotation, aspect, now) {
    updateReset()
    const party = !!gear.quest?.celebrating
    if (celebrated && !party) {
      rate.hidden = false
      rateUntil = now+60000
    }
    celebrated = party
    if (!rate.hidden && now>rateUntil) rate.hidden = true
    if (shownVersion !== gear.version) {
      refreshSlots()
      shownVersion = gear.version
      document.body.classList.toggle('survival',gear.survival)
      const flightHint = document.querySelector('#gamepad .double-jump')
      flightHint.hidden = !gear.flight
      flightHint.textContent = gear.freeFlight ? 'Double-tap jump to toggle flight' : 'Double-tap jump · 1 gem per takeoff'
      function badge (button,item) {
        if (gear.survival && item) button.dataset.count = item.id ? gear.durability[item.id] : gear.count(item.name)
        else delete button.dataset.count
      }
      for (const slot of slots) badge(slot.button,materials[slot.material])
      for (const [i,item] of materials.entries()) {
        palette.children[i].hidden = !available(item)
        badge(palette.children[i],item)
      }
      const count = options().length
      empty.hidden = count>0
      palette.style.setProperty('--items',count)
      if (!palette.hidden && padMode) {
        palette.querySelector('.cursor')?.classList.remove('cursor')
        pointAtMaterial(cursor)
      }
      updateHint()
      document.getElementById('craft').textContent = gear.survival ? 'Survival · C' : 'Creative · C'
    }
    if (!pad.touch && !padMode && (pad.mine || pad.use || pad.step || pad.inventory || pad.lookX || pad.lookY)) {
      padMode = true
      updateHint()
    }
    if (pad.step) {
      if (palette.hidden) cycleItem(pad.step, true)
      else {
        selectSlot((active + pad.step + slots.length) % slots.length)
        showPalette(true, true)
      }
    }
    if (pad.inventory) togglePack()
    if (!palette.hidden) {
      if (pad.navigate) moveCursor(pad.navigate)
      if (pad.confirm) options()[cursor]?.click()
      if (pad.cancel) closePalette()
    }
    gear.hold(tool === 'build' ? selected()?.id : undefined)
    if (pad.use || pad.mine) scene.unlockAudio()
    center.hidden = pad.touch || (!padMode && !locked()) || !palette.hidden
    if (reset) {
      showPalette(false)
      reset = false
      pointer = tap = null
      return { reset: true }
    }
    if (!palette.hidden) return null
    if (pointer && !pointer.drag && pointer.action === 'mine' && now - pointer.start > 110) pointer.digging = true
    const finger = pad.finger
    if (pad.touch && !finger && !drop) return null
    const scale = !finger && (locked() || (padMode && !tap)) ? 0 : Math.tan(Math.PI / 6)
    const u = finger ? finger.x * 2 / canvas.clientWidth - 1 : tap?.x ?? x
    const v = finger ? 1 - finger.y * 2 / canvas.clientHeight : tap?.y ?? y
    vec3.set(direction, u * aspect * scale, v * scale, -1)
    vec3.normalize(direction, direction)
    vec3.transformQuat(direction, direction, rotation)
    const repeating = now >= repeatAt && tool === 'build' && selected()?.kind!==undefined
    if (repeating) repeatAt = now + 250
    const use = pad.use && !pad.mine ? tool : tap?.action
    const action = { origin, direction, finger,
      material: tap?.action === 'build' ? tap.material : tool === 'build' && palette.hidden ? slots[active].material : undefined,
      build: repeating || use === 'build', mine: mining || pad.mine || use === 'mine' || pointer?.digging,
      ignite: use === 'fire' }
    if (tool==='build') {
      const slot = slots[active]
      const item = materials[action.material]
      if (!item && action.build) action.empty=()=>{
        release()
        showPalette(true)
      }
      if (item?.symbol) {
        action.material = undefined
        action.bucket = item.name==='Bucket'
        action.plant = item.name==='TNT' && action.build
      }
      action.filled = slot.filled
      action.swap = name => {
        assign(slot,materials.findIndex(m=>m.name===name))
        slot.filled = name!=='Bucket'
      }
    }
    if (use === 'pick') action.pick = pickItem
    if (drop) {
      action.drop = tool==='build' ? selected() : undefined
      if (action.drop?.symbol) action.drop = action.drop.name==='TNT' ? 'tnt' : undefined
    }
    drop = false
    tap = null
    return action
  }
}
