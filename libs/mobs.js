import { tactics, sense, crash, ranged } from './tactics.js'
import { blastRadius } from './crater.js'
import { aim } from './ray.js'
import { defuse, pursue, strike } from './combat.js'
import { seededRandom } from './noise.js'
import { findTrail } from './fox.js'
import { ceiling, surface as groundHeight, slotY } from './height.js'
import { makeGear, harm, slack } from './gear.js'
import { blocks } from './blocks.js'
import { makeSweep } from './player.js'
import { households } from './council.js'

export const enemyHealth = { archer:5, shaman:7, ember:6, streak:6, hopper:6, snapper:6, bandit:8, ram:10 }
// Allow both groups during the change of light.
export const mobLimit = 14
export const hostileLimit = 5
const tau = Math.PI * 2
const meadow = [[6, 17, 'sheep'], [11, 16, 'pig'], [8, 18, 'chicken'], [13, 15, 'villager'], [16, 27, 'villager'], [21, 10, 'villager']]
const species = ['pig', 'sheep', 'chicken']
const predators = ['hopper','ram','bandit','archer','shaman','bandit','ember','streak']
const enemies = [[14, 13, 'hopper'], [3, 18, 'ram'], [7, 27, 'bandit'], [23,16,'archer'], [0,24,'shaman']]
export const maxHearts = 5

