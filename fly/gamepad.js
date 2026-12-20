// Standard Gamepad layout. Keep controller input separate from touch input.
export function makeGamepad (guide) {
  const hunting = document.body.classList.contains('hunting')
  const blast = document.body.classList.contains('playground')
  const keys = guide.querySelectorAll('kbd')
  const mode = guide.querySelector('[data-mode]')
  const speed = guide.querySelector('[data-speed]')
  const palette = blast && document.getElementById('palette')
  const pause = blast && document.getElementById('pause')
  const crafting = blast && document.getElementById('workbench')
  const vertical = guide.querySelector('[data-vertical]')
  const jump = guide.querySelector('[data-jump]')
  let lastJump = -Infinity, rebuildAt = Infinity
  let navX = 0, navY = 0, repeatAt = Infinity
  const state = { x: 0, z: 0, lift: 0, lookX: 0, lookY: 0, fast: false, jump: false, toggle: false }
  let index = -1
  let previous = 0, consumed = 0
  let highlighted = 0
  let lastFlying, lastFast, lastMenu
  let available = !!navigator.getGamepads

  function reset () {
    state.pause = state.camera = false
    state.pad = null
    index = -1
    previous = consumed = highlighted = 0
    guide.hidden = true
    for (const key of keys) key.classList.remove('active')
    state.x = state.z = state.lift = state.lookX = state.lookY = 0
    state.step = state.navigate = navX = navY = 0
    state.craft = state.inventory = state.confirm = state.cancel = false
    state.mine = state.use = state.sneak = state.reset = false
    lastJump = -Infinity
    rebuildAt = Infinity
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

  function poll (now = performance.now()) {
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
      keys[5].textContent = sony ? '○' : 'B'
      keys[6].textContent = sony ? 'L2' : 'LT'
      keys[7].textContent = sony ? 'R2' : 'RT'
      if (blast) {
        keys[8].textContent = sony ? 'L1' : 'LB'
        keys[9].textContent = sony ? 'R1' : 'RB'
        keys[11].textContent = sony ? '□' : 'X'
        keys[10].textContent = sony ? 'Share' : 'View'
      }
      guide.hidden = false
    }

    state.pad = pad
    const [x = 0, y = 0, rx = 0, ry = 0] = pad.axes
    const move = scale(x, y)
    const look = scale(rx, ry)
    state.x = x * move
    state.z = -y * move
    state.lookX = rx * look
    state.lookY = ry * look
    const buttons = pad.buttons
    const menu = blast && (!palette.hidden || crafting.open || pause.open)
    const down = i => buttons[i]?.pressed || buttons[i]?.value > 0.5
    // First eleven bits follow the keycaps in the guide.
    let pressed = (move ? 1 : 0) | (look ? 2 : 0) | (down(10) ? 4 : 0) |
      (down(3) ? 8 : 0) | (down(0) ? 16 : 0) | (down(1) ? 32 : 0) |
      (down(6) ? 64 : 0) | (down(7) ? 128 : 0) |
      (down(4) ? 256 : 0) | (down(5) ? 512 : 0) | (down(8) ? 1024 : 0) |
      (down(2) ? 2048 : 0) | (down(11) ? 4096 : 0) | (down(9) ? 8192 : 0)
    // Confirming or closing the palette must not move the player on the next frame.
    consumed &= pressed
    pressed &= ~consumed
    const tapped = pressed & ~previous
    previous = pressed
    state.pause = !!(tapped & 8192)
    state.inventory = blast && !!(tapped & 8)
    state.craft = blast && !!(tapped & 2048)
    state.confirm = menu && !!(tapped & 16)
    state.cancel = menu && !!(tapped & 32)
    const dx = Number(!!down(15)) - Number(!!down(14)) || (Math.abs(x) > 0.6 ? Math.sign(x) : 0)
    const dy = Number(!!down(13)) - Number(!!down(12)) || (Math.abs(y) > 0.6 ? Math.sign(y) : 0)
    const changed = dx !== navX || dy !== navY
    state.navigate = menu && (changed || now >= repeatAt) ? dy * 4 || dx : 0
    if (!menu || (!dx && !dy)) repeatAt = Infinity
    else if (state.navigate) repeatAt = now + (changed ? 380 : 150)
    navX = dx
    navY = dy
    const playing = !menu && !state.pause && !state.inventory && !state.craft
    if (!playing) consumed |= pressed & (16 | 32 | 64 | 128)
    if (!playing) state.x = state.z = state.lookX = state.lookY = 0
    if (playing && (tapped & 4)) state.fast = !state.fast
    state.step = (playing || (blast && !palette.hidden)) ? Number(!!(tapped & 512)) - Number(!!(tapped & 256)) : 0
    state.mine = playing && !!(pressed & 128)
    state.use = playing && !!(tapped & 64)
    state.lift = playing ? Number(!!(pressed & 16)) - Number(!!(pressed & 32)) : 0
    state.sneak = playing && !!(pressed & 32)
    state.camera = playing && !!(tapped & 4096)
    state.jump = playing && !!(tapped & 16)
    state.toggle = !hunting && !document.body.classList.contains('survival') && state.jump && now - lastJump <= 300
    if (!playing || state.toggle) lastJump = -Infinity
    else if (state.jump) lastJump = now
    if (state.toggle) state.jump = false
    if (!playing || !(pressed & 1024)) rebuildAt = Infinity
    else if (tapped & 1024) rebuildAt = now + 1200
    state.reset = blast && now >= rebuildAt
    if (state.reset) rebuildAt = Infinity
    return state
  }

  function display (flying) {
    if (index < 0) return
    const menu = blast && (!palette.hidden || crafting.open || pause.open)
    if (lastFlying !== flying || lastFast !== state.fast || lastMenu !== menu) {
      lastMenu = menu
      guide.classList.toggle('walking', !flying)
      jump.textContent = menu ? 'Select' : flying ? 'Fly up' : 'Jump'
      vertical.textContent = menu ? 'Close' : flying ? 'Descend' : 'Sneak'
      mode.textContent = blast && !palette.hidden ? 'Close' : 'Inventory'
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
