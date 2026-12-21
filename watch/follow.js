import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'
import { followCamera, spectatorRotation } from '../fly/camera.js'
import { connect } from '../libs/coop.js'
import makeScene from '../libs/scene.js'

// No player, physics, save or input loop on the viewer. Network updates
// move the subject. The camera and the renderer run at display speed.
export async function followHost (canvas, room, subject, status, end) {
  const gl = canvas.getContext('webgl2',{alpha:false})
  if (!gl) throw new Error('WebGL 2 unavailable')
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  const observer = await connect(null,null,{room,status,end})
  let scene
  try { scene = await makeScene(gl,observer) }
  catch (err) { observer.close(); throw err }
  let camera, rotation, target, caption, waitingSince
  const switches = document.getElementById('switches')
  const prev = document.getElementById('prev'), next = document.getElementById('next')
  function change (step) {
    const ids = [...observer.players.keys()]
    if (ids.length>1) subject = ids[(ids.indexOf(target)+step+ids.length)%ids.length]
  }
  prev.onclick = () => change(-1)
  next.onclick = () => change(1)
  function key (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault()
      change(e.key==='ArrowLeft' ? -1 : 1)
    }
  }
  window.addEventListener('keydown',key)
  const basis = mat4.create(), projection = mat4.create(), vp = mat4.create()
  const eye = [0,0,0]
  let frame, last, aspect, orbit = 0, tilt = 0, drag
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    drag = e
  }
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null }
  canvas.onpointermove = e => {
    if (drag?.pointerId !== e.pointerId) return
    orbit -= (e.clientX-drag.clientX)*.006
    tilt = Math.min(Math.PI,Math.max(-Math.PI,tilt-(e.clientY-drag.clientY)*.006))
    drag = e
  }
  canvas.ondblclick = () => { orbit=0; tilt=0 }
  function render (now) {
    frame = requestAnimationFrame(render)
    const { players, host, synced } = observer
    if (!synced || !players.size) { caption = null; return }
    if (!players.has(host)) return
    if (!players.has(subject)) {
      // A guest may still be loading when their listing first appears.
      waitingSince ??= now
      if (!target && subject && now-waitingSince<2000) return
      subject = host
    }
    const p = players.get(subject)
    if (target!==subject) {
      target = subject
      camera = followCamera(scene.solid)
      rotation = spectatorRotation()
      orbit = tilt = 0
      drag = null
    }
    const name = p.look?.name || (subject===host ? 'Host' : 'Player '+(p.seat+1))
    const text = 'Following '+name+(subject===host && players.size>1 ? ' · Host' : '')
    if (caption!==text) { caption=text; status(text) }
    if (switches.hidden !== (players.size<2)) switches.hidden = players.size<2
    const dt = Math.min(100,now-(last ?? now-16))
    last = now
    if (Math.abs(canvas.orbitX) > .18) orbit -= canvas.orbitX * dt * .0025
    if (Math.abs(canvas.orbitY) > .18) tilt = Math.min(Math.PI,Math.max(-Math.PI,tilt-canvas.orbitY*dt*.002))
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!height || !width) return
    if (!aspect || canvas.width!==width || canvas.height!==height) {
      canvas.width=width
      canvas.height=height
      gl.viewport(0,0,width,height)
      aspect = width/height
      mat4.perspective(projection,Math.PI/3,aspect,.1,1000)
    }
    const t = Math.max(0,Math.min(1,(now-p.at)/100))
    for (let i=0;i<3;i++) eye[i]=p.oldEye[i]+(p.eye[i]-p.oldEye[i])*t
    const view = rotation(p,t)
    tilt = Math.max(-Math.PI/2-view.pitch,Math.min(Math.PI/2-view.pitch,tilt))
    mat4.fromYRotation(basis,view.yaw+orbit)
    mat4.rotateX(basis,basis,view.pitch+tilt)
    const position = camera(eye,basis,dt,aspect)
    mat4.invert(vp,basis)
    mat4.multiply(vp,projection,vp)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    scene.update(eye,p.feet,false,null,now)
    scene.draw(vp,{eyePos:position,light1Pos:p.hands?.[0]||eye,light2Pos:p.hands?.[1]||eye})
  }
  frame=requestAnimationFrame(render)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown',key)
    prev.onclick = next.onclick = null
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.ondblclick=null
    scene.dispose()
  }
}