export function makeMobs (world, liquids, solid = world.solid, reward = () => {}, sound = () => {}, fire, explode) {
  const animals = []
  let caller
  const visitors=new Map()
  let last, night = false, nextSpawn = 0
  const healReady = new Map()
  const defeated = new Map()
  const stats = { hearts: maxHearts, gems: 0, immune: 0, respawn: 0, hit: 0, pickup: 0, swing: 0 }

  const gear = makeGear(stats, sound)

  function collect (now) {
    gear.gem(now, Math.min(1,maxHearts-stats.hearts))
    stats.hearts = Math.min(maxHearts, stats.hearts + 1)
    stats.pickup = now + 650
    sound('gem')
  }

  function damage (m, amount, now, melee = false) {
    if (m.dead) return
    m.hp -= amount
    m.hurt = now + 180
    // Hazards can interrupt an attack. Melee hits never pin a monster.
    if (!melee && !m.fuse && now >= m.staggerReady) {
      m.staggerReady = now + 2400
      m.stunned = now + 250
      m.warning = m.charge = 0
      m.ready = now + 600
      m.vy = 3
      m.speed = 0
    }
    if (m.hp <= 0) {
      m.dead = now + 320
      defeated.set(m.home, now + 30000)
      const game=api.game
      if (m.hostile) {
        if (m.stolen) game?.town?.recover(m.stolen)
        game?.town?.victory(m.p,melee ? caller?.look?.name || game.look?.name : null)
      }
      if (m.type==='villager') game?.town?.fallen(m)
      if (m.loot && caller) game.coop.reward(caller.id,m.loot)
      else if (m.loot) reward(m.p,now,m.loot)
      sound('pop')
    } else sound('smack')
  }

  // The cause is kept for the play log: what kills players, and how often.
  function hurtPlayer (now, damage = 1, cause = 'mob') {
    if (stats.respawn || now < stats.immune || gear.block(now)) return
    stats.cause = cause
    // The monster level scales what monsters and guardians do, not falls, fire, water or blasts.
    const wild = !['fall','blast','burn','drown'].includes(cause)
    stats.hearts = Math.max(0, stats.hearts - damage * (wild ? harm[gear.level] ?? 1 : 1) * (gear.survival ? gear.tier>=2 ? .75 : 1 : .25))
    stats.hit = now + 450
    stats.immune = now + 1450
    if (!stats.hearts) {
      stats.respawn = now + 1300
      stats.burning = 0
    }
    sound('ouch')
  }

  // Sample the short path between mouths and player to prevent hits through walls.
  function clear (p, feet) {
    const steps=Math.max(8,Math.ceil(Math.hypot(p[0]-feet[0],p[2]-feet[2])*2))
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      if (solid(Math.floor(p[0] + (feet[0]-p[0])*t), Math.floor(p[1]+.55+(feet[1]-p[1])*t),
        Math.floor(p[2] + (feet[2]-p[2])*t))) return false
    }
    return true
  }

  function reset () {
    visitors.clear()
    animals.length = 0
    stats.trail = null
    defeated.clear()
    gear.reset()
    stats.burning = 0
    stats.current = null
    stats.air = 1
    stats.airUntil = null
    stats.swimming = false
    stats.hearts = maxHearts
    stats.gems = stats.immune = stats.respawn = stats.hit = stats.pickup = stats.swing = 0
    last = undefined
    nextSpawn = 0
    healReady.clear()
  }

  function spawn (x, z, type, home, eye, now, surface, highGround = false) {
    const aquatic = type === 'snapper'
    const hostile = !!enemyHealth[type]
    if (defeated.has(home) || animals.some(m => m.home === home)) return
    const col = world.columns.get((x >> 4) + ',' + (z >> 4))
    if (!col?.kinds) return
    const slot = (x & 15) + (z & 15) * 16
    const y = surface ?? groundHeight(col.occupancy,slot)
    if (!y || y > ceiling-2 || solid(x, y, z) || solid(x, y+1, z)) return
    if (!aquatic) {
      const kind = col.kinds[slot + (y - 1) * 256] - 1
      if (liquids.get(x,y,z)) return
      // Avoid stranding guides high above the player. A valley floor
      // beside a cliff is fine if the fox has two ways out.
      if (type==='fox') {
        if (!highGround && Math.abs(y-eye[1])>6) return
        const exits = [[1,0],[0,1],[-1,0],[0,-1]].filter(([a,b])=>
          !solid(x+a,y+1,z+b) && solid(x+a,y-2,z+b))
        if (exits.length<(highGround ? 4 : 2)) return
      }
      if (type!=='villager' && kind !== blocks.grass.index && kind !== blocks.dirt.index &&
          !(type==='fox' && (kind===blocks.snow.index || kind===blocks.stone.index))) return
    }
    x += 0.5
    z += 0.5
    const range = Math.hypot(eye[0] - x, eye[2] - z)
    if (range < (hostile ? 6 : 3) || range > 36) return
    const p = [x, aquatic ? y+.55 : y, z]
    const yaw = Math.atan2(eye[0] - x, eye[2] - z)
    const r = type === 'chicken' ? 0.26 : 0.43
    const human = type === 'villager' || type === 'bandit' || ranged(type)
    const height = human ? 1.89 : aquatic ? .78 : type === 'chicken' ? 0.91 : type === 'sheep' || type === 'ram' ? 1.34 : 1.05
    const roll = hostile ? Math.random() : 1
    const loot = type==='ram' && roll<.12 ? 2 : roll<.35 ? 1 : 0
    animals.push({ loot, maxHP:enemyHealth[type] || 2,tactical:!!api.game?.town, staggerReady:0, stunned:0, type, aquatic, surface, p, home, x, z, r, height, yaw, goal: yaw, speed: 0, moving: false,
      sweep: makeSweep(solid, p, [-r, 0, -r], [r, height, r]),
      hostile, angry: false, hp: enemyHealth[type] || 2, warning: 0, charge: 0, ready: now + 700, recover:0, exposed:0,
      hurt: 0, dead: 0, recoil: 0, hop: now + 1000, stride: 0, vy: 0, grounded: !aquatic, petUntil: 0, scared: 0,
      think: now + 1600 + Math.random() * 2000 })
  }

  function summon (m,eye,now) {
    if (animals.filter(a=>a.hostile).length>=hostileLimit) return false
    const count=animals.length
    spawn(Math.floor(m.p[0])+2,Math.floor(m.p[2]),'hopper',m.home+'/spawn',eye,now)
    return animals.length>count
  }

  function water (x,y,z) {
    return liquids.get(Math.floor(x),Math.floor(y),Math.floor(z))?.type === 'water'
  }

  // Only inspect nearby generated pond slots on spawn ticks. Prefer deep water.
  function pondSpawn (cx,cz,eye,now) {
    const id = cx+','+cz
    const slots = world.columns.get(id)?.pond
    if (!slots?.length || defeated.has('pond'+id) || animals.some(m=>m.home==='pond'+id)) return
    for (const slot of slots) {
      const x = cx*16+(slot&15), z = cz*16+((slot>>4)&15), y = slotY(slot)
      if (!water(x,y,z) || water(x,y+1,z) || !water(x,y-2,z)) continue
      if (animals.some(m=>m.aquatic && Math.hypot(m.x-x,m.z-z)<12)) return
      if (Math.hypot(eye[0]-x-.5,eye[2]-z-.5)<6) continue
      spawn(x,z,'snapper','pond'+id,eye,now,y)
      return
    }
  }

  const random = seededRandom(world.seed || '')
  function guides (eye,now) {
    if (!world.seed || animals.some(m=>m.type==='fox')) return
    // One small search area per 96-block region, away from the starter village.
    const cx = Math.floor(eye[0]/96), cz = Math.floor(eye[2]/96)
    for (let i=cx-1;i<=cx+1;i++) for (let j=cz-1;j<=cz+1;j++) {
      const x = i*96+16+Math.floor(random(i,j,452)*64)
      const z = j*96+16+Math.floor(random(i,j,453)*64)
      if (Math.hypot(x-eye[0],z-eye[2])>32 || Math.hypot(x-14,z-23)<55) continue
      for (const high of [false,true]) for (let n=0;n<13;n++) {
        const before = animals.length
        spawn(x+(n*5)%13-6,z+(n*7)%13-6,'fox','fox'+i+','+j,eye,now,undefined,high)
        if (before<animals.length) return
      }
    }
  }

  function populate (eye, now, peaceful) {
    for (const [id, until] of defeated) if (now >= until) defeated.delete(id)
    for (const [id,until] of healReady) if (now>=until) healReady.delete(id)
    // The departing group must not use up the incoming group's slots.
    let limit = (night ? hostileLimit : mobLimit) + animals.filter(m=>m.hostile!==night).length
    if (!night && animals.length<limit) guides(eye,now)
    if (peaceful) return
    const life=api.game?.town
    // People stand on whatever ground is left, even the floor of a crater.
    const footing=(x,z,y0)=>{
      for (let y=y0+3;y>y0-10;y--) if (solid(x,y-1,z) && !solid(x,y,z) && !solid(x,y+1,z)) return y
    }
    const loaded=(x,z)=>!!world.columns.get((x>>4)+','+(z>>4))?.kinds
    function house (home,spots,traits) {
      if (animals.some(m=>m.home===home) || defeated.has(home)) return
      if (animals.length>=limit) {
        const spare=animals.findIndex(m=>!m.hostile && m.type!=='fox' && m.role==null &&
          Math.hypot(m.p[0]-eye[0],m.p[2]-eye[2])>12)
        if (spare<0) return
        animals.splice(spare,1)
      }
      const count=animals.length
      let ground=!spots.every(([x,z])=>loaded(x,z))
      for (const [x,z,y0] of spots) {
        const y=footing(x,z,y0)
        if (y===undefined || liquids.get(x,y,z)) continue
        ground=true
        if (animals.some(m=>Math.floor(m.p[0])===x && Math.floor(m.p[2])===z)) continue
        spawn(x,z,'villager',home,eye,now,y)
        if (animals.length>count) break
      }
      if (animals.length>count) Object.assign(animals[count],traits)
      else limit--
      // A doorstep that no longer exists can't be visited. Give it up so
      // the journal looks further out.
      if (!ground && traits.place) life.fallen(traits)
    }
    // Nobody lingers at a home that was given up.
    if (life) for (let i=animals.length;i--;) {
      const m=animals[i]
      if (!m.dead && ((m.place && life.gone(m.place.key)) || m.town?.lost)) animals.splice(i,1)
    }
    const town=life?.near(eye)
    if (town && !night) {
      // In older worlds the smith stays at the market. Keep the current
      // quest givers available even when households have moved away.
      const fixed=life.market && town===life.towns[0]
      const clue=households.indexOf(life.story().who)
      const helper=life.favor(town).who
      let rank=0
      for (let i=0;i<6;i++) {
        if (town.gone?.includes(i)) continue
        const kept=rank++<town.people || i===clue || i===helper
        if (!kept || (fixed && !i)) continue
        const spots=[0,1,2,3].map(k=>{
          const angle=i*1.05+Math.floor(now/500)*.52+k*.6, r=5+k*2
          return [Math.floor(town.x+Math.sin(angle)*r),Math.floor(town.z+Math.cos(angle)*r),town.y]
        })
        house(town.name+'/'+i,spots,{resident:i,town,role:households[i],name:life.name(town,i)})
      }
    }
    // Hermits keep to their own door. Only the delver is in at night.
    if (life) for (const {place,role,name} of life.folk(eye)) {
      const [x,y,z]=place.stand
      if ((night && place.kind!=='cave') || Math.abs(y-eye[1])>24) continue
      // The outer ring is for a visitor already standing on the doorstep.
      const steps=[[0,0],[1,0],[0,1],[-1,0],[0,-1],[4,0],[0,4],[-4,0],[0,-4]]
      house('@'+place.key,steps.map(([a,b])=>[x+a,z+b,y]),{role,name,place})
    }
    const cx = Math.floor(eye[0] / 16), cz = Math.floor(eye[2] / 16)
    // Leave space for land threats when multiple ponds border the player.
    if (night && animals.length<limit) {
      const before=animals.length
      for (let i=-1; i<=1 && before===animals.length; i++) for (let j=-1; j<=1 && before===animals.length; j++) pondSpawn(cx+i,cz+j,eye,now)
    }
    if (animals.length>=limit) return
    for (const [x, z, type] of (night ? enemies : meadow)) {
      if (life && type==='villager') continue
      spawn(x, z, type, type+':'+x+','+z, eye, now)
      if (animals.length>=limit) return
    }
    // Visit nearer columns first. Stable home IDs survive remeshing and border crossings.
    for (let ring = 0; ring <= 2 && animals.length < limit; ring++) {
      for (let i = -ring; i <= ring; i++) {
        for (let j = -ring; j <= ring && animals.length < limit; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
          const x = cx + i, z = cz + j
          if (x === 0 && (z === 0 || z === 1)) continue
          let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263)
          h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
          const a = x * 16 + 3 + h % 10, b = z * 16 + 3 + (h >>> 8) % 10
          const group = night ? predators : species
          spawn(a, b, group[(h >>> 16) % group.length], (night ? 'night' : 'day') + x + ',' + z, eye, now)
        }
      }
    }
  }

  function frighten ([x, y, z], now, radius = blastRadius) {
    for (const m of animals) {
      const dx = m.p[0] - x - 0.5, dz = m.p[2] - z - 0.5
      const d = Math.hypot(dx, m.p[1] - y, dz)*blastRadius/radius
      if (d >= 10 || m.dead) continue
      if (m.hostile && d <= 4.5) {
        damage(m, 3, now)
        continue
      }
      m.goal = Math.atan2(dx, dz)
      m.scared = now + 2200
      m.think = m.scared
      m.moving = true
      if (m.grounded) m.vy = 4 + (10 - d) * 0.5
    }
  }

  // Trace toward the same sun used by the renderer, even with shadows off.
  // Unloaded terrain blocks movement but must not cast an imaginary shadow.
  function sunlit (m, sun, now) {
    if (now < m.checkSun) return m.lit
    const [x,y,z] = m.p
    const head = y + m.height*.85
    const range = Math.min(64,(ceiling-head-.001)/Math.max(.001,sun[1]))
    const hit = aim([x,head,z],sun,world.solid,range)
    m.lit = !hit || !world.loaded(hit.p[0],hit.p[2])
    m.checkSun = now+120
    return m.lit
  }

  let shared = false
  function track (now,eye) {
    let trail = stats.trail
    if (trail && (now>=trail.until || world.kindAt(...trail.chest)!==blocks.treasure.index)) trail = stats.trail = null
    if (trail && !trail.arrived && Math.hypot(eye[0]-trail.chest[0]-.5,eye[2]-trail.chest[2]-.5)<3) {
      trail.arrived = true
      gear.notice('Gold X · Dig '+trail.depth+' blocks to the chest',now)
    }
    return trail
  }
  function update (now, eye, lure, feet, isNight = false, peaceful = false, sun = [0,1,0]) {
    let trail=track(now,eye)
    if (isNight !== night || peaceful !== shared) {
      if (peaceful !== shared) animals.length = 0
      shared = peaceful
      night = isNight
      if (night) trail = stats.trail = null
      for (const m of animals) {
        m.departing = night && !m.hostile && m.place?.kind!=='cave'
        if (m.departing) {
          m.lastSeen = now
          m.think = now
        }
      }
      nextSpawn = 0
    }
    const dt = Math.min(0.1, (now - (last ?? now)) / 1000)
    last = now
    if (now >= nextSpawn) {
      populate(eye, now, peaceful)
      nextSpawn = now + 500
    }
    for (let i = animals.length - 1; i >= 0; i--) {
      const m = animals[i], p = m.p
      if (m.dead) {
        if (now >= m.dead) animals.splice(i, 1)
        continue
      }
      const dx = eye[0] - p[0], dz = eye[2] - p[2]
      const distance = Math.hypot(dx, dz)
      const x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2])
      // Give them time to start walking and ignore momentary camera turns.
      const gone = m.departing ? now-m.lastSeen>1200 : distance>44
      if (gone || !world.loaded(x, z) || world.solid(x, y, z)) {
        animals.splice(i, 1)
        continue
      }
      if (m.aquatic && !water(x,y,z)) {
        animals.splice(i,1)
        continue
      }
      const sunlight = !night && m.hostile && sunlit(m,sun,now)
      if (liquids.contact(m, p, m.r, m.height, now, fire, sunlight)) {
        damage(m, 1, now)
        if (m.dead) continue
      }
      const fleeing = now < m.scared || m.burning > now
      if (m.burning > now) {
        m.moving = true
        m.think = now + 500
      }
      const game=api.game
      const tactical=game?.town && m.hostile
      const prey=tactical && !fleeing ? sense(m,game,feet,now,clear) : feet
      const aggressive = m.angry && (m.prey!=null ? game.coop.players.get(m.prey)?.survival : gear.survival)
      // Warnings and openings last as long as the player it is after has chosen.
      m.slack = slack[(m.prey!=null ? game.coop.players.get(m.prey)?.level : gear.level) ?? 1] ?? 1
      const chasing = tactical ? !!prey && !fleeing : m.hostile && (gear.survival || m.angry) && feet && !fleeing && !stats.respawn &&
        distance < (aggressive ? 20 : 13) && (m.aquatic ? liquids.underwater(feet,.1) : Math.abs(feet[1] - p[1]) < 2.1)
      if (!chasing) m.warning = m.charge = m.exposed = m.recover = 0
      const following = !m.hostile && m.type !== 'villager' && lure && distance < 13 && !fleeing
      const guiding = trail?.home===m.home && m.type==='fox' && !fleeing && now>=m.petUntil
      if (m.fuse) {
        // A lit fuse survives a lost target. Water and a rear strike disarm it.
        m.moving = false
        if (water(x,y,z)) defuse(m,now,sound)
        else if (now>=m.fuse) {
          m.loot = 0
          damage(m,m.hp,now)
          explode([x,y,z],now)
          continue
        }
      } else if (m.departing) {
        m.moving = true
        if (now>=m.think) {
          m.goal = Math.atan2(-dx,-dz) + (Math.random()-.5)*.85
          m.think = now+1200
        }
      } else if (guiding) {
        // Stop beside the marked block so the player can mine it.
        const next = trail.path[trail.step]
        const ax = next[0]+.5-p[0], az = next[2]+.5-p[2]
        m.goal = Math.atan2(ax,az)
        m.moving = distance<8 && trail.step<trail.path.length-1
        if (m.moving && Math.hypot(ax,az)<.37) trail.step++
        m.think = now+400
      } else if (chasing) {
        if (tactical) {
          const ax=prey[0]-p[0],az=prey[2]-p[2]
          const hit=(time,n)=>{
            const pull=m.aquatic ? [p[0],p[1]-1,p[2],.26] : null
            if (m.prey!=null) game.coop.hurt(m.prey,n,pull)
            else {
              hurtPlayer(time,n,m.type)
              if (pull) gear.pull=pull
            }
          }
          m.moving=tactics(m,game,now,prey,Math.hypot(ax,az),Math.atan2(ax,az),aggressive,clear,hit,damage,a=>summon(a,eye,now),sound)
        } else m.moving = pursue(m, now, feet, distance, Math.atan2(dx, dz), aggressive, clear, hurtPlayer, sound)
        m.think = now + 300
      } else if (tactical && m.listen>now && !fleeing && (gear.survival || m.angry)) {
        m.goal=Math.atan2(m.heard[0]-p[0],m.heard[2]-p[2])
        m.moving=Math.hypot(m.heard[0]-p[0],m.heard[2]-p[2])>1
      } else if ((m.town || m.place) && !fleeing && now>=m.petUntil) {
        if (now>=m.think) {
          const dest=game.town.work(m)
          const a=dest[0]-p[0],b=dest[1]-p[2]
          m.goal=Math.atan2(a,b)
          m.moving=Math.hypot(a,b)>1.2
          m.think=now+950
        }
      } else if (following || (!fleeing && now < m.petUntil)) {
        m.goal = Math.atan2(dx, dz)
        m.moving = following && distance > Math.max(2.1, Math.abs(eye[1] - p[1]) * 1.65)
        m.think = now + 350
      } else if (now >= m.think) {
        m.moving = !m.moving
        if (m.moving) {
          m.goal = Math.hypot(m.x - p[0], m.z - p[2]) > 5
            ? Math.atan2(m.x - p[0], m.z - p[2]) : Math.random() * tau
        }
        m.think = now + 1300 + Math.random() * 2300
      }
      const turn = Math.atan2(Math.sin(m.goal - m.yaw), Math.cos(m.goal - m.yaw))
      const rate = (fleeing || chasing || guiding ? 7 : 3.2) * dt
      m.yaw += Math.max(-rate, Math.min(rate, turn))
      const sx = Math.sin(m.yaw), sz = Math.cos(m.yaw)
      let walk = m.moving && Math.abs(turn) < 0.9
      if (walk && m.aquatic && !water(p[0]+sx*.7,y,p[2]+sz*.7)) {
        if (!m.charge) m.goal = Math.atan2(m.x-p[0],m.z-p[2])
        walk = false
      }
      if (walk && m.grounded) {
        const a = Math.floor(p[0] + sx * (m.r + 0.38))
        const b = Math.floor(p[2] + sz * (m.r + 0.38))
        const step = solid(a, y, b)
        const unsafe = !world.loaded(a, b) || liquids.hot(a, y, b) ||
          (!step && !world.solid(a, y - 1, b) && !world.solid(a, y - 2, b) && !(guiding && world.solid(a,y-3,b))) ||
          (step && (solid(a, y + 1, b) || solid(a, y + 2, b)))
        if (unsafe) {
          if (step && m.tactical) crash(m,world,a,y,b,now,sound)
          if (!m.charge) m.goal = m.yaw + Math.PI * 0.75
          walk = false
        } else if (step) m.vy = 7.7
        for (const other of animals) {
          if (other === m || other.dead || Math.abs(other.p[1] - p[1]) > 1.4) continue
          const ox = other.p[0] - p[0], oz = other.p[2] - p[2]
          if (ox*sx + oz*sz > 0 && Math.hypot(ox, oz) < m.r + other.r + 0.25) walk = false
        }
      }
      const speed = !walk ? 0 : chasing ? (aggressive ? 4.6 : 3.4) : fleeing ? 3.9 : m.departing ? 1.75 : following || guiding ? 2.6 : 0.85
      if (m.charge) m.speed = walk ? m.rush : 0
      else m.speed += (speed - m.speed) * Math.min(1, dt * 9)
      const travelSpeed = now < m.recoil ? -3 : m.speed
      let mx = m.sweep(0, (sx * travelSpeed + m.current[0]) * dt)
      if (m.aquatic && !water(p[0]+mx,y,z)) mx = 0
      p[0] += mx
      let mz = m.sweep(2, (sz * travelSpeed + m.current[2]) * dt)
      if (m.aquatic && !water(p[0],y,p[2]+mz)) mz = 0
      p[2] += mz
      m.stride += Math.hypot(mx, mz) * (m.type === 'chicken' ? 12 : 7)
      if (m.aquatic) {
        const target = Math.min(m.surface+.55, chasing ? prey[1]+.2 : m.surface+.55)
        const dive = m.sweep(1,Math.max(-2,Math.min(2,(target-p[1])*4))*dt)
        if (water(p[0],p[1]+dive,p[2])) p[1] += dive
        continue
      }
      const dy = (m.vy - 11 * dt + m.current[1]) * dt
      m.vy = Math.max(-25, m.vy - 22 * dt)
      const travel = m.sweep(1, dy)
      p[1] += travel
      m.grounded = dy < 0 && travel !== dy
      if (travel !== dy) m.vy = 0
    }
  }

  // Clip the aim ray against each body, stopping at the first terrain hit.
  const merchant={type:'villager',p:[13.5,9,15.5],r:.43,height:1.89,petUntil:0,resident:0,role:0}
  function target (origin, direction, hit, limit = 24, slack = 0) {
    let nearest
    for (let index=api.game?.town?.market?-1:0;index<animals.length;index++) {
      const m=index<0?merchant:animals[index]
      if (index<0) m.home??=api.game.town.towns[0].name+'/0'
      if (m.dead) continue
      let enter = 0, exit = limit
      for (let axis = 0; axis < 3; axis++) {
        const d = direction[axis], o = origin[axis]
        // A fingertip covers more than a cursor, and enemies keep moving.
        const pad = m.hostile ? slack : 0
        const low = m.p[axis] - (axis === 1 ? 0 : m.r + 0.1) - pad
        const high = m.p[axis] + (axis === 1 ? m.height : m.r + 0.1) + pad
        if (Math.abs(d) < 1e-7) {
          if (o < low || o > high) exit = -1
          continue
        }
        if (hit && hit.p[axis] !== hit.near[axis]) {
          exit = Math.min(exit, (Math.max(hit.p[axis], hit.near[axis]) - o) / d)
        }
        const a = (low - o) / d, b = (high - o) / d
        enter = Math.max(enter, Math.min(a, b))
        exit = Math.min(exit, Math.max(a, b))
      }
      if (enter <= exit) {
        limit = enter
        nearest = m
      }
    }
    return nearest && { nearest, limit }
  }

  function interact (origin, direction, hit, now, held = false, limit = 24, only, slack = 0) {
    const body = target(origin, direction, hit, limit, slack)
    const nearest = body?.nearest
    if (!nearest || (only && !only(nearest))) return false
    if (nearest.type==='villager' && body.limit>4.5) {
      gear.notice('Come closer to talk',now)
      return true
    }
    if (nearest.hostile) {
      const net=api.game?.coop
      if (net && !net.hosting) {
        if (now>=stats.swing) {
          stats.swing=now+340
          net.attack(nearest.home,gear.held)
        }
      } else strike(nearest,now,gear,stats,damage,sound,origin)
      return true
    }
    if (!held && (nearest.type==='villager' || nearest.petUntil <= now)) {
      nearest.petUntil = now + 1300
      if (nearest.type==='fox' && !nearest.departing) {
        const trail = findTrail(world,liquids,nearest.p)
        if (trail) {
          trail.until = now+60000
          trail.home = nearest.home
        }
        stats.trail = trail
        gear.notice(trail ? 'Follow the sparks · Dig under the X!' : 'No treasure in reach',now)
      }
      const villager = nearest.type === 'villager'
      if (!villager && nearest.grounded) nearest.vy = 3.9
      if (villager) {
        gear.quest?.event('villager')
        api.game?.town?.chat.meet(nearest)
      }
      const healer = villager ? 'village' : nearest.home
      const ready = healReady.get(healer) || 0
      if (stats.hearts >= maxHearts) {
        if (villager && !nearest.place) gear.notice('Village market · Open Quests to trade',now)
      } else if (now < ready) {
        if (nearest.type!=='fox') gear.notice('Healing ready in '+Math.ceil((ready-now)/1000)+'s',now)
      } else {
        healReady.set(healer,now+60000)
        nearest.heartUntil = nearest.petUntil
        const healed = Math.min(.5,maxHearts-stats.hearts)
        stats.hearts += healed
        stats.pickup = now+650
        if (nearest.type!=='fox') gear.notice('+'+healed+' ♥',now)
        sound('gem')
      }
    }
    return true
  }
  function remoteHit (id,player,home,held,now) {
    const m=animals.find(a=>a.home===home && a.hostile && !a.dead)
    if (!m || player.respawning || Math.hypot(...m.p.map((n,i)=>n-player.feet[i]))>(player.survival?5.5:25) || !clear(m.p,player.feet)) return
    const net=api.game.coop
    const remote={held,tier:gear.tier,wear:()=>held && net.wear(id,held),notice:text=>net.feedback(id,text)}
    const visitor=visitors.get(id)||{swing:0}
    visitors.set(id,visitor)
    caller={id,look:player.look}
    try { strike(m,now,remote,visitor,damage,sound,player.eye) }
    finally { caller=null }
  }
  const api={ merchant, animals, hurtPlayer, reset, update, frighten, target, interact, stats, gear, collect, remoteHit,track,
    guard (m,now) {m.ward=now+350;damage(m,1,now)},
    leave:id=>visitors.delete(id) }
  return api
}
