import { createWorld } from './world.js'
import { loadMesher } from './mesh.js'

let world
self.onmessage = async ({ data }) => {
  if (!world) world = createWorld(data.seed, await loadMesher())
  const result = world(data.eye, data.chaos, data.hunting)
  self.postMessage(result, result ? [result.occupancy.buffer, ...result.meshes.map(m => m.buffer)] : [])
}
