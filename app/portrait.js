// Each little scene starts and ends in the same relaxed pose.
const duration = { walk:5.2, wave:2.6, look:3.3, inspect:3.5 }
const rest = .38
export function pose (action, t, side) {
  function ease (start,end) {
    const u = Math.max(0,Math.min(1,(t-start)/(end-start)))
    return u*u*(3-2*u)
  }
  let yaw = rest, x = 0, height = 1.62, glance = 0, hands
  const stride = { phase:0, amount:0 }
  if (action==='walk') {
    // Two steps out, a look around, then two steps back to center.
    const out = ease(.65,1.85), back = ease(3.15,4.35)
    x = side*.38*(out-back)
    yaw += (side*1.42-rest)*ease(0,.8) - side*2.84*ease(2.1,3.3) +
      (side*1.42+rest)*ease(4.2,5.2)
    glance = side*.36*(ease(0,.34)-ease(.34,.85)-ease(1.8,2.32)+ease(2.32,3))
    stride.phase = (out+back)*Math.PI*2
    stride.amount = .56
  } else if (action==='wave') {
    const lift = ease(.3,.96)-ease(1.78,2.45)
    yaw *= 1-ease(0,.65)+ease(1.95,2.6)
    const a = -.36-lift*(.25+.11*Math.sin((t-.96)*11))
    const z = .09+.13*lift+.31*Math.sin(Math.PI*lift)
    hands = [null,[a*Math.cos(yaw)+z*Math.sin(yaw),.68+1.04*lift,
      z*Math.cos(yaw)-a*Math.sin(yaw),Math.sin(yaw),0,Math.cos(yaw)]]
  } else {
    const turn = ease(.2,1)-ease(duration[action]-1,duration[action])
    yaw += (side*.78-rest)*turn
    glance = side*.52*(ease(0,.5)-ease(1.5,2.35))
    if (action==='inspect') height -= .28*(ease(.9,1.45)-ease(2.1,2.75))
  }
  return {feet:[x,0,0],eye:[x,height,0],yaw,glance,hands,stride}
}

export function animatePortrait (portrait, draw) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false, timer, frame, previous, side = 1
  function start () {
    const choices = Object.keys(duration).filter(name=>name!==previous)
    const action = choices[Math.floor(Math.random()*choices.length)]
    previous = action
    if (action==='walk' || action==='look') side = -side
    const begin = performance.now()
    let next = begin
    function tick (now) {
      if (location.pathname.startsWith('/xr/')) return
      if (now >= next) {
        const t = (now-begin)/1000
        if (t >= duration[action]) {
          draw()
          timer = setTimeout(start,4000+Math.random()*5500)
          return
        }
        draw(pose(action,t,side))
        next = now+1000/24
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  function reset () {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    if (!portrait.querySelector('canvas')) return
    draw()
    if (visible && !document.hidden && !reduced.matches && !document.querySelector('dialog[open]'))
      timer = setTimeout(start,1200+Math.random()*1100)
  }
  new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; reset() }).observe(portrait)
  const dialogs = new MutationObserver(reset)
  for (const dialog of document.querySelectorAll('dialog')) dialogs.observe(dialog,{attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',reset)
  reduced.addEventListener('change',reset)
}
