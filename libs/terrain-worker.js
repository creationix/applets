import { createWorld } from './world.js'
import { loadMesher } from './mesh.js'

let world, mesh
self.onmessage = async ({ data }) => {
  if (!mesh) mesh = await loadMesher()
  if (!world || data.reset) world = createWorld(data.seed, mesh)
  const result = world(data.eye, data.chaos, data.hunting, data.edits, data.playground)
  self.postMessage(result, result ? [result.occupancy.buffer, ...result.meshes.map(m => m.buffer)] : [])
}
