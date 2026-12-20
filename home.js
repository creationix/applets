import { updateWhenIdle } from './update.js'
import { showVersion } from './phone.js'
import { action, identity, appearance, colors, colorNames, hats, packs } from './libs/profile.js'

updateWhenIdle()
showVersion()
const $ = selector => document.querySelector(selector)
const account = $('#account'), editor = $('#editor'), panel = $('#friend-panel')
let owner, saved, draft, turn = .38, render = () => {}
function report (error) {
  const target = $('dialog[open] [role=status]') || $('#notice')
  target.textContent = error.refused ? error.message : 'Could not reach Revision. Please try again.'
}
function paint () {
  for (const key of ['coat','trim']) {
    Array.from($('#'+key).children).forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(draft[key]===i))
      button.textContent = draft[key]===i ? '✓' : ''
    })
  }
  render(draft,turn)
}
async function preview () {
  const canvas = $('canvas')
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
  if (!gl) { canvas.replaceWith('3D preview needs WebGL 2'); return }
  const { makeMobView } = await import('./libs/mob-view.js')
  const mat = await import('./vendor/gl-matrix-3.3.0/mat4.js')
  const model = makeMobView(gl)
  const vp = mat.ortho(mat.create(),-1.18,1.18,-1.18,1.18,.1,20)
  mat.multiply(vp,vp,mat.lookAt(mat.create(),[0,1.53,5],[0,1,0],[0,1,0]))
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  render = (look,yaw) => {
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const avatar = {feet:[0,0,0],eye:[0,1.62,0],seat:0,look,yaw}
    model.draw(vp,{eyePos:[0,0,0],avatar},{tint:[1,1,1],fog:[0,0,0]})
  }
  paint()
}
for (const key of ['coat','trim']) {
  colors.forEach((color,i)=>{
    const button = document.createElement('button')
    button.type = 'button'
    button.title = colorNames[i]
    button.setAttribute('aria-label',key+' '+colorNames[i])
    button.style.backgroundColor = '#'+color.toString(16).padStart(6,'0')
    button.onclick = () => { draft[key]=i; paint() }
    $('#'+key).append(button)
  })
}
for (const [key,items] of [['hat',hats],['pack',packs]]) {
  const select = $('#'+key)
  items.forEach((text,i)=>select.add(new Option(text,i)))
  select.onchange = () => { draft[key]=Number(select.value); turn=key==='pack' ? 2.66 : .38; paint() }
}
$('#turn').onclick = () => { turn+=Math.PI/2; paint() }
$('#customize').onclick = () => {
  draft={...saved}
  $('#nickname').value = draft.name
  $('#hat').value = draft.hat
  $('#pack').value = draft.pack
  $('#editor p').textContent = ''
  if ($('canvas')) $('#preview').append($('canvas'))
  editor.showModal()
  paint()
}
editor.onclose = () => {
  if ($('canvas')) $('#portrait').append($('canvas'))
  draft={...saved}
  turn=.38
  paint()
}
document.querySelectorAll('[data-close]').forEach(b=>{ b.onclick=()=>b.closest('dialog').close() })
$('#look').onsubmit = async e => {
  e.preventDefault()
  const look = appearance({...draft,name:$('#nickname').value})
  try {
    if (owner) await action('customize',look)
    else localStorage.setItem('craft.guest-look',JSON.stringify(look))
    saved = look
    $('#name').textContent = look.name
    editor.close()
  } catch (error) { report(error) }
}

function row (name, detail) {
  const line = document.createElement('div')
  line.className = 'row'
  const title = document.createElement('b')
  title.textContent = name
  if (detail) {
    const small = document.createElement('small')
    small.textContent = detail
    title.append(small)
  }
  line.append(title)
  return line
}
function gameRow (game) {
  const title = game.id===owner ? 'Your game' : game.name
  const line = row(title,game.kind+' · '+(game.xr ? 'VR' : 'Screen')+' · '+game.code)
  function link (name,url) {
    const a=document.createElement('a')
    a.textContent=name
    a.href=url+encodeURIComponent(game.code)
    line.append(a)
  }
  if (game.kind==='Playground') {
    link('Play','/fly/?blast&coop=')
    link('VR','/xr/?blast&coop=')
  }
  link('Watch','/watch/#')
  return line
}
let previous = '', pending = 0
async function refresh () {
  if (!owner || document.hidden) return
  const request = ++pending
  try {
    const rows = await action('lobby')
    if (request!==pending) return
    if (!rows.some(p=>p.id===owner)) { location.reload(); return }
    const signature = JSON.stringify(rows.map(p=>[p.id,p.name,p.kind,p.xr,p.code]))
    if (previous===signature) return
    previous=signature
    const friends = new Map(), games = []
    for (const p of rows) {
      if (p.id!==owner) friends.set(p.id,p.name)
      if (p.code) games.push(gameRow(p))
    }
    $('#games').replaceChildren(...games)
    $('#friends').textContent='Friends · '+friends.size
    $('#people').replaceChildren()
    for (const [friend,name] of friends) {
      const line = row(name)
      const button = document.createElement('button')
      button.textContent='Remove'
      button.onclick=async()=>{
        if (!confirm('Remove '+name+' from your friends? They can still use a code they already know until the host leaves.')) return
        try { await action('remove-friend',{friend}); await refresh() } catch (error) { report(error) }
      }
      line.append(button)
      $('#people').append(line)
    }
  } catch (error) {
    if (error.signIn) location.reload()
    else report(error)
  }
}
$('#friends').onclick=()=>{ panel.showModal(); refresh() }
const message = $('#friend-panel [role=status]')
let expiry
$('#generate').onclick=async()=>{
  try {
    const [{code}] = await action('invite')
    $('#invite').textContent=code.slice(0,5)+'–'+code.slice(5)
    message.textContent='Single use. Expires in 10 minutes.'
    clearTimeout(expiry)
    expiry=setTimeout(()=>{ $('#invite').textContent='Expired' },600000)
  } catch (error) { report(error) }
}
$('#pair').onsubmit=async e=>{
  e.preventDefault()
  const input = $('#pair input')
  try {
    await action('pair',{code:input.value.toUpperCase().replace(/[\s–-]/g,'')})
    input.value=''
    message.textContent='Paired! Your games will appear in each other’s list.'
    await refresh()
  } catch (error) { report(error) }
}
async function init () {
  $('#customize').disabled=true
  const me = await identity()
  owner=me.owner
  saved=appearance(me.look)
  draft={...saved}
  $('#name').textContent = saved.name
  $('#customize').disabled=false
  if (me.offline) $('#notice').textContent='Playing locally. Reload to reconnect to Revision.'
  account.disabled=false
  account.onclick=async()=>{
    try {
      const {signIn,signOut}=await import('/_revision/user.js')
      if (!owner) return signIn()
      await signOut()
      location.reload()
    } catch (error) { report(error) }
  }
  if (owner) {
    account.textContent='Sign out'
    $('#identity').textContent='Signed in with Revision'
    $('#account-note').hidden=true
    $('#live').hidden=false
    refresh()
    setInterval(refresh,10000)
    document.addEventListener('visibilitychange',refresh)
  }
  preview().catch(report)
}
init()
