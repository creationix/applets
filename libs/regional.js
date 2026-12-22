// Local +V points out of the entrance. The generator turns the whole lot,
// including the path, toward lower ground.
export function mill (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  const r = Math.round(Math.hypot(u,v))
  if (r<=4) put(0,t.stoneBrick)
  for (let y=1;y<=11;y++) {
    const wall = y<=5 ? 4 : 3
    if (r!==wall || (!u && v>0 && y<=2)) continue
    const band = y===5 || y===6 || y===11
    const window = (!a || !b) && (y===3 || y===8 || y===9)
    put(y,band ? t.spruce : window ? t.glass : y<=2 ? t.cobblestone : a===b ? t.oakLog : t.quartz)
  }
  if (r<=4) {
    put(12+4-r,r===0 ? t.lantern : t.redBrick)
    if (r<4) put(15-r,t.spruce)
  }
  if (v===-2 && a<=2) put(1,!u ? t.loom : a===1 ? t.barrel : t.hay)
  if (v===-2 && u===2) put(2,t.treasure)
  if (u===-2 && !v) for (let y=1;y<=5;y++) put(y,y===3 ? t.lantern : t.oakLog)
  if (v===5 && a>=3 && a<=4) put(1,t.hay)
  // A solid axle and four stepped canvas sails with a timber leading edge.
  if (!u && v>=3 && v<=6) put(10,v===6 ? t.gold : t.oakLog)
  if (v!==5) return
  for (let h=-6;h<=6;h++) {
    const d = Math.max(a,Math.abs(h))
    const width = Math.abs(a-Math.abs(h))
    const trailing = (a>Math.abs(h))===(u*h>0)
    if (!d) continue
    if (!width || (width===1 && (d===1 || !trailing))) put(10+h,t.spruce)
    if (d>=3 && width && width<=3 && trailing && a && h) {
      put(10+h,d===6 ? t.ruby : t.quartz)
    }
  }
}

export function lodge (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  // A stair from the forest floor ends at a raised veranda.
  if (a<=1 && v>=5 && v<=7) put(8-v,t.stair)
  if (a<=4 && b<=4) {
    if (a===4 && b===4 || a===3 && b===2) {
      for (let y=1;y<=4;y++) put(y,y===1 ? t.mossBrick : t.oakLog)
    }
    put(4,v===4 && a<=1 ? t.stair : t.parquet)
    if ((a===4 || b===4) && !(v===4 && a<=1)) {
      put(5,t.spruce)
      if (a===4 && b===4) put(6,t.lantern)
    }
  }
  if (a<=3 && b<=2 && (a===3 || b===2) && !(v===2 && !a)) {
    for (let y=5;y<=11-a;y++) {
      const window = (a===3 ? !v : a===2) && (y===6 || y===7)
      put(y,a===3 && b===2 ? t.oakLog : window ? t.glass : t.strippedOak)
    }
  }
  if (a<=4 && b<=3) {
    put(12-a,t.spruce)
    put(11-a,a===4 ? t.oakLog : t.spruce)
    if (!a && v===3) put(10,t.lantern)
  }
  if (v===-1 && a<=2) put(5,[t.craftingTable,t.bookshelf,t.barrel][a])
  if (a===2 && v===-1 && u>0) put(6,t.treasure)
  if (u===-3 && v===-3) {
    for (let y=1;y<=10;y++) put(y,y===6 ? t.furnaceOn : t.cobblestone)
  }
  if (v===-2 && a===2) put(1,t.oakLog)
  if (v===-1 && a===2) put(1,t.oakLog)
  if (v===-3 && u===3) put(1,t.barrel)
}

// A small trail shelter with deep eaves and a chimney on one side.
export function chalet (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  if (a<=3 && b<=3) {
    put(0,t.parquet)
    if (a===3 || b===3) {
      for (let y=1;y<=7-a;y++) {
        if (!u && v===3 && y<=2) continue
        const window = y===2 && (a===3 ? b<=1 : a===2)
        put(y,window ? t.glass : a===3 || y===1 ? t.spruce : t.strippedOak)
      }
    }
  }
  if (a<=4 && b<=4) {
    put(7-a,t.spruce)
    put(8-a,t.snow)
  }
  if (u===2 && v===-2) {
    for (let y=1;y<=8;y++) put(y,y===1 ? t.furnaceOn : t.stoneBrick)
  }
  if (v===4 && a<=2) {
    put(0,t.spruce)
    if (a===2) for (let y=1;y<=4;y++) put(y,t.oakLog)
    if (a===1) put(3,t.lantern)
  }
  if (u===-2 && v===-2) put(1,t.treasure)
  if (u===-1 && v===-2) put(1,t.craftingTable)
}

// Snow-line observatory. The copper dome opens along a glass meridian.
export function observatory (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v)
  const r = Math.round(Math.hypot(u,v))
  if (r>6) return
  put(0,r===6 ? t.slateBrick : a===b ? t.gold : t.checker)
  if (r===5) {
    for (let y=1;y<=5;y++) {
      if (v>0 && a<=1 && y<=3) continue
      put(y,y===5 ? t.copper : (y===2 || y===3) && a && b ? t.glass : t.stoneBrick)
    }
  }
  if (r===6 && (!a || !b || a===b) && !(v>0 && !a)) {
    for (let y=1;y<=5;y++) put(y,y===5 ? t.aquaLamp : t.slateBrick)
  }
  if (r<=5) {
    const h = [12,12,11,10,9,7][r]
    const rim = [12,11,10,9,7,6][r]
    for (let y=rim;y<=h;y++) put(y,!a ? t.glass : a===1 || !b ? t.copper : t.patina)
    if (a>=2 && h>=9) put(h+1,t.snow)
  }
  if (!u && !v) for (let y=1;y<=3;y++) put(y,y===2 ? t.gold : t.slateBrick)
  if (!u && v>=-2 && v<=3) {
    const y = 4+Math.floor(v/2)
    put(y,v===3 ? t.aquaLamp : v%2 ? t.copper : t.gold)
    if (v===0 || v===2) put(y-1,t.copper)
  }
  if (v===-3 && a<=2) put(1,!a ? t.treasure : t.bookshelf)
  if (v===5 && a===2) put(1,t.lantern)
}

// A village square. The bell canopy stands over the middle, with a
// stall and lamps around the paving.
export function plaza (u,v,put,t) {
  const a = Math.abs(u), b = Math.abs(v), r = Math.max(a,b)
  if (r>6) return
  if (r<=5) put(0,r<=1 || (a+b)%2 ? t.stoneBrick : t.cobblestone)
  if (a===2 && b===2) for (let y=1;y<=5;y++) put(y,y===5 ? t.spruce : t.oakLog)
  if (r<=3 && r>=1) put(r===3 ? 5 : 6,t.spruce)
  if (!u && !v) put(6,t.lantern)
  if (a===5 && b===5) {
    put(1,t.cobblestone)
    put(2,t.lantern)
  }
  if (u===4 && b<=1) put(1,[t.barrel,t.craftingTable,t.hay][v+1])
}
