const palette = {
  Teal:0x19c5bd,Tangerine:0xff8757,Violet:0xa583fc,Gold:0xffbc37,Blue:0x529bf7,
  Lime:0x8bce47,Berry:0xf65d96,Cream:0xf5f1df,Grey:0x949aa2,Black:0x19191f,
  Ruby:0xd62742,Peach:0xffbba3,Blossom:0xffa9df,Plum:0x8e358c,Indigo:0x5147c0,
  Sky:0x82d7ff,Mint:0x8ff9bd,Pine:0x167551,Navy:0x183060,White:0xffffff,
  Cocoa:0x48291f,Chestnut:0x894728,Copper:0xd66026,Blonde:0xffdc81
}
export const colors = Object.values(palette)
export const colorNames = Object.keys(palette)
export const hats = ['Cap','Crown','Cat ears','No hat','Ribbon','Wizard hat','Knight helm','Headphones','Bunny ears']
export const packs = ['Trail pack','Jetpack','No pack','Cape','Fairy wings','Quiver']
export const outfits = ['Explorer','Party dress','Knight','Overalls','Wizard robe','Sports jersey','Ball gown','Pirate']
const hairstyles = ['No hair','Short crop','Bob','Twin tails','Curls','Long braid','Mohawk','Side sweep','Beard']
const tones = {Visor:0x21344a,Porcelain:0xffdcc1,Peach:0xf9bb8c,Honey:0xd9935a,Amber:0xb67043,Walnut:0x86492e,Espresso:0x593123}
export const skinColors = Object.values(tones)
export const styles = {outfit:outfits,skin:Object.keys(tones),hair:hairstyles,hat:hats,pack:packs}
const options = {...styles,coat:colors,trim:colors,dye:colors}
export const defaults = { name:'Explorer', coat:0, trim:3, hat:0, pack:0, outfit:0, skin:0, hair:0, dye:20 }
export function appearance (data) {
  const result = {...defaults}
  if (typeof data?.name==='string') {
    result.name = Array.from(data.name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,18).join('') || defaults.name
  }
  for (const key in options) {
    const n = data?.[key]
    if (Number.isInteger(n) && n>=0 && n<options[key].length) result[key]=n
  }
  return result
}

// Calls one of Craft's Verso entries (_server/*.ver). A refusal, or a guest
// device asking for what only a full one may do, throws an Error with
// refused set and words to show. Signed out, its status is 401.
export async function call (name, args) {
  const answer = await (await import('/_revision/server.js'))[name](args).catch(error => {
    error.refused = error.status===400 || error.status===403
    throw error
  })
  if (answer?.err) throw Object.assign(new Error(answer.err.message),{refused:true})
  return answer?.ok ?? answer
}

// Pin a player in this tab. A new tab starts on this device's last choice.
export function choosePlayer (owner,slot) {
  const key = owner ? 'craft.active.'+owner : 'craft.guest-slot'
  sessionStorage.setItem(key,String(slot))
  localStorage.setItem(key,String(slot))
}

// Only a local save namespace and avatar. Never use cached data to sign in.
export function rememberPlayer (owner,slot,look) {
  try {
    localStorage.setItem('craft.offline-owner',owner)
    localStorage.setItem('craft.look.'+owner+'.'+slot,JSON.stringify(appearance(look)))
  } catch {}
}

// Keep the pre-roster guest and its existing save in slot one. Persist the
// migration marker and the roster together so an interrupted write is safe.
const guestKey = 'craft.guest-roster'
export function guestPlayers () {
  let roster, legacy
  try {
    roster = JSON.parse(localStorage.getItem(guestKey))
    if (!roster) legacy = JSON.parse(localStorage.getItem('craft.guest-look'))
  } catch {}
  const players = Array.isArray(roster?.players) ? roster.players.map(appearance) : legacy ? [appearance(legacy)] : []
  if (!roster?.migrated || !players.length) {
    for (const look of [
      {name:'Pip',coat:0,trim:3,hat:2,pack:0},
      {name:'Sol',coat:2,trim:3,hat:1,pack:1},
      {name:'Kit',coat:1,trim:7,hat:0,pack:0}
    ]) {
      if (players.some(p=>p.name.toLowerCase()===look.name.toLowerCase())) look.name+=' (Guide)'
      players.push(appearance(look))
    }
    try { saveGuests(players) } catch {}
  }
  return players.map((p,i)=>({...p,slot:i+1}))
}

