import { recipes } from '../libs/gear.js'
import { materials } from '../libs/materials.js'
import { makeMovement } from './movement.js'
import makeScene from '../libs/scene.js'
import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'
import * as vec3 from '../vendor/gl-matrix-3.3.0/vec3.js'
import { setBusy, updateWhenIdle } from '../update.js'
import { keepAwake, preventBrowserZoom, watchUpdates } from '../phone.js'

preventBrowserZoom()
keepAwake()
watchUpdates()
setBusy(() => !!xrSession)

// XR globals.
const xrButton = document.getElementById('xr-button')
let xrSession = null
let xrRefSpace = null

// WebGL scene globals.

/** @type {WebGL2RenderingContext} */
let gl = null

// Checks to see if WebXR is available and, if so, requests an XRDevice
// that is connected to the system and tests it to ensure it supports the
// desired session options.
function initXR () {
  // Is WebXR available on this UA?
  if (navigator.xr) {
    // If the device allows creation of exclusive sessions set it as the
    // target of the 'Enter XR' button.
    navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
      if (supported) {
        // Updates the button to start an XR session when clicked.
        xrButton.addEventListener('click', onButtonClicked)
        xrButton.textContent = 'Enter VR'
        xrButton.disabled = false
      }
    })
  }
}

// Called when the user clicks the button to enter XR. If we don't have a
// session we'll request one, and if we do have a session we'll end it.
function onButtonClicked () {
  if (!xrSession) {
    navigator.xr.requestSession('immersive-vr', {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['bounded-floor']
    }).then(onSessionStarted)
  } else {
    xrSession.end()
  }
}

let scene, movement, previousFrame, playTime
let menuHeld = false, confirmHeld = false
let material = 0, building = false, cycling = 0, preview = false
let planting = false, resetting = false, lighting = false
if (new URLSearchParams(location.search).has('blast')) {
  document.querySelector('main p').textContent = 'Aim with your right hand. Left trigger places TNT. Right trigger mines blocks or lights TNT. X and Y choose a block. Left grip builds. Right grip starts a fire. Click the right stick for gear, X/Y to choose and right trigger to craft. B rebuilds the world.'
}
function tools (frame, position) {
  let build = false, cycle = 0, menu = false
  let hand, mine = false, plant = false, reset = false, ignite = false
  for (const source of frame.session.inputSources) {
    const buttons = source.gamepad?.buttons
    if (source.handedness === 'left') {
      plant = !!buttons?.[0]?.pressed
      build = !!buttons?.[1]?.pressed
      cycle = buttons?.[4]?.pressed ? -1 : buttons?.[5]?.pressed ? 1 : 0
    }
    if (source.handedness !== 'right') continue
    hand = frame.getPose(source.targetRaySpace, xrRefSpace)
    menu = !!buttons?.[3]?.pressed
    mine = !!buttons?.[0]?.pressed
    ignite = !!buttons?.[1]?.pressed
    reset = !!buttons?.[5]?.pressed
  }
  const gear = scene.blast.gear
  const toggle = menu && !menuHeld && !gear.stats.respawn
  menuHeld = menu
  if (toggle) gear.open = !gear.open
  const confirm = mine && !confirmHeld
  confirmHeld = mine
  if (toggle || gear.open) {
    if (cycle && cycle !== cycling) gear.cursor = (gear.cursor + cycle + recipes.length) % recipes.length
    if (confirm && !toggle) gear.craft(gear.cursor, playTime)
    cycling = cycle
    resetting = reset
    building = build
    planting = plant
    lighting = ignite
    return null
  }
  const rebuild = reset && !resetting
  resetting = reset
  if (rebuild) return { reset: true }
  if (!hand) return null
  const m = hand.transform.matrix
  const origin = [position[0] + m[12], position[1] + m[13], position[2] + m[14]]
  const direction = [-m[8], -m[9], -m[10]]
  if (cycle && cycle !== cycling) material = (material + cycle + materials.length) % materials.length
  if (cycle || build) preview = true
  if (mine || plant || ignite) preview = false
  const action = { origin, direction, mine, plant: plant && !planting, ignite: ignite && !lighting,
    material: preview ? material : undefined, build: build && !building }
  building = build
  cycling = cycle
  lighting = ignite
  planting = plant
  return action
}

