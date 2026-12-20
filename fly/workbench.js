import { recipes } from '../libs/gear.js'

export function workbench (scene, release, capture) {
  const gear = scene.blast.gear
  const dialog = document.getElementById('workbench')
  const open = document.getElementById('craft')
  const stock = dialog.querySelector('output')
  const list = dialog.querySelector('section')
  const feedback = dialog.querySelector('p')
  const buttons = recipes.map((recipe, i) => {
    const row = document.createElement('button')
    row.type = 'button'
    row.innerHTML = '<i aria-hidden="true"></i><span><strong></strong><small></small><b></b></span><em></em>'
    row.querySelector('i').textContent = recipe.icon
    row.querySelector('strong').textContent = recipe.name
    row.querySelector('small').textContent = recipe.effect
    row.onclick = () => {
      gear.cursor = i
      scene.unlockAudio()
      const made = gear.craft(i, scene.blast.now)
      feedback.textContent = made ? gear.message : gear.equipped.has(recipe.id)
        ? recipe.name + ' is already equipped.' : 'Mine logs, planks or stone. Collect gems from enemies.'
      paint()
    }
    list.appendChild(row)
    return row
  })

  function paint () {
    const { wood, stone, gems } = gear.stats
    stock.textContent = 'Wood ' + wood + '   ·   Stone ' + stone + '   ·   Gems ' + gems
    buttons.forEach((row, i) => {
      const recipe = recipes[i]
      const status = gear.status(recipe)
      row.dataset.status = status
      row.querySelector('em').textContent = status
      row.querySelector('b').textContent = status === 'Equipped' ? '' :
        Object.entries(recipe.cost).map(([key,n]) => n + ' ' + (n === 1 && key === 'gems' ? 'gem' : key)).join(' + ')
    })
  }
  function toggle () {
    if (dialog.open) {
      dialog.close()
      capture()
    } else if (!gear.stats.respawn) {
      release()
      paint()
      feedback.textContent = 'Mine wood and stone. Defeat enemies for gems.'
      dialog.showModal()
      buttons[gear.cursor].focus()
    }
  }
  open.onclick = toggle
  dialog.querySelector('header button').onclick = toggle
  dialog.oncancel = e => { e.preventDefault(); toggle() }
  function handle (pad) {
    if (pad.craft) {
      toggle()
      return true
    }
    if (!dialog.open) return false
    if (pad.cancel) toggle()
    else if (pad.navigate) {
      gear.cursor = (gear.cursor + Math.sign(pad.navigate) + recipes.length) % recipes.length
      buttons[gear.cursor].focus()
    } else if (pad.confirm) buttons[gear.cursor].click()
    return true
  }
  return { dialog, toggle, handle }
}
