// Whether this copy of Craft may send Tim a summary of each session. The
// person's choice always wins. With none made it's on, except in a build
// from an app store. Hosted pages use Revision's own switch. This copy is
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
  get on () { return this.choice ?? this.channel!=='store' },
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
if (hosted()) import('/_revision/sharing.js').then(module => { platform = module.sharing }, () => {})
export const sharing = {
  get channel () { return (platform || local).channel },
  get on () { return (platform || local).on },
  set (on) { (platform || local).set(on) }
}

export const words = 'Sends quest progress, fights, deaths, how fast the game ran, errors and the game’s version, with no name or account.'
// A switch for the pause menu, the lobby and the offline menu.
export function sharingSwitch (button) {
  const show = () => {
    button.textContent = 'Share play data · '+(sharing.on ? 'On' : 'Off')
    button.setAttribute('aria-pressed',String(sharing.on))
  }
  button.title = 'Share how your games go with Tim, who makes Craft. '+words
  button.onclick = () => {
    sharing.set(!sharing.on)
    show()
  }
  show()
  // Revision's switch loads a moment after the page.
  setTimeout(show,1500)
}
