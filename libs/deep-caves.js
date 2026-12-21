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

export function carveDeep (x,z,vault,put,tile,route) {
  const {radius,turn,phase} = vault
  const u = turn ? z-vault.z : x-vault.x
  const v = turn ? x-vault.x : z-vault.z
  if (Math.max(Math.abs(u),Math.abs(v))>27) return
  const ripple = simplex2(u/11+phase,v/11)
  const d = Math.hypot(u,1.16*v+2*Math.sin(u/7)) + 2.4*ripple
  if (d>=radius) return
  const dome = Math.sqrt(1-(d/radius)**2)
  const roof = Math.min(-3,Math.round(-19+15*dome+2*ripple))
  const bed = Math.round(vault.y+3*(1-dome)+ripple)
  // The original dry route is carved last. Keep its floor and headroom.
  const bottom = route==null ? bed : route
  for (let y=bottom+1;y<=roof;y++) put(x,y,z,0)
  if (route==null && ripple>.68 && d>radius*.75) put(x,bed,z,tile.crystal)
}
