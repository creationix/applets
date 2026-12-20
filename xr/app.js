import { share } from '../libs/share.js'
import { makeRoomLabel } from '../libs/hunt-view.js'
import { makeTools } from './tools.js'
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
let tools, stream, label, roomText
const spectator = mat4.perspective(mat4.create(), Math.PI / 2.6, 16 / 9, 0.1, 1000)
if (new URLSearchParams(location.search).has('blast')) {
  document.querySelector('main p').textContent += ' Aim with your right hand. Right trigger mines or attacks. Right grip uses the selected item. Left trigger and grip cycle items. X picks a block. Y opens crafting. Hold the right stick down for 1.2 seconds to rebuild.'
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
  canvas.width = 512
  canvas.height = 288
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
  if (session !== xrSession) return ready?.dispose()
  if (!ready) return session.end()
  scene = ready
  label = makeRoomLabel(gl)
  roomText = 'Connecting…'
  const nearby = document.querySelector('#nearby').checked
  async function startSharing () {
    if (scene.blast && !scene.coop) {
      try { await scene.host() } catch {
        if (session === xrSession) roomText = 'Offline'
        return
      }
    }
    if (session === xrSession) stream = share(true,nearby,text => { roomText = text },scene.coop,scene.account)
  }
  // A slow room connection must not block headset rendering.
  startSharing()
  previousFrame = undefined
  playTime = 0
  const saved = scene.state?.resume
  tools = scene.blast && makeTools(scene.blast.gear,saved?.xr?.selected)
  movement = makeMovement(scene.solid, scene.game, scene.blast,saved)
  if (scene.state) scene.state.capture = () => ({...movement.snapshot(),desktop:saved?.desktop})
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
  stream?.close()
  label?.dispose()
  stream = label = null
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
    const hands = [null,null]
    vec3.copy(light1Pos, eyePos)
    vec3.copy(light2Pos, eyePos)
    for (const source of session.inputSources) {
      const side = source.handedness === 'left' ? 0 : source.handedness === 'right' ? 1 : -1
      if (side < 0) continue
      const pose = frame.getPose(source.gripSpace || source.targetRaySpace, xrRefSpace)
      if (!pose) continue
      const m = pose.transform.matrix
      const hand = movement.point(side ? light2Pos : light1Pos, m)
      hands[side] = [...hand, ...movement.ray(m)]
    }
    const yaw = movement.yaw + Math.atan2(-pose.transform.matrix[2], pose.transform.matrix[0]) + Math.PI
    const avatar = { xr: true, seat: scene.blast?.coop?.seat || 0, eye: Array.from(eyePos), feet: movement.feet, yaw, hands }
    const action = scene.blast && tools(frame, xrRefSpace, movement, playTime)
    if ((movement.landing || !scene.blast?.gear?.open) &&
        scene.update(eyePos, movement.feet, movement.replay, action, playTime, yaw, hands, movement.landing, glLayer.framebuffer)) {
      movement = makeMovement(scene.solid, scene.game, scene.blast)
      return
    }
    if (scene.feedback) scene.feedback.update(playTime, eyePos, null, session.inputSources)
    for (const view of pose.views) {
      const { x, y, width, height } = glLayer.getViewport(view)
      gl.viewport(x, y, width, height)
      mat4.copy(V, view.transform.inverse.matrix)
      V[12] = V[13] = V[14] = 0
      mat4.rotateY(V, V, -movement.yaw)
      mat4.multiply(VP, view.projectionMatrix, V)
      movement.point(eyePos, view.transform.matrix)
      scene.draw(VP, { projection: view.projectionMatrix, eyePos, light1Pos, light2Pos, avatar })
      label.draw(view.projectionMatrix, scene.coop ? scene.coop.label : scene.blast ? roomText : 'Watch ' + roomText)
    }
    // The XR layer belongs to the headset. Render a small, centered view
    // into the ordinary canvas only when a spectator is ready.
    if (stream?.due(time)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      mat4.copy(V, pose.transform.inverse.matrix)
      V[12] = V[13] = V[14] = 0
      mat4.rotateY(V, V, -movement.yaw)
      mat4.multiply(VP, spectator, V)
      movement.point(eyePos, pose.transform.matrix)
      scene.draw(VP, { projection: spectator, eyePos, light1Pos, light2Pos, avatar })
      stream.capture(gl.canvas)
      gl.bindFramebuffer(gl.FRAMEBUFFER, glLayer.framebuffer)
    }
  }
  updateWhenIdle()
}

// Start the XR application.
updateWhenIdle()
initXR()
