// Starwright's floating stick geometry. Move the origin along on long
// drags and use a wider release threshold so sprint doesn't flicker.
export function pushStick (stick, x, y, radius, aim) {
  const dx = x-stick.cx, dy = y-stick.cy
  const length = Math.hypot(dx,dy)
  const reach = length/radius
  if (reach>1.85) {
    stick.cx += dx*(1-1.85/reach)
    stick.cy += dy*(1-1.85/reach)
  }
  const dead = aim ? .25 : .14
  const size = Math.max(0,Math.min(1,(reach-dead)/(1-dead)))
  stick.slow = !aim && size>0 && reach < (stick.slow ? .66 : .54)
  const scale = (stick.slow ? Math.min(1,size*2.2) : size)/(length || 1)
  stick.x = dx*scale
  stick.y = dy*scale
  stick.fast = !aim && reach >= (stick.fast ? 1.25 : 1.5)
}

// Include the dashed sprint ring. Claim this pointer before tap/hold detection.
export function onMoveStick ({left,top,width,height},{clientX,clientY}) {
  return Math.hypot(clientX-left-width/2, clientY-top-height/2) <= width*.76
}

export function touchControls (canvas, playground, scene) {
  const get = id => document.getElementById(id)
  const body = document.body
  const held = new Map()
  const move = {el:get('move-stick')}, aim = {el:get('look-stick')}
  const jump = get('touch-jump'), sneak = get('touch-sneak')
  const touches = new Map()
  const holdTime = 260
  let locked = false
  let lastJump = -Infinity, jumped = false, toggle = false, flying, tap
  let active = matchMedia('(pointer:coarse)').matches && !body.classList.contains('tv')
  body.classList.toggle('touch',active)
  function stop (stick) {
    stick.id = null
    stick.x = stick.y = 0
    stick.fast = stick.slow = false
    stick.el.classList.remove('held','fast','slow')
    stick.el.style.removeProperty('left')
    stick.el.style.removeProperty('top')
    stick.el.firstElementChild.style.transform = ''
  }
  function lock (value) {
    locked=value
    if (flying) sneak.removeAttribute('aria-pressed')
    else sneak.setAttribute('aria-pressed',String(value))
    showSpeed(move)
  }
  function clear () {
    stop(move)
    stop(aim)
    for (const button of held.keys()) button.classList.remove('held')
    held.clear()
    lock(false)
    lastJump = -Infinity
    jumped = toggle = false
    touches.clear()
    tap = null
  }
  clear()
  function mode (enabled) {
    if (enabled===active) return
    clear()
    active=enabled
    body.classList.toggle('touch',active)
  }
  function start (stick,e) {
    if (stick.id!==null) return
    stick.id=e.pointerId
    stick.cx=e.clientX
    stick.cy=e.clientY
    stick.radius=stick.el.offsetWidth/2
    stick.el.classList.add('held')
    moveStick(stick,e)
  }
  function moveStick (stick,e) {
    pushStick(stick,e.clientX,e.clientY,stick.radius,stick===aim)
    const el=stick.el
    el.style.left=stick.cx+'px'
    el.style.top=stick.cy+'px'
    el.firstElementChild.style.transform='translate('+stick.x*stick.radius+'px,'+stick.y*stick.radius+'px)'
    if (stick===aim) el.classList.toggle('held',!!(stick.x || stick.y))
    else showSpeed(stick)
  }
  function showSpeed (stick) {
    stick.el.classList.toggle('fast',stick.fast && !locked)
    stick.el.classList.toggle('slow',stick.id!==null && !flying && (locked || stick.slow))
  }
  window.addEventListener('pointerdown', e=>{
    if (e.pointerType==='mouse') return mode(false)
    if (e.pointerType!=='touch') return
    mode(true)
    const el=e.target.closest('#touch-actions button') || e.target
    if (el!==canvas && el!==jump && el!==sneak) return
    if (playground?.blocked()) return
    scene.unlockAudio?.()
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    if (el===canvas) {
      if (scene.game?.phase==='won') jumped=true
      else if (!playground) start(e.clientX<innerWidth/2 ? move : aim,e)
      else if (onMoveStick(move.el.getBoundingClientRect(),e)) start(move,e)
      else touches.set(e.pointerId, {
        pointerId:e.pointerId, start:e.timeStamp, clientX:e.clientX, clientY:e.clientY,
        x:e.clientX, y:e.clientY
      })
      return
    }
    if (held.has(el)) return
    if (el===sneak && !flying) lock(!locked)
    held.set(el,e.pointerId)
    el.classList.add('held')
    if (el===jump) {
      toggle=e.timeStamp-lastJump<=300 && !scene.game && !scene.blast?.gear.survival
      lastJump=toggle ? -Infinity : e.timeStamp
      jumped=!toggle
    }
  },true)
  window.addEventListener('pointermove',e=>{
    const finger = touches.get(e.pointerId)
    if (finger) {
      finger.x=e.clientX
      finger.y=e.clientY
      if (finger.holding || Math.hypot(finger.x-finger.clientX,finger.y-finger.clientY)<10) return
      // A drag owns its stick until release, even if it returns to the origin.
      touches.delete(e.pointerId)
      start(finger.clientX<innerWidth/2 ? move : aim,finger)
    }
    if (move.id===e.pointerId) moveStick(move,e)
    if (aim.id===e.pointerId) moveStick(aim,e)
  })
  function end (e) {
    const finger = touches.get(e.pointerId)
    if (finger) {
      touches.delete(e.pointerId)
      if (e.type==='pointerup' && !finger.holding && e.timeStamp-finger.start<holdTime &&
          Math.hypot(e.clientX-finger.clientX,e.clientY-finger.clientY)<10) tap=finger
    }
    for (const stick of [move,aim]) if (stick.id===e.pointerId) stop(stick)
    for (const [button,id] of held) if (id===e.pointerId) {
      held.delete(button)
      button.classList.remove('held')
    }
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(event,end)
  window.addEventListener('blur',clear)
  window.addEventListener('resize',clear)
  document.addEventListener('visibilitychange',clear)
  get('touch-pause').onclick=()=>{
    if (playground) playground.pause()
    else location.href=location.protocol==='file:'?'index.html':'/app/'
  }
  const input={}
  read.clear=clear
  return read
  function read (pad,now,flight) {
    if (active && (pad.x || pad.z || pad.lookX || pad.lookY || pad.mine || pad.use || pad.jump || pad.inventory || pad.craft || pad.pause || pad.step || pad.navigate || pad.confirm || pad.cancel || pad.camera)) mode(false)
    if (!active) return pad
    if (playground?.blocked()) clear()
    if (flight!==flying) {
      flying=flight
      lock(false)
      jump.textContent=flight?'Rise':'Jump'
      sneak.textContent=flight?'Lower':'Sneak'
    }
    Object.assign(input,pad)
    input.touch=true
    input.x=move.x
    input.z=-move.y
    input.fast=move.fast && !locked
    input.lookX=aim.x*Math.abs(aim.x)
    input.lookY=aim.y*Math.abs(aim.y)
    input.lift=Number(held.has(jump))-Number(flight && held.has(sneak))
    input.sneak=!flight && (locked || move.slow)
    const finger = tap || touches.values().next().value
    if (finger && !tap && now-finger.start>=holdTime) finger.holding=true
    input.finger=finger
    input.mine=!!finger?.holding
    input.use=!!tap
    tap=null
    input.jump=jumped
    input.toggle=toggle
    jumped=toggle=false
    return input
  }
}
