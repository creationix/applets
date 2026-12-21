import { floorY, index } from './height.js'
import { simplex2 } from './noise.js'

// Anchor each vault on a deep junction. Leave a rock buffer between
// districts so a neighboring planner never has to guess its shape.
export function deepCave (paths,left,back,rand) {
  if (rand()>.24) return
  const choices = paths.filter(n=>n.y<=-23 && n.children &&
    Math.abs(n.x-left-56)<28 && Math.abs(n.z-back-56)<28)
  if (!choices.length) return
  const {x,y,z} = choices[Math.floor(rand()*choices.length)]
  return { x,y,z, radius:19+rand()*6, turn:rand()<.5, phase:rand()*20 }
}

export function carveDeep (x,z,vault,put,tile,route,water,lava) {
  const {radius,turn,phase} = vault
  const u = turn ? z-vault.z : x-vault.x
  const v = turn ? x-vault.x : z-vault.z
  if (Math.max(Math.abs(u),Math.abs(v))>27) return
  const ripple = simplex2(u/11+phase,v/11)
  const d = Math.hypot(u,1.16*v+2*Math.sin(u/7)) + 2.4*ripple
  // A fault cuts through one flank. Leave a pair of narrow arches
  // and the existing trail beds intact over the slot canyon.
  const gap = Math.abs(v-13-2*Math.sin(u/5+phase))
  const fault = Math.abs(u)<25 && gap<3.4+.6*ripple
  if (fault) {
    const top = Math.round(-9+3*ripple-Math.max(0,Math.abs(u)-19))
    const lip = route ?? -20
    const bridge = route!=null || Math.abs(u)<=1 || Math.abs(u+14)<=1
    for (let h=floorY+2;h<=top;h++) {
      if (bridge && (h===lip || h===lip-1)) continue
      put(x,h,z,0)
    }
    return
  }
  if (d<radius) {
    const dome = Math.sqrt(1-(d/radius)**2)
    const roof = Math.min(-3,Math.round(-19+15*dome+2*ripple))
    const bank = Math.max(vault.y,Math.min(-20,vault.y+v-1)-Math.max(0,Math.abs(u)-2))
    const bed = Math.max(bank,Math.round(vault.y+3*(1-dome)+ripple))
    // The original dry route is carved last. Keep its floor and headroom.
    const bottom = route==null ? bed : route
    for (let y=bottom+1;y<=roof;y++) put(x,y,z,0)
    // A recessed lake with basalt islands. Never put a source on a
    // dry trail or where the canyon could drain the lake.
    const island = Math.hypot(u+9,v-4)
    if (route==null && gap>4.5 && Math.hypot(u+9,(v-3)*1.45)+ripple<10) {
      const land = island<2.5 || Math.hypot(u+15,v-1)<1.8
      const surface = floorY+2
      for (let h=surface;h<=bed;h++) put(x,h,z,0)
      if (land) {
        for (let h=surface;h<=surface+1;h++) put(x,h,z,tile.basalt)
      } else {
        put(x,surface-1,z,u===-6 && v===4 ? tile.treasure : tile.basalt)
        lava?.(x,surface,z)
      }
    } else if (route==null && d>6 && v<9 && Math.abs(v+5)>2 && Math.abs(u-8)>2) {
      // Clusters of tapered, facing spires. A broken mineral vein runs
      // down each side, with the occasional complete limestone column.
      const a = u + Math.round(2*Math.sin(v/6+phase))
      const b = v + Math.round(2*Math.sin(u/7-phase))
      const r = Math.hypot(a-8*Math.round(a/8),b-9*Math.round(b/9))
      const taper = Math.max(0,1-r/2.8)
      const rise = Math.floor((9+6*ripple)*taper)
      const drop = Math.floor((8-5*ripple)*taper)
      for (let k=1;k<=rise;k++) put(x,bed+k,z,k===rise || (k+u)%5===0 ? tile.crystal : tile.marble)
      for (let k=0;k<drop;k++) put(x,roof-k,z,k===drop-1 || (k-v)%5===0 ? tile.crystal : tile.limestone)
    }
  }

  // Climb an exposed rib. At the landing a tunnel splits around a
  // pillar, rejoins the balcony and continues to a vertical spring.
  if (u===6 && v===-10 && (route==null || route<-17)) {
    for (let h=-16;h<=-10;h++) put(x,h,z,0)
    put(x,-10,z,tile.crystal)
    water?.push(index(x,-11,z))
  }
  const climb = Math.abs(u)<=8 && Math.abs(v+5)<=1
  const landing = Math.abs(u-8)<=1 && v<=-5 && v>=-20
  const fork = Math.abs(u)<=13 && Math.abs(v+19+2*Math.sin(u/5+phase))<=1.7
  const loop = Math.abs(u)<=9 && Math.abs(v+19-5*Math.cos(u/6))<=1.6
  const ruin = Math.abs(u+15)<=5 && Math.abs(v+18)<=4
  if (!climb && !landing && !fork && !loop && !ruin) return
  const level = climb ? Math.min(-13,vault.y+u+8) : -13
  if (route!=null && route>=level-4) return
  for (let h=1;h<=4;h++) put(x,level+h,z,0)
  put(x,level-1,z,tile.shale)
  put(x,level,z,tile.limestone)
  if (u===8 && v===-10) put(x,level,z,tile.crystal)
  if (ruin) shrine(u+15,v+18,ripple,tile,(h,stone)=>put(x,level+h,z,stone))
}

