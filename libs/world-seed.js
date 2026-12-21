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

export function worldSeed (params) {
  const role = params.get('coop')
  if (role!==null && role!=='new') return // The room supplies the guest's seed.
  const seed = params.get('seed') || (!role && !params.has('new') && lastSeed()) ||
    crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0')
  params.delete('new')
  params.set('seed',seed)
  if (location.protocol!=='file:') history.replaceState(history.state,'','?'+params+location.hash)
  if (!role) {
    try { localStorage.setItem(last,seed) } catch {}
  }
  return seed
}
