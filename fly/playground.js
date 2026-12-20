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
  const build = bar.querySelector('#build')
  const palette = bar.querySelector('#palette')
  let material = 0
  function showPalette (show) {
    palette.hidden = !show
    build.setAttribute('aria-expanded', String(show))
    hint.hidden = show
  }
  function tile (el, index) {
    const { faces } = materials[index]
    const texture = faces[5]
    el.style.backgroundPosition = '0 ' + (100 * texture / 31) + '%'
    el.style.backgroundImage = texture === 32 ? 'repeating-conic-gradient(#548443 0 25%,#3c7139 0 50%)' : ''
    el.style.backgroundSize = texture === 32 ? '10px 10px' : ''
  }
  function choose (index) {
    material = (index + materials.length) % materials.length
    tile(build.firstElementChild, material)
    for (let i = 0; i < palette.children.length; i++) {
      palette.children[i].setAttribute('aria-pressed', String(i === material))
    }
    select('build')
  }
  for (const [i, { name }] of materials.entries()) {
    const button = document.createElement('button')
    const icon = document.createElement('span')
    icon.className = 'tile'
    tile(icon, i)
    button.append(icon, name)
    button.onclick = () => choose(i)
    palette.appendChild(button)
  }
  let tool = 'mine'
  let pointer, tap, reset = false, padMode = false
  let x = 0, y = 0
  function select (name) {
    tool = name
    showPalette(false)
    build.setAttribute('aria-pressed', String(tool === 'build'))
    mine.setAttribute('aria-pressed', String(tool === 'mine'))
    tnt.setAttribute('aria-pressed', String(tool === 'tnt'))
    fire.setAttribute('aria-pressed', String(tool === 'fire'))
    hint.textContent = {
      mine: 'Tap to mine · Hold to dig',
      build: materials[material].name + ' · Tap a face to place',
      tnt: 'Place TNT · Use Mine or Fire to light it',
      fire: 'Tap wood or TNT to light it'
    }[name]
  }
  const pick = mine.querySelector('svg').cloneNode(true)
  pick.id = 'pick'
  document.body.appendChild(pick)
  let swing
  choose(0)
  select('mine')
  build.onclick = () => {
    const open = palette.hidden
    select('build')
    showPalette(open)
  }
  mine.onclick = () => select('mine')
  tnt.onclick = () => select('tnt')
  fire.onclick = () => select('fire')
  bar.querySelector('#rebuild').onclick = () => { reset = true }
  window.addEventListener('keydown', e => {
    if (e.repeat) return
    if (e.code === 'Digit1') select('mine')
    if (e.code === 'Digit2') select('tnt')
    if (e.code === 'Digit3') select('fire')
    if (e.code === 'Digit4') build.click()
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
    if (!pointer.drag && !pointer.digging) tap = pointer.action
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
    if (pad.cycle) choose(material + pad.cycle)
    if (pad.build && (tool !== 'build' || !palette.hidden)) select('build')
    if (pad.mine || pad.ignite || pad.plant || pad.build || pad.cycle || pad.lookX || pad.lookY) padMode = true
    if (pad.mine || pad.ignite || pad.plant || pad.build) scene.unlockAudio()
    center.hidden = !padMode
    if (reset || pad.reset) {
      showPalette(false)
      reset = false
      pointer = tap = null
      return { reset: true }
    }
    if (pointer && !pointer.drag && pointer.action === 'mine' && now - pointer.start > 110) pointer.digging = true
    const scale = padMode ? 0 : Math.tan(Math.PI / 6)
    vec3.set(direction, x * aspect * scale, y * scale, -1)
    vec3.normalize(direction, direction)
    vec3.transformQuat(direction, direction, rotation)
    const action = { origin, direction,
      material: tool === 'build' && palette.hidden ? material : undefined,
      build: pad.build || tap === 'build', mine: pad.mine || tap === 'mine' || pointer?.digging,
      plant: pad.plant || tap === 'tnt', ignite: pad.ignite || tap === 'fire' }
    tap = null
    return action
  }
}
