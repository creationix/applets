// Controller navigation for pages without a running game loop.
;(() => {
  const style = document.createElement('style')
  style.textContent = 'body.pad-nav :focus{outline:4px solid #ffda69!important;outline-offset:2px}.pad-keys{background:#172737;color:white;padding:18px}.pad-keys section{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}.pad-keys button{padding:10px 4px}.pad-keys output{display:block;min-height:2em}'
  document.head.append(style)
  document.addEventListener('pointerdown', () => document.body.classList.remove('pad-nav'))
  function keyboard (input) {
    const dialog = document.createElement('dialog')
    dialog.className = 'pad-keys'
    dialog.innerHTML = '<output></output><section></section>'
    const value = dialog.querySelector('output')
    value.textContent = input.value
    const login = input.id === 'device-code'
    if (login) dialog.classList.add('code-keys')
    const keys = login ? [...'0123456789ABCDEF','⌫','Done'] : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Space','-','⌫','Done']
    for (const key of keys) {
      const button = document.createElement('button')
      button.textContent = key
      button.onclick = () => {
        if (key === 'Done') {
          input.value = value.textContent
          input.dispatchEvent(new Event('input',{bubbles:true}))
          dialog.close()
        } else if (key === '⌫') value.textContent = value.textContent.slice(0,-1)
        else if (value.textContent.length < (login ? 12 : input.maxLength)) value.textContent += key === 'Space' ? ' ' : key
      }
      dialog.querySelector('section').append(button)
    }
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  }
  function navigate (step, confirm, back) {
    if (window.guideInput) return window.guideInput(step,confirm,back)
    const dialog = document.querySelector('dialog.pad-keys[open]') || document.querySelector('dialog[open]')
    const root = dialog || document.querySelector('#join-error') || document
    const list = [...root.querySelectorAll('a[href],button,input,select')].filter(el =>
      !el.disabled && !el.closest('[inert]') && el.getClientRects().length)
    if (!list.length) return
    document.body.classList.add('pad-nav')
    let el = document.activeElement
    if (!list.includes(el)) el = list.find(item => item.matches('.start .primary,.play')) || list[0]
    if (back) {
      if (window.tvBack) return window.tvBack()
      if (dialog) dialog.close()
      else if (location.pathname.startsWith('/watch/')) {
        const leave = document.getElementById('leave')
        if (list.includes(leave)) leave.click()
        else location.href = '/app/'
      }
      return
    }
    if (el.tagName === 'SELECT' && (confirm || Math.abs(step) === 1)) {
      const n = el.options.length
      el.selectedIndex = (el.selectedIndex + (step || 1) + n) % n
      el.dispatchEvent(new Event('change',{bubbles:true}))
    } else if (step) {
      const delta = dialog?.classList.contains('code-keys') && Math.abs(step) === 8 ? step/2
        : dialog?.classList.contains('pad-keys') ? step : Math.sign(step)
      el = list[(list.indexOf(el) + delta + list.length) % list.length]
    } else if (confirm) {
      if (el.tagName === 'INPUT' && el.type === 'text') return keyboard(el)
      el.click()
      return
    }
    el.focus()
    el.scrollIntoView({block:'nearest'})
  }
  const viewer = location.pathname.startsWith('/watch/') && document.querySelector('canvas')
  let held = 0, previous = 0, repeat = 0, connected = false
  function poll (now) {
    if (location.pathname.startsWith('/xr/')) return
    let pad
    try { pad = navigator.getGamepads?.().find(p => p?.connected && p.mapping !== 'xr-standard') }
    catch { return }
    requestAnimationFrame(poll)
    if (!pad) {
      if (connected && viewer) viewer.orbitX = viewer.orbitY = 0
      connected = false
      previous = held = 0
      return
    }
    const down = i => !!pad.buttons[i]?.pressed
    if (viewer && !viewer.closest('section').hidden) {
      viewer.orbitX = pad.axes[2]
      viewer.orbitY = pad.axes[3]
      if (down(11)) viewer.ondblclick?.()
    }
    const [x,y] = pad.axes
    const direction = down(12) || y < -.6 ? -8 : down(13) || y > .6 ? 8 :
      down(14) || x < -.6 ? -1 : down(15) || x > .6 ? 1 : 0
    const buttons = Number(down(0)) + 2*Number(down(1)) + (viewer ? 4*Number(down(4))+8*Number(down(5)) : 0)
    const tapped = buttons & ~held
    if (tapped & 12) document.getElementById(tapped & 4 ? 'prev' : 'next').click()
    const step = previous !== direction || now >= repeat ? direction : 0
    if (step) repeat = now + (previous === direction ? 150 : 400)
    if (step || (tapped & 3) || !connected) navigate(step, tapped & 1, tapped & 2)
    previous = direction
    held = buttons
    connected = true
  }
  requestAnimationFrame(poll)
})()