function saveGuests (players) {
  localStorage.setItem(guestKey,JSON.stringify({migrated:true,players:players.map(appearance)}))
}

export function editGuest (slot,look) {
  const players = guestPlayers()
  players[slot-1]=look
  saveGuests(players)
}

export function guestPlayer () {
  const players = guestPlayers()
  let slot
  try { slot = Number(sessionStorage.getItem('craft.guest-slot') || localStorage.getItem('craft.guest-slot')) } catch {}
  return players[slot-1] || players[0]
}

export async function identity () {
  try {
    if (navigator.onLine === false) throw new Error('Offline')
    // Some browsers discard the final request when navigating. Finish
    // removing that tab's listing before reading the next lobby.
    let previous
    try { previous = sessionStorage.getItem('craft.departed') } catch {}
    if (previous) {
      try {
        await call('offline',{instance:previous})
        sessionStorage.removeItem('craft.departed')
      } catch {}
    }
    let roster
    try { roster = await call('hello') } catch (error) { if (error.status!==401) throw error }
    const profiles = roster?.players || []
    if (profiles.length) {
      const owner = roster.owner
      const key = 'craft.active.'+owner
      let selected
      try { selected = Number(sessionStorage.getItem(key) || localStorage.getItem(key)) } catch {}
      const previousPlayer = profiles.find(p=>p.slot===selected)
      const row = previousPlayer || profiles[0]
      try {
        sessionStorage.setItem(key,String(row.slot))
        if (!previousPlayer && profiles.length===1) localStorage.setItem(key,String(row.slot))
      } catch {}
      rememberPlayer(owner,row.slot,row)
      return { owner, guest:roster.guest, slot:row.slot, look:appearance(row),
        choices:!previousPlayer && profiles.length>1 ? profiles : null }
    }
    try { localStorage.removeItem('craft.offline-owner') } catch {}
  } catch {
    try {
      const localOwner = localStorage.getItem('craft.offline-owner')
      const key = 'craft.active.'+localOwner
      const slot = Number(sessionStorage.getItem(key) || localStorage.getItem(key) || 1)
      const look = JSON.parse(localStorage.getItem('craft.look.'+localOwner+'.'+slot))
      if (localOwner && look) return {localOwner,slot,look:appearance(look),offline:true}
    } catch {}
    const guest = guestPlayer()
    return { look:appearance(guest),slot:guest.slot,offline:true }
  }
  const guest = guestPlayer()
  return { look:appearance(guest),slot:guest.slot }
}

// Only advertise games owned by this account. Joining another player's
// world must never distribute their editable room code to our friends.
export function advertise (account, room, kind, xr) {
  const instance = Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
  let timer, stopped = false, online = true, owner, slot
  async function beat () {
    if (stopped || !online || !owner) return
    try { await call('online',{slot,instance,code:room.code,kind,xr:!!xr}) } catch {}
  }
  function close () {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    window.removeEventListener('pagehide',close)
    if (!owner) return
    try { sessionStorage.setItem('craft.departed',instance) } catch {}
    fetch('/_revision/call/offline',{method:'POST',keepalive:true,
      headers:{'content-type':'application/json'},body:JSON.stringify({instance})}).then(r=>{
      if (r.ok && sessionStorage.getItem('craft.departed')===instance) sessionStorage.removeItem('craft.departed')
    }).catch(()=>{})
  }
  room.on('closed',close)
  room.on('reconnecting',()=>{ online=false })
  room.on('reconnected',()=>{ online=true; beat() })
  window.addEventListener('pagehide',close)
  account.then(player=>{
    if (stopped || !player.owner) return
    owner = player.owner
    slot = player.slot
    beat()
    timer = setInterval(beat,18000)
  })
  return close
}
