import { mouseLook } from './mouse.js'
import { followCamera, facing } from './camera.js'
import { share } from '../libs/share.js'
import { controls } from './playground.js'
import { makeGamepad } from './gamepad.js'
import { makePlayer } from '../libs/player.js'
import makeScene from '../libs/scene.js'
import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'
import * as vec3 from '../vendor/gl-matrix-3.3.0/vec3.js'
import * as quat from '../vendor/gl-matrix-3.3.0/quat.js'
import { setBusy, updateWhenIdle } from '../update.js'
import { keepAwake, preventBrowserZoom, watchUpdates } from '../phone.js'

preventBrowserZoom()
keepAwake()
watchUpdates()
setBusy(() => document.visibilityState === 'visible')

// if ('serviceWorker' in navigator) {
//   navigator.serviceWorker.register('service-worker.js').then(function () {
//     console.log('Service Worker Registered')
//   })
// }

// document.body.textContent = ''
const canvas = document.createElement('canvas')
document.body.appendChild(canvas)

/** @type {number} Width of viewport in pixels */
let width
/** @type {number} Height of viewport in pixels */
let height
const ctx = canvas.getContext('webgl2', {
  antialias: true
})
if (!ctx) throw new Error('Problem getting webgl2 context')
const gl = ctx

const P = mat4.create()
const V = mat4.create()

gl.clearColor(0, 0, 0, 1)
gl.enable(gl.DEPTH_TEST)
gl.enable(gl.CULL_FACE)
gl.cullFace(gl.BACK)

