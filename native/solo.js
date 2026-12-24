import { guestPlayers, guestPlayer, choosePlayer } from '../libs/profile.js'
import { sharingSwitch, askToShare, explain } from '../libs/sharing.js'

// The TV's menu has no switch of its own. The pause menu always has one.
const share = document.getElementById('share-play')
if (share) {
  sharingSwitch(share)
  document.getElementById('share-words').textContent = explain()
  askToShare(document.querySelector('a[href="game.html"]'))
}

// Both offline menus use the same guest selection as the bundled game.
const players = guestPlayers()
let selected = guestPlayer().slot
const button = document.getElementById('solo-player')
if (button) {
  function show () {
    button.textContent = 'Solo player · '+players[selected-1].name+'  ›'
  }
  button.onclick = () => {
    selected = selected%players.length+1
    choosePlayer(null,selected)
    show()
  }
  show()
} else {
  const back = document.querySelector('nav a')
  for (const player of players) {
    const play = document.createElement('button')
    play.textContent = 'Play as '+player.name
    play.onclick = () => {
      choosePlayer(null,player.slot)
      location.href='game.html'
    }
    back.before(play)
    if (selected===player.slot) play.focus()
  }
}
