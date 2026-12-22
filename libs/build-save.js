import { index, layers, slotY, editable } from './height.js'
import { blockNames } from './blocks.js'
import { blastRadius } from './crater.js'

export const buildPrefix = (seed,shared) => 'craft.build.1.' + JSON.stringify([seed,shared]) + '/'

// Joining peers start on pristine terrain. Clear each changed slot before
// placing its replacement. Impacts stay compact on the wire too.
export function appendBuild (log,saved) {
  if (!saved) return
  for (const {impact,columns} of Array.isArray(saved) ? saved : [{columns:saved}]) {
    if (impact) log.push(impact)
    for (const [id,slots] of columns) {
      const [cx,cz]=id.split(',').map(Number)
      for (const [slot,block] of slots) {
        const p=[cx*16+(slot&15),slotY(slot),cz*16+((slot>>4)&15)]
        log.push([...p,0])
        if (block) log.push([...p,0,(block>>5)-1,block&31])
      }
    }
  }
}

// Only rewrite columns touched this frame.
export function buildSave (storage, seed, shared, world, liquids) {
  const prefix = buildPrefix(seed,shared)
  // Each blast is one record that also clears natural liquid sources.
  // A slot needs only its latest edit and the blast count at that point. Since
  // softening never reads a neighbor, older writes to that slot can go.
  const impacts = []
  const impactPrefix=prefix+'impact/'
  for (const name of storage.keys()) {
    if (!name.startsWith(impactPrefix)) continue
    const n=Number(name.slice(impactPrefix.length))
    const e=JSON.parse(storage.getItem(name))
    if (!Number.isSafeInteger(n) || n<0 || !Array.isArray(e) ||
        !(e.length===5 && e[4]==='impact' || e.length===4 && e[3]<=blastRadius) ||
        !e.slice(0,4).every(Number.isSafeInteger) || e[3]<=0) throw Error('Invalid impact')
    impacts[n]=e
  }
  const dirty = new Map()
  const key = (x,z) => (x>>4) + ',' + (z>>4)
  function patch (id) {
    if (!dirty.has(id)) dirty.set(id, JSON.parse(storage.getItem(prefix+id) || '{}'))
    return dirty.get(id)
  }
  function snapshot (restore = false) {
    const stages=[{columns:new Map()}]
    for (const impact of impacts) {
      if (!impact) throw Error('Missing impact')
      // Restore natural exclusions first. A later bucket placement in
      // the same cell is restored independently from its saved source.
      if (restore) liquids.blast(impact,impact[3])
      stages.push({impact,columns:new Map()})
    }
    for (const name of storage.keys()) {
      if (!name.startsWith(prefix) || name.startsWith(impactPrefix)) continue
      const id = name.slice(prefix.length)
      if (!/^-?\d+,-?\d+$/.test(id)) throw Error('Invalid column')
      const [cx,cz] = id.split(',').map(Number)
      for (const [k,value] of Object.entries(JSON.parse(storage.getItem(name)))) {
        const slot = Number(k)
        if (!Number.isInteger(slot) || slot < 0 || slot >= layers*256 || !editable(slotY(slot))) throw Error('Invalid slot')
        const [block,rotation,source,epoch=0] = value
        if (!Number.isSafeInteger(epoch) || epoch<0 || epoch>=stages.length) throw Error('Invalid epoch')
        const kind = blockNames.indexOf(block)
        if (block && (kind < 0 || !Number.isInteger(rotation) || rotation < 0 || rotation > 24)) throw Error('Unknown block')
        if (block !== null) {
          const {columns}=stages[epoch]
          if (!columns.has(id)) columns.set(id,new Map())
          columns.get(id).set(slot, block ? ((kind+1)<<5)|rotation : 0)
        }
        if (restore && source) liquids.restore(cx*16+(slot&15),slotY(slot),cz*16+((slot>>4)&15),source)
      }
    }
    return impacts.length ? stages : stages[0].columns
  }
  world.saved = snapshot(true)
  const sources = []
  world.sourceChanged = (...args) => sources.push(args)
  function sourceChanged (x,y,z,type) {
    const data = patch(key(x,z))
    const slot = index(x,y,z)
    const entry = data[slot] ??= [null,null]
    entry[2] = type
  }
  let pending = 0
  function flush () {
    for (const change of sources) sourceChanged(...change)
    sources.length = 0
    for (; pending<world.edits.length; pending++) {
      const [x,y,z,r,kind,rotation=24] = world.edits[pending]
      if (r>0) {
        const impact=kind==='impact' ? [x,y,z,r,kind] : [x,y,z,r]
        storage.setItem(impactPrefix+impacts.length,JSON.stringify(impact))
        impacts.push(impact)
        continue
      }
      const data = patch(key(x,z))
      const entry = data[index(x,y,z)] ??= []
      entry[0] = typeof kind === 'number' ? blockNames[kind] : ''
      entry[1] = rotation
      if (impacts.length) entry[3]=impacts.length
    }
    for (const [id,data] of dirty) storage.setItem(prefix+id,JSON.stringify(data))
    dirty.clear()
  }
  function reset () {
    for (const name of storage.keys()) {
      if (name.startsWith(prefix)) storage.removeItem(name)
    }
    sources.length = 0
    impacts.length = 0
    world.saved = undefined
    dirty.clear()
    pending = 0
  }
  function changed (x,y,z) {
    // Dormant TNT inside an excavated volume is spent even before loading.
    for (const [a,b,c,r] of impacts) {
      if ((a-x)**2+(b-y)**2+(c-z)**2<=r*r) return true
    }
    const id = key(x,z)
    const data = dirty.get(id) ?? JSON.parse(storage.getItem(prefix+id) || '{}')
    return data[index(x,y,z)]?.[0] != null
  }
  return { changed, snapshot, flush, reset, sent () { pending = 0 } }
}
