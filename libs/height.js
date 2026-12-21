// Keep the original Y=0..31 slots stable. The underground slice follows
// the four upper slices in storage, so old builds retain their coordinates.
export const floorY = -16
export const ceiling = 64
export const layers = ceiling - floorY
export const editable = y => y > floorY && y < ceiling
export const index = (x,y,z) => (x&15) + (z&15)*16 + (y<0 ? y+layers : y)*256
export const slotY = slot => (slot>>8) >= ceiling ? (slot>>8)-layers : slot>>8
export const maskSize = Math.ceil(layers/32)*256
export const word = slot => (slot&255) + (slot>>13)*256
export const bit = slot => 1 << ((slot>>8)&31)
export const surface = (mask,i) => mask[i+256] ? 64-Math.clz32(mask[i+256]) : 32-Math.clz32(mask[i])
