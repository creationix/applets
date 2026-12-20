// Shared by the Android assets and the hosted Craft pages.
;(() => {
  const tv = /CraftTV/.test(navigator.userAgent)
  if (!tv && !/CraftPhone/.test(navigator.userAgent)) return
  const pause = document.querySelector('#pause')
  const bench = document.querySelector('#workbench')
  const local = location.protocol === 'file:'
  const home = tv ? (local ? 'tv.html' : '/tv-menu') : (local ? 'index.html' : '/native-menu')
  window.tvBack = () => {
    const dialog = document.querySelector('dialog.pad-keys[open]') || document.querySelector('dialog[open]')
    if (dialog === pause && pause) pause.querySelector('#resume').click()
    else if (dialog === bench && bench) document.getElementById('craft').click()
    else if (dialog) dialog.close()
    else if (document.body.classList.contains('playground')) {
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))
    } else if (document.querySelector('#leave')?.getClientRects().length) document.getElementById('leave').click()
    else if (local && !pause) return false
    else location.href = home
    return true
  }
  if (!tv) return
  document.body.classList.add('tv')
  const style = document.createElement('style')
  style.textContent = '#install-bar,#fullscreen,#mouse-mode,#full{display:none!important} #pause a{display:block;padding:10px} .pad-keys{max-width:88vw} #players{font-size:1.6vw!important}'
  document.head.append(style)
  if (location.pathname.startsWith('/watch/')) {
    document.querySelector('main p').textContent = 'Follow the host in 3D. Right stick to orbit, R3 to recenter, Back to leave.'
    style.textContent += 'body{overflow-x:hidden} section header{position:fixed;inset:0 0 auto;z-index:1;background:linear-gradient(#061421bd,transparent)} section canvas,section img{height:100vh;vertical-align:top}'
  }
  if (location.pathname.startsWith('/app/')) {
    const menu = document.createElement('a')
    menu.href = home
    menu.textContent = 'TV menu'
    menu.style.color = '#afffce'
    document.querySelector('header').prepend(menu)
  }
  if (pause) {
    if (local) pause.querySelector('a').href = home
    else {
      const link = document.createElement('a')
      link.href = home
      link.textContent = 'TV main menu'
      link.style.color = '#afffce'
      pause.querySelector('a').before(link)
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
