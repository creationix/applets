export function strikePose (game,eye,yaw) {
  const job = game.mining
  const attack = game.mobs.stats?.swing - game.now
  if (!job && !(attack>0)) return
  const tool = job?.held || game.gear.held
  if (!job) return {tool,phase:1-attack/340,pitch:0,aim:0}
  const [x,y,z] = job.p
  const dx = x+.5-eye[0], dz = z+.5-eye[2]
  const phase = ((game.now-job.start)%350)/Math.min(350,job.duration)
  const pitch = Math.atan2(y+.5-eye[1],Math.hypot(dx,dz))
  const aim = Math.hypot(dx,dz)<.3 ? 0 : Math.atan2(dx,dz)-yaw
  return {tool,phase,pitch,aim}
}

// Tool coordinates pivot at the palm. The long axis is +Y, the edge faces +Z.
// Tracked controllers supply the actual swing in XR.
export function heldTool (box,id,x,y,z,yaw,pitch,stroke,tracked) {
  const tilt = pitch + (tracked ? .85 : .18+stroke*1.04)
  const c = Math.cos(tilt), s = Math.sin(tilt)
  const u = Math.cos(yaw), v = Math.sin(yaw)
  const edge = 0xd6faff, steel = 0x78b0c9, dark = 0x304861
  const brass = 0xffbc4b, oak = 0xb16936
  function part (up,out,w,h,l,color,angle=0) {
    const forward = s*up+c*out
    box(x+v*forward,y+c*up-s*out,z+u*forward,w,h,l,color,yaw,tilt+angle)
  }
  if (id==='shears') {
    for (const side of [-1,1]) {
      const gap = side*(.097-.064*stroke)
      part(.065,-gap,.068,.15,.069,0xdb5339)
      part(.219,gap,.043,.255,.052,edge,gap*3)
    }
    part(.136,0,.098,.065,.065,brass)
    return
  }
  part(.145,0,.063,.61,.063,oak)
  part(-.137,0,.082,.052,.082,brass)
  part(.135,0,.074,.07,.074,0x673d2c)
  if (id==='sword') {
    part(.18,0,.088,.067,.34,brass)
    part(.455,0,.055,.5,.117,steel)
    part(.455,.063,.042,.5,.026,edge)
    part(.73,0,.048,.067,.073,edge)
  } else if (id==='shovel') {
    part(.37,0,.091,.13,.091,dark)
    part(.51,0,.23,.21,.055,steel)
    part(.63,0,.15,.05,.052,edge)
    part(.67,0,.07,.035,.048,edge)
  } else if (id==='axe') {
    part(.42,.035,.112,.147,.245,dark)
    part(.412,.158,.096,.211,.12,steel)
    part(.41,.231,.065,.262,.048,edge)
    part(.42,0,.127,.066,.074,brass)
  } else if (id==='pick') {
    part(.446,0,.105,.093,.36,steel)
    part(.444,0,.124,.115,.10,brass)
    for (const side of [-1,1]) {
      part(.407,.212*side,.084,.079,.109,steel)
      part(.35,.289*side,.057,.07,.106,edge)
    }
  }
}
