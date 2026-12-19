import { updateNow } from './update.js'

export function keepAwake () {
  const ask = () => navigator.wakeLock?.request('screen').catch(() => {})
  ask()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ask()
  })
}

export function preventBrowserZoom () {
  const stop = (/** @type {Event} */ event) => event.preventDefault()
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, stop, { passive: false })
  }
  document.addEventListener('touchmove', event => {
    const touchEvent = /** @type {TouchEvent & { scale?: number }} */ (event)
    if (touchEvent.scale !== undefined && touchEvent.scale !== 1) event.preventDefault()
  }, { passive: false })
  let lastTouch = 0
  document.addEventListener('touchend', event => {
    const now = Date.now()
    const target = event.target
    const onControl = target instanceof Element && target.closest('button, a, summary')
    if (now - lastTouch < 350 && !onControl) event.preventDefault()
    lastTouch = now
  }, { passive: false })
  for (const type of ['contextmenu', 'dragstart', 'selectstart']) {
    document.addEventListener(type, event => {
      const target = event.target
      if (target instanceof Element && target.closest('a, button, summary, input, textarea')) return
      event.preventDefault()
    })
  }
}

export function watchUpdates () {
  const button = document.createElement('button')
  button.id = 'update'
  button.type = 'button'
  button.textContent = 'New version'
  button.hidden = true
  button.addEventListener('click', () => updateNow())
  document.body.appendChild(button)

  const sync = () => {
    button.hidden = !window.appUpdate?.waiting
  }
  window.appUpdate?.addEventListener('updatefound', sync)
  sync()
}

export function showVersion () {
  const version = document.querySelector('meta[name="version"]')?.getAttribute('content')
  const release = document.querySelector('meta[name="release"]')?.getAttribute('content') || 'dev'
  if (!version) return
  const stamp = document.createElement('p')
  stamp.id = 'version'
  stamp.textContent = `${release} · ${version}`
  document.body.appendChild(stamp)
}
