import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { blocks } from '../libs/blocks.js'
import { faceMap, orientation, rotations } from '../libs/orientation.js'

const wasm = await readFile(new URL('../libs/mesh.wasm', import.meta.url))
const { memory, faces_ptr, chunk_ptr, mesh_ptr, generate_mesh } =
  (await WebAssembly.instantiate(wasm)).instance.exports
new Uint8Array(memory.buffer, faces_ptr(), faceMap.length).set(faceMap)
const input = new Uint16Array(memory.buffer, chunk_ptr(), 18 ** 3)
const axes = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]]
const seen = new Set()
for (const [top, normal] of axes.entries()) {
  for (const [front, toward] of axes.entries()) {
    if ((front >> 1) === (top >> 1)) continue
    const eye = normal.map((n, i) => 0.5 + n * 3 + toward[i] * 4)
    for (const block of [blocks.furnace, blocks.craftingTable, blocks.barrel]) {
      const id = orientation([0,0,0], normal, eye, block.index)
      seen.add(id)
      const m = rotations[id]
      input[1 + 18 + 324] = ((block.index + 1) << 5) | id
      const count = generate_mesh()
      assert.equal(count, 36 * 4)
      const data = new Float32Array(memory.buffer, mesh_ptr(), count)
      for (let i = 0; i < count; i += 4) {
        const meta = data[i + 3], side = (meta >> 16) & 7
        if (side === top) assert.equal(meta & 63, block[2])
        if (side === (top ^ 1)) assert.equal(meta & 63, block[3])
        if (side !== front) continue
        const bench = block === blocks.craftingTable
        assert.equal(meta & 63, block[bench ? 4 : 5])
        const local = [0,1,2].map(k => normal.reduce((sum, _, j) =>
          sum + (data[i+j] - 0.5) * m[k*3+j], 0))
        assert.equal((meta >> 6) & 31, 0.5 - local[1])
        assert.equal((meta >> 11) & 31, 0.5 + local[0] * (bench ? 1 : -1))
      }
    }
  }
}
assert.equal(seen.size, 24)
console.log('All 24 orientations passed for barrel, bench and furnace meshes')

for (const faces of Object.values(blocks)) {
  input[1+18+324] = ((faces.index+1)<<5)|24
  const count = generate_mesh()
  assert.equal(count, faces===blocks.stair ? 240 : 144)
  const data = new Float32Array(memory.buffer, mesh_ptr(), count)
  for (let i=3; i<count; i+=4) {
    const meta = data[i]
    assert.equal(meta>>23 ? 16 : (meta & 63) | ((meta >> 15) & 64), faces[(meta>>16)&7])
  }
}
console.log('Every block face matches its Wasm texture')

for (const rotation of [8,9,10,11]) {
  input[1+18+324] = ((blocks.stair.index+1)<<5)|rotation
  const n = generate_mesh()
  const data = new Float32Array(memory.buffer,mesh_ptr(),n)
  const heights = new Set()
  for (let i=0;i<n;i+=4) {
    const meta = data[i+3]
    assert.ok(meta & (1<<22))
    if (((meta>>16)&7)!==2) continue
    const height = data[i+1]
    heights.add(height)
    const axis = rotation<10 ? 0 : 2
    const uphill = (data[i+axis]-.5)*(rotation%2 ? -1 : 1)
    assert.ok(height===1 ? uphill>=0 : uphill<=0)
  }
  assert.deepEqual(heights,new Set([.5,1]))
}
console.log('Both stair treads face uphill in all four rotations')
