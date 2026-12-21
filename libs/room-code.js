// A spectator room never grants permission to edit the world.
export function roomCode (value) {
  const code = value.replace(/[\s-]/g,'').toUpperCase()
  if (!/^[BCDFGHJKLMNPQRSTVWXZ23456789]{4,8}$/.test(code)) {
    throw Object.assign(new Error('Invalid room code'), { reason:'bad-code' })
  }
  return code
}

export function roomError (reason) {
  switch (reason) {
    case 'checkpoint': return 'Could not load this character. Reconnect and try again to keep your progress.'
    case 'bad-code': return 'Check the letters and numbers in the code.'
    case 'no-room': return 'No live room has that code. Ask the host for the current code.'
    case 'left': return 'The host has left. Ask them to start a new room.'
    case 'full': return 'The room service is at capacity. Try again later.'
    default: return 'Could not connect to the room service. Check your connection and retry.'
  }
}

export function showJoinError (error, code) {
  const watch = error?.reason === 'watch'
  const hosting = code === 'new'
  const panel = document.createElement('main')
  panel.id = 'join-error'
  panel.style.cssText = 'position:fixed;inset:0;z-index:300;overflow:auto;background:#101b22;color:#f1f7fa;font:17px/1.5 system-ui;padding:6vh 1rem'
  panel.innerHTML = `<style>
    #join-error section { max-width:28rem; margin:auto }
    #join-error a { color:#99edb8 }
    #join-error input, #join-error button { font:inherit; padding:.6em; border:0; border-radius:.5em }
    #join-error input { width:8em; text-transform:uppercase }
    #join-error button { background:#99edb8; color:#102a22; cursor:pointer }
    #join-error form { margin:1.4rem 0 }
  </style>
  <section>
    <a href="/app/">← Craft</a>
    <h1></h1>
    <p role="alert"></p>
    <a id="watch-room" hidden>Watch this game →</a>
    <form method="get">
      <input name="coop" placeholder="Game code" aria-label="Game code" required autocomplete="off" maxlength="16">
      <button>Join</button>
    </form>
    <a href="?coop=new">Host a new game</a>
  </section>`
  panel.querySelector('h1').textContent = watch ? 'This code is for watching' : hosting ? 'Could not host' : 'Could not join'
  panel.querySelector('p').textContent = watch
    ? 'To play together, ask the host for the Playground game code.'
    : roomError(error?.reason)
  if (watch) {
    const link = panel.querySelector('#watch-room')
    link.href = '/watch/#'+roomCode(code)
    link.hidden = false
  }
  const form = panel.querySelector('form')
  if (hosting) form.remove()
  else if (!watch) form.elements.coop.value = code
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.key!=='Escape' || document.querySelector('dialog[open]')) return
    e.preventDefault()
    if (!e.repeat) panel.querySelector('a').click()
  })
  document.body.append(panel)
  if (document.body.classList.contains('tv')) {
    panel.querySelector('a').focus()
    import('../fly/menu-pad.js')
  }
}
