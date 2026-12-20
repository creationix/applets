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
