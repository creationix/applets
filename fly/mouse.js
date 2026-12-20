// Initial click captures. An explicit release keeps the cursor free until M
// or the button requests capture again. Menus only suspend that choice.
export function mouseLook (canvas, { change, lost, clear, blocked } = {}) {
  const button = document.getElementById('mouse-mode')
  const locked = () => document.pointerLockElement === canvas
  let desktop = matchMedia('(any-pointer:fine)').matches
  let free = !canvas.requestPointerLock
  let pending = false, active = false, suspended = false, restore = false
  function display () {
    button.hidden = !desktop || suspended
    button.setAttribute('aria-pressed',String(locked()))
    button.textContent = !canvas.requestPointerLock ? 'Free cursor · Drag to look'
      : pending ? 'Capturing mouse…' : locked() ? 'Mouse captured · M to release'
      : free ? 'Free cursor · M to capture' : 'Capture mouse · M'
    button.title = locked() ? 'Press M to use the cursor' : 'Click or press M to capture the mouse'
    change?.()
  }
  function failed () {
    if (locked() || !pending) return
    pending = false
    free = true
    display()
  }
  function capture () {
    if (locked() || pending || !canvas.requestPointerLock || blocked?.()) return
    clear?.()
    pending = true
    free = false
    display()
    try { canvas.requestPointerLock()?.catch(failed) } catch { failed() }
  }
  function toggle () {
    if (blocked?.() || pending) return
    desktop = true
    clear?.()
    if (locked()) {
      free = true
      document.exitPointerLock()
    } else capture()
  }
  function suspend () {
    clear?.()
    if (!suspended) restore = locked() || pending
    suspended = true
    if (locked()) document.exitPointerLock()
    display()
  }
  function resume (allow = true) {
    suspended = false
    if (restore && allow && desktop) capture()
    restore = false
    display()
  }
  document.addEventListener('pointerlockerror', failed)
  document.addEventListener('pointerlockchange', () => {
    pending = false
    const previous = active
    active = locked()
    if (active && suspended) document.exitPointerLock()
    if (!active && previous) {
      clear?.()
      if (!suspended && !free && lost) {
        lost()
        restore = true
      }
    }
    display()
  })
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || blocked?.()) return
    e.preventDefault()
    toggle()
  })
  button.onclick = () => { button.blur(); toggle() }
  window.addEventListener('pointerdown',e=>{
    if (e.pointerType && desktop !== (e.pointerType==='mouse')) {
      desktop = e.pointerType==='mouse'
      display()
    }
  },true)
  button.hidden = !desktop
  return { locked, capture, suspend, resume, display, get free () { return free } }
}
