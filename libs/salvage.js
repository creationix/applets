import { materials } from './materials.js'
import { floorY } from './height.js'

const byKind = new Map(materials.filter(m=>m.kind!==undefined).map(m=>[m.kind,m.name]))
export const stackLimit = 32

// The host owns these piles. They have a separate budget so a chain
// reaction can't push mined items or monster rewards out of the drop list.
export function salvage (world,game) {
  const piles = game.piles
  world.salvage = stacks => {
    if (game.coop && !game.coop.hosting) return
    for (const {kind,p,count} of stacks) {
      if (!byKind.has(kind)) continue
      const old = piles.find(d=>d.kind===kind && Math.hypot(d.p[0]-p[0],d.p[1]-p[1],d.p[2]-p[2])<=5)
      if (old) {
        old.count += count
        old.due = game.now+30000
      } else {
        if (piles.length>=stackLimit) piles.shift()
        piles.push({kind,p,count,due:game.now+30000,ready:game.now+700})
      }
    }
  }
  function grant (kind,count) {
    if (byKind.has(kind) && Number.isSafeInteger(count) && count>0) {
      game.gear.collect(byKind.get(kind),game.now,count)
    }
  }
  function update (now,feet) {
    if (game.coop && !game.coop.hosting) return
    for (let i=piles.length-1;i>=0;i--) {
      const pile = piles[i]
      if (now>=pile.due) { piles.splice(i,1); continue }
      const [x,y,z] = pile.p
      // Another blast or mining the supporting block can deepen the crater.
      if (world.loaded(x,z) && y>floorY+1 && !world.solid(x,y-1,z)) {
        pile.p[1]--
        continue
      }
      if (now<pile.ready) continue
      let closest=Infinity, winner
      function check (id,pos,magnet) {
        const d = Math.hypot(x+.5-pos[0],y-pos[1],z+.5-pos[2])
        if (d<closest && d<(magnet ? 5 : 1.2)) {
          closest=d
          winner=id
        }
      }
      if (feet && game.gear.survival && !game.mobs.stats.respawn) check(null,feet,game.gear.equipped.has('magnet'))
      if (game.coop?.players) for (const [id,player] of game.coop.players) {
        if (player.survival && !player.respawning) check(id,player.feet,player.magnet)
      }
      if (winner===undefined) continue
      if (winner===null) grant(pile.kind,pile.count)
      else game.coop.award(winner,pile.kind,pile.count)
      piles.splice(i,1)
    }
  }
  game.grant = grant
  return update
}
