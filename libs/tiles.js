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
// Architectural finishes, in the same order as the appended block IDs.
function brick (base, joint, moss = false) {
  return tile((x,y,n) => {
    const a = (x + (y&4))%8
    if (moss && (x*3+y*5+n)%17 < 6 && (y<5 || x>10)) return shade(0x476038,n)
    if (!a || !(y%4)) return shade(joint,n*.34)
    return shade(base,n*.55 + (a===1 || y%4===1 ? 14 : 0))
  })
}
function board (base) {
  return tile((x,y,n) => shade(base, !((x+4*(y>>2))%16) || !(y%4) ? -31 : (y%4===1 ? 17 : 0)+n*.4))
}
function panel (base) {
  return tile((x,y,n) => {
    const a=x%8,b=y%8
    return shade(base, a===0 || b===0 ? -32 : a===1 || b===1 ? 33 : n*.45)
  })
}
function lamp (core, edge) {
  return tile((x,y,n) => {
    const d=Math.max(Math.abs(x-7.5),Math.abs(y-7.5))
    if (d>6 || (d>3 && (x===y || x+y===15))) return 0x46314a
    if (d>5 || x===3 || x===12) return edge
    return shade(core,n*.24)
  })
}
extraTiles.push(
  brick(0x85848a,0x535561), brick(0x797f78,0x454f43,true),
  brick(0x373649,0x202031), brick(0xb4503c,0xcc9475),
  board(0x70482e), board(0xe69498),
  tile((x,y,n) => shade(0xddd6cf, !x || !y ? -24 : n*.55)),
  panel(0xb56038), panel(0x339784), panel(0xd89d24),
  tile((x,y,n) => shade(((x>>3)^(y>>3)) ? 0xe0dbcc : 0x272538,n*.36)),
  tile((x,y,n) => {
    const a=(x+y)&15,b=(x-y)&15
    return shade(0x974622, !a || !b ? -20 : ((a<8) === (b<8) ? a : b)*2+n*.55)
  }),
  lamp(0xf4db79,0xcf7335), lamp(0x80f4ef,0x2a8caa),
  tile((x,y) => {
    const a=Math.abs(x-7.5), b=Math.abs(y-7.5)
    if (a+b===7 || a===b || a>7 || b>7) return 0x292238
    return a+b<4 ? 0xffce69 : a+b<7 ? 0xe9466a : 0x4661bd
  }),
  tile((x,y) => {
    const a=Math.abs(x-7.5),b=Math.abs(y-7.5)
    return a*b<5 && a+b<8 ? 0xffde72 : a+b===9 ? 0x4877c0 : 0x282456
  }),
  ...[0xce2738,0xe87523,0xf0c52b,0x76b630,0x20b7b7,0x315dc2,0x8742bf,0xe16eaa]
    .map(rgb => tile((x,y,n) => shade(rgb,n*.55-10+((x+y)&1)*5)))
)
extraTiles.push(tile((x,y,n) => {
  const streak = (x + y) % 16
  if (streak === 4 || (streak === 7 && x < 8)) return 0xd5fcff
  return shade(x===0 || y===15 ? 0x579ac9 : 0x82c4ec, n*.38)
}))
// Bedded sandstone, fossil limestone, shale, veined marble and two
// coarse igneous rocks. Keep the grain aligned across tile edges.
extraTiles.push(
  tile((x,y,n) => shade(0xc78645,n*.5+((y+Math.round(1.4*Math.sin(x*Math.PI/8)))&3)*8)),
  tile((x,y,n) => shade(n<3 ? 0x98896e : 0xc7b999,n*.65-(y%8===0 ? 19 : 0))),
  tile((x,y,n) => shade(0x445468,n*.4+(y%4===0 ? -18 : y%4===1 ? 12 : 0))),
  tile((x,y,n) => {
    const line = (x+y+Math.round(2*Math.sin(y*Math.PI/4)+n/28))&15
    return shade(line===0 ? 0x8696a3 : line<3 ? 0xb5c5ca : 0xd6dede,n*.5)
  }),
  tile((x,y,n) => shade(n<6 ? 0x563d41 : n>37 ? 0xc59581 : 0xa15f52,n)),
  tile((x,y,n) => shade(n>39 ? 0x6c8279 : n<9 ? 0x142022 : 0x263737,n*.65))
)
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
