export const colors = [0x19c5bd,0xff8757,0xa583fc,0xffbc37,0x529bf7,0x8bce47,0xf65d96,0xf5f1df]
export const colorNames = ['Teal','Tangerine','Violet','Gold','Blue','Lime','Berry','Cream']
export const hats = ['Cap','Crown','Cat ears']
export const packs = ['Trail pack','Jetpack','No pack']
export const defaults = { name:'Explorer', coat:0, trim:3, hat:0, pack:0 }
export function appearance (data) {
  const result = {...defaults}
  if (typeof data?.name==='string') {
    result.name = Array.from(data.name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,18).join('') || defaults.name
  }
  for (const key of ['coat','trim','hat','pack']) {
    const n = data?.[key]
    if (Number.isInteger(n) && n>=0 && n<(key==='coat'||key==='trim' ? colors.length : 3)) result[key]=n
  }
  return result
}

export async function action (name, params) {
  const { sql } = await import('/_revision/sql.js')
  return sql(name,params)
}

export async function identity () {
  let guest
  try { guest = JSON.parse(localStorage.getItem('craft.guest-look')) } catch {}
  try {
    // Some browsers discard the final request when navigating. Finish
    // removing that tab's listing before reading the next lobby.
    let previous
    try { previous = sessionStorage.getItem('craft.departed') } catch {}
    if (previous) {
      try {
        await action('offline',{instance:previous})
        sessionStorage.removeItem('craft.departed')
      } catch {}
    }
    const [row] = await action('profile')
    if (row) return { owner:row.owner, look:appearance(row) }
  } catch { return { look:guest && appearance(guest), offline:true } }
  return { look:guest && appearance(guest) }
}

// Only advertise games owned by this account. Joining another player's
// world must never distribute their editable room code to our friends.
export function advertise (account, room, kind, xr) {
  const instance = Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
  let timer, stopped = false, online = true, owner
  async function beat () {
    if (stopped || !online || !owner) return
    try { await action('online',{owner,instance,code:room.code,kind,xr:Number(xr)}) } catch {}
  }
  function close () {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    window.removeEventListener('pagehide',close)
    if (!owner) return
    try { sessionStorage.setItem('craft.departed',instance) } catch {}
    fetch('/_revision/sql/offline',{method:'POST',keepalive:true,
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
    beat()
    timer = setInterval(beat,18000)
  })
  return close
}
