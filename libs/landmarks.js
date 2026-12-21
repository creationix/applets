// The same 5x5 spiral fits both a village watchtower and the castle turrets.
// Start just inside the doorway, turn right, and follow the parquet treads.
const spiral = [
  [1,2],[2,2],[2,1],[2,0],[2,-1],[2,-2],[1,-2],[0,-2],
  [-1,-2],[-2,-2],[-2,-1],[-2,0],[-2,1],[-2,2],[-1,2],[0,2]
]

export function tower (u,v,put,t,top=11) {
  const a = Math.abs(u), b = Math.abs(v), r = Math.max(a,b)
  if (r>4) return
  if (r<=3) put(0,t.parquet)
  if (r===3) {
    for (let y=1; y<top; y++) {
      if (!u && v===3 && y<=3) continue
      const slit = (!u || !v) && (y%5===0 || y%5===4)
      put(y, slit ? t.glass : a===b || y===top-1 ? t.slateBrick : t.stoneBrick)
    }
  }
  if (r<2 && (!u && !v || r===1 && Math.abs(u)+Math.abs(v)===1)) {
    for (let y=1; y<top; y++) put(y,y%4===2 ? t.lantern : t.spruce)
  }
  let hatch = false
  if (r===2) {
    for (let y=1; y<=top; y++) {
      const [x,z] = spiral[(y-1)%16]
      if (x!==u || z!==v) continue
      const [prevX,prevZ] = spiral[(y+14)%16]
      put(y,t.stair,x-prevX,z-prevZ)
      if (top-y<=3) hatch = true
    }
  }
  if (!hatch) put(top,r===4 ? t.slateBrick : t.parquet)
  if (r===4) {
    put(top+1,t.stoneBrick)
    if ((u+v)%2===0) put(top+2,a===b ? t.lantern : t.stoneBrick)
  }
  if (u===-1 && !v) put(top+1,t.treasure)
}

// Four accessible corner turrets, gatehouse, open courtyard and royal dais.
export function keep (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  const du = a-14, dv = b-10
  if (Math.max(Math.abs(du),Math.abs(dv))<=4) {
    tower(du,-dv,(y,value,dx,dz)=>put(y,value,dx*Math.sign(u),-dz*Math.sign(v)),t,v>0 ? 16 : 19)
    return
  }
  if (a<=14 && b<=10) {
    put(0,a<=1 ? t.ruby : (u+v)%4 ? t.stoneBrick : t.mossBrick)
    if (a===14 || b===10) {
      const gate = v===10 && a<=2
      const height = v===10 && a<=5 ? 12 : 8
      for (let y=1;y<=height;y++) {
        if (gate && y<=6-Math.max(0,a-1)) continue
        const band = y===height-1 || y===1
        const banner = v===10 && a===4 && y>2 && y<10
        put(y,banner ? (y===7 ? t.gold : t.ruby) : band ? t.slateBrick : t.stoneBrick)
      }
      if ((u+v)%2===0) put(height+1,t.slateBrick)
    }
    if (v===-8 && a<=4) {
      for (let y=1;y<=6-a;y++) put(y,a===0 || y===6-a ? t.gold : t.ruby)
    }
    if (v===-7 && a<=1) put(1,a ? t.gold : t.violet)
    if (a===7 && b%4===0) {
      put(1,t.quartz)
      put(2,t.lantern)
    }
  }
  if (v===11 && a<=4) {
    if (a===3) for (let y=1;y<=10;y++) put(y,y===4 ? t.lantern : t.slateBrick)
    if (a<=2) put(7-Math.max(0,a-1),t.gold)
    if (!a) put(10,t.starTile)
  }
  if (v>10 && v<=17 && a<=2) put(0,a===2 ? t.slateBrick : t.stoneBrick)
}

