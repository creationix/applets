import { choices } from '../libs/gear.js'
import { materials } from '../libs/materials.js'

export function makeTools (gear, selected) {
  // TNT and fire precede the shared building palette.
  const items = ['TNT', 'Fire', ...materials.map(m => m.name)]
  let slot = Math.max(0,items.indexOf(selected)), cycling = 0, menuHeld = false, useHeld = false, mineHeld = false
  let pickHeld = false, blocked = false, resetStart
  gear.selected = items[slot]
  function select (index) {
    slot = (index + items.length) % items.length
    gear.selected = items[slot]
  }
  function pick (index) {
    select(index === 'tnt' ? 0 : index + 2)
  }
  return function tools (frame, space, movement, now) {
    let left, right, source
    for (const input of frame.session.inputSources) {
      if (input.gamepad?.mapping !== 'xr-standard') continue
      if (input.handedness === 'left') left = input.gamepad.buttons
      if (input.handedness === 'right') {
        source = input
        right = input.gamepad.buttons
      }
    }
    const cycle = left?.[0]?.pressed ? 1 : left?.[1]?.pressed ? -1 : 0
    const step = cycle !== cycling ? cycle : 0
    cycling = cycle
    const menu = !!left?.[5]?.pressed
    const toggle = menu && !menuHeld && !gear.stats.respawn
    menuHeld = menu
    const mine = !!right?.[0]?.pressed
    const confirm = mine && !mineHeld
    mineHeld = mine
    const use = !!right?.[1]?.pressed
    const place = use && !useHeld
    useHeld = use
    const picking = !!left?.[4]?.pressed
    const copy = picking && !pickHeld
    pickHeld = picking
    if (toggle) gear.open = !gear.open
    if (toggle || gear.open) {
      resetStart = undefined
      blocked = mine
      if (!toggle) {
        gear.cursor = (gear.cursor + step + choices.length) % choices.length
        if (confirm) gear.craft(gear.cursor, now)
      }
      return null
    }
    if (!mine) blocked = false
    if (right?.[3]?.pressed) {
      resetStart ??= now
      if (now - resetStart >= 1200) {
        resetStart = Infinity
        return { reset: true }
      }
    } else resetStart = undefined
    if (step) select(slot + step)
    const hand = source && frame.getPose(source.targetRaySpace, space)
    if (!hand) return null
    const m = hand.transform.matrix
    return {
      origin: movement.point([], m), direction: movement.ray(m),
      mine: mine && !blocked && !use, pick: copy ? pick : undefined,
      plant: place && slot === 0, ignite: place && slot === 1,
      material: slot >= 2 ? slot - 2 : undefined, build: place && slot >= 2
    }
  }
}
