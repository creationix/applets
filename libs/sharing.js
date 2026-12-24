// Whether this copy of Craft may send Tim a summary of each session. The
// person's choice always wins. With none made it's on for the website and off
// in an app. A copy installed by hand asks once. Hosted pages use Revision's own switch. This copy is
// for the offline package and keeps the choice under the same key.
const key = 'revision:sharing'
const agent = globalThis.navigator?.userAgent || ''
// The native wrappers name themselves in the user agent and add CraftTest
// when installed by hand. A wrapper that doesn't say is a store build.
if (/\bCraft(Pad|Mac|Phone|TV)\b/.test(agent) && globalThis.revisionChannel===undefined) {
  globalThis.revisionChannel = /\bCraftTest\b/.test(agent) ? 'test' : 'store'
}
export const hosted = () => /^https?:$/.test(globalThis.location?.protocol)
let said
const local = {
  get channel () {
    const declared = globalThis.revisionChannel
    return declared===undefined && hosted() ? 'web' : declared==='test' ? 'test' : 'store'
  },
  get choice () {
    try {
      const kept = localStorage.getItem(key)
      return said!==undefined ? said : kept===null ? null : kept==='on'
    } catch {
      return said ?? false
    }
  },
  get on () { return this.choice ?? this.channel==='web' },
  set (on) {
    try {
      localStorage.setItem(key,on ? 'on' : 'off')
      said = undefined
    } catch {
      said = !!on
    }
  }
}
let platform
const switches = []
if (hosted()) import('/_revision/sharing.js').then(module => { platform = module.sharing }, () => {})
export const sharing = {
  get channel () { return (platform || local).channel },
  get choice () { return (platform || local).choice },
  get on () { return (platform || local).on },
  set (on) {
    (platform || local).set(on)
    for (const show of switches) show()
  }
}

const words = 'Sends quest progress, fights, deaths, how fast the game ran, errors and the game’s version, with no name or account.'
export const explain = () => (sharing.channel==='web' ? 'Craft tells Tim, who makes it, how each game went. ' :
  'Share how your games go with Tim, who makes Craft. ')+words
// A switch for the pause menu, the lobby and the offline menu.
export function sharingSwitch (button) {
  const show = () => {
    button.textContent = 'Share play data · '+(sharing.on ? 'On' : 'Off')
    button.setAttribute('aria-pressed',String(sharing.on))
  }
  switches.push(show)
  button.onclick = () => sharing.set(!sharing.on)
  show()
  // Revision's switch loads a moment after the page.
  setTimeout(show,1500)
}
// A copy installed by hand asks once, in place on the menu. Leaving it
// unanswered shares nothing.
export function askToShare (before) {
  if (sharing.channel!=='test' || sharing.choice!==null) return
  const card = document.createElement('section')
  card.id = 'share-ask'
  card.className = 'card'
  card.innerHTML = '<p></p><button type="button">Share</button> <button type="button">No thanks</button>'
  card.querySelector('p').textContent = explain()
  card.querySelectorAll('button').forEach((button,i) => {
    button.onclick = () => {
      sharing.set(i===0)
      card.remove()
    }
  })
  before.before(card)
}
