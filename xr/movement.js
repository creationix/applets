import { makePlayer } from '../libs/player.js'

export function makeMovement (solid, game, blast) {
  const player = blast ? makePlayer(solid, 8.5, 9, 20.5) : game ? makePlayer(solid, 16.5, 9, 25) : makePlayer(solid, 8.5, 9, 14.5)
  const offset = new Float64Array(3)
  let lastX, lastZ, lastTime
  let running = false
  let stickHeld = false

  let held = false
  movement.feet = player.feet
  return movement

  function movement (time, pose, sources) {
    const m = pose.transform.matrix
    const dt = Math.min(0.1, (time - (lastTime ?? time)) / 1000)
    let x = 0, z = 0, stick = false, jump = false
    for (const source of sources) {
      const pad = source.gamepad
      if (!pad || pad.mapping !== 'xr-standard') continue
      if (source.handedness === 'left') {
        x = pad.axes[2] || 0
        z = pad.axes[3] || 0
        stick = !!pad.buttons[3]?.pressed
      } else if (source.handedness === 'right') {
        jump = !!pad.buttons[4]?.pressed
      }
    }
    if (stick && !stickHeld) running = !running
    stickHeld = stick
    // Horizontal head-relative basis, independent of pitch.
    const length = Math.hypot(x, z)
    const speed = Math.max(0, Math.min(1, (length - 0.18) / 0.82)) * (running ? 5 : 2)
    const scale = dt * speed / ((length || 1) * (Math.hypot(m[0], m[2]) || 1))
    const dx = m[12] - (lastX ?? m[12]) + (x * m[0] - z * m[2]) * scale
    const dz = m[14] - (lastZ ?? m[14]) + (x * m[2] + z * m[0]) * scale
    lastX = m[12]
    lastZ = m[14]
    lastTime = time
    movement.replay = jump && !held
    held = jump
    if (!game || game.phase === 'play') player.move(dt, dx, dz, jump, null, m[13])
    // Apply the same translation to both eyes and hands, preserving stereo.
    for (let i = 0; i < 3; i++) offset[i] = player.eye[i] - m[i + 12]
    return offset
  }
}