// Copper-roofed great library. Pillars split the aisles under a ribbed
// barrel vault. The central dome rises through the ridge of the roof.
export function library (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  if (a>13 || b>18) return
  const rib = b%5===0
  if (a<=11 && b<=15) {
    put(0,a<2 ? t.blue : a===2 ? t.gold : t.checker)
    if (a===11 || b===15) {
      const front = v===15
      for (let y=1;y<=(b===15 ? 17-Math.floor(a*.7) : 9);y++) {
        if (front && a<=2 && y<=7-Math.max(0,a-1)) continue
        const rose = b===15 && Math.abs(y-11)+a<=4
        const pane = (b===15 ? a>=6 && a<=8 : !rib && b%5!==1) && y>=3 && y<=7
        put(y,rose ? (a+Math.abs(y-11)===4 ? t.gold : t.roseTile) :
          pane ? t.glass : y===2 || y===8 ? t.copper : t.quartz)
      }
    }
    if (a===6 && rib && b<15) {
      for (let y=1;y<=14;y++) put(y,y===2 || y===10 ? t.gold : t.quartz)
    }
    if (a===10 && b<15 && !rib) for (let y=1;y<=3;y++) put(y,t.bookshelf)
    if (a>=4 && a<=8 && b===12) {
      put(1,t.spruce)
      if (a===4) put(2,t.lantern)
    }
    if (a<=2 && v===-12) {
      put(1,t.gold)
      put(2,a ? t.bookshelf : t.treasure)
    }
  }
  if (a===12 && rib) {
    for (let y=1;y<=10;y++) put(y,y===5 ? t.aquaLamp : t.stoneBrick)
  }
  const d = Math.hypot(u,v)
  if (d<6) {
    const cap = 17+Math.round(Math.sqrt(36-d*d))
    for (let y=d>4.8 ? 14 : cap-1;y<=cap;y++) {
      put(y, d<1.6 ? t.gold : !a || !b ? t.copper : y<18 ? t.glass : t.patina)
    }
  } else if (b<=16 && a<=12) {
    const roof = 18-Math.floor(a*.7)
    put(roof,rib || b===16 ? t.copper : t.patina)
    put(roof-1,rib ? t.quartz : t.spruce)
    if (rib && !a) for (let y=12;y<=16;y++) put(y,y===12 ? t.lantern : t.gold)
  }
  if (v>15 && a<=3) put(0,t.quartz)
}

// A flared observation tower. The spiral opens through the outer target ring.
// The central powder train sits three blocks beneath the bullseye.
export const targetHeight = 50
export function targetTower (u,v,put,t) {
  const r = Math.hypot(u,v)
  if (r>16) return
  const a = Math.abs(u), b = Math.abs(v)
  const spoke = !a || !b
  const rib = Math.min(a,b)<=1 || Math.abs(a-b)<=1
  for (let y=0;y<targetHeight;y++) {
    const band = (y+4)%10
    const edge = 10 + Math.max(0,4-y, y-44)
    if (y===0 || (!band && r<=11) || (y===46 && r<=14)) {
      put(y,spoke ? t.gold : r>10 ? t.copper : t.spruce)
    } else if (r>edge-1 && !(spoke && band===1 && r<=10) && r<=edge+1 && (y>4 || !spoke)) {
      put(y,rib ? y%5===0 ? t.lantern : t.slateBrick : band<3 ? t.ruby : t.glass)
    } else if (rib && r>edge && r<=edge+2 && y>4) {
      put(y,band===0 ? t.aquaLamp : t.copper)
    } else if (r<1.5 && y%5===1) put(y,t.gold)
  }
  const x = u-9
  let hatch = false
  if (Math.max(Math.abs(x),b)<=2) {
    for (let y=1;y<=targetHeight;y++) {
      const [i,j] = spiral[(y-1)%16]
      const step = x===i && v===j
      if (step) {
        const [prevX,prevZ] = spiral[(y+14)%16]
        put(y,t.stair,i-prevX,j-prevZ)
      } else put(y,!x && !v ? t.lantern : 0)
      if (step && y>targetHeight-4) hatch = true
    }
  }
  if (!hatch) put(targetHeight,r<1.5 ? t.gold : r<4 ? t.ruby : r<7 ? t.quartz :
    r<10 ? t.ruby : r<13 ? t.quartz : r<15 ? t.ruby : t.slateBrick)
  if (r>15 && rib) put(targetHeight+1,t.lantern)
}
