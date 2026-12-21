import { createWorld } from './world.js'
import { loadMesher } from './mesh.js'

let world, mesh
self.onmessage = async ({ data }) => {
  if (!mesh) mesh = await loadMesher()
  if (!world || data.reset) world = createWorld(data.seed, mesh, data.saved)
  const result = world(data.eye, data.chaos, data.hunting, data.edits, data.playground, data.radius)
  const buffers = result ? [result.occupancy.buffer, ...result.meshes.filter(Boolean).map(m => m.buffer)] : []
  if (result?.kinds) buffers.push(result.kinds.buffer, result.fuel.buffer)
  self.postMessage(result, buffers)
}
