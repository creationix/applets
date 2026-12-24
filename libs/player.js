import { ceiling } from './height.js'
// Feet are centered on X/Z. Sweep the leading face through every crossed
// voxel plane, resolving axes separately so diagonal motion slides along walls.
const radius = 0.28
const headroom = 0.16
const epsilon = 1e-6
const gravity = 33
const ignition = Math.sqrt(2*gravity*100)
export function cometHeat (velocity) {
  const excess = -velocity-ignition
  return excess>0 ? .08+.92*excess/(excess+55) : 0
}
// Flight lights a wake once it outruns a plain boost, as a gathered cruise does.
export function wakeHeat (speed) {
  const excess = speed-26
  return excess>0 ? .08+.92*excess/(excess+60) : 0
}
const jumpSpeed = 9.2 // About 1.28 blocks high and 0.56 seconds airborne.

// Blocks per second at full stick deflection. XR physical travel stays 1:1.
export function moveSpeed (flying, fast, sneak, xr = false) {
  if (flying) return xr ? (fast ? 12 : 6) : (fast ? 24 : 12)
  if (sneak) return xr ? 1 : 1.3
  return xr ? (fast ? 7 : 3) : (fast ? 10.5 : 5.5)
}

// Creative flight gathers speed while it holds a course, so the high sky
// isn't a long wait. Nothing for the first second, then 6 blocks a second
// more each second, up to 48 more. Steering keeps it. Letting go or
// doubling back sheds it within a second.
export const cruiseLimit = 48
export function cruise () {
  let held = 0, extra = 0
  const last = [0,0,0]
  // heading: the way the player is flying, or nothing when they aren't.
  return (seconds, heading) => {
    const l = heading ? Math.hypot(heading[0],heading[1],heading[2]) : 0
    const steady = l>.5 && (heading[0]*last[0]+heading[1]*last[1]+heading[2]*last[2])/l>.9
    held = steady ? held+seconds : 0
    for (let i=0;i<3;i++) last[i] = l>.5 ? heading[i]/l : 0
    extra = held>1 ? Math.min(cruiseLimit,extra+6*seconds) : Math.max(0,extra-60*seconds)
    return extra
  }
}

export function overlapsPlayer (x, y, z, feet, eye) {
  return Math.abs(x + 0.5 - feet[0]) < 0.5 + radius &&
    Math.abs(z + 0.5 - feet[2]) < 0.5 + radius &&
    y < eye[1] + headroom && y + 1 > feet[1]
}

export function makeSweep (solid, position, low, high) {
  const cell = [0, 0, 0]
  return function sweep (axis, delta) {
    if (!delta) return 0
    const sign = Math.sign(delta)
    const edge = position[axis] + (sign > 0 ? high : low)[axis]
    const a = (axis + 1) % 3
    const b = (axis + 2) % 3
    const end = edge + delta
    const unit = solid.step ? .5 : 1
    for (let plane = sign * Math.ceil((sign*edge-epsilon)/unit)*unit;
      sign * (end - plane) > epsilon; plane += sign*unit) {
      const mid = !Number.isInteger(plane)
      cell[axis] = Math.floor(plane+sign*epsilon)
      for (cell[a] = Math.floor(position[a] + low[a] + epsilon); cell[a] < position[a] + high[a] - epsilon; cell[a]++) {
        for (cell[b] = Math.floor(position[b] + low[b] + epsilon); cell[b] < position[b] + high[b] - epsilon; cell[b]++) {
          if (solid(cell[0], cell[1], cell[2])) {
            const stair = solid.step?.(...cell)
            if (mid && !stair) continue
            let top = cell[1]+1
            if (stair) {
              const run = stair<10 ? 0 : 2
              const uphill = stair%2 ? -1 : 1
              const far = axis===run ? plane+sign*epsilon :
                position[run]+(uphill>0 ? high : low)[run]-uphill*epsilon
              if ((far-cell[run]-.5)*uphill<0) top -= .5
              if (axis===1 ? plane+sign*epsilon>=top : position[1]+low[1]>=top-epsilon) continue
            }
            sweep.top = top
            sweep.hit = cell
            return plane - edge
          }
        }
      }
    }
    return delta
  }
}

