// A conversation pauses local input. The camera keeps the actual resident
// in view, without moving the player or changing their saved view.
import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'

export function dialogue (chat,mouse,allowCapture) {
  const panel=document.getElementById('dialogue')
  const buttons=panel.querySelector('section')
  const history=panel.querySelector('header button')
  const speech=panel.querySelector('article')
  const log=panel.querySelector('ol')
  const projection=mat4.create(), view=mat4.create()
  let before, room, focus=0
  function toggleHistory (show) {
    speech.hidden=show
    log.hidden=!show
    history.textContent=show?'Back':'Earlier'
    history.setAttribute('aria-expanded',String(show))
    if (show) {
      log.replaceChildren()
      for (const [line,answer] of chat.current.history) {
        const entry=document.createElement('li')
        const reply=document.createElement('b')
        reply.textContent='You · '+answer
        entry.append(line,reply)
        log.append(entry)
      }
      log.scrollTop=log.scrollHeight
    }
  }
  function paint () {
    const state=chat.current
    if (!state) {
      if (panel.open) panel.close()
      buttons.replaceChildren()
      log.replaceChildren()
      document.body.classList.remove('speaking')
      mouse.resume(allowCapture())
      return
    }
    const opening=!panel.open
    if (opening) {
      mouse.suspend()
      document.body.classList.add('speaking')
      panel.showModal()
      before=null
      panel.classList.remove('pad')
    }
    panel.querySelector('strong').textContent=state.name
    panel.querySelector('header span').textContent=state.role
    speech.querySelector('p').textContent=state.line
    speech.querySelector('small').textContent=state.note
    history.hidden=!state.history.length
    toggleHistory(false)
    buttons.replaceChildren()
    state.answers.forEach(([label],i)=>{
      const button=document.createElement('button')
      const shortcut=document.createElement('span')
      shortcut.textContent=i+1
      shortcut.setAttribute('aria-hidden','true')
      button.setAttribute('aria-keyshortcuts',String(i+1))
      button.append(shortcut,label)
      button.onclick=()=>chat.choose(i)
      buttons.append(button)
    })
    focus=0
    buttons.firstChild.focus({preventScroll:true})
    panel.scrollTop=0
    room=panel.getBoundingClientRect().top
  }
  function navigate (step) {
    if (!log.hidden) {
      log.scrollTop+=Math.sign(step)*65
      return
    }
    const length=buttons.children.length+Number(!history.hidden)
    focus=(focus+Math.sign(step)+length)%length
    const item=buttons.children[focus] || history
    item.focus()
  }
  function cancel () {
    if (log.hidden) chat.close()
    else {
      toggleHistory(false)
      focus=0
      buttons.firstChild.focus()
    }
  }
  chat.changed=paint
  history.onclick=()=>toggleHistory(log.hidden)
  panel.oncancel=e=>{e.preventDefault();cancel()}
  panel.onclose=()=>{if (!panel.open && chat.current) chat.close()}
  panel.onkeydown=e=>{
    e.stopPropagation()
    if (e.key==='Tab') return
    e.preventDefault()
    if (e.key==='ArrowDown' || e.key==='ArrowRight') navigate(1)
    else if (e.key==='ArrowUp' || e.key==='ArrowLeft') navigate(-1)
    else if (!e.repeat) {
      if (e.key==='Escape') cancel()
      else if (e.key==='Enter' || e.key===' ') document.activeElement?.click()
      else if (/^[1-4]$/.test(e.key)) chat.choose(Number(e.key)-1)
    }
  }
  function input (pad) {
    if (pad.navigate || pad.confirm) panel.classList.add('pad')
    if (pad.cancel || pad.pause) cancel()
    else if (pad.navigate) navigate(pad.navigate)
    else if (pad.confirm) document.activeElement?.click()
  }
  function draw (gl,scene,eye,width,height) {
    if (!chat.current) return
    // The world is paused. Only reframe when the available space changes.
    const frame=width+','+height+','+room
    if (frame===before) return
    before=frame
    const p=chat.current.actor.p
    const dx=p[0]-eye[0],dz=p[2]-eye[2],dy=p[1]+1.46-eye[1]
    const range=Math.hypot(dx,dz)
    const aspect=width/height
    const space=Math.max(.24,panel.getBoundingClientRect().top/height)
    const tan=Math.max(.22,Math.min(1.25,Math.max(1.45/space,1.4/aspect)/Math.max(1,range)/2))
    mat4.perspective(projection,2*Math.atan(tan),aspect,.055,1000)
    projection[9]=space-1
    mat4.lookAt(view,[0,0,0],[dx,dy,range<.01?-.01:dz],[0,1,0])
    mat4.multiply(view,projection,view)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    scene.draw(view,{dialogue:true,eyePos:eye,light1Pos:eye,light2Pos:[eye[0]+40,100,eye[2]+30]})
  }
  return {input,draw,get open(){return panel.open}}
}
