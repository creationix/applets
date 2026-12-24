// Shared by the Android assets and the hosted Craft pages.
;(() => {
  const tv = /CraftTV/.test(navigator.userAgent)
  if (!tv && !/CraftPhone/.test(navigator.userAgent)) return
  const pause = document.querySelector('#pause')
  const bench = document.querySelector('#workbench')
  const local = location.protocol === 'file:'
  const lobby = tv && location.pathname==='/app/'
  const home = tv ? (local ? 'https://craft.revision.site/app/' : '/app/') : (local ? 'index.html' : '/native-menu')
  window.tvBack = () => {
    const dialog = document.querySelector('dialog.pad-keys[open]') || document.querySelector('dialog[open]')
    if (dialog === pause && pause) pause.querySelector('#resume').click()
    else if (dialog === bench && bench) document.getElementById('craft').click()
    else if (dialog) dialog.close()
    else if (document.body.classList.contains('playground')) {
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))
    } else if (document.querySelector('#leave')?.getClientRects().length) document.getElementById('leave').click()
    else if (lobby || (local && !pause && !tv)) return false
    else location.href = home
    return true
  }
  if (!tv) return
  document.body.classList.add('tv')
  // A remote can't scroll a long page, so a TV shows where to read it.
  for (const link of document.querySelectorAll('a[href="/privacy"]')) link.replaceWith('Privacy: craft.revision.site/privacy')
  for (const link of document.querySelectorAll('a[href^="https://testers"]')) link.replaceWith('Join at testers.revision.site')
  const style = document.createElement('style')
  style.textContent = '#install-bar,#fullscreen,#mouse-mode,#full{display:none!important} #pause a{display:block;padding:10px} .pad-keys{max-width:88vw} #players{font-size:1.6vw!important}'
  document.head.append(style)
  if (location.pathname.startsWith('/watch/')) {
    document.querySelector('main form').hidden = true
    document.querySelector('main h2').hidden = true
    document.querySelector('main p').textContent = 'LB/RB to switch players. Right stick to orbit, R3 to recenter, Back to leave.'
    style.textContent += 'body{overflow-x:hidden} section header{position:fixed;inset:0 0 auto;z-index:1;background:linear-gradient(#061421bd,transparent)} section canvas{height:100vh}'
  }
  if (lobby) {
    document.querySelector('#tv-offline').hidden = false
    const code = document.querySelector('#multiplayer input')
    code.inputMode = 'none'
    code.maxLength = 8
  }
  if (pause) {
    if (local) {
      const leave = pause.querySelector('a')
      leave.href = home
      leave.textContent = '← Game lobby'
    }
    const guide = document.querySelector('#gamepad')
    pause.append(guide)
    style.textContent += `
      #camera,#craft,#pack,#tools small,#tools>button[data-key]::before { display:none!important }
      .playground #tools { display:flex; bottom:2vh; gap:.35vw; padding:.4vw; border-width:1px; border-radius:1vw }
      #tools>button { min-width:0; width:5.35vw; height:5.35vw; padding:.2vw; font-size:0; border-radius:.65vw; align-content:center }
      #tools>button svg,#tools>button .tile { width:3.5vw; height:3.5vw }
      #tools .empty-slot { font-size:2.3vw; line-height:3.4vw }
      #tools>button[data-count]::after { font-size:1.2vw; padding:0 .24vw }
      #tools>button[aria-pressed=true] { box-shadow:0 0 0 1px #ffdc65 }
      #pause { width:min(76vw,720px); max-height:94vh; padding:14px }
      #pause:not(.confirming) p { display:none }
      #pause button { margin-top:6px; padding:8px }
      #pause #gamepad { position:static; transform:none; max-width:100%; padding:10px; gap:8px 13px; margin:14px auto 0; font-size:14px }
      #pause:not(.confirming) #gamepad { display:flex; justify-content:center; flex-wrap:wrap }
      #pause.confirming #gamepad { display:none }
    `
  }
  const pad={index:0,id:'Android TV',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
  // Keep taps that start and end between rendered frames.
  const pending = pad.buttons.map(() => [])
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
    pending.forEach((queue,i)=>{
      if (queue.length) {
        const down=queue.shift()
        pad.buttons[i]={pressed:down,value:Number(down)}
      }
    })
    return [pad]
  }})
  window.tvButton=(i,down)=>{
    const queue=pending[i]
    const last=queue.length ? queue[queue.length-1] : pad.buttons[i].pressed
    if (down!==last) {
      if (queue.length>=8) queue.splice(0,2)
      queue.push(down)
    }
  }
  window.tvAxes=axes=>{
    pad.axes=axes.slice(0,4)
    for(const i of [6,7]) if(axes[i-2]>=0) pad.buttons[i]={value:axes[i-2],pressed:axes[i-2]>.5}
  }
  window.tvClear=()=>{
    pad.axes.fill(0)
    for (const queue of pending) queue.length=0
    for(const b of pad.buttons){ b.value=0; b.pressed=false }
  }
})()
