import { faceMap } from './orientation.js'

// One instance per worker. Copy the result before the next call reuses it.
export async function loadMesher () {
  const response = await fetch(new URL('./mesh.wasm', import.meta.url))
  if (!response.ok) throw new Error('Cannot load mesh.wasm')
  const { memory, faces_ptr, chunk_ptr, mesh_ptr, generate_mesh } =
    (await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports
  new Uint8Array(memory.buffer, faces_ptr(), faceMap.length).set(faceMap)
  const input = new Uint16Array(memory.buffer, chunk_ptr(), 18 ** 3)
  return fill => {
    fill(input)
    const n = generate_mesh()
    return new Float32Array(memory.buffer, mesh_ptr(), n).slice()
  }
}
