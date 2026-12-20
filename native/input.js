window.craftOptions = location.search.slice(1) || 'blast'
const tv = /CraftTV/.test(navigator.userAgent)
if (tv) window.craftOptions += '&view=5&shadows=off'
const style = document.createElement('style')
style.textContent = '#share,#fullscreen,#mouse-mode{display:none!important}#pause a{display:block;padding:12px}#native-menu{position:fixed;bottom:8px;left:8px;color:white;background:#142332;border:1px solid #ffffff80;font:600 16px system-ui;border-radius:8px;padding:10px 16px;z-index:125}#pause :focus{outline:3px solid gold}'
document.head.append(style)
const pause = document.querySelector('#pause')
const bench = document.querySelector('#workbench')
function back () {
  if (!document.body.classList.contains('playground')) {
    location.href='index.html'
  } else if (pause.open) document.querySelector('#resume').click()
  else window.dispatchEvent(new KeyboardEvent('keydown',{code:bench.open?'KeyC':'Escape'}))
}
if (!tv) {
  const menu=document.createElement('button')
  menu.id='native-menu'
  menu.textContent='Menu'
  menu.onclick=back
  menu.addEventListener('touchstart',e=>e.stopPropagation())
  document.body.append(menu)
}
if (tv) {
  document.body.classList.add('tv')
  const guide = document.querySelector('#gamepad')
  pause.append(guide)
  style.textContent += `
    #camera,#craft,#rebuild,#tools small,#tools>button[data-key]::before { display:none!important }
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
  Object.defineProperty(navigator,'getGamepads',{value:()=>connected?[pad]:[]})
  window.tvButton=(i,down)=>{
    if (i===9 || i===16) { if(down) back(); return }
    if (pause.open && down) {
      const list=[...pause.querySelectorAll('a,button')].filter(el=>el.offsetWidth)
      const n=list.indexOf(document.activeElement)
      if(i===12||i===13)list[(n+(i===12?-1:1)+list.length)%list.length].focus()
      if(i===0)document.activeElement.click()
      if(i===1)back()
      return
    }
    connected=true
    pad.buttons[i]={pressed:down,value:Number(down)}
  }
  window.tvAxes=axes=>{
    connected=true
    pad.axes=axes.slice(0,4)
    for(const i of [6,7]) if(axes[i-2]>=0) pad.buttons[i]={value:axes[i-2],pressed:axes[i-2]>.5}
  }
  window.tvClear=()=>{
    pad.axes.fill(0)
    for(const b of pad.buttons){ b.value=0; b.pressed=false }
  }
}
