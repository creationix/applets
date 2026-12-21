import { makePlayer, moveSpeed } from '../libs/player.js'

export function makeMovement (solid, game, blast, resume) {
  const seat = blast?.coop?.seat || 0
  const player = resume ? makePlayer(solid,...resume.feet,resume.velocity) : blast ? makePlayer(solid, 8.5 + (seat % 4)*1.5, 9, 20.5 + Math.floor(seat/4)) : game ? makePlayer(solid, 16.5, 9, 25) : makePlayer(solid, 8.5, 9, 14.5)
  const offset = new Float64Array(3)
  let lastX, lastZ, lastTime
  let running = !!resume?.xr?.running
  let stickHeld = false

  let held = false
  let turning = false, flying = !!resume?.flying && !blast?.gear?.survival, lastTap = -Infinity
  movement.yaw = resume?.xr?.yaw ?? 0
  let cos = Math.cos(movement.yaw), sin = Math.sin(movement.yaw)
  movement.snapshot = () => ({
    feet:player.feet,velocity:player.velocity,flying,
    xr:{yaw:movement.yaw,running,selected:blast.gear.selected}
  })
  // Rotate tracked points around the viewer, including each eye's stereo offset.
  movement.point = (out, m) => {
    const x = m[12] - lastX, z = m[14] - lastZ
    out[0] = player.eye[0] + cos * x + sin * z
    out[1] = offset[1] + m[13]
    out[2] = player.eye[2] - sin * x + cos * z
    return out
  }
  movement.ray = m => [-cos * m[8] - sin * m[10], -m[9], sin * m[8] - cos * m[10]]
  movement.feet = player.feet
  return movement

  function movement (time, pose, sources) {
    const m = pose.transform.matrix
    const dt = blast?.gear?.open ? 0 : Math.min(0.1, (time - (lastTime ?? time)) / 1000)
    let x = 0, z = 0, stick = false, jump = false, sneak = false, turn = 0
    for (const source of sources) {
      const pad = source.gamepad
      if (!pad || pad.mapping !== 'xr-standard') continue
      if (source.handedness === 'left') {
        x = pad.axes[2] || 0
        z = pad.axes[3] || 0
        stick = !!pad.buttons[3]?.pressed
      } else if (source.handedness === 'right') {
        turn = pad.axes[2] || 0
        sneak = !!pad.buttons[5]?.pressed
        jump = !!pad.buttons[4]?.pressed
      }
    }
    if (Math.abs(turn) < 0.35) turning = false
    if (!turning && Math.abs(turn) > 0.7) {
      turning = true
      movement.yaw -= Math.sign(turn) * Math.PI / 6
      cos = Math.cos(movement.yaw)
      sin = Math.sin(movement.yaw)
    }
    if (blast?.gear?.survival) {
      flying = false
      lastTap = -Infinity
    } else if (!game && jump && !held) {
      if (time - lastTap < 300) {
        flying = !flying
        lastTap = -Infinity
      } else lastTap = time
    }
    if (stick && !stickHeld) running = !running
    stickHeld = stick
    // Horizontal head-relative basis, independent of pitch.
    const length = Math.hypot(x, z)
    const pace = moveSpeed(flying,running,sneak,true)
    const speed = Math.max(0, Math.min(1, (length - 0.18) / 0.82)) * pace
    const scale = dt * speed / ((length || 1) * (Math.hypot(m[0], m[2]) || 1))
    const dx = m[12] - (lastX ?? m[12]) + (x * m[0] - z * m[2]) * scale
    const dz = m[14] - (lastZ ?? m[14]) + (x * m[2] + z * m[0]) * scale
    lastX = m[12]
    lastZ = m[14]
    lastTime = time
    movement.replay = jump && !held
    held = jump
    const flight = flying ? (Number(jump) - Number(sneak)) * dt * pace : null
    movement.landing = undefined
    if (!game || game.phase === 'play') {
      movement.landing = player.move(dt, cos * dx + sin * dz, -sin * dx + cos * dz, jump, flight,
        m[13] - (sneak && !flying ? 0.25 : 0), sneak && !flying, blast?.mobs?.stats.current, blast?.mobs?.stats.swimming)
    }
    // Translation at the center of the head.
    for (let i = 0; i < 3; i++) offset[i] = player.eye[i] - m[i + 12]
    return offset
  }
}