export function makePlayer (solid, x, y, z, initialVelocity = 0) {
  const feet = [x, y, z]
  const eye = new Float64Array([x, y + 1.62, z])
  const low = [-radius, 0, -radius]
  const high = [radius, 1.62 + headroom, radius]
  const sweep = makeSweep(solid, feet, low, high)
  let velocity = initialVelocity
  let grace = 0
  let buffered = 0
  let jumpHeld = false
  let spawning = true

  function queueJump () {
    buffered = 0.1
  }

  function walk (axis, delta, canStep, autoJump) {
    const travel = sweep(axis, delta)
    if (travel === delta || !canStep) return travel
    const stair = solid.step?.(...sweep.hit)
    if (!stair && !autoJump) return travel
    const rise = sweep.top-feet[1]
    if (rise <= 0 || rise > 1 || sweep(1,-.001) !== 0 || sweep(1,rise) !== rise) return travel
    feet[1] += rise
    const clear = sweep(axis,delta) === delta
    if (clear && stair && rise<=.5+epsilon) return delta
    feet[1] -= rise
    // A clear one-block rise gets a normal jump, never a teleport up a wall.
    if (clear && autoJump) queueJump()
    return travel
  }

  // dx/dz include physical room movement. A numeric flight delta disables gravity.
  function move (seconds, dx, dz, jump, flight = null, height = 1.62, sneak = false, current, swimming = false, autoJump = false, gear, glide=false) {
    if (gear?.quest?.warp) {
      const dest=gear.quest.warp
      gear.quest.warp=null
      feet[0]=dest[0]+.5
      feet[1]=dest[1]
      feet[2]=dest[2]+.5
      velocity=0
      gear.pull=null
      for (let j=0;j<3;j++) eye[j]=feet[j]+(j===1 ? height : 0)
      return
    }
    if (gear?.pull) {
      const p=gear.pull
      const a=p[0]-feet[0], b=p[1]-feet[1], c=p[2]-feet[2]
      const gap=Math.hypot(a,b,c)
      p[3]-=seconds
      if (gap<.9 || p[3]<=0 || flight!==null) gear.pull=null
      else {
        const step=Math.min(gap,seconds*12)/gap
        dx+=a*step
        dz+=c*step
        velocity=Math.min(10,12*b/gap)
      }
    }
    const hop = autoJump && !swimming && (dx || dz)
    if (current) {
      dx += current[0] * seconds
      dz += current[2] * seconds
    }
    if (flight !== null) {
      velocity = grace = buffered = 0
    } else if (jump && !jumpHeld) queueJump()
    jumpHeld = jump
    // A saved build can cover the starting point. Wait for the real
    // column (unloaded space is solid), then find headroom above it.
    if (spawning && !solid(Math.floor(x),ceiling,Math.floor(z))) {
      spawning = false
      for (let j=Math.floor(y); j<feet[1]+high[1] && j<ceiling; j++) {
        if (!solid(Math.floor(x),j,Math.floor(z))) continue
        const stair = solid.step?.(Math.floor(x),j,Math.floor(z))
        const pos = stair<10 ? x : z
        const lower = stair && (pos-Math.floor(pos)-.5)*(stair%2 ? -1 : 1)< -radius+epsilon
        feet[1] = j+(lower ? .5 : 1)
      }
    }
    const fx = Math.floor(feet[0]), fy = Math.floor(feet[1]), fz = Math.floor(feet[2])
    if (solid(fx,fy,fz) && !(feet[1]>=fy+.5 && solid.step?.(fx,fy,fz))) {
      buffered = 0
      return
    }
    const growth = Math.max(0.2, height) + headroom - high[1]
    high[1] += growth > 0 ? sweep(1, growth) : growth
    const steps = Math.max(1, Math.ceil(seconds * 90), Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) * 4))
    let landing
    const dt = seconds / steps
    for (let i = 0; i < steps; i++) {
      // Accept a tap just before landing or within 70 ms of leaving a ledge.
      if (buffered > 0 && (grace > 0 || (velocity <= 0 && sweep(1, -0.0001) === 0))) {
        velocity = gear?.has?.('spring') ? 12 : jumpSpeed
        grace = buffered = 0
      }
      grace = Math.max(0, grace - dt)
      buffered = Math.max(0, buffered - dt)
      // While sneaking, retain support on each axis so we can slide along ledges.
      const guard = sneak && velocity <= 0 && sweep(1, -0.0001) === 0
      const oldX = feet[0], oldZ = feet[2]
      const canStep = flight === null && !sneak && velocity === 0
      feet[0] += walk(0, dx / steps, canStep, hop)
      if (guard && sweep(1, -0.0001) !== 0) feet[0] = oldX
      feet[2] += walk(2, dz / steps, canStep, hop)
      if (guard && sweep(1, -0.0001) !== 0) feet[2] = oldZ
      const previous = velocity
      if (flight === null) {
        if (swimming && jump) velocity = Math.max(velocity - gravity*dt, 4.8)
        else if (swimming) velocity = Math.max(-2.4, velocity - gravity * dt)
        else velocity -= gravity * dt
        if (glide && gear?.has?.('glider')) velocity=Math.max(-4,velocity)
      }
      const requested = (flight === null ? (previous + velocity) * 0.5 * dt : flight / steps) +
        (current?.[1] || 0) * dt
      const dy = sweep(1, requested)
      feet[1] += dy
      if (flight === null && dy !== requested && requested < 0) {
        grace = 0.07
        // Use speed at contact, not at the end of the time step. Express
        // it as equivalent free-fall distance so thresholds are in blocks.
        const speed2 = Math.min(velocity*velocity, previous*previous - 2*gravity*dy)
        const fall = speed2 / (2*gravity)
        if (!swimming && fall >= 3.5) {
          landing = { fall, p: sweep.hit.slice(), wetCheck: feet.slice() }
        }
      }
      if (dy !== requested) velocity = 0
    }
    eye[0] = feet[0]
    eye[1] = feet[1] + high[1] - headroom
    eye[2] = feet[2]
    return landing
  }
  return { eye, feet, move, queueJump, get velocity () { return velocity }, get comet () { return cometHeat(velocity) } }
}
