const last = 'craft.lastSeed'

export function lastSeed () {
  try {
    const saved = localStorage.getItem(last)
    if (saved) return saved
    // Before random worlds, Play always opened the craft seed.
    if (Object.keys(localStorage).some(k=>k.startsWith('craft.player.1.["craft","solo"') ||
      k.startsWith('craft.build.1.["craft",false]'))) return 'craft'
  } catch {}
}

// Worlds made before villages spread out keep their village at spawn, so
// saved builds still fit the ground. New and rebuilt worlds are marked open.
const layout = (seed,shared) => 'craft.layout.'+JSON.stringify([seed,shared])
export function openLayout (seed,shared) {
  try { return localStorage.getItem(layout(seed,shared))==='2' } catch { return false }
}
export function markOpen (seed,shared) {
  try { localStorage.setItem(layout(seed,shared),'2') } catch {}
}

export function worldSeed (params) {
  const role = params.get('coop')
  if (role!==null && role!=='new') return // The room supplies the guest's seed.
  let seed = params.get('seed') || (!role && !params.has('new') && lastSeed())
  if (!seed) {
    seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0')
    markOpen(seed,false)
    markOpen(seed,true)
  }
  params.delete('new')
  params.set('seed',seed)
  if (location.protocol!=='file:') history.replaceState(history.state,'','?'+params+location.hash)
  if (!role) {
    try { localStorage.setItem(last,seed) } catch {}
  }
  return seed
}
