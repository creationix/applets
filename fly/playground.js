import { materials } from '../libs/materials.js'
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
    tile(slot.icon, index)
    slot.label.textContent = materials[index].name
    slot.button.title = materials[index].name + ' · Select again to change block'
  }
  let cursor = 0
  function pointAtMaterial (index) {
    palette.children[cursor]?.classList.remove('cursor')
    cursor = (index + materials.length) % materials.length
    const button = palette.children[cursor]
    button.classList.add('cursor')
    button.scrollIntoView({ block: 'nearest' })
  }
  function showPalette (show) {
    palette.hidden = !show
    slots[active].button.setAttribute('aria-expanded', String(show))
    if (show) {
      cursor = slots[active].material
      if (padMode) pointAtMaterial(cursor)
      for (let i = 0; i < palette.children.length; i++) {
        palette.children[i].setAttribute('aria-pressed', String(i === slots[active].material))
      }
    }
    if (!show) palette.children[cursor]?.classList.remove('cursor')
    hint.hidden = show
  }
  function tile (el, index) {
    const { faces, liquid } = materials[index]
    el.className = 'tile' + (liquid ? ' ' + liquid : '')
    if (liquid) {
      el.style.cssText = ''
      return
    }
    const texture = faces[5]
    el.style.backgroundPosition = '0 ' + (100 * texture / 31) + '%'
    el.style.backgroundImage = texture === 32 ? 'repeating-conic-gradient(#548443 0 25%,#3c7139 0 50%)' : ''
    el.style.backgroundSize = texture === 32 ? '10px 10px' : ''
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
    }
    palette.appendChild(button)
  }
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
    hint.textContent = {
      mine: 'Tap to mine · Hold to dig',
      build: materials[slots[active].material].name + (materials[slots[active].material].liquid
        ? ' · Tap to pour · Mine the source to drain'
        : ' · Tap a face to place · Tap slot again to swap'),
      tnt: 'Place TNT · Use Mine or Fire to light it',
      fire: 'Light wood or TNT · Other blocks burn for 1 second'
    }[name]
  }
  const pick = mine.querySelector('svg').cloneNode(true)
  pick.id = 'pick'
  document.body.appendChild(pick)
  let swing
  const quickbar = [...tools, ...slots.map(slot => slot.button)]
  function selectItem (index) {
    if (index < tools.length) select(tools[index].id)
    else selectSlot(index - tools.length)
  }
  function cycleItem (step) {
    const index = tool === 'build' ? tools.length + active : tools.findIndex(button => button.id === tool)
    selectItem((index + step + quickbar.length) % quickbar.length)
  }
  // Detented wheels usually send one large delta. Accumulate fine trackpad motion.
  let wheel = 0, lastWheel = -Infinity
  window.addEventListener('wheel', e => {
    if (!palette.hidden || !e.deltaY || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    if (e.timeStamp - lastWheel > 180 || wheel * e.deltaY < 0) wheel = 0
    lastWheel = e.timeStamp
    wheel += e.deltaY
    if (e.deltaMode === 0 && Math.abs(wheel) < 32) return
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
      const open = tool === 'build' && active === i && palette.hidden
      selectSlot(i)
      if (open) showPalette(true)
    }
  })
  select('mine')
  for (const button of tools) button.onclick = () => select(button.id)
  rebuild.onclick = () => { reset = true }
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (digit) selectItem(Number(digit[1]) - 1)
    if (e.code === 'KeyB') {
      const open = palette.hidden
      select('build')
      showPalette(open)
    }
    if (e.code === 'Escape') showPalette(false)
    if (e.code === 'KeyR') reset = true
  })
  canvas.oncontextmenu = e => e.preventDefault()
  function point (e) {
    x = e.clientX * 2 / canvas.clientWidth - 1
    y = 1 - e.clientY * 2 / canvas.clientHeight
    padMode = false
  }
  canvas.onpointerdown = e => {
    if (pointer) return
    if (!palette.hidden) {
      showPalette(false)
      return
    }
    if (e.pointerType === 'touch' && e.clientY >= innerHeight - 175 && e.clientY <= innerHeight - 25 &&
        ((e.clientX >= 25 && e.clientX <= 175) || (innerWidth - e.clientX >= 25 && innerWidth - e.clientX <= 75))) return
    scene.unlockAudio()
    canvas.setPointerCapture(e.pointerId)
    point(e)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now(),
      action: e.button === 2 ? 'tnt' : tool, drag: false, digging: false }
  }
  canvas.onpointermove = e => {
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
    if (pointer?.id !== e.pointerId) return
    if (!pointer.drag && !pointer.digging) {
      // A mouse move or slot switch can arrive before the next frame.
      tap = { action: pointer.action, x, y, material: slots[active].material }
    }
    pointer = null
  }
  canvas.onpointercancel = e => { if (pointer?.id === e.pointerId) pointer = null }
  window.addEventListener('blur', () => { pointer = tap = null })

  const direction = vec3.create()
  return function read (pad, origin, rotation, aspect, now) {
    if (scene.blast.mining !== swing) {
      swing = scene.blast.mining
      pick.classList.toggle('swing', !!swing)
    }
    if (pad.step) cycleItem(pad.step)
    if (pad.mine || pad.use || pad.step || pad.inventory || pad.lookX || pad.lookY) padMode = true
    if (pad.inventory) {
      const open = palette.hidden
      selectSlot(active)
      showPalette(open)
    }
    if (!palette.hidden) {
      if (pad.navigate) pointAtMaterial(cursor + pad.navigate)
      if (pad.confirm) palette.children[cursor].click()
      if (pad.cancel) showPalette(false)
    }
    if (pad.use || pad.mine) scene.unlockAudio()
    center.hidden = !padMode
    if (reset || pad.reset) {
      showPalette(false)
      reset = false
      pointer = tap = null
      return { reset: true }
    }
    if (pointer && !pointer.drag && pointer.action === 'mine' && now - pointer.start > 110) pointer.digging = true
    const scale = padMode && !tap ? 0 : Math.tan(Math.PI / 6)
    vec3.set(direction, (tap?.x ?? x) * aspect * scale, (tap?.y ?? y) * scale, -1)
    vec3.normalize(direction, direction)
    vec3.transformQuat(direction, direction, rotation)
    const use = pad.use && !pad.mine ? tool : tap?.action
    const action = { origin, direction,
      material: tap?.action === 'build' ? tap.material : tool === 'build' && palette.hidden ? slots[active].material : undefined,
      build: use === 'build', mine: pad.mine || use === 'mine' || pointer?.digging,
      plant: use === 'tnt', ignite: use === 'fire' }
    tap = null
    return action
  }
}
