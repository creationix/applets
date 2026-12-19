import generateMeshJs from './gen-chunk-mesh.js'

/** @type {(chunk: Uint16Array) => Float32Array} */
let generate = generateMeshJs

/** Load the Encantis mesher. Falls back to the JS mesher if wasm cannot start. */
export async function loadMesher () {
  try {
    const bytes = await (await fetch(new URL('./mesh.wasm', import.meta.url))).arrayBuffer()
    const { memory, chunk_ptr, mesh_ptr, generate_mesh } = (await WebAssembly.instantiate(bytes)).instance.exports
    generate = chunk => {
      new Uint16Array(memory.buffer, chunk_ptr(), 4096).set(chunk)
      const n = generate_mesh()
      return new Float32Array(memory.buffer, mesh_ptr(), n).slice()
    }
  } catch {
    generate = generateMeshJs
  }
}

/**
 * @param {Uint16Array} chunk
 * @returns {Float32Array}
 */
export default function generateMesh (chunk) {
  return generate(chunk)
}
