import { updateWhenIdle } from './update.js'
import { showVersion } from './phone.js'
import { feedbackForm, answers, heard } from './libs/player-notes.js'
import { sharingSwitch, askToShare, explain } from './libs/sharing.js'
import { call, identity, guestPlayers, editGuest, choosePlayer, rememberPlayer, appearance, colors, colorNames, styles, outfits, packs } from './libs/profile.js'

updateWhenIdle()
showVersion()
const $ = selector => document.querySelector(selector)
const nativeDevice = {CraftPad:'iPad',CraftMac:'Mac',CraftPhone:'Android phone'}[
  navigator.userAgent.match(/Craft(?:Pad|Mac|Phone)\b/)?.[0]
]
const account = $('#account'), editor = $('#editor'), panel = $('#friend-panel'), linkDevice = $('#link-device')
let guest = false
let owner, active, creating, saved, draft, turn = .38, render = () => {}
function report (error) {
  const target = $('dialog[open] [role=status]') || $('#notice')
  target.textContent = error.refused ? error.message : 'Could not reach Revision. Please try again.'
}
const costumes = [
  ['Princess',{outfit:6,skin:4,hair:3,dye:20,hat:1,coat:12,trim:3,pack:2}],
  ['Prince',{outfit:2,skin:2,hair:7,dye:21,hat:1,coat:4,trim:3,pack:3}],
  ['Fairy queen',{outfit:1,skin:6,hair:4,dye:13,hat:4,coat:2,trim:16,pack:4}],
  ['Mountain king',{outfit:2,skin:3,hair:8,dye:22,hat:6,coat:18,trim:10,pack:3}],
  ['Moon witch',{outfit:4,skin:5,hair:2,dye:19,hat:5,coat:14,trim:15,pack:2}],
  ['Forest archer',{outfit:3,skin:1,hair:5,dye:22,hat:3,coat:7,trim:17,pack:5}],
  ['Space racer',{outfit:5,skin:0,hair:6,dye:6,hat:7,coat:9,trim:0,pack:1}],
  ['Sea captain',{outfit:7,skin:4,hair:1,dye:9,hat:0,coat:10,trim:7,pack:0}]
]
const padColors = {coat:colorNames,trim:colorNames,dye:colorNames}
const styleChoices = {...styles,...padColors}
const preset = $('#preset'), part = $('#paint-part')
preset.add(new Option('Custom', ''))
for (const [name] of costumes) preset.add(new Option(name,name))
let customLook, manualTurn
preset.onchange = () => {
  const choice = costumes.find(([name])=>name===preset.value)
  if (choice) {
    customLook ??= {...draft}
    Object.assign(draft,choice[1])
  } else if (customLook) draft = {...customLook}
  if (!manualTurn) turn=.38
  paint()
}
part.onchange = () => paint()
function paint () {
  for (const key of Object.keys(styleChoices)) {
    const select = $('#'+key)
    select.value = draft[key]
    if (key in padColors) select.style.setProperty('--chip','#'+colors[draft[key]].toString(16).padStart(6,'0'))
  }
  const index = draft[part.value]
  $('#color-name').textContent = part.selectedOptions[0].text+' · '+colorNames[index]
  Array.from($('#swatches').children).forEach((button,i)=>{
    button.setAttribute('aria-pressed',String(index===i))
    button.textContent = index===i ? '✓' : ''
  })
  render(draft,turn)
}
async function preview () {
  const canvas = $('canvas')
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
  if (!gl) { canvas.replaceWith('3D preview needs WebGL 2'); return }
  const { makeMobView } = await import('./libs/mob-view.js')
  const mat = await import('./vendor/gl-matrix-3.3.0/mat4.js')
  const { animatePortrait } = await import('./app/portrait.js')
  const portrait = $('#portrait')
  const model = makeMobView(gl)
  const vp = mat.ortho(mat.create(),-1.18,1.18,-1.18,1.18,.1,20)
  mat.multiply(vp,vp,mat.lookAt(mat.create(),[0,1.63,5],[0,1.1,0],[0,1,0]))
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  render = (look,yaw,pose) => {
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const avatar = {feet:[0,0,0],eye:[0,1.62,0],seat:0,look,yaw,stride:{phase:0,amount:0},...pose}
    portrait.style.setProperty('--foot', (50+avatar.feet[0]*100/2.36)+'%')
    model.draw(vp,{eyePos:[0,0,0],avatar},{tint:[1,1,1],fog:[0,0,0]})
  }
  paint()
  animatePortrait(portrait,pose=>render(draft,turn,pose))
}
colors.forEach((color,i)=>{
  const button = document.createElement('button')
  button.type = 'button'
  button.title = colorNames[i]
  button.setAttribute('aria-label',colorNames[i])
  button.style.backgroundColor = '#'+color.toString(16).padStart(6,'0')
  button.onclick = () => { draft[part.value]=i; customLook=null; preset.value=''; paint() }
  $('#swatches').append(button)
})
for (const [key,items] of Object.entries(styleChoices)) {
  const select = $('#'+key)
  items.forEach((text,i)=>select.add(new Option(text,i)))
  select.onchange = () => {
    draft[key]=Number(select.value)
    customLook=null; preset.value=''
    if (!manualTurn) turn=key==='pack' || (key==='hair' && draft.hair===5) ? 2.66 : .38
    paint()
  }
}
function rotate (step) {
  manualTurn=true
  turn+=step*Math.PI/2
  render(draft,turn)
}
$('#turn').onclick = () => rotate(1)
editor.onrotate = rotate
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
async function showPlayers (choices, picking = !!choices) {
  $('#profiles').replaceChildren()
  $('#party [role=status]').textContent = 'Loading players…'
  if (!party.open) party.showModal()
  try {
    const profiles = choices || (owner ? (await call('roster')).players : guestPlayers())
    if (profiles[0]?.owner!==owner) { location.reload(); return }
    $('#party [role=status]').textContent = ''
    for (const p of profiles) {
      const line = row(p.name,outfits[p.outfit]+' · '+packs[p.pack])
      line.style.setProperty('--coat','#'+colors[p.coat].toString(16).padStart(6,'0'))
      line.style.setProperty('--trim','#'+colors[p.trim].toString(16).padStart(6,'0'))
      const button = document.createElement('button')
      button.disabled = !picking && p.slot===active
      button.textContent = button.disabled ? 'Playing' : 'Select'
      button.onclick = () => {
        try { switchTo(p); party.close() } catch (error) { report(error) }
      }
      line.append(button)
      if (owner) addRename(line, 'Player name', p.name, 18, async name => {
        const updated = await call('customize',{slot:p.slot,look:{...appearance(p),name}})
        if (active === p.slot) usePlayer(updated)
        else rememberPlayer(owner,p.slot,updated)
        Object.assign(p,updated)
        if (party.open) {
          await showPlayers(profiles, picking)
          $('#party [role=status]').textContent = 'Saved as ' + updated.name
        }
      })
      $('#profiles').append(line)
    }
  } catch (error) { report(error) }
}
$('#add-player').onclick = () => { party.close(); edit(true) }
$('#customize').onclick = () => edit(false)
function edit (add) {
  editor.returnValue = ''
  creating=add
  $('#edit-title').textContent = add ? 'New player' : 'Your explorer'
  draft=add ? {...appearance(),name:'',coat:(saved.coat+1)%colors.length} : {...saved}
  if (document.body.classList.contains('tv')) $('#nickname').inputMode='none'
  $('#nickname').value = draft.name
  customLook=null; preset.value=''
  part.value='coat'
  $('#editor p').textContent = ''
  if ($('canvas')) $('#preview').append($('canvas'))
  turn=.38
  manualTurn=false
  editor.showModal()
  if (document.body.matches('.pad-nav,.tv')) (add ? $('#nickname') : preset).focus()
  paint()
}
editor.onclose = () => {
  if (creating && editor.returnValue!=='saved') {
    party.showModal()
    $('#add-player').focus()
  }
  if ($('canvas')) $('#portrait').append($('canvas'))
  draft={...saved}
  turn=.38
  paint()
}
document.querySelectorAll('[data-close]').forEach(b=>{ b.onclick=()=>b.closest('dialog').close() })
// Anyone can send Tim feedback from here. His answers show the next time the
// lobby opens, until the player has seen them.
const note = feedbackForm($('#feedback'))
sharingSwitch($('#share-play'))
$('#share-words').textContent = explain()
askToShare($('.intro'))
$('#feedback-open').onclick = () => {
  note.clear()
  $('#feedback-dialog').showModal()
}
answers().then(list => {
  if (!list.length) return
  for (const reply of list) {
    const row = document.createElement('div')
    row.className = 'row reply'
    const asked = document.createElement('small'), text = document.createElement('p')
    asked.textContent = 'You said: '+reply.asked
    text.textContent = reply.text
    row.append(asked,text)
    $('#reply-list').append(row)
  }
  $('#replies').hidden = false
  $('#replies-heard').onclick = () => {
    $('#replies').hidden = true
    heard(list.map(reply => reply.id))
  }
})
$('#look').onsubmit = async e => {
  e.preventDefault()
  const look = appearance({...draft,name:$('#nickname').value})
  const save = $('#look .primary')
  if (save.disabled) return
  save.disabled=true
  try {
    if (owner) {
      const p = await (creating ? call('addPlayer',{look}) : call('customize',{slot:active,look}))
      switchTo(p)
    } else {
      editGuest(active,look)
      usePlayer({...look,slot:active})
    }
    editor.close('saved')
  } catch (error) { report(error) }
  finally { save.disabled=false }
}

