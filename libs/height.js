// Append underground slices in descending order, keeping rows within
// each slice bottom-up so existing saved block addresses stay stable.
export const floorY = -32
export const ceiling = 64
export const layers = ceiling - floorY
export const editable = y => y > floorY && y < ceiling
const row = y => y>=0 ? y : ceiling + ((-1-y)&~15) + (y&15)
export const index = (x,y,z) => (x&15) + (z&15)*16 + row(y)*256
export function slotY (slot) {
  const r = slot>>8
  return r<ceiling ? r : (r&15)-16-((r-ceiling)&~15)
}
export const maskSize = Math.ceil(layers/32)*256
export const word = slot => (slot&255) + (slot>>13)*256
export const bit = slot => 1 << ((slot>>8)&31)
export const surface = (mask,i) => mask[i+256] ? 64-Math.clz32(mask[i+256]) : 32-Math.clz32(mask[i])
