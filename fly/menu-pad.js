// Controller navigation for pages without a running game loop.
;(() => {
  const style = document.createElement('style')
  style.textContent = 'body.pad-nav :focus{outline:4px solid #ffda69!important;outline-offset:2px}.pad-keys{background:#172737;color:white;padding:18px}.pad-keys section{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}.pad-keys button{padding:10px 4px}.pad-keys output{display:block;min-height:2em}'
  document.head.append(style)
  document.addEventListener('pointerdown', () => document.body.classList.remove('pad-nav'))
  const X = 1<<2, Y = 1<<3, LB = 1<<4, RB = 1<<5, START = 1<<9
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.key!=='Escape') return
    const dialog = document.activeElement?.closest('dialog[open]') || document.querySelector('dialog[open]')
    const watching = location.pathname.startsWith('/watch/') && !document.fullscreenElement
    if (!dialog && !watching) return
    e.preventDefault()
    if (e.repeat) return
    const rename = dialog?.querySelector('form.rename:focus-within') || dialog?.querySelector('form.rename')
    if (rename) rename.querySelector('button[type=button]').click()
    else if (dialog) dialog.close()
    else navigate(0,false,true)
  })
  function keyboard (input) {
    const dialog = document.createElement('dialog')
    dialog.className = 'pad-keys'
    dialog.innerHTML = '<output></output><section></section>'
    const value = dialog.querySelector('output')
    value.textContent = input.value
    const room = input.name==='coop' && document.body.classList.contains('tv')
    const login = input.id === 'device-code'
    if (login) dialog.classList.add('code-keys')
    if (room) dialog.querySelector('section').style.gridTemplateColumns = 'repeat(6,1fr)'
    dialog.columns = room ? 6 : login ? 4 : 8
    const keys = room ? [...'BCDFGHJKLMNPQRSTVWXZ23456789','⌫','Done'] : login ? [...'0123456789ABCDEF','⌫','Done'] : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Space','-','⌫','Done']
    function type (key) {
      if (key === 'Done') {
        input.value = value.textContent
        input.dispatchEvent(new Event('input',{bubbles:true}))
        dialog.close()
      } else if (key === '⌫') value.textContent = value.textContent.slice(0,-1)
      else if (value.textContent.length < (login ? 12 : input.maxLength)) value.textContent += key === 'Space' ? ' ' : key
    }
    for (const key of keys) {
      const button = document.createElement('button')
      button.textContent = key
      button.onclick = () => type(key)
      dialog.querySelector('section').append(button)
    }
    if (input.id==='nickname' || room) {
      const help = document.createElement('small')
      help.textContent = room ? 'X Delete · Start Done · B Cancel' : 'X Delete · Y Space · Start Done · B Cancel'
      dialog.append(help)
      dialog.classList.add('name-keys')
      dialog.typeKey = key => { if (keys.includes(key)) type(key) }
    }
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  }
  function navigate (step, confirm, back, shortcuts) {
    if (window.guideInput) return window.guideInput(step,confirm,back)
    const dialog = document.querySelector('dialog.pad-keys[open]') || document.querySelector('dialog[open]')
    const root = dialog || document.querySelector('#join-error') || document
    document.body.classList.add('pad-nav')
    if (!back && shortcuts) {
      if (dialog?.id==='editor') {
        if (shortcuts & START) return dialog.querySelector('.primary').click()
        if (shortcuts & (LB|RB)) return dialog.onrotate(shortcuts & LB ? -1 : 1)
      } else if (dialog?.classList.contains('name-keys')) {
        if (shortcuts & START) return dialog.typeKey('Done')
        if (shortcuts & X) return dialog.typeKey('⌫')
        if (shortcuts & Y) return dialog.typeKey('Space')
      }
      if (!step && !confirm) return
    }
    const list = [...root.querySelectorAll('a[href],button,input,select')].filter(el =>
      !el.disabled && !el.closest('[inert]') && el.getClientRects().length)
    if (!list.length) return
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
      const delta = Math.sign(step) * (Math.abs(step)===8 ? dialog?.columns || 1 : 1)
      el = list[(list.indexOf(el) + delta + list.length) % list.length]
    } else if (confirm) {
      if (el.tagName === 'INPUT' && el.type === 'text') return keyboard(el)
      el.click()
      return
    }
    el.focus()
    el.scrollIntoView({block:'nearest'})
  }
  const editor = document.getElementById('editor')
  let lastFrame = 0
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
    if (editor) {
      const dt = Math.min(now-lastFrame, 80) / 1000
      lastFrame = now
      const stick = pad.axes[2] || 0
      if (editor.open && Math.abs(stick) > .2 && !document.querySelector('.pad-keys[open]')) {
        // Quarter turns per second, with fine control near center.
        const amount = (Math.abs(stick)-.2)/.8
        editor.onrotate(Math.sign(stick)*amount*amount*2*dt)
      }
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
    let buttons = 0
    for (const i of [0,1,2,3,4,5,9]) if (down(i)) buttons |= 1 << i
    const tapped = buttons & ~held
    if (viewer && tapped & (LB|RB)) document.getElementById(tapped & LB ? 'prev' : 'next').click()
    const step = previous !== direction || now >= repeat ? direction : 0
    if (step) repeat = now + (previous === direction ? 150 : 400)
    if (step || tapped || !connected) navigate(step, tapped & 1, tapped & 2, tapped & ~3)
    previous = direction
    held = buttons
    connected = true
  }
  requestAnimationFrame(poll)
})()
