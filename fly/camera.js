// Sweep a padded boom from the player's eyes to the right shoulder view.
// Move in immediately on collision and ease back out after clearing a wall.
export function followCamera (solid) {
  let distance = 0
  const position = new Float64Array(3)
  const target = new Float64Array(3)
  let tracking = false
  return function follow (eye, basis, dt, aspect) {
    // Track translation with a little give, particularly on jumps.
    // Rotate immediately so the reticle never trails the mouse or stick.
    for (let i = 0; i < 3; i++) {
      const lag = tracking ? target[i] - eye[i] : 0
      const limit = i === 1 ? .54 : .34
      target[i] = eye[i] + Math.max(-limit, Math.min(limit, lag*Math.exp(-dt/(i === 1 ? 95 : 58))))
    }
    tracking = true
    const side = Math.min(.94, aspect * .88)
    const x = basis[8]*4.9 + basis[0]*side + target[0]-eye[0]
    const y = basis[9]*4.9 + basis[1]*side + target[1]-eye[1]
    const z = basis[10]*4.9 + basis[2]*side + target[2]-eye[2]
    let clear = 0
    const r = Math.max(.17, aspect*.065)
    sweep: for (let i = 1; i <= 40; i++) {
      const t = i/40
      const a = eye[0]+x*t, b = eye[1]+y*t, c = eye[2]+z*t
      for (let u = Math.floor(a-r); u <= a+r; u++) {
        for (let v = Math.floor(b-r); v <= b+r; v++) {
          for (let w = Math.floor(c-r); w <= c+r; w++) {
            if (solid(u,v,w)) break sweep
          }
        }
      }
      clear = t
    }
    distance = clear <= distance ? clear : clear - (clear-distance)*Math.exp(-dt/175)
    if (distance < .17) return eye
    position[0] = eye[0]+distance*x
    position[1] = eye[1]+distance*y
    position[2] = eye[2]+distance*z
    return position
  }
}


// The avatar follows movement independently of the orbit. Briefly face the
// aim direction after a tool tap, even if the player is still strafing.
export function facing () {
  let yaw, aimUntil = -Infinity, aim
  return (now, dt, look, third, motion, action) => {
    if (!third || yaw === undefined) yaw = look
    if (!third) {
      aimUntil = -Infinity
      return yaw
    }
    if (action?.mine || action?.build || action?.plant || action?.ignite) {
      const d = action.direction
      aim = Math.hypot(d[0], d[2]) > .01 ? Math.atan2(d[0],d[2]) : look
      aimUntil = now + 330
    }
    let target = yaw
    if (now < aimUntil) target = aim
    else if (Math.hypot(motion[0],motion[2]) > .01) target = Math.atan2(-motion[0],-motion[2])
    const angle = Math.atan2(Math.sin(target-yaw), Math.cos(target-yaw))
    yaw += angle*(1-Math.exp(-dt/(now < aimUntil ? 42 : 75)))
    return yaw
  }
}
