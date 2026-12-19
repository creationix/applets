// One instance per worker. Copy the result before the next call reuses it.
export async function loadMesher () {
  const response = await fetch(new URL('./mesh.wasm', import.meta.url))
  if (!response.ok) throw new Error('Cannot load mesh.wasm')
  const { memory, chunk_ptr, mesh_ptr, generate_mesh } =
    (await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports
  const input = new Uint16Array(memory.buffer, chunk_ptr(), 18 ** 3)
  return fill => {
    fill(input)
    const n = generate_mesh()
    return new Float32Array(memory.buffer, mesh_ptr(), n).slice()
  }
}
