import { createWorld } from './world.js'
import { loadMesher } from './mesh.js'

let world, mesh
self.onmessage = async ({ data }) => {
  if (!mesh) mesh = await loadMesher()
  if (!world || data.reset) world = createWorld(data.seed, mesh, data.saved, data.open)
  const salvage = data.salvage ? [] : null
  // Send the center as soon as it's ready. Stop at a bounded amount of
  // queued geometry so a slow client can catch up before we produce more.
  let bytes = 0
  for (let i=0; ; i++) {
    const result = world(data.eye, i ? null : data.edits, data.radius, i ? null : salvage, i ? undefined : data.prediction)
    const buffers = []
    if (result) {
      buffers.push(result.occupancy.buffer, result.kinds.buffer, result.fuel.buffer)
      for (const mesh of result.meshes) if (mesh) buffers.push(mesh.buffer)
      for (const buffer of buffers) bytes += buffer.byteLength
    }
    const streaming = !!result?.remesh && i<15 && bytes<4*1024*1024
    self.postMessage({result, streaming, salvage:i ? null : salvage}, buffers)
    if (!streaming) break
  }
}
