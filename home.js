import { updateWhenIdle } from './update.js'
import { showVersion } from './phone.js'
import { action, identity, choosePlayer, rememberPlayer, appearance, colors, colorNames, hats, packs } from './libs/profile.js'

updateWhenIdle()
showVersion()
const $ = selector => document.querySelector(selector)
const account = $('#account'), editor = $('#editor'), panel = $('#friend-panel')
let owner, active, creating, saved, draft, turn = .38, render = () => {}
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
    if (colorNames[i] === 'Black') button.style.color = 'white'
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
const party = $('#party')
function usePlayer (p) {
  active = p.slot
  saved = appearance(p)
  if (owner) rememberPlayer(owner,active,saved)
  draft = {...saved}
  $('#name').textContent = saved.name
  turn = .38
  paint()
}
function switchTo (p) {
  choosePlayer(owner,p.slot)
  usePlayer(p)
  previous = ''
  refresh()
}
$('#switch').onclick = () => showPlayers()
async function showPlayers (choices) {
  $('#profiles').replaceChildren()
  $('#party [role=status]').textContent = 'Loading players…'
  party.showModal()
  try {
    const profiles = choices || await action('profile')
    if (profiles[0]?.owner!==owner) { location.reload(); return }
    $('#party [role=status]').textContent = ''
    for (const p of profiles) {
      const line = row(p.name,hats[p.hat]+' · '+packs[p.pack])
      line.style.setProperty('--coat','#'+colors[p.coat].toString(16).padStart(6,'0'))
      line.style.setProperty('--trim','#'+colors[p.trim].toString(16).padStart(6,'0'))
      const button = document.createElement('button')
      button.disabled = !choices && p.slot===active
      button.textContent = button.disabled ? 'Playing' : 'Select'
      button.onclick = () => {
        try { switchTo(p); party.close() } catch (error) { report(error) }
      }
      line.append(button)
      $('#profiles').append(line)
    }
  } catch (error) { report(error) }
}
$('#add-player').onclick = () => { party.close(); edit(true) }
$('#customize').onclick = () => edit(false)
function edit (add) {
  creating=add
  $('#edit-title').textContent = add ? 'New player' : 'Your explorer'
  draft=add ? {...appearance(),name:'',coat:(saved.coat+1)%colors.length} : {...saved}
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
  const save = $('#look .primary')
  if (save.disabled) return
  save.disabled=true
  try {
    if (owner) {
      const [p] = await action('customize',{...look,owner,slot:creating ? 0 : active})
      switchTo(p)
    } else {
      localStorage.setItem('craft.guest-look',JSON.stringify(look))
      usePlayer(look)
    }
    editor.close()
  } catch (error) { report(error) }
  finally { save.disabled=false }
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
  const title = game.id===owner ? game.name+(game.slot===active ? ' · You' : ' · Family') : game.name
  const line = row(title,game.kind+' · '+(game.xr ? 'VR' : 'Screen')+' · '+game.code)
  function link (name,url) {
    const a=document.createElement('a')
    a.textContent=name
    a.href=url+encodeURIComponent(game.code)
    line.append(a)
  }
  if (game.kind==='Playground') {
    link('Play','/fly/?blast&coop=')
  }
  link('Watch','/watch/#')
  return line
}
let previous = '', pending = 0
async function refresh () {
  if (!owner || document.hidden || !navigator.onLine || location.pathname.startsWith('/xr/')) return
  const request = ++pending
  try {
    const rows = await action('lobby')
    if (request!==pending) return
    if (!rows.some(p=>p.id===owner)) { location.reload(); return }
    const current = rows.find(p=>p.id===owner && p.slot===active)
    if (current && !editor.open && JSON.stringify(appearance(current))!==JSON.stringify(saved)) usePlayer(current)
    const signature = JSON.stringify(rows.map(p=>[p.id,p.slot,p.name,p.kind,p.xr,p.code]))
    if (previous===signature) return
    previous=signature
    const friends = new Map(), games = []
    for (const p of rows) {
      if (p.id!==owner && p.slot===1) friends.set(p.id,p.name)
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
  usePlayer({...me.look,slot:me.slot})
  $('#switch').hidden = !owner
  $('#customize').disabled=false
  if (me.offline) {
    $('#notice').textContent='Playing offline. Reconnect for multiplayer and sign-in.'
    $('#account-note').hidden = account.hidden = true
    if (me.localOwner) {
      $('#identity').textContent='Offline player'
      $('#customize').hidden=true
    }
  }
  account.disabled=false
  account.onclick=async()=>{
    try {
      const {signIn,signOut}=await import('/_revision/user.js')
      if (!owner) return signIn()
      await signOut()
      localStorage.removeItem('craft.offline-owner')
      location.reload()
    } catch (error) { report(error) }
  }
  if (owner) {
    account.textContent='Sign out'
    $('#identity').textContent='Signed in with Revision'
    $('#account-note').textContent='Your players and outfits sync with Revision. Solo worlds, gear and progress stay on this device.'
    if (me.choices) showPlayers(me.choices)
    $('#live').hidden=false
    refresh()
    setInterval(refresh,10000)
    document.addEventListener('visibilitychange',refresh)
  }
  preview().catch(report)
}
init()
