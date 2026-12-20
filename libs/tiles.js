// Original 16px tiles after the 32 image layers. The picker and the
// renderer both use these pixels, including on offline devices.
const size = 16
function tile (color) {
  const pixels = new Uint8Array(size*size*4)
  for (let i=0; i<size*size; i++) {
    const noise = ((i*12347 ^ i*713) >>> 4) % 45
    const rgb = color(i%size, i>>4, noise)
    pixels.set([rgb>>16,(rgb>>8)&255,rgb&255,255],i*4)
  }
  return pixels
}
const shade = (color,n) => color + 0x010101*Math.floor(n)
function basalt (x,y,n) {
  const seam = (x + 2*(y>>2))%8 === 0 || (y%4===0 && n<21)
  return shade(seam ? 0x242435 : 0x383747, n*.58)
}
function crystal (x,y,n) {
  const d = Math.abs(x-7) + Math.abs(y-7)
  if (d>7) return basalt(x,y,n)
  if (d===7) return 0x177f92
  if (d<=2 || (x<6 && y<7)) return 0xc0fff3
  return y<8 ? 0x46ebd9 : 0x1eb3c6
}
function chest (x,y,n,top) {
  if (x<1 || x>14 || y<1 || y>14) return 0x412538
  if (!top && x>=6 && x<=9 && y>=5 && y<=9) return y===8 ? 0x66381c : 0xffef8c
  if (x===2 || x===13 || (top ? y===2 || y===13 : y===6)) return 0xffc247
  if (y===7 && !top) return 0x482736
  return shade(y%4===0 ? 0x793b24 : 0x9b4721,n*.83)
}
export const extraTiles = [
  tile((x,y,n) => shade(0x29592f,n)),
  tile((x,y,n) => shade(y>12 ? 0xb2cce1 : 0xd6e6ef,n*.35)),
  tile(basalt),
  tile((x,y,n) => shade(0xd8b776,n*.85)),
  tile((x,y,n) => shade(0x104333,n*.86+(x+y)%3*6)),
  tile(crystal),
  tile((x,y,n) => chest(x,y,n,false)),
  tile((x,y,n) => chest(x,y,n,true))
]
const icons = new Map()
export function tileIcon (layer) {
  if (!icons.has(layer)) {
    const image = document.createElement('canvas')
    image.width = image.height = size
    image.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(extraTiles[layer-32]),size,size),0,0)
    icons.set(layer,'url('+image.toDataURL()+')')
  }
  return icons.get(layer)
}
