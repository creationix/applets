// Standard Gamepad layout. Keep controller input separate from touch input.
export function makeGamepad (guide) {
  const blast = document.body.classList.contains('playground')
  const keys = guide.querySelectorAll('kbd')
  const mode = guide.querySelector('[data-mode]')
  const speed = guide.querySelector('[data-speed]')
  const state = { x: 0, z: 0, lift: 0, lookX: 0, lookY: 0, fast: false, jump: false, toggle: false }
  let index = -1
  let previous = 0
  let highlighted = 0
  let lastFlying, lastFast
  let available = !!navigator.getGamepads

  function reset () {
    index = -1
    previous = highlighted = 0
    guide.hidden = true
    for (const key of keys) key.classList.remove('active')
    state.x = state.z = state.lift = state.lookX = state.lookY = 0
    state.step = state.cycle = 0
    state.swap = state.use = state.using = state.ignite = state.reset = false
    state.fast = state.jump = state.toggle = false
  }

  window.addEventListener('gamepaddisconnected', event => {
    if (event.gamepad.index === index) reset()
  })

  // Radial dead zone with continuous speed from its edge to full deflection.
  function scale (x, y) {
    const length = Math.hypot(x, y)
    return length <= 0.18 ? 0 : Math.min(1, (length - 0.18) / 0.82) / length
  }

  function poll () {
    if (!available) return state
    let pads
    try {
      pads = navigator.getGamepads()
    } catch {
      // Embedding policies may disable the API.
      available = false
      reset()
      return state
    }
    let pad = pads[index]
    if (!pad?.connected) {
      if (index !== -1) reset()
      pad = pads.find(p => p?.connected && p.mapping === 'standard') ||
        pads.find(p => p?.connected && p.axes.length >= 4)
      if (!pad) return state
      index = pad.index
      const sony = /playstation|dualshock|dualsense|054c|wireless controller.*sony/i.test(pad.id)
      keys[3].textContent = sony ? '△' : 'Y'
      keys[4].textContent = sony ? '×' : 'A'
      keys[5].textContent = sony ? 'L2' : 'LT'
      keys[6].textContent = sony ? 'R2' : 'RT'
      if (blast) {
        keys[7].textContent = sony ? 'L1' : 'LB'
        keys[8].textContent = sony ? 'R1' : 'RB'
        keys[9].textContent = sony ? '□' : 'X'
        keys[10].textContent = sony ? '○' : 'B'
      }
      guide.hidden = false
    }

    const [x = 0, y = 0, rx = 0, ry = 0] = pad.axes
    const move = scale(x, y)
    const look = scale(rx, ry)
    state.x = x * move
    state.z = -y * move
    state.lookX = rx * look
    state.lookY = ry * look
    const buttons = pad.buttons
    const down = Math.max(0, ((buttons[6]?.value || 0) - 0.1) / 0.9)
    const up = Math.max(0, ((buttons[7]?.value || 0) - 0.1) / 0.9)
    state.lift = up - down

    // Bits follow the order of the keycaps in the guide.
    const pressed = (move ? 1 : 0) | (look ? 2 : 0) | (buttons[10]?.pressed ? 4 : 0) |
      (buttons[3]?.pressed ? 8 : 0) | (buttons[0]?.pressed ? 16 : 0) |
      (down ? 32 : 0) | (up ? 64 : 0) |
      (buttons[4]?.pressed ? 128 : 0) | (buttons[5]?.pressed ? 256 : 0) | (buttons[2]?.pressed ? 512 : 0) |
      (buttons[1]?.pressed ? 1024 : 0) |
      (buttons[14]?.pressed || buttons[15]?.pressed ? 2048 : 0) | (buttons[12]?.pressed ? 4096 : 0) |
      (buttons[13]?.pressed ? 8192 : 0) | (buttons[11]?.pressed ? 16384 : 0)
    const tapped = pressed & ~previous
    previous = pressed
    if (tapped & 4) state.fast = !state.fast
    state.step = Number(!!(tapped & 256)) - Number(!!(tapped & 128))
    state.cycle = tapped & 2048 ? (buttons[14]?.pressed ? -1 : 1) : 0
    state.swap = !!(tapped & 8192)
    state.use = !!(tapped & (4096 | 16384))
    state.using = !!(pressed & (4096 | 16384))
    state.reset = !!(tapped & 512)
    state.ignite = !!(tapped & 1024)
    state.toggle = !!(tapped & 8)
    state.jump = !!(tapped & 16)
    return state
  }

  function display (flying) {
    if (index < 0) return
    if (lastFlying !== flying || lastFast !== state.fast) {
      guide.classList.toggle('walking', !flying)
      mode.textContent = flying ? 'Walk' : 'Fly'
      speed.textContent = flying ? (state.fast ? 'Boost on' : 'Boost') : (state.fast ? 'Run on' : 'Run')
      lastFlying = flying
      lastFast = state.fast
    }
    const active = previous | (state.fast ? 4 : 0)
    if (active === highlighted) return
    for (let i = 0; i < keys.length; i++) keys[i].classList.toggle('active', !!(active & (1 << i)))
    highlighted = active
  }
  return { poll, display }
}
