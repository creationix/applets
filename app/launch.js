import { lastSeed } from '../libs/world-seed.js'
import { detectVR, requestVR } from './device.js'
import { setBusy, updateWhenIdle } from '../update.js'

const $ = selector => document.querySelector(selector)
function showWorld () {
  const seed = lastSeed()
  $('.start .primary').textContent = seed ? 'Continue · '+seed : 'Play now'
  $('#new-world').hidden = !seed
}
window.addEventListener('pageshow',showWorld)
window.addEventListener('storage',showWorld)
showWorld()
let immersive = false, entering = false
setBusy(() => entering || !!$('dialog[open]'))
document.addEventListener('close',updateWhenIdle,true)
function showOptions () {
  $('#multiplayer').hidden = !navigator.onLine
  $('#live').hidden = !navigator.onLine || $('#switch').hidden
}
const detection = detectVR(navigator,supported => {
  immersive = supported
  showOptions()
})
window.addEventListener('offline',showOptions)
window.addEventListener('online',() => { if (!entering && !$('dialog[open]')) location.reload() })

// Request in the original Play gesture. Navigating to another document
// first would require another button press to start an immersive session.
async function enter (event,search) {
  if (!immersive) return
  event.preventDefault()
  if (entering) return
  entering = true
  let session
  try {
    session = await requestVR()
    const { onSessionStarted } = await import('../xr/app.js')
    history.replaceState(null,'','/xr/'+search)
    await onSessionStarted(session)
  } catch {
    location.replace('/fly/'+search)
    session?.end().catch(()=>{})
  }
}
document.addEventListener('click',event => {
  const link = event.target.closest('a[href^="/fly/"]')
  if (link && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey)
    enter(event,link.search)
})
$('#multiplayer form').addEventListener('submit',event => {
  if (event.submitter?.hasAttribute('formaction')) return
  enter(event,'?'+new URLSearchParams(new FormData(event.target)))
})

// Don't let a fast Play tap bypass the device check on a cold load.
Promise.race([detection,new Promise(resolve => setTimeout(resolve,1200))]).then(() => {
  $('main').removeAttribute('inert')
  if (document.body.classList.contains('tv') && !$('dialog[open]')) {
    document.body.classList.add('pad-nav')
    $('.start .primary').focus()
  }
})

const install = $('#install')
install.hidden = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
let prompt
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault()
  prompt = event
})
window.addEventListener('appinstalled',() => { install.hidden = true })
install.onclick = () => {
  if (!prompt) return $('#instructions').showModal()
  prompt.prompt()
  prompt = null
}
const cache = $('#cache')
if (navigator.serviceWorker && window.appUpdate?.offlineReady) {
  cache.textContent = 'Preparing offline play…'
  window.appUpdate.offlineReady.then(() => {
    cache.textContent = 'Ready offline'
  }).catch(() => { cache.textContent = 'Reconnect to finish downloading' })
} else cache.textContent = 'Offline play unavailable'
