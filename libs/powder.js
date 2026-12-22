import terrain from './chunk-data.js'

// Keep dormant crates only near a player. A zero edit at the initial
// position remembers a mined or ignited crate across unloads and reloads.
export function powderStores (world,charges,limit) {
  const generate = terrain(world.seed, world.open).powder
  const spent = new Set()
  const active = new Set()
  let next = 0
  function refresh (now,feet,players) {
    if (!feet || now<next) return
    next = now+350
    const wanted = new Set()
    function around ([x,,z]) {
      const a = Math.round((x-8)/64), b = Math.round((z-8)/64)
      for (let i=a-1;i<=a+1;i++) for (let j=b-1;j<=b+1;j++) wanted.add(i+','+j)
    }
    around(feet)
    // A respawn can put the player hundreds of blocks from a live fuse.
    for (const q of charges) if (q.burningStore) wanted.add(q.burningStore)
    if (players) for (const player of players.values()) around(player.feet)
    for (const id of active) if (!wanted.has(id)) active.delete(id)
    for (let i=charges.length-1;i>=0;i--) {
      const q = charges[i]
      if (q.store && !active.has(q.store) && q.due===Infinity) charges.splice(i,1)
    }
    for (const id of wanted) {
      if (active.has(id)) continue
      const [i,j] = id.split(',').map(Number)
      active.add(id)
      generate(i,j,(x,y,z,anchored)=>{
        const p = [x,y,z]
        if (spent.has(p.join()) || world.save?.changed(x,y,z)) return
        if (charges.length>=limit) return
        charges.push({p,due:Infinity,store:id,anchored})
      })
    }
  }
  function consume (charge) {
    if (!charge.store) return
    const p = charge.p.slice()
    spent.add(p.join())
    world.edits.push([...p,0])
    charge.burningStore = charge.store
    delete charge.store
  }
  return { refresh, consume, reset () { spent.clear(); active.clear(); next=0 } }
}
