// Keep the active world's journal in memory. One IndexedDB transaction per
// turn commits changed columns, inventory and checkpoint together.
export async function saveStore (prefix, keys, notify) {
  const db = await new Promise((resolve,reject)=>{
    const req = indexedDB.open('craft-saves',1)
    req.onupgradeneeded = () => req.result.createObjectStore('records')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  db.onversionchange = () => db.close()
  const data = new Map(), pending = new Set()
  const legacy = new Map()
  for (const name of Object.keys(localStorage)) {
    if (keys.includes(name) || (prefix && name.startsWith(prefix))) legacy.set(name,localStorage.getItem(name))
  }
  await new Promise((resolve,reject)=>{
    const tx = db.transaction('records','readonly')
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = resolve
    const store = tx.objectStore('records')
    if (prefix) {
      const req = store.openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'))
      req.onsuccess = () => {
        const cursor = req.result
        if (!cursor) return
        data.set(cursor.key,cursor.value)
        cursor.continue()
      }
    }
    for (const key of keys) {
      const req = store.get(key)
      req.onsuccess = () => { if (req.result!==undefined) data.set(key,req.result) }
    }
  })
  let scheduled = false, retry, failed = false
  function change (key) {
    pending.add(key)
    if (scheduled || retry) return
    scheduled = true
    queueMicrotask(commit)
  }
  function commit () {
    scheduled = false
    if (!pending.size) return
    const batch = [...pending]
    pending.clear()
    let tx
    function delayed () {
      for (const name of batch) pending.add(name)
      failed = true
      notify('Save delayed on this device. Keep playing here while Craft retries. Check free space.')
      if (!retry) retry = setTimeout(()=>{ retry = null; commit() },2000)
    }
    try {
      tx = db.transaction('records','readwrite')
      const store = tx.objectStore('records')
      for (const name of batch) {
        if (data.has(name)) store.put(data.get(name),name)
        else store.delete(name)
      }
    } catch {
      tx?.abort()
      delayed()
      return
    }
    tx.onabort = delayed
    tx.oncomplete = () => {
      // Free localStorage only after its replacement has committed.
      for (const name of batch) if (legacy.has(name)) {
        if (localStorage.getItem(name)===legacy.get(name)) localStorage.removeItem(name)
        legacy.delete(name)
      }
      if (failed && !pending.size) { failed = false; notify('') }
    }
  }
  for (const [key,value] of legacy) {
    if (!data.has(key)) data.set(key,value)
    change(key)
  }
  return {
    keys:()=>data.keys(),
    getItem:key=>data.get(key) ?? null,
    setItem (key,value) {
      if (value===data.get(key)) return
      data.set(key,value)
      change(key)
    },
    removeItem (key) { data.delete(key); change(key) }
  }
}
