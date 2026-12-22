import { pages } from '../libs/quest-book.js'
import { workshop } from './workshop.js'
import { handTools } from '../libs/gear.js'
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
  const craft=gear.workshop=workshop(gear,items,available,select)
  let direction=0,repeat=0
  const chat=gear.town?.chat
  if (chat) chat.changed=()=>{
    gear.open=!!chat.current
    gear.reading=false
    gear.line=gear.earlier=0
  }
  return function tools (frame, space, movement, now) {
    let left, right, source,axes
    for (const input of frame.session.inputSources) {
      if (input.gamepad?.mapping !== 'xr-standard') continue
      if (input.handedness === 'left') {
        left=input.gamepad.buttons
        axes=input.gamepad.axes
      }
      if (input.handedness === 'right') {
        source = input
        right = input.gamepad.buttons
      }
    }
    const cycle = left?.[0]?.pressed ? 1 : left?.[1]?.pressed ? -1 : 0
    let step = cycle !== cycling ? cycle : 0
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
    const x=axes?.[2]||0,y=axes?.[3]||0
    const axis=Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*(craft.browsing?3:1)
    const stick=gear.open && Math.max(Math.abs(x),Math.abs(y))>.65?axis:0
    if (stick && (stick!==direction || now>=repeat)) {
      step=stick
      repeat=now+(stick===direction?180:430)
    }
    direction=stick
    if (chat?.current) {
      blocked=mine
      resetStart=undefined
      const {answers,history}=chat.current
      if (toggle) chat.close()
      else if (copy) gear.earlier=gear.earlier?0:history.length
      else if (gear.earlier) {
        if (confirm) gear.earlier=0
        else gear.earlier=Math.max(1,Math.min(history.length,gear.earlier+step))
      } else if (confirm) chat.choose(gear.line)
      else gear.line=(gear.line+answers.length+step)%answers.length
      return null
    }
    if (toggle) {
      gear.open = !gear.open
      gear.reading=false
      craft.reset()
    }
    if (toggle || gear.open) {
      resetStart = undefined
      blocked = mine
      if (!toggle && craft.browsing) craft.browse(step,place,confirm,copy)
      else if (!toggle && copy && gear.quest) {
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
        }
      } else if (!toggle && place) craft.openPack()
      else if (!toggle) craft.craft(step,confirm,now)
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
      use:place, plant: place && slot === 0, ignite: place && slot === 1,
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
