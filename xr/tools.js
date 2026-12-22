import { pages } from '../libs/quest-book.js'
import { choices, handTools } from '../libs/gear.js'
import { materials } from '../libs/materials.js'

export function makeTools (gear, selected) {
  // TNT and fire precede the shared building palette.
  const items = ['TNT', 'Fire', ...materials.map(m => m.name), 'Bucket', ...handTools.map(r => r.name)]
  const toolAt = i => handTools[i - materials.length - 3]?.id
  const available = i => !!gear.durability[toolAt(i)] || !gear.survival || items[i]==='Fire' || gear.count(items[i])>0
  let filled = false
  let slot = Math.max(0,items.indexOf(selected)), cycling = 0, menuHeld = false, useHeld = false, mineHeld = false
  let pickHeld = false, blocked = false, resetStart
  if (!available(slot)) slot = 1
  select(slot)
  function select (index) {
    slot = (index + items.length) % items.length
    filled = false
    gear.selected = items[slot]
    gear.hold(toolAt(slot))
  }
  function pick (index) {
    const i = index==='tnt' ? 0 : index+2
    if (available(i)) select(i)
  }
  gear.talk=()=>{
    gear.open=gear.reading=true
    gear.page=5
    gear.line=0
    gear.result=''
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
    if (toggle) { gear.open = !gear.open; gear.reading=false }
    if (toggle || gear.open) {
      resetStart = undefined
      blocked = mine
      if (!toggle && copy && gear.quest) {
        gear.reading=!gear.reading
        gear.page=gear.line=0
        gear.result=''
      } else if (!toggle && gear.reading) {
        if (!place && !step && !confirm) return null
        if (place) { gear.page=(gear.page+1)%pages.length; gear.line=0 }
        if (place || step) gear.result=''
        const rows=gear.quest.rows(gear.page)
        gear.line=(gear.line+rows.length+step)%rows.length
        if (confirm) {
          gear.result=rows[gear.line][4]?.() || rows[gear.line][2]
          if (gear.page===0 && gear.result==='Talk') gear.talk()
          if (gear.page===5) gear.line=0
        }
      } else if (!toggle) {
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
    if (!available(slot)) select(1)
    gear.hold(toolAt(slot))
    if (step) {
      let i = slot
      do { i = (i+step+items.length)%items.length } while (!available(i))
      select(i)
    }
    const hand = source && frame.getPose(source.targetRaySpace, space)
    if (!hand) return null
    const m = hand.transform.matrix
    return {
      origin: movement.point([], m), direction: movement.ray(m),
      mine: mine && !blocked && !use, pick: copy ? pick : undefined,
      plant: place && slot === 0, ignite: place && slot === 1,
      material: slot>=2 && slot<materials.length+2 ? slot-2 : undefined,
      sneak:movement.sneak, hook:place && gear.held==='pick',
      bucket: gear.selected==='Bucket', filled, build: place && slot >= 2 && !gear.held,
      swap (name) {
        select(items.indexOf(name))
        filled = name!=='Bucket'
      }
    }
  }
}
