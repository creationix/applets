// Sweep a padded boom from the player's eyes to the right shoulder view.
// Move in immediately on collision and ease back out after clearing a wall.
export function followCamera (solid) {
  let distance = 0
  const position = new Float64Array(3)
  return function follow (eye, basis, dt, aspect) {
    const side = Math.min(1.22, aspect * .94)
    const x = basis[8]*4.9 + basis[0]*side + basis[4]*.08
    const y = basis[9]*4.9 + basis[1]*side + basis[5]*.08
    const z = basis[10]*4.9 + basis[2]*side + basis[6]*.08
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
    distance = Math.min(clear, distance + dt*.003)
    if (distance < .17) return eye
    position[0] = eye[0]+distance*x
    position[1] = eye[1]+distance*y
    position[2] = eye[2]+distance*z
    return position
  }
}
