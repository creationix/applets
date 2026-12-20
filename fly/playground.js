import { tileIcon } from '../libs/tiles.js'
import { workbench } from './workbench.js'
import { materials as blocks } from '../libs/materials.js'
import * as vec3 from '../vendor/gl-matrix-3.3.0/vec3.js'

export function controls (canvas, scene, drag) {
  document.body.classList.add('playground')
  const bar = document.getElementById('tools')
  const mine = bar.querySelector('#mine')
  const tnt = bar.querySelector('#tnt')
  const fire = bar.querySelector('#fire')
  const hint = bar.querySelector('small')
  const center = document.getElementById('aim')
  const rebuild = bar.querySelector('#rebuild')
  const palette = bar.querySelector('#palette')
  const gear = scene.blast.gear
  const materials = [...blocks,{name:'Bucket',symbol:'🪣'},{name:'TNT',symbol:'🧨'}]
  const tntIcon = [...tnt.childNodes]
  const available = item => gear.survival ? gear.count(item.name)>0 : item.name!=='TNT'
  const empty = document.createElement('span')
  empty.className = 'empty-pack'
  empty.textContent = 'Empty pack · Hold Mine on a block and walk over the drop.'
  const options = () => [...palette.querySelectorAll('button:not([hidden])')]
  let shownMode, creativeSlots, survivalSlots
  let shownVersion = -1
  const tools = [mine, tnt, fire]
  const slots = ['Planks', 'Log', 'Glass', 'Stone', 'Water', 'Lava'].map(name => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-controls', 'palette')
    const icon = document.createElement('span')
    icon.className = 'tile'
    const label = document.createElement('span')
    button.append(icon, label)
    bar.insertBefore(button, rebuild)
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
    slot.button.title = materials[index].name + ' · Select again to change block'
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
  function showPalette (show) {
    palette.hidden = !show
    slots[active].button.setAttribute('aria-expanded', String(show))
    if (show) {
      cursor = Math.max(0,options().indexOf(palette.children[slots[active].material]))
      if (padMode) pointAtMaterial(cursor)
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
    if (symbol) {
      el.className = 'empty-slot'
      el.style.cssText = ''
      return
    }
    el.className = 'tile' + (liquid ? ' ' + liquid : '')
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
  let touchHint
  let tool = 'mine'
  let pointer, tap, reset = false, padMode = false
  let x = 0, y = 0
  function select (name) {
    tool = name
    showPalette(false)
    slots.forEach(({ button }, i) => {
      button.setAttribute('aria-pressed', String(tool === 'build' && active === i))
      button.setAttribute('aria-expanded', 'false')
    })
    mine.setAttribute('aria-pressed', String(tool === 'mine'))
    tnt.setAttribute('aria-pressed', String(tool === 'tnt'))
    fire.setAttribute('aria-pressed', String(tool === 'fire'))
    touchHint = {
      mine: 'Hold to mine · Tap to fight or pet',
      build: (selected()?.name || 'Choose an item') + (selected()?.liquid
        ? ' · Tap to pour'
        : ' · Tap a face to place · Tap slot again to swap'),
      tnt: 'Place TNT · Use Fire to light it',
      fire: 'Light wood or TNT · Other blocks burn for 1 second'
    }[name]
    updateHint()
  }
  const pick = mine.querySelector('svg').cloneNode(true)
  pick.id = 'pick'
  document.body.appendChild(pick)
  let swing
  const quickbar = [...tools, ...slots.map(slot => slot.button)]
  function selectItem (index) {
    if (gear.survival && index===1) {
      release()
      selectSlot(active)
      showPalette(true)
    } else if (index < tools.length) select(tools[index].id)
    else selectSlot(index - tools.length)
  }
  function pickItem (index) {
    if (index==='tnt') {
      if (!gear.survival) return select('tnt')
      index = materials.length-1
    }
    if (!available(materials[index])) return
    const match = slots.findIndex(slot => slot.material === index)
    if (match < 0) assign(slots[active], index)
    selectSlot(match < 0 ? active : match)
  }
  function cycleItem (step) {
    const index = tool === 'build' ? tools.length + active : tools.findIndex(button => button.id === tool)
    for (let n=1;n<=quickbar.length;n++) {
      const next = (index+step*n+quickbar.length)%quickbar.length
      if (gear.survival && (next===1 || (next>=3 && slots[next-3].material===undefined))) continue
      selectItem(next)
      return
    }
  }
  // Three wheel ticks per slot. Cap large deltas so accelerated scrolling
  // can't skip ahead, and accumulate small trackpad movements proportionally.
  let wheel = 0, lastWheel = -Infinity
  window.addEventListener('wheel', e => {
    if (pause.open || bench.dialog.open || !palette.hidden || !e.deltaY || e.metaKey) return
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
  }, () => {
    if (resumeLock) capture()
    resumeLock = false
  })
  const resume = pause.querySelector('#resume')
  const restart = pause.querySelector('#restart')
  const hosted = !!scene.coop
  function updateReset () {
    const display = hosted || scene.coop?.players.size ? 'none' : ''
    if (restart.style.display !== display) restart.style.display = rebuild.style.display = display
  }
  updateReset()
  const locked = () => document.pointerLockElement === canvas
  let desktop = matchMedia('(pointer:fine)').matches
  let fallback = !canvas.requestPointerLock
  let resumeLock = false, lastLocked = false, mining = false, drop = false
  let repeatAt = Infinity
  function clearInput () {
    pointer = tap = null
    mining = drop = false
    repeatAt = Infinity
  }
  function updateHint () {
    if (gear.survival && tool==='build' && !selected()) {
      hint.textContent = 'Empty slot · Open your pack to choose an item'
    } else if (tool === 'build' && selected()?.name === 'Grass') {
      hint.textContent = 'Grass · Nearby animals will follow you'
    } else if (desktop && !padMode) {
      hint.textContent = locked()
        ? 'Left click to mine, fight or pet · Right click to use · E inventory · Esc pause'
        : fallback ? 'Drag to look · Left click to mine · Right click to use' : 'Click to play · E inventory · Esc pause'
    } else if (padMode) {
      hint.textContent = tool === 'build' ? selected()?.name : tool
    } else hint.textContent = touchHint
  }
  function lockFailed () {
    fallback = true
    updateHint()
  }
  function capture () {
    if (fallback || locked() || !desktop || padMode) return
    try { canvas.requestPointerLock()?.catch(lockFailed) } catch { lockFailed() }
  }
  function release () {
    clearInput()
    resumeLock = locked()
    if (resumeLock) document.exitPointerLock()
  }
  function openPause (confirming = false) {
    showPalette(false)
    release()
    pause.classList.toggle('confirming', confirming)
    pause.querySelector('h2').textContent = confirming ? 'Rebuild the world?' : 'Paused'
    pause.querySelector('p').textContent = confirming
      ? 'Your buildings and all other changes will be erased.'
      : gear.survival ? 'Space to jump · Mine and collect blocks · C to craft or change mode'
        : 'WASD to move · Ctrl to sprint · Shift to sneak or descend · Double-tap Space to toggle flight'
    resume.textContent = confirming ? 'Cancel' : 'Back to game'
    restart.textContent = confirming ? 'Erase and rebuild' : 'Rebuild world'
    if (!pause.open) pause.showModal()
    resume.focus()
  }
  function closePause () {
    pause.close()
    if (desktop && !padMode) capture()
  }
  resume.onclick = closePause
  pause.oncancel = e => { e.preventDefault(); closePause() }
  restart.onclick = () => {
    if (!pause.classList.contains('confirming')) return openPause(true)
    reset = true
    closePause()
  }
  rebuild.onclick = () => openPause(true)
  document.addEventListener('pointerlockerror', lockFailed)
  document.addEventListener('pointerlockchange', () => {
    if (lastLocked && !locked()) {
      clearInput()
      if (palette.hidden && !pause.open && !bench.dialog.open) openPause()
    }
    lastLocked = locked()
    updateHint()
  })
  document.addEventListener('mousemove', e => {
    if (!locked() || pause.open || !palette.hidden) return
    padMode = false
    drag(e.movementX * 0.375, e.movementY * 0.3)
  })
  function closePalette () {
    showPalette(false)
    if (resumeLock) capture()
    resumeLock = false
  }
  window.addEventListener('keydown', e => {
    if (pause.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyC') {
      bench.toggle()
      return
    }
    if (bench.dialog.open) return
    if (e.code === 'Escape') {
      if (!palette.hidden) closePalette()
      else if (!locked()) openPause()
      else document.exitPointerLock()
      return
    }
    if (e.code === 'KeyE') {
      if (palette.hidden) {
        release()
        selectSlot(active)
        showPalette(true)
      } else closePalette()
      return
    }
    if (!palette.hidden) return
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
      if (shownMode) {
        const pack = document.createElement('span')
        pack.className = 'empty-slot'
        pack.textContent = '🎒'
        tnt.replaceChildren(pack,'Pack')
      }
      else tnt.replaceChildren(...tntIcon)
      const names = shownMode ? survivalSlots : creativeSlots
      slots.forEach((slot,i)=>{
        const index=materials.findIndex(m=>m.name===names[i] && available(m))
        assign(slot,index<0 ? undefined : index)
        slot.filled = !!saved?.filled?.[i] && !!materials[index]?.liquid
      })
      if (tool==='tnt' && shownMode) select('mine')
    }
    for (const slot of slots) {
      if (slot.material!==undefined && !available(materials[slot.material])) assign(slot,undefined)
    }
  }
  refreshSlots()
  selectItem(quickbar[saved?.item] ? saved.item : 0)
  read.selection = () => ({
    item:tool==='build' ? tools.length+active : tools.findIndex(button=>button.id===tool),
    survivalSlots:shownMode ? slotNames() : survivalSlots,
    creativeSlots:shownMode ? creativeSlots : slotNames(), filled:slots.map(s=>s.filled)
  })
  tools.forEach((button,i)=>{ button.onclick = () => selectItem(i) })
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
    desktop = e.pointerType === 'mouse'
    padMode = false
    updateHint()
    if (desktop && !fallback) {
      scene.unlockAudio()
      if (!locked()) {
        capture()
        return
      }
      if (e.button === 1) tap = { action: 'pick', x: 0, y: 0 }
      if (e.button === 0) mining = true
      if (e.button === 2 && tool === 'build' && selected()?.kind!==undefined) repeatAt = performance.now() + 350
      if (e.button === 0 || (e.button === 2 && tool !== 'mine')) {
        tap = { action: e.button === 0 ? 'mine' : tool, x: 0, y: 0, material: slots[active].material }
      }
      return
    }
    if (e.pointerType === 'touch' && e.clientY >= innerHeight - 175 && e.clientY <= innerHeight - 25 &&
        ((e.clientX >= 25 && e.clientX <= 175) || (innerWidth - e.clientX >= 25 && innerWidth - e.clientX <= 75))) return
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
  read.paused = () => pause.open
  read.workbench = bench.handle
  read.blocked = () => pause.open || bench.dialog.open || !palette.hidden
  return read
  function read (pad, origin, rotation, aspect, now) {
    updateReset()
    if (shownVersion !== gear.version) {
      refreshSlots()
      shownVersion = gear.version
      document.body.classList.toggle('survival',gear.survival)
      function badge (button,name) {
        if (gear.survival && name) button.dataset.count = gear.count(name)
        else delete button.dataset.count
      }
      for (const slot of slots) badge(slot.button,materials[slot.material]?.name)
      for (const [i,item] of materials.entries()) {
        palette.children[i].hidden = !available(item)
        badge(palette.children[i],item.name)
      }
      empty.hidden = !!options().length
      updateHint()
      document.getElementById('craft').textContent = gear.survival ? 'Survival · C' : 'Creative · C'
    }
    const motion = scene.blast.mining || (scene.blast.mobs.stats.swing > scene.blast.now)
    if (motion !== swing) {
      swing = motion
      pick.classList.toggle('swing', !!swing)
    }
    if (!padMode && (pad.mine || pad.use || pad.step || pad.inventory || pad.lookX || pad.lookY)) {
      padMode = true
      updateHint()
    }
    if (pad.step) cycleItem(pad.step)
    if (pad.inventory) {
      const open = palette.hidden
      if (open) release()
      selectSlot(active)
      showPalette(open)
    }
    if (!palette.hidden) {
      if (pad.navigate) pointAtMaterial(cursor + (options().length<5 ? Math.sign(pad.navigate) : pad.navigate))
      if (pad.confirm) options()[cursor]?.click()
      if (pad.cancel) showPalette(false)
    }
    if (pad.use || pad.mine) scene.unlockAudio()
    center.hidden = (!padMode && !locked()) || !palette.hidden
    if (reset || pad.reset) {
      showPalette(false)
      reset = false
      pointer = tap = null
      return { reset: true }
    }
    if (!palette.hidden) return null
    if (pointer && !pointer.drag && pointer.action === 'mine' && now - pointer.start > 110) pointer.digging = true
    const scale = locked() || (padMode && !tap) ? 0 : Math.tan(Math.PI / 6)
    vec3.set(direction, (tap?.x ?? x) * aspect * scale, (tap?.y ?? y) * scale, -1)
    vec3.normalize(direction, direction)
    vec3.transformQuat(direction, direction, rotation)
    const repeating = now >= repeatAt && tool === 'build' && selected()?.kind!==undefined
    if (repeating) repeatAt = now + 250
    const use = pad.use && !pad.mine ? tool : tap?.action
    const action = { origin, direction,
      material: tap?.action === 'build' ? tap.material : tool === 'build' && palette.hidden ? slots[active].material : undefined,
      build: repeating || use === 'build', mine: mining || pad.mine || use === 'mine' || pointer?.digging,
      plant: use === 'tnt', ignite: use === 'fire' }
    if (tool==='build') {
      const slot = slots[active]
      const item = materials[action.material]
      if (!item && action.build) {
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
      action.drop = tool==='build' ? selected() : tool
      if (action.drop?.symbol) action.drop = action.drop.name==='TNT' ? 'tnt' : undefined
    }
    drop = false
    tap = null
    return action
  }
}