// A broken colonnade faces the lake. The east aisle joins the gallery.
function shrine (a,b,wear,t,place) {
  const edge = Math.abs(b)===4
  const pillar = edge && a%4===0
  const broken = wear<-.18
  place(0,Math.abs(a)+Math.abs(b)<=2 ? t.starTile : wear<0 ? t.mossBrick : t.slateBrick)
  for (let h=1;h<=6;h++) {
    let block = 0
    if (a===-5 || (pillar && (!broken || h<=2))) block = h===1 || h===5 ? t.slateBrick : t.stoneBrick
    if (edge && !broken && (h===5 || (h===4 && a%2))) block = t.mossBrick
    if (h===6 && (b<0 || a<-2) && !broken) block = t.slateBrick
    if (pillar && h===3 && !broken) block = t.aquaLamp
    place(h,block)
  }
  if (b===0 && a===-3) {
    place(1,t.patina)
    place(2,t.treasure)
  }
}

// Run a second stair from the upper fork to a dry clearing. Keep the
// stair above any lower tunnels with enough headroom for both routes.
export function escapeRoute (vault,left,back,start,suitable,slot,clearance,floor) {
  const {x,z,turn,phase} = vault
  for (const u of [8,4,0,-4,-8,12]) {
    const v = u===8 ? -18 : Math.round(-19-2*Math.sin(u/5+phase))
    for (const [du,dv] of [[0,1],[-1,0]]) {
      if (du && u!==12) continue
      const dx = turn ? dv : du, dz = turn ? du : dv
      const a=x+(turn?v:u), b=z+(turn?u:v)
      for (let length=52;length>=23;length-=3) {
        const X=a-length*dx, Z=b-length*dz
        if (Math.max(Math.abs(X-left-56),Math.abs(Z-back-56))>46 ||
          Math.hypot(X-start.x,Z-start.z)<28 || !suitable(X,Z) || !suitable(X+8*dx,Z+8*dz)) continue
        const height = k => 8-Math.min(12,k)-Math.round(9*Math.max(0,k-12)/(length-12))
        let valid = true
        for (let k=0;k<=length && valid;k++) for (let side=-1;side<=1;side++) {
          const s=slot(X+k*dx+side*dz,Z+k*dz-side*dx)
          if (clearance[s] && floor[s]+4>=height(k)) valid=false
        }
        if (valid) return {x:X,z:Z,dx,dz,length,height}
      }
    }
  }
}
