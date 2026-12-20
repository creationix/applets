window.craftOptions = location.search.slice(1) || 'blast'
const tv = /CraftTV/.test(navigator.userAgent)
if (tv) window.craftOptions += '&view=5&shadows=off'
const style = document.createElement('style')
style.textContent = '#share,#fullscreen,#mouse-mode{display:none!important}#pause a{display:block;padding:12px}#pause :focus{outline:3px solid gold}'
document.head.append(style)
const pause = document.querySelector('#pause')
const bench = document.querySelector('#workbench')
function back () {
  if (!document.body.classList.contains('playground')) {
    location.href='index.html'
  } else if (pause.open) document.querySelector('#resume').click()
  else window.dispatchEvent(new KeyboardEvent('keydown',{code:bench.open?'KeyC':'Escape'}))
}
if (tv) {
  document.body.classList.add('tv')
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
  const pad={index:0,id:'Android TV',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
  let connected=false
  // Keep taps that start and end between rendered frames.
  const pending = pad.buttons.map(() => [])
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
    if (!connected) return []
    pending.forEach((queue,i)=>{
      if (queue.length) {
        const down=queue.shift()
        pad.buttons[i]={pressed:down,value:Number(down)}
      }
    })
    return [pad]
  }})
  window.tvButton=(i,down)=>{
    if (i===16) { if(down) back(); return }
    connected=true
    const queue=pending[i]
    const last=queue.length ? queue[queue.length-1] : pad.buttons[i].pressed
    if (down!==last) queue.push(down)
  }
  window.tvAxes=axes=>{
    connected=true
    pad.axes=axes.slice(0,4)
    for(const i of [6,7]) if(axes[i-2]>=0) pad.buttons[i]={value:axes[i-2],pressed:axes[i-2]>.5}
  }
  window.tvClear=()=>{
    pad.axes.fill(0)
    for (const queue of pending) queue.length=0
    for(const b of pad.buttons){ b.value=0; b.pressed=false }
  }
}
