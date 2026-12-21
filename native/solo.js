import { guestPlayers, guestPlayer, choosePlayer } from '../libs/profile.js'

// Both offline menus use the same guest selection as the bundled game.
const players = guestPlayers()
let selected = guestPlayer().slot
const button = document.getElementById('solo-player')
function show () {
  button.textContent = 'Solo player · '+players[selected-1].name+'  ›'
}
button.onclick = () => {
  selected = selected%players.length+1
  choosePlayer(null,selected)
  show()
}
show()
