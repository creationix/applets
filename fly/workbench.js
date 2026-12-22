import { choices, hint, ingredients } from '../libs/gear.js'
import { journal } from './journal.js'
import { toolArt } from './tool-art.js'

export function workbench (scene, release, capture, slot, equip) {
  const gear = scene.blast.gear
  const dialog = document.getElementById('workbench')
  const stock = dialog.querySelector('output')
  const list = dialog.querySelector('section')
  const feedback = dialog.querySelector('p')
  const mode = choices.findIndex(r=>r.id==='mode')
  const buttons = choices.map((recipe,i) => {
    const row = document.createElement('button')
    row.type = 'button'
    if (i===mode) stock.after(row)
    else {
      list.append(row)
      row.innerHTML = '<i aria-hidden="true"></i><strong></strong><em></em><small></small><b></b>'
      row.querySelector('i').innerHTML = toolArt(recipe.id)
      row.querySelector('strong').textContent = recipe.name
      row.querySelector('small').textContent = recipe.effect
    }
    row.onfocus = () => {
      gear.cursor = i
      feedback.textContent = i===mode ? (scene.coop ? 'Changing mode only affects you.' : 'Switch between collecting materials and unlimited building.') : gear.status(recipe)==='Need more' ? hint(recipe,gear) : recipe.effect
    }
    row.onclick = () => {
      gear.cursor = i
      scene.unlockAudio()
      const status = gear.status(recipe)
      if (status==='Need more') {
        feedback.textContent = hint(recipe,gear)+' · '+recipe.effect
      } else if (status==='Not needed') {
        feedback.textContent = 'Creative tools and blocks are unlimited.'
      } else if (status==='Unlimited' || (recipe.uses && gear.durability[recipe.id])) {
        equip(recipe)
        toggle()
      } else if (status==='Equipped') {
        feedback.textContent = recipe.name+' is active · '+recipe.effect
      } else if (gear.craft(i,scene.blast.now)) {
        paint()
        if (recipe.uses) feedback.textContent = recipe.name+' crafted. Select it again to equip in slot '+slot()+'.'
        else if (i===mode && !gear.survival) feedback.textContent = 'Creative · Unlimited blocks. Double-tap Jump to fly.'
        else feedback.textContent = gear.message
      }
    }
    return row
  })

  function paint () {
    const { wood, stone, gems, fiber, cord, handle, coil, copper, crystal, sand } = gear.stats
    stock.textContent = gear.survival ? 'Wood '+wood+' · Fiber '+fiber+' · Stone '+stone+' · Sand '+sand+' · Gems '+gems+
      '\nCopper '+copper+' · Crystal '+crystal+' · Cord '+cord+' · Handles '+handle+' · Coils '+coil : 'Unlimited tools · Stone '+stone+' · Gems '+gems
    buttons.forEach((row,i) => {
      const recipe = choices[i]
      const status = gear.status(recipe)
      if (i===mode) {
        row.dataset.mode = status
        row.textContent = status + (gear.survival ? ' → Creative' : ' → Survival')
        return
      }
      row.dataset.status = status
      const cost = ingredients(gear.cost(recipe))
      const missing = ingredients(gear.cost(recipe),gear.stats)
      const canEquip = status==='Unlimited' || (recipe.uses && gear.durability[recipe.id])
      row.querySelector('em').textContent = status==='Need more' ? 'Need '+missing : canEquip ? 'Equip · Slot '+slot() : status
      row.querySelector('b').textContent = canEquip ? (status==='Unlimited' ? status : status+' uses left') :
        status==='Equipped' ? 'Always active' : status==='Not needed' ? 'Survival only' : 'Cost · '+cost
    })
  }
  const quests=dialog.querySelector('#quests')
  const book=journal(dialog,gear,()=>{
    dialog.classList.remove('reading')
    paint()
    buttons[gear.cursor].focus()
  })
  function read () {
    if (!dialog.open) toggle()
    if (dialog.open) book.show()
  }
  quests.onclick=read
  gear.talk=()=>{
    if (!dialog.open) toggle()
    if (dialog.open) book.show(5)
  }
  function toggle () {
    if (dialog.open) {
      dialog.classList.remove('reading')
      dialog.close()
      capture()
    } else if (!gear.stats.respawn) {
      release()
      paint()
      dialog.showModal()
      buttons[gear.cursor].focus()
    }
  }
  document.getElementById('craft').onclick = toggle
  dialog.querySelector('header button:last-child').onclick = toggle
  dialog.oncancel = e => { e.preventDefault(); toggle() }

  // The mode switch sits above the recipe grid. Follow its actual column count.
  function navigate (step) {
    if (book.open) return book.navigate(step)
    if (document.activeElement===quests) return buttons[step<0 ? mode : 0].focus()
    if (gear.cursor===mode && step<0) return quests.focus()
    const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length
    const i = gear.cursor
    const next = Math.abs(step)===1 ? (i+step+buttons.length)%buttons.length :
      i===mode ? (step>0 ? 0 : mode-1) : i+Math.sign(step)*columns
    buttons[next<0 || next>=mode ? mode : next].focus()
  }
  dialog.onkeydown = e => {
    const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.key]
    if (step) {
      e.preventDefault()
      navigate(step)
    }
  }
  function handle (pad) {
    if (pad.craft) {
      toggle()
      return true
    }
    if (!dialog.open) return false
    if (pad.cancel) toggle()
    else if (pad.navigate) navigate(pad.navigate)
    else if (pad.confirm) (dialog.contains(document.activeElement) && document.activeElement.tagName==="BUTTON" ? document.activeElement : buttons[gear.cursor]).click()
    return true
  }
  return { dialog, toggle, handle, read }
}
