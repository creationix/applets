import { slotY } from './height.js'
import { blocks } from './blocks.js'

// Search on a pet, never on a render tick. Keep both headroom and support
// in the search. Only target covered chests, never a landmark’s visible loot.
const directions = [[1,0],[0,1],[-1,0],[0,-1]]
export function findTrail (world,liquids,p) {
  const goals = new Map()
  for (const c of world.columns.values()) {
    if (!c.treasures) continue
    for (const slot of c.treasures) {
      const x = c.x*16+(slot&15), y = slotY(slot), z = c.z*16+((slot>>4)&15)
      const d = Math.hypot(x-p[0],y-p[1],z-p[2])
      if (d>38 || d<5 || !world.loaded(x,z) || world.kindAt(x,y,z)!==blocks.treasure.index) continue
      let surface = y+1
      while (surface<=y+7 && world.solid(x,surface,z)) surface++
      const cover = world.kindAt(x,surface-1,z)
      if (surface<y+5 || (cover!==blocks.grass.index && cover!==blocks.snow.index && cover!==blocks.stone.index)) continue
      if (world.solid(x,surface,z) || world.solid(x,surface+1,z) || liquids.get(x,surface,z)) continue
      goals.set([x,surface,z].join(),{y,d:Math.abs(d-26)})
    }
  }
  if (!goals.size) return
  // One bounded flood fill finds reachable alternatives behind steep slopes.
  const {solid,loaded} = world
  const start = p.map(Math.floor)
  let best, score = Infinity
  const queue = [start], parents = [-1]
  const seen = new Set([start.join()])
  for (let i=0;i<queue.length && i<4200;i++) {
    const [x,y,z] = queue[i]
    for (const [dx,dz] of directions) {
      const a = x+dx, b = z+dz
      if (!loaded(a,b)) continue
      const floor = solid(a,y,b) ? y+1 : solid(a,y-1,b) ? y : y-1
      const key = a+','+floor+','+b
      if (seen.has(key)) continue
      if ((floor>y && solid(x,y+2,z)) || (floor<y && solid(a,y+1,b))) continue
      seen.add(key)
      if (!solid(a,floor-1,b) || solid(a,floor,b) || solid(a,floor+1,b) ||
          liquids.get(a,floor,b)) continue
      const goal = goals.get(key)
      if (goal && goal.d<score) {
        const path = [[a,floor,b]]
        for (let j=i;j>=0;j=parents[j]) path.push(queue[j])
        if (path.length<=80) {
          best = {path:path.reverse(),chest:[a,goal.y,b],step:1,depth:floor-goal.y-1}
          score = goal.d
          if (score<5) return best
        }
      }
      queue.push([a,floor,b])
      parents.push(i)
    }
  }
  return best
}

export function fox (box,m,wave,blink,now) {
  const ginger=0xe96823, cream=0xffedc9, dark=0x342434
  const wag = Math.sin(now*(m.petUntil>now ? .021 : .005)+m.x)*.26
  box(0,.45,0,.5,.42,.82,ginger)
  box(0,.44,.34,.42,.4,.2,cream)
  box(0,.73,.36,.61,.45,.5,ginger)
  box(0,.62,.63,.34,.17,.22,cream)
  box(0,.68,.749,.126,.085,.064,dark)
  box(0,.55,-.56,.26,.26,.49,ginger,wag,.42)
  box(-.32*Math.sin(wag),.69,-.87,.245,.25,.24,cream,wag,.42)
  for (const side of [-1,1]) {
    box(side*.21,.99,.3,.16,.19,.13,dark)
    box(side*.21,.96,.38,.112,.124,.05,0xffb483)
    box(side*.177,.762,.619,.071,blink ? .015 : .085,.025,dark)
    box(side*.219,.636,.606,.159,.092,.055,cream)
    for (const end of [-1,1]) {
      const step = side*end*wave
      const lift = .09*Math.max(0,step)
      box(side*.16,.258+lift,end*.24+.105*step,.133,.255,.135,ginger)
      box(side*.16,.091+lift,end*.24+.105*step,.145,.167,.16,dark)
    }
  }
}