// Called when we've successfully acquired a XRSession. In response we
// will set up the necessary session state and kick off the frame loop.
async function onSessionStarted (session) {
  xrSession = session
  xrButton.textContent = 'Exit VR'

  // Listen for the sessions 'end' event so we can respond if the user
  // or UA ends the session for any reason.
  session.addEventListener('end', onSessionEnded)

  // Create a WebGL context to render with, initialized to be compatible
  // with the XRDisplay we're presenting to.
  const canvas = document.createElement('canvas')
  gl = canvas.getContext('webgl2', { xrCompatible: true })

  // Use the new WebGL context to create a XRWebGLLayer and set it as the
  // sessions baseLayer. This allows any content rendered to the layer to
  // be displayed on the XRDevice.
  session.updateRenderState({ baseLayer: new window.XRWebGLLayer(session, gl) })

  gl.clearColor(0, 0, 0, 1)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.cullFace(gl.BACK)

  const ready = await makeScene(gl)
  if (session !== xrSession) return ready.dispose()
  scene = ready
  previousFrame = undefined
  playTime = 0
  menuHeld = confirmHeld = false
  movement = makeMovement(scene.solid, scene.game, scene.blast)
  if (scene.blast) session.addEventListener('selectstart', scene.unlockAudio)

  // Get a reference space, which is required for querying poses. In this
  // case an 'local' reference space means that all poses will be relative
  // to the location where the XRDevice was first detected.
  xrRefSpace = await session.requestReferenceSpace('local-floor')

  // Inform the session that we're ready to begin drawing.
  session.requestAnimationFrame(onXRFrame)
}

// Called either when the user has explicitly ended the session by calling
// session.end() or when the UA has ended the session for any reason.
// At this point the session object is no longer usable and should be
// discarded.
function onSessionEnded (event) {
  xrSession = null
  xrButton.textContent = 'Enter VR'
  updateWhenIdle()

  // In this simple case discard the WebGL context too, since we're not
  // rendering anything else to the screen with it.
  scene?.dispose()
  scene = null
  movement = null
  gl = null
}

const V = mat4.create()
const VP = mat4.create()
const eyePos = new Float32Array(3)
const light1Pos = new Float32Array(3)
const light2Pos = new Float32Array(3)

// Called every time the XRSession requests that a new frame be drawn.
function onXRFrame (time, frame) {
  const session = frame.session

  // Inform the session that we're ready for the next frame.
  session.requestAnimationFrame(onXRFrame)

  // Get the XRDevice pose relative to the reference space we created
  // earlier.
  const pose = frame.getViewerPose(xrRefSpace)

  // Getting the pose may fail if, for example, tracking is lost. So we
  // have to check to make sure that we got a valid pose before attempting
  // to render with it. If not in this case we'll just leave the
  // framebuffer cleared, so tracking loss means the scene will simply
  // disappear.
  if (pose) {
    const glLayer = session.renderState.baseLayer

    // If we do have a valid pose, bind the WebGL layer's framebuffer,
    // which is where any content to be displayed on the XRDevice must be
    // rendered.
    gl.bindFramebuffer(gl.FRAMEBUFFER, glLayer.framebuffer)

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const paused = scene.blast && scene.blast.gear.open
    if (!paused) playTime += time - (previousFrame ?? time)
    previousFrame = time
    const position = movement(time, pose, paused ? [] : session.inputSources)
    vec3.add(eyePos, mat4.getTranslation(eyePos, pose.transform.matrix), position)
    const action = scene.blast && tools(frame, position)
    if (!(scene.blast && scene.blast.gear.open) &&
        scene.update(eyePos, movement.feet, movement.replay, action, playTime)) {
      movement = makeMovement(scene.solid, scene.game, scene.blast)
      return
    }
    for (let i = 0; i < 2; i++) {
      const source = session.inputSources[i]
      const hand = source && frame.getPose(source.targetRaySpace, xrRefSpace)
      const light = i ? light2Pos : light1Pos
      if (hand) vec3.add(light, mat4.getTranslation(light, hand.transform.matrix), position)
      else vec3.copy(light, eyePos)
    }
    for (const view of pose.views) {
      const { x, y, width, height } = glLayer.getViewport(view)
      gl.viewport(x, y, width, height)
      mat4.copy(V, view.transform.inverse.matrix)
      V[12] = V[13] = V[14] = 0
      mat4.multiply(VP, view.projectionMatrix, V)
      vec3.add(eyePos, mat4.getTranslation(eyePos, view.transform.matrix), position)
      scene.draw(VP, { projection: view.projectionMatrix, eyePos, light1Pos, light2Pos })
    }
  }
  updateWhenIdle()
}

// Start the XR application.
updateWhenIdle()
initXR()