function addRename (line, title, value, limit, save) {
  const rename = document.createElement('button')
  rename.textContent = 'Rename'
  rename.onclick = () => {
    const form = document.createElement('form')
    form.className = 'join rename'
    form.innerHTML = '<input required autocomplete="off"><button>Save</button><button type="button">Cancel</button>'
    const input = form.querySelector('input')
    input.setAttribute('aria-label',title)
    input.maxLength = limit
    input.value = value
    form.lastElementChild.onclick = () => { form.replaceWith(line); rename.focus() }
    form.onsubmit = async event => {
      event.preventDefault()
      const label = input.value.trim()
      if (!label) return input.focus()
      if (form.querySelector('button').disabled) return
      for (const el of form.elements) el.disabled = true
      try { await save(label) } catch (error) {
        for (const el of form.elements) el.disabled = false
        report(error)
        input.focus()
      }
    }
    line.replaceWith(form)
    input.focus()
    input.select()
  }
  line.append(rename)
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
function gameRow (game, mine) {
  const title = mine ? game.name+' · '+(game.device || 'Family') : game.name
  const line = row(title,game.kind+' · '+(game.xr ? 'VR' : 'Screen')+' · '+game.code)
  function link (name,url) {
    const a=document.createElement('a')
    a.textContent=name
    a.href=url+encodeURIComponent(game.code)
    line.append(a)
  }
  if (game.kind==='Playground') {
    link('Play','/fly/?coop=')
  }
  link('Watch','/watch/#')
  return line
}
let previous = '', pending = 0
async function refresh () {
  if (!owner || document.hidden || !navigator.onLine || location.pathname.startsWith('/xr/')) return
  const request = ++pending
  try {
    const lobby = await call('lobby')
    if (request!==pending) return
    if (lobby.players[0]?.owner!==owner) { location.reload(); return }
    const current = lobby.players.find(p=>p.slot===active)
    if (current && !editor.open && JSON.stringify(appearance(current))!==JSON.stringify(saved)) usePlayer(current)
    const signature = JSON.stringify([lobby.games,lobby.friends])
    if (previous===signature) return
    previous=signature
    const games = [...lobby.games.map(game=>gameRow(game,true)),
      ...lobby.friends.flatMap(friend=>friend.games.map(game=>gameRow(game,false)))]
    $('#games').replaceChildren(...games)
    if (!games.length) $('#games').textContent='No live games yet. Choose Play now to start a shared Playground.'
    $('#friends').textContent='Friends · '+lobby.friends.length
    $('#people').replaceChildren(...lobby.friends.map(friend=>row(friend.name)))
  } catch (error) {
    if (error.status===401) location.reload()
    else report(error)
  }
}
$('#friends').onclick=()=>{ panel.showModal(); refresh() }
// Revision keeps devices and friends for all of Tim's games, on its own
// pages. The apps' web views and TVs open only Craft's, so they show the
// address to open on a phone instead of a link.
const wrapped = /\bCraft(Pad|Mac|Phone|TV)\b/.test(navigator.userAgent) || document.body.classList.contains('tv')
function studio (path, text) {
  const place = 'app.revision.studio'+path
  if (wrapped) {
    const address = document.createElement('b')
    address.textContent = place
    return address
  }
  const link = document.createElement('a')
  link.href = 'https://'+place
  link.target = '_blank'
  link.rel = 'noopener'
  link.textContent = text
  return link
}
linkDevice.onclick = async () => {
  try { (await import('/_revision/user.js')).signIn('/app/',{phone:true}) } catch (error) { report(error) }
}
async function init () {
  $('#customize').disabled=true
  const me = await identity()
  owner=me.owner
  guest=!!me.guest
  linkDevice.hidden=!!(owner || me.offline)
  if (guest) {
    $('#party p').textContent='Choose or rename a family player. Changes appear on all the account’s devices.'
    $('#studio-note').textContent='This is a guest device: it plays as the account and changes nothing else. Friends and devices are managed on a signed-in phone or laptop.'
  }
  $('#studio-links').replaceChildren(...(guest ? [studio('/device','This device’s accounts')]
    : [studio('/friends','Friends'),studio('/devices','Your devices'),studio('/devices/approve','Add a device')]))
  if (nativeDevice) {
    const back = document.createElement('a')
    back.href=nativeDevice==='iPad' ? '/ipad-menu' : '/native-menu'
    back.textContent='Main menu'
    $('header').prepend(back)
    $('#install-bar').hidden=true
  }
  if (!owner && (nativeDevice || document.body.classList.contains('tv'))) {
    account.hidden=true
    if (!me.offline) {
      $('#account-note').textContent='Choose Sign in with a phone, and scan the code it shows with a signed-in phone, or type it at app.revision.studio/devices/approve. You can also join or watch by game code below.'
      if (!document.body.classList.contains('tv') && document.activeElement===document.body) linkDevice.focus()
    }
  }
  usePlayer({...me.look,slot:me.slot})
  if (document.body.classList.contains('tv') && !owner) {
    $('#live').hidden = false
    $('#live .bar button').hidden = true
    $('#games').textContent = me.offline ? 'Connect to see family games.' : 'Choose Sign in with a phone to see live games from your family and friends.'
  }
  $('#switch').hidden = !!me.localOwner
  $('#add-player').hidden = !owner || guest
  if (!owner && !me.localOwner) $('#party p').textContent='Choose an explorer for this tab. Guest characters stay on this device.'
  $('#customize').disabled=false
  if (me.offline) {
    $('#notice').textContent='Playing offline. Reconnect for multiplayer and sign-in.'
    $('#account-note').hidden = account.hidden = true
    if (me.localOwner) {
      $('#identity').textContent='Offline player'
      $('#customize').hidden=true
    }
  }
  if (guest) account.hidden=true
  account.disabled=guest
  if (!guest) account.onclick=async()=>{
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
    $('#identity').textContent=guest ? 'Guest device' : 'Signed in with Revision'
    $('#account-note').textContent=guest ? 'Guest device · Edit avatar changes this player on all family devices. Players are added, and friends and devices managed, on a signed-in phone or laptop.' : 'Your players and outfits sync with Revision. Solo worlds, gear and progress stay on this device.'
    if (me.choices) showPlayers(me.choices)
    $('#live').hidden=false
    refresh()
    setInterval(refresh,5000)
    document.addEventListener('visibilitychange',refresh)
  }
  preview().catch(report)
}
init()
