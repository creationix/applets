import { index, layers, slotY, editable } from './height.js'
import { blockNames } from './blocks.js'
import terrain from './chunk-data.js'
import { crater, soften } from './crater.js'

// Stable block names on disk. Rewrite only columns touched this frame, before
// yielding to the browser (an update can reload while the mesher is busy).
export function buildSave (storage, seed, shared, world, liquids) {
  const prefix = 'craft.build.1.' + JSON.stringify([seed,shared]) + '/'
  const dirty = new Map()
  const key = (x,z) => (x>>4) + ',' + (z>>4)
  function patch (id) {
    if (!dirty.has(id)) dirty.set(id, JSON.parse(storage.getItem(prefix+id) || '{}'))
    return dirty.get(id)
  }
  function snapshot (restore = false) {
    const changes = new Map()
    for (let i=0; i<storage.length; i++) {
      const name = storage.key(i)
      if (!name.startsWith(prefix)) continue
      const id = name.slice(prefix.length)
      if (!/^-?\d+,-?\d+$/.test(id)) throw Error('Invalid column')
      const [cx,cz] = id.split(',').map(Number)
      const slots = new Map()
      for (const [k,value] of Object.entries(JSON.parse(storage.getItem(name)))) {
        const slot = Number(k)
        if (!Number.isInteger(slot) || slot < 0 || slot >= layers*256 || !editable(slotY(slot))) throw Error('Invalid slot')
        const [block,rotation,source] = value
        const kind = blockNames.indexOf(block)
        if (block && (kind < 0 || !Number.isInteger(rotation) || rotation < 0 || rotation > 24)) throw Error('Unknown block')
        if (block !== null) slots.set(slot, block ? ((kind+1)<<5)|rotation : 0)
        if (restore && source) liquids.restore(cx*16+(slot&15),slotY(slot),cz*16+((slot>>4)&15),source)
      }
      changes.set(id, slots)
    }
    return changes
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
  let generate, pending = 0
  function flush () {
    for (const change of sources) sourceChanged(...change)
    sources.length = 0
    for (; pending<world.edits.length; pending++) {
      const [x,y,z,r,kind,rotation=24] = world.edits[pending]
      let missing
      crater(x,y,z,r,kind==='impact',(a,b,c,rim) => {
        const id = key(a,c)
        const data = patch(id)
        const slot = index(a,b,c)
        let replacement = kind
        if (rim) {
          const saved = data[slot]?.[0]
          let before = saved != null ? blockNames.indexOf(saved) : world.kindAt?.(a,b,c)
          // A remote player may land outside the host's loaded columns.
          if (before == null) {
            missing ??= new Map()
            generate ??= terrain(seed)
            if (!missing.has(id)) missing.set(id,generate(a>>4,c>>4,[],[],[]))
            before = (missing.get(id)[slot] >> 5)-1
          }
          replacement = soften(before)
          if (replacement === undefined) return
        }
        const entry = data[slot] ??= []
        entry[0] = typeof replacement === 'number' ? blockNames[replacement] : ''
        entry[1] = kind==='impact' ? 24 : rotation
      })
    }
    for (const [id,data] of dirty) storage.setItem(prefix+id,JSON.stringify(data))
    dirty.clear()
  }
  function reset () {
    for (let i=storage.length-1; i>=0; i--) {
      const name = storage.key(i)
      if (name.startsWith(prefix)) storage.removeItem(name)
    }
    sources.length = 0
    world.saved = undefined
    dirty.clear()
    pending = 0
  }
  function changed (x,y,z) {
    const id = key(x,z)
    const data = dirty.get(id) ?? JSON.parse(storage.getItem(prefix+id) || '{}')
    return data[index(x,y,z)]?.[0] != null
  }
  return { changed, snapshot, flush, reset, sent () { pending = 0 } }
}