makeScene(gl).then(scene => {
  if (!scene) return
  // Auto resize canvas to fit in the window and have proper perspective.
  function resize() {
    width = window.innerWidth
    height = window.innerHeight
    canvas.setAttribute('width', width)
    canvas.setAttribute('height', height)
    gl.viewport(0, 0, width, height)
  }
  window.onresize = resize
  resize()

  let stream
  const badge = document.querySelector('#sharing')
  const toggle = document.querySelector('#share')
  let explicit = !!scene.coop, listed = false
  let nearby = false
  function video () {
    stream?.close()
    badge.hidden = !nearby
    toggle.textContent = nearby ? (explicit ? 'Hide nearby' : 'Stop sharing')
      : scene.blast && !explicit ? 'Host & share nearby' : 'Share nearby'
    stream = nearby || listed || scene.coop?.hosting ? share(false, nearby, text => {
      badge.textContent = (scene.coop ? 'Nearby · ' : 'Watch ') + text + ' ×'
    },scene.coop,scene.account) : null
  }
  async function toggleSharing () {
    if (toggle.disabled) return
    if (scene.blast && !explicit) {
      if (nearby) scene.stopHosting()
      else {
        toggle.disabled = true
        try { await scene.host() }
        catch {
          toggle.textContent = 'Could not host · Retry'
          return
        } finally { toggle.disabled = false }
      }
    }
    nearby = !nearby
    video()
  }
  badge.onclick = toggle.onclick = toggleSharing
  const autoShare = new URLSearchParams(location.search).has('share')
  if (autoShare) toggleSharing()
  else video()
  scene.account.then(async ({owner}) => {
    if (!owner) return
    listed = true
    if (scene.blast && !scene.coop && !toggle.disabled) {
      toggle.disabled = true
      try { await scene.host() }
      catch { listed = false; return }
      finally { toggle.disabled = false }
    }
    explicit = true
    if (!toggle.disabled) video()
  })
  const hunt = scene.game
  const resume = scene.state?.resume
  const playground = scene.blast && controls(canvas, scene, onDrag)
  const follow = followCamera(scene.solid)
  let face = facing()
  const camera = document.querySelector('#camera')
  let third = resume?.desktop?.third ?? !new URLSearchParams(location.search).has('first')
  function describeCamera () {
    camera.setAttribute('aria-pressed', String(third))
    camera.title = (third ? 'Switch to first person' : 'Switch to third person') + ' · V or F5'
  }
  function switchView () {
    third = !third
    describeCamera()
  }
  describeCamera()
  camera.onclick = e => {
    e.stopPropagation()
    switchView()
    camera.blur()
  }
  const survival = () => !!scene.blast?.gear?.survival
  let flying = !hunt && !survival() && (resume?.flying ?? true)
  let groundedMode = survival()
  let replay = false
  if (hunt) document.body.classList.add('hunting')
  function jump () {
    if (hunt?.phase === 'won') replay = true
    else if (!flying) player.queueJump()
  }
  const move = {
    ShiftLeft: 0,
    ShiftRight: 0,
    Space: 0,
    KeyW: 0,
    KeyA: 0,
    KeyS: 0,
    KeyD: 0,
    joyX: 0,
    joyY: 0,
    joyZ: 0,
    get z() { return move.KeyW - move.KeyS + move.joyY },
    get x() { return move.KeyA - move.KeyD - move.joyX },
    get y() { return Number(!!(move.ShiftLeft || move.ShiftRight)) - move.Space - move.joyZ },
    rotateY: resume?.desktop?.yaw ?? (playground ? 37 : 25),
    rotateX: resume?.desktop?.pitch ?? (playground ? -21 : -12)
  }

  const keys = Object.keys(move).filter(key => /^(Key|Shift|Space)/.test(key))
  // Browser shortcuts can only be captured in app-requested fullscreen.
  // Leave Escape and other browser controls available.
  const fullscreen = document.getElementById('fullscreen')
  function syncFullscreen () {
    const active = !!document.fullscreenElement
    fullscreen.textContent = active ? 'Exit fullscreen · F' : 'Fullscreen · F'
    if (!active) navigator.keyboard?.unlock?.()
    else navigator.keyboard?.lock?.(['KeyW']).catch(() => {})
  }
  if (document.fullscreenEnabled) {
    fullscreen.hidden = false
    fullscreen.onclick = () => {
      const change = document.fullscreenElement
        ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      change.catch(() => { fullscreen.textContent = 'Fullscreen unavailable' })
    }
    document.addEventListener('fullscreenchange',syncFullscreen)
  }

  const sprintLabel = document.getElementById('sprint')
  let ctrl = false
  let lastSpace = -Infinity
  function releaseKeys () {
    for (const key of keys) move[key] = 0
    lastSpace = -Infinity
    ctrl = false
    if (!sprintLabel.hidden) sprintLabel.hidden = true
  }
  window.onkeydown = evt => {
    if ((playground && playground.blocked()) || evt.altKey || evt.metaKey) return
    // Control may already be held when focus returns or a menu closes.
    // Refresh the modifier even on repeated movement keys.
    ctrl = evt.ctrlKey || evt.key === 'Control'
    if (evt.code === 'KeyF' && !evt.ctrlKey && !evt.repeat && document.fullscreenEnabled) {
      fullscreen.click()
      return
    }
    if (evt.code === 'F5' || evt.code === 'KeyV') {
      evt.preventDefault()
      if (!evt.repeat) switchView()
      return
    }
    if (typeof move[evt.code] !== 'number') return
    evt.preventDefault()
    if (evt.repeat) return
    move[evt.code] = 1
    if (evt.code === 'Space') {
      if (!hunt && !survival() && evt.timeStamp - lastSpace <= 300) {
        flying = !flying
        lastSpace = -Infinity
      } else {
        lastSpace = evt.timeStamp
        jump()
      }
    }
  }
  window.onkeyup = evt => {
    ctrl = evt.ctrlKey
    if (typeof move[evt.code] !== 'number') return
    move[evt.code] = 0
  }

  /**
   * @param {number} mx
   * @param {number} my
   */
  function onDrag(mx, my) {
    move.rotateY -= mx * 0.4
    while (move.rotateY < 0) move.rotateY += 360
    while (move.rotateY >= 360) move.rotateY -= 360
    move.rotateX = Math.max(-90, Math.min(90, move.rotateX - my * 0.5))
  }

  function onJoy(x, y) {
    move.joyX = Math.min(1, Math.max(-1, (x - 100) / 75))
    move.joyY = Math.min(1, Math.max(-1, (y - 100) / 75))
  }

  function onFly(y) {
    move.joyZ = Math.min(1, Math.max(-1, (y - 100) / 75))
  }

  if (!playground) {
    const mouse = mouseLook(canvas)
    mouse.display()
    canvas.onpointerdown = e => {
      if (e.pointerType !== 'mouse') return
      if (hunt?.phase === 'won') replay = true
      else if (!mouse.free) mouse.capture()
      else canvas.setPointerCapture(e.pointerId)
    }
    canvas.onmousemove = e => {
      if (mouse.locked() || (mouse.free && (e.buttons & 1))) onDrag(e.movementX,e.movementY)
    }
  }

  const gamepad = makeGamepad(document.getElementById('gamepad'))

  /** @type {{[id:number]:{clientX:number,clientY:number,isRotate:boolean}}} */
  const touches = {}
  let touch = false
  window.addEventListener('touchstart', evt => {
    if (hunt?.phase === 'won') {
      replay = true
      return
    }
    if (evt.target.closest('#mouse-mode, #camera, #players, #sharing, #tools, #pause, #craft, #workbench')) return
    if (!touch) {
      touch = true
      document.body.classList.add('touch')
      document.getElementById('arrows').style.display = 'block'
      document.getElementById('fly').style.display = 'block'
    }
    evt.preventDefault()
    for (const { identifier, clientX, clientY } of evt.changedTouches) {
      const y = window.innerHeight - clientY
      const x = clientX
      if (y >= 25 && y <= 175) {
        if (x >= 25 && x <= 175) {
          touches[identifier] = { mode: 'joy' }
          onJoy(x, y)
          continue
        }
        const rx = window.innerWidth - clientX
        if ((hunt || survival()) && rx >= 25 && rx <= 125) {
          touches[identifier] = { mode: 'jump' }
          move.joyZ = 1
          jump()
          continue
        }
        if (rx >= 25 && rx <= 75) {
          touches[identifier] = { mode: 'fly' }
          onFly(y)
          continue
        }
      }
      if (playground) continue
      touches[identifier] = { clientX, clientY, mode: 'drag' }
    }
  })

  function releaseTouches (evt) {
    if (evt.target.closest('#mouse-mode, #camera, #players, #sharing, #tools, #pause, #craft, #workbench')) return
    evt.preventDefault()
    for (const { identifier } of evt.changedTouches) {
      if (!touches[identifier]) continue
      const { mode } = touches[identifier]
      delete touches[identifier]
      if (mode === 'joy') {
        move.joyX = 0
        move.joyY = 0
      } else if (mode === 'fly' || mode === 'jump') {
        move.joyZ = 0
      }
    }
  }
  window.addEventListener('touchend', releaseTouches)
  window.addEventListener('touchcancel', releaseTouches)

  window.addEventListener('touchmove', evt => {
    if (evt.target.closest('#mouse-mode, #camera, #players, #sharing, #tools, #pause, #craft, #workbench')) return
    evt.preventDefault()
    for (const { identifier, clientX, clientY } of evt.changedTouches) {
      const touch = touches[identifier]
      if (!touch) continue
      if (touch.mode === 'drag') {
        const mx = clientX - touch.clientX
        const my = clientY - touch.clientY
        touch.clientX = clientX
        touch.clientY = clientY
        onDrag(mx, my)
      } else if (touch.mode === 'joy') {
        onJoy(clientX, window.innerHeight - clientY)
      } else if (touch.mode === 'fly') {
        onFly(window.innerHeight - clientY)
      }
    }
  })

  window.addEventListener('blur', () => {
    releaseKeys()
  })

  let time = performance.now(), playTime = time

  const seat = scene.blast?.coop?.seat || 0
  const spawn = () => playground ? makePlayer(scene.solid, 14.5 - (seat % 4)*2, 13.5 - 1.62, 23.5 - Math.floor(seat/4))
    : makePlayer(scene.solid, 16.5, hunt ? 9 : 16 - 1.62, 25)
  let player = resume ? makePlayer(scene.solid,...resume.feet,resume.velocity) : spawn()
  if (scene.state) scene.state.capture = () => ({
    feet:player.feet, velocity:player.velocity, flying,
    desktop:{ yaw:move.rotateY, pitch:move.rotateX, third, ...playground.selection() },
    xr:resume?.xr
  })

  const T = vec3.create()
  const Q = quat.create()

  window.requestAnimationFrame(render)
  function render() {
    const now = performance.now()
    const elapsed = now - time
    const delta = Math.min(100, elapsed)
    time = now
    if (playground && playground.blocked()) releaseKeys()
    if (playground && playground.paused()) {
      window.requestAnimationFrame(render)
      return
    }
    const pad = gamepad.poll(now)
    if (playground && playground.workbench(pad)) {
      window.requestAnimationFrame(render)
      return
    }
    playTime += elapsed
    if (groundedMode !== survival()) {
      groundedMode = survival()
      flying = !groundedMode
      lastSpace = -Infinity
    }
    if (!hunt && !survival() && pad.toggle) flying = !flying
    if (pad.camera) switchView()
    if (pad.jump) jump()
    gamepad.display(flying)
    onDrag(pad.lookX * delta * 0.36, pad.lookY * delta * 0.24)
    const fast = pad.fast || ctrl
    const sneak = (pad.sneak || move.ShiftLeft || move.ShiftRight) && !flying
    const dist = -delta * (sneak ? 0.0013 : fast ? 0.007 : 0.004)
    const ry = move.rotateY * Math.PI / 180
    const rx = move.rotateX * Math.PI / 180

    const l = vec3.length(vec3.set(T, move.x - pad.x, flying ? move.y - pad.lift : 0, move.z + pad.z))
    const sprinting = ctrl && !sneak && l > 0
    if (sprinting && sprintLabel.hidden) {
      sprintLabel.textContent = flying ? 'Boost' : 'Sprinting'
      sprintLabel.hidden = false
    } else if (!sprinting && !sprintLabel.hidden) sprintLabel.hidden = true
    if (l > 1) vec3.scale(T, T, 1 / l)
    vec3.rotateY(T, T, [0, 0, 0], ry)
    const stats = scene.blast?.mobs?.stats
    const swimUp = !!stats?.swimming && !!(move.Space || pad.lift > 0 || move.joyZ > .1)
    let landing
    if (!hunt || hunt.phase === 'play') {
      landing = player.move(delta / 1000, T[0] * dist, T[2] * dist, swimUp, flying ? T[1] * dist : null,
        sneak ? 1.32 : 1.62, sneak, stats?.current, stats?.swimming)
    }

    quat.identity(Q)
    quat.rotateY(Q, Q, ry)
    quat.rotateX(Q, Q, rx)

    mat4.fromQuat(V, Q)
    let position = third ? follow(player.eye, V, delta, width / height) : player.eye

    mat4.perspective(P, 60 * Math.PI / 180, width / height, 0.1, 1000)

    mat4.multiply(V, P, mat4.invert(V, V))
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const action = playground && playground(pad, player.eye, Q, width / height, now)
    if (action && position !== player.eye) action.camera = position
    const yaw = face(playTime, delta, ry + Math.PI, third, T, action)
    if (scene.update(player.eye, player.feet, replay, action, playTime, yaw, undefined, landing)) {
      face = facing()
      player = spawn()
      position = player.eye
      if (playground) flying = !survival()
      move.rotateY = playground ? 37 : 25
      move.rotateX = playground ? -21 : -12
    }
    replay = false
    const avatar = position !== player.eye && {
      feet: player.feet, eye: player.eye, seat, yaw,
      using: action?.mine || action?.build, burning: scene.blast?.mobs?.stats.burning > playTime
    }
    if (scene.feedback) {
      scene.feedback.update(playTime, player.eye, pad.pad)
      scene.feedback.shake(V)
    }
    scene.draw(V, { avatar, light1Pos: player.eye, light2Pos: [position[0] + 40, 100, position[2] + 30], eyePos: position })
    if (stream?.due(now)) stream.capture(canvas)
    updateWhenIdle()

    window.requestAnimationFrame(render)
  }
})
