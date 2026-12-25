import { call } from './profile.js'

// A room code is temporary. Use the same lifetime and namespace as the host's build.
export function worldId (seed, shared) {
  const key = 'craft.world.' + JSON.stringify([seed,shared])
  try {
    const id = localStorage.getItem(key)
    if (/^[a-f0-9]{32}$/.test(id)) return id
  } catch {}
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
  try { localStorage.setItem(key,id) } catch {}
  return id
}

export async function resumeCharacter (slot, world, notify) {
  const key = {slot,world}
  const {generation,snapshot} = await call('resumeCharacter',key)
  const saved = snapshot ? JSON.parse(snapshot) : null
  let sequence = 0, last, stopped = false
  async function save (state) {
    if (stopped) return
    const snapshot = JSON.stringify(state)
    if (snapshot===last) return
    last = snapshot
    const n = ++sequence
    try {
      // Keep the final flush alive across navigation. Regular writes also cover a dead battery.
      const res = await fetch('/_revision/call/save_character',{method:'POST',keepalive:true,
        headers:{'content-type':'application/json'},
        body:JSON.stringify({...key,generation,sequence:n,snapshot})})
      if (!res.ok) throw Error()
      // A refusal has no ok: reading it throws, and the save is retried.
      const row = (await res.json()).ok
      if (stopped || n!==sequence) return
      if (row.generation!==generation) {
        stopped = true
        notify('This character moved to another session. Progress here will no longer save.')
      } else notify('')
    } catch {
      if (n!==sequence || stopped) return
      last = null
      notify('Character save delayed. Reconnecting…')
    }
  }
  return {saved,save}
}
