const updates = window.appUpdate
navigator.serviceWorker?.register('/_revision/sw.js?skip=tests/', { scope: '/' }).catch(() => {})

/** Whether someone is in the middle of something a reload would interrupt. The app says. */
let busy = () => false
/** @param {() => boolean} check */
export function setBusy (check) { busy = check }

/** Reloads to the new version now, if there is one. For a "new version" control. Safe to call again: it's one reload. */
let reloading = false
export function updateNow () {
  if (!updates?.waiting || reloading) return
  reloading = true
  void updates.reload()
}

/** Reloads to the new version if there is one, and nobody's in the middle of anything. */
export function updateWhenIdle () {
  if (!busy()) updateNow()
}
updates?.addEventListener('updatefound', updateWhenIdle)
