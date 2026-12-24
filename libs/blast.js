import { aim } from './ray.js'
import { blastRadius, maxFragments } from './crater.js'
import { salvage } from './salvage.js'
import { editable, slotY, floorY } from './height.js'
import { powderStores } from './powder.js'
import { miningPlan, materialSound } from './mining.js'
import { makeMobs } from './mobs.js'
import { makeLiquids } from './liquids.js'
import { orientation } from './orientation.js'
import { materials } from './materials.js'
import { makeFire } from './fire.js'
import { makeSweep, overlapsPlayer } from './player.js'

// Fall distance comes from actual impact speed. Each doubling of speed
// beyond a 32-block drop adds another 12 blocks of radius, without a cap.
export function craterRadius (blocks) {
  if (blocks < 6) return 0
  if (blocks < 18) return 1
  if (blocks < 32) return 2
  return Math.floor(3 + 6 * Math.log2(blocks / 32))
}

export { aim }

const throwScale = 2
// Scale both launch and fall so the higher arc keeps its flight time and range.
const heightScale = 3.5
export const blastGravity = 18 * heightScale
const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2]
// A controller ray can start ahead of the eyes. Intersect it with the
// player's reach sphere so extending a hand doesn't extend block reach.
function reach (origin,direction,eye=origin) {
  const x=origin[0]-eye[0], y=origin[1]-eye[1], z=origin[2]-eye[2]
  const remaining = 5*5-x*x-y*y-z*z
  if (remaining<0) return -1
  const along = x*direction[0]+y*direction[1]+z*direction[2]
  const length2 = direction[0]**2+direction[1]**2+direction[2]**2
  return (Math.sqrt(along*along+length2*remaining)-along)/length2
}

const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])

// Positions use the low corner of the block, just like the renderer.
function launch (charge, source, gap, radius, now, solid) {
  const { p } = charge
  const dx = p[0] - source[0], dz = p[2] - source[2]
  // A stacked crate needs a sideways kick even when directly above the blast.
  const angle = dx || dz ? Math.atan2(dz, dx) : p[0] * 2.4 + p[2]
  // Keep the arc and fuse consistent. Give adjacent crates over four
  // times the horizontal speed of crates at the four-block blast edge.
  const speed = throwScale * (2 + (radius - gap) * 2.2)
  charge.velocity = [Math.cos(angle) * speed, 8.5 * heightScale, Math.sin(angle) * speed]
  charge.sweep = makeSweep(solid, p, [0, 0, 0], [1, 1, 1])
  charge.time = now
}

function advance (charge, now) {
  const { p, velocity, sweep } = charge
  if (!velocity) return
  const end = Math.min(now, charge.due)
  // Fixed substeps keep bounces consistent across display refresh rates.
  const tick = 1000 / 120
  while (charge.time + tick <= end) {
    charge.time += tick
    velocity[1] -= blastGravity / 120
    for (let axis = 0; axis < 3; axis++) {
      const delta = velocity[axis] / 120
      const travel = sweep(axis, delta)
      p[axis] += travel
      if (travel === delta) continue
      velocity[axis] *= -0.36
      if (axis === 1 && delta < 0) {
        velocity[0] *= 0.65
        velocity[2] *= 0.65
        if (velocity[1] < 0.4 * heightScale) {
          charge.velocity = null
          return
        }
      }
    }
  }
}

export { maxFragments }
export const maxCharges = 320

export function makeBlast (world, sound = () => {}) {
  const drops = []
  const charges = []
  const stores = world.seed && powderStores(world,charges,maxCharges)
  const debris = []
  const fragments = []
  const liquids = makeLiquids(world)
  const fire = makeFire(world, charges, sound, liquids)
  const mobs = makeMobs(world, liquids, occupied, reward, sound, fire, (p,due) => charges.push({p,due}))
  const gear = mobs.gear
  function columnReady (x,z,now,pond,lava) {
    liquids.columnReady(x,z,pond,lava)
    fire.columnReady(x,z,game.now ?? now)
  }
  const detonations = []
  // Only the host changes terrain and fuses. Peers replay the local
  // effects, skipping blast damage for the player who already took the fall.
  function detonate (p, now, radius = blastRadius, hurt = true) {
    if (hurt) detonations.push({p,radius})
    if (!game.guest) mobs.frighten(p, now, radius)
    burst(p, now, true)
    if (game.mining && distance(p, game.mining.p) <= radius) game.mining = null
  }
  function explode (p, now, radius, impact = false, guest) {
    const center = p.map(Math.round)
    const edit = [...center,radius]
    if (impact) edit.push('impact')
    if (guest!==undefined) edit.push(guest)
    if (!impact) game.quest?.event('boom')
    world.edits.push(edit)
    if (guest!==undefined) world.publish?.()
    liquids.blast(center,radius)
    game.town?.disaster(center,radius,'blast',impact ? (guest===undefined ? game.look?.name : game.coop?.players.get(guest)?.look?.name) : null)
    fire.blast(center,radius,now)
    detonate(p,now,radius,!impact || guest!==undefined)
    for (const other of charges) {
      const gap = distance(p,other.p)
      if (other.due<=now || gap>radius+1) continue
      stores?.consume(other)
      other.due = Math.min(other.due,now+1200)
      if (!other.anchored && gap<=radius) launch(other,p,gap,radius,now,world.solid)
    }
  }
  const pendingMines = new Map()
  const game = { stairAt:world.solid.step, piles:[], confirmMine, apply, burst, detonate, columnReady, gear, mobs, liquids, flames: fire.flames, drops, charges, debris, fragments, scatter, loaded: world.loaded, target: null, mining: null, update, rebuild,
    // A guest asks the host to change the world. Everyone else changes it here.
    get guest () { return !!this.coop && !this.coop.hosting },
    // One figure for the fire of a comet fall or of fast flight.
    get heat () { return Math.max(this.comet || 0,this.wake || 0) }
  }
  mobs.game=game
  const updatePiles = salvage(world,game)
  let lastMine = null, interacting = false
  function reset () {
    stores?.reset()
    pendingMines.clear()
    detonations.length = 0
    interacting = false
    mobs.reset()
    fire.reset()
    liquids.reset()
    game.piles.length = drops.length = charges.length = debris.length = fragments.length = 0
    game.mining = game.target = game.preview = null
    lastMine = null
  }
  reset()
  function rebuild () {
    reset()
    world.rebuild()
  }

  // Launch intact blocks, then split them on the way down. These are
  // visual only and never participate in collision checks or light TNT.
  function scatter (cx, cz, removed) {
    for (let i = Math.max(0,removed.length-maxFragments*6); i < removed.length; i += 6) {
      const slot = removed[i]
      const dx = removed[i + 2], dy = removed[i + 3], dz = removed[i + 4]
      const force = 1 - Math.hypot(dx, dy, dz) / removed[i+5]
      const speed = throwScale * (2 + 7 * force + Math.random())
      const angle = dx || dz ? Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.45 : Math.random() * 2 * Math.PI
      fragments.push({
        p: [cx * 16 + (slot & 15), slotY(slot), cz * 16 + ((slot >> 4) & 15)],
        kind: removed[i + 1], born: game.now, split: 0.52 + Math.random() * 0.34,
        vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: heightScale * (5 + 4 * force + Math.random() * 2 + Math.max(0, -dy) * 0.8),
        spin: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 5)
      })
    }
    if (fragments.length > maxFragments) fragments.splice(0, fragments.length - maxFragments)
  }

  function burst (p, now, boom, material) {
    game.impact?.(p, boom)
    const count = boom ? 24 : 10
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 2 * Math.PI
      const speed = (0.25 + Math.random()) * (boom ? 6 * throwScale : 2)
      debris.push({ p, born: now, vx: Math.cos(angle) * speed,
        vy: (Math.random() * (boom ? 9 : 3) + 1) * (boom ? heightScale : 1),
        gravity: boom ? blastGravity : 18, vz: Math.sin(angle) * speed,
        size: (0.1 + Math.random() * 0.25) * (boom ? 1 : 0.55),
        color: boom ? 1 + i % 6 : 5 + i % 2 })
    }
    if (debris.length > 300) debris.splice(0, debris.length - 300)
    sound(boom ? 'boom' : 'break', material)
  }

  const chargeAt = p => charges.find(c => !c.sweep && same(c.p, p))
  function occupied (x, y, z) {
    return world.solid(x, y, z) || charges.some(c => !c.sweep && c.p[0] === x && c.p[1] === y && c.p[2] === z)
  }
  // Only the host runs chain reactions, fire and fluid simulation.
  function apply (op, p, a, b) {
    const [x,y,z] = p
    if (op === 'impact') {
      explode(p,game.now,a,true,b)
    } else if (op === 'mine') {
      fire.remove(x,y,z)
      world.edits.push([...p,0])
    } else if (op === 'drain') liquids.remove(x,y,z)
    else if (op === 'recover') {
      const charge = chargeAt(p)
      if (charge?.due===Infinity) {
        stores?.consume(charge)
        charges.splice(charges.indexOf(charge),1)
      }
    } else if (op === 'light') {
      const charge = chargeAt(p)
      if (charge && !Number.isFinite(charge.due)) {
        stores?.consume(charge)
        charge.due = game.now + 850
        sound('fuse')
      }
    } else if (op === 'fire') {
      if (fire.ignite(...p, game.now, a)) sound('fire')
    } else if (!occupied(x,y,z)) {
      if (op === 'plant' && charges.length < maxCharges) charges.push({ p, due: Infinity })
      if (op === 'pour') liquids.pour(x,y,z,a)
      if (op === 'place') {
        liquids.remove(x,y,z)
        world.place(x,y,z,a,b)
        game.town?.zone(p,a)
      }
    }
  }
  function command (...args) {
    if (game.coop) game.coop.command(...args)
    else apply(...args)
  }
  function toss (item, origin, direction, now, pickup) {
    const p = Array.from(origin, n => n - 0.5)
    const velocity = Array.from(direction, n => n * 5)
    velocity[1] += 1.5
    const sweep = makeSweep(world.solid, p, [0.36,0.36,0.36], [0.64,0.64,0.64])
    if (drops.length >= 32) drops.shift()
    drops.push({ item, pickup, p, velocity, sweep, time: now, pickupAt: now + (item === 'gem' ? 300 : 700), due: now + 30000 })
  }
  function reward ([x,y,z], now, count) {
    if (count === 2) toss('cache', [x, y+.6, z], [0, 1.85, 0], now)
    for (let i = 0; i < count; i++) {
      toss('gem', [x, y+.6, z], [i ? -.42 : .42, 1.7, .12], now)
    }
  }
  function update (now, input, feet, eye, landing) {
    if (game.coop?.waiting) {
      game.mining = game.target = game.preview = lastMine = null
      return
    }
    for (const [key,job] of pendingMines) if (now-job.sent>4000) {
      pendingMines.delete(key)
      lastMine = null
      gear.notice('Host did not confirm mining · Try again',now)
    }
    game.preview = null
    if (!input?.mine) interacting = false
    game.now = now
    if (!game.guest) stores?.refresh(now,feet,game.coop?.players)
    if (landing && !mobs.stats.respawn && !liquids.underwater(landing.wetCheck)) {
      const { p } = landing
      const blocks = Math.round(landing.fall)
      if (world.loaded(p[0],p[2])) {
        if (blocks>=6) game.quest?.event('impact',{x:p[0],y:p[1],z:p[2],radius:craterRadius(blocks)})
        if (!gear.has('comet')) mobs.hurtPlayer(now, blocks >= 25 ? 3 : blocks >= 13 ? 2 : blocks >= 5 ? 1 : .5, 'fall')
        // Shockwaves start above the protected bottom layer. Even if a
        // shield absorbs the damage, a hard landing still blasts the ground.
        // A radius-one sphere centered at the feet clips just the top
        // supporting voxel on flat ground. Deeper hits center in the soil.
        if (blocks >= 6) {
          const y = blocks < 10 ? p[1]+1 : Math.max(floorY+1,p[1])
          command('impact',[p[0],y,p[2]],craterRadius(blocks))
        }
      }
    }
    if (input?.drop) {
      const name = input.drop==='tnt' ? 'TNT' : input.drop.name
      if (!gear.survival || (name && gear.take(name,now))) {
        toss(input.drop,input.origin,input.direction,now,gear.survival ? name : undefined)
      }
    }
    updatePiles(now,feet)
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]
      if (now < d.due) advance(d, now)
      const loot = d.pickup || d.item === 'cache' || d.item === 'gem'
      const reach = loot && gear.equipped.has('magnet') ? 5 : 1.2
      const collected = feet && !mobs.stats.respawn && now >= d.pickupAt && now < d.due &&
        Math.hypot(d.p[0] + 0.5 - feet[0], d.p[1] + (d.pickup ? .5 : 0) - feet[1], d.p[2] + 0.5 - feet[2]) < reach
      if (collected && d.pickup) gear.collect(d.pickup,now)
      if (collected && d.item === 'gem') mobs.collect(now)
      if (collected && d.item === 'cache') gear.loot(now)
      if (now >= d.due || collected) drops.splice(i, 1)
    }
    while (fragments.length && now - fragments[0].born > 1400) fragments.shift()
    while (debris.length && now - debris[0].born > 1100) debris.shift()
    if (!game.guest) {
      // Advance all crates before testing blast distances, regardless of list order.
      for (const charge of charges) advance(charge, now)
      for (let i = charges.length - 1; i >= 0; i--) {
        const { p, due } = charges[i]
        if (due > now) continue
        charges.splice(i, 1)
        explode(p,now,blastRadius)
      }
      liquids.update(now, fire, feet, eye, game.coop?.players)
      fire.update(now)
      if (stores) for (const q of charges) if (q.store && q.due!==Infinity) stores.consume(q)
    }
    // Resolve live local and co-op blasts together before fire contact.
    // Compare distances in TNT units so the strongest simultaneous hit wins.
    if (feet && detonations.length) {
      let nearest = Infinity
      for (const {p:[x,y,z],radius} of detonations) {
        const dy = Math.max(0, feet[1]-y-.5, y+.5-(eye?.[1] ?? feet[1]+1.62))
        nearest = Math.min(nearest, Math.hypot(feet[0]-x-.5, dy, feet[2]-z-.5)*blastRadius/radius)
      }
      if (nearest <= blastRadius) mobs.hurtPlayer(now, nearest <= 1.5 ? 3 : nearest <= 3 ? 2 : 1, 'blast')
    }
    detonations.length = 0
    if (feet && eye && !mobs.stats.respawn &&
        liquids.contact(mobs.stats, feet, .28, eye[1]-feet[1]+.16, now, fire) && !gear.has('fire')) mobs.hurtPlayer(now, 1, 'burn')
    if (gear.has('fire')) mobs.stats.burning=0
    if (feet && eye) {
      const stats = mobs.stats
      stats.swimming = !stats.respawn && liquids.underwater(feet, .15)
      if (!stats.respawn && liquids.underwater(eye)) {
        stats.airUntil ??= now + 10000
        stats.air = Math.max(0, (stats.airUntil-now)/10000)
        if (!stats.air) mobs.hurtPlayer(now, 1, 'drown')
      } else {
        stats.airUntil = null
        stats.air = 1
      }
    }
    if (world.columns && eye && !game.guest) {
      mobs.update(now,eye,materials[input?.material]?.name==='Grass',feet,game.night,false,game.sun)
    } else if (eye && mobs.stats.trail) mobs.track(now,eye)
    if (mobs.stats.respawn) {
      game.mining = game.target = null
      return
    }
    if (game.mining && (game.mining.survival!==gear.survival || game.mining.held!==gear.held)) game.mining = null
    if (game.mining?.finger && game.mining.finger!==input?.finger) game.mining=null
    if (game.mining && !game.mining.finger && !gear.survival && now-game.mining.start>=game.mining.duration) {
      finishMining(now)
      return
    }
    if (gear.survival && !input?.mine) game.mining = null
    if (!input) {
      game.target = null
      lastMine = null
      return
    }
    const { origin, mine, plant, ignite, camera } = input
    let { direction } = input
    const scooping = input.bucket && !mine && !input.pick
    const direct = !gear.survival && (mine || input.pick) && liquids.cells.size
    const immersed = direct && liquids.underwater(origin)
    const solid = scooping || direct
      ? (x,y,z) => {
          const cell = liquids.get(x,y,z)
          return (cell?.source && !(immersed && cell.natural)) || occupied(x,y,z)
        }
      : occupied
    solid.step = world.solid.step
    const use=input.build || input.ignite || input.plant || input.hook || input.use
    // A touch tap uses the held item, except on an enemy, where it swings.
    // Holding a finger on a moving target is no way to time a counter.
    const finger = input.finger
    const slack = finger ? .3 : 0
    const tapped = m => m.type==='villager' ? game.town : finger && m.hostile
    if (camera) {
      // Find the surface under the cursor, then cast again from the player's
      // eyes. A camera peeking around a corner cannot reach through the wall.
      const target = aim(camera, direction, solid)
      const body = (mine || use) && mobs.target(camera, direction, target, 24, slack)
      const creature = body && (mine || tapped(body.nearest)) ? body : null
      let range = 24
      if (creature) range = creature.limit
      else if (target?.distance != null) range = target.distance
      else if (target) {
        const axis = target.p.findIndex((v,i) => v !== target.near[i])
        if (axis >= 0) range = (Math.max(target.p[axis],target.near[axis])-camera[axis])/direction[axis]
      }
      const ray = Array.from(camera, (v,i) => v + direction[i]*(range+.001) - origin[i])
      const length = Math.hypot(...ray)
      if (length > .001) direction = ray.map(v => v/length)
    }
    const limit = gear.survival ? reach(origin,direction,eye) : 24
    const hit = aim(origin, direction, solid, limit)
    if (use && !mine && mobs.interact(origin,direction,hit,now,interacting,limit,tapped,slack)) {
      game.target=game.mining=null
      interacting=true
      return
    }
    // A swing at a guardian comes before the pack, as it does for a monster.
    if (game.quest?.fight.attack(input,direction,hit)) {
      game.mining=game.target=null
      return
    }
    if (input.empty) return input.empty()
    if ((input.build || input.hook) && gear.held==='pick' && gear.has('hook')) {
      const ledge=aim(origin,direction,solid,14)
      if (ledge) {
        const [x,y,z]=ledge.near
        gear.pull=[x+.5,y+1,z+.5,1.4]
        sound('equip')
      }
      return
    }
    // Touch mining tracks a voxel, not a pixel. A slip never starts a second dig.
    if (finger && mine) {
      if (finger.block && (!hit || !same(finger.block,hit.p))) finger.cancelled = true
      if (finger.cancelled) {
        game.mining = game.target = null
        return
      }
      finger.block ??= hit?.p
    }
    if (game.mining && (gear.survival || game.mining.finger)) {
      const job = game.mining
      if (!hit || !same(hit.p,job.p) || !world.loaded(job.p[0],job.p[2]) ||
          (job.charge ? chargeAt(job.p)?.due!==Infinity : world.kindAt?.(...job.p)!==job.kind)) {
        game.mining = null
      } else if (now-job.start>=job.duration) {
        finishMining(now)
        return
      } else if (now>=job.nextTap) {
        sound('tap',materialSound(job.kind))
        job.nextTap = now+350
      }
    }
    // Keep attacking while held, without digging through a moving target.
    if (mine && !game.mining && mobs.interact(origin, direction, hit, now, interacting, limit, null, slack)) interacting = true
    if (interacting) {
      game.target = null
      return
    }
    if (hit && !world.loaded(hit.p[0], hit.p[2])) {
      game.target = null
      return
    }
    game.target = hit?.p
    if (lastMine && !world.solid(...lastMine)) lastMine = null
    if (!hit || game.mining) return
    const { p, near } = hit
    if (scooping) {
      const source = liquids.get(...p)
      if (input.build && source?.source) {
        const filled = source.type==='water' ? 'Water' : 'Lava'
        if (!gear.exchange('Bucket',filled,now)) return
        command('drain',p)
        input.swap?.(filled)
        sound('pour')
      }
      return
    }
    if (input.pick) {
      if (chargeAt(p)) input.pick('tnt')
      else {
        const liquid = liquids.get(...p)?.type
        const kind = liquid ? undefined : world.kindAt(...p)
        const index = materials.findIndex(m => liquid ? m.liquid === liquid : m.kind === kind)
        if (index >= 0) input.pick(index)
      }
      return
    }
    if (input.material !== undefined && !mine && !plant && !ignite) {
      const [x, y, z] = near
      if (!editable(y) || !world.loaded(x, z) || occupied(x, y, z)) return
      if (overlapsPlayer(x, y, z, feet, eye)) return
      const { kind, liquid, name } = materials[input.material]
      if (!input.build && gear.survival && !gear.count(name)) return
      if (liquid) {
        if (input.build) {
          if (liquids.get(...near)?.source && liquids.get(...near)?.type===liquid) return
          if (gear.survival || input.filled) {
            if (!gear.exchange(name,'Bucket',now)) return
            input.swap?.('Bucket')
          }
          command('pour', near, liquid)
          sound('pour')
        } else game.preview = { p: near, liquid }
        return
      }
      const rotation = orientation(p, near, eye, kind)
      if (input.build) {
        if (!gear.take(name,now)) return
        command('place', near, kind, rotation)
        game.quest?.event('place',near)
        sound('place',materialSound(kind))
      } else game.preview = { p: near, kind, rotation }
      return
    }
    if (!mine && !plant && !ignite) return
    if (plant) {
      if (charges.length < maxCharges && editable(near[1]) && !occupied(...near)) {
        if (!gear.take('TNT',now)) return
        command('plant', near)
        sound('place','wood')
      }
      return
    }
    const charge = chargeAt(p)
    if (ignite) {
      if (charge) command('light', p)
      else command('fire', p, near)
    } else if ((!lastMine || !same(lastMine, p)) && editable(p[1])) {
      if (charge && charge.due!==Infinity) return
      const source = !gear.survival && liquids.source(...p)
      const kind = charge || source ? undefined : world.kindAt?.(...p)
      const airborne = feet && feet[1]%1!==0 && !mobs.stats.swimming
      const plan = miningPlan(kind,gear,eye && liquids.underwater(eye),airborne)
      game.mining = { p,near,finger,hammer:input.sneak && gear.has('hammer') && gear.held==='pick',held:gear.held,start:now,nextTap:now+350,kind,source,charge:!!charge,survival:gear.survival,...plan }
      sound('tap',materialSound(kind))
    }
  }
  function finishMining (now) {
    const job = game.mining
    const {p,charge,source} = job
    game.mining = null
    if (charge && chargeAt(p)?.due!==Infinity) return
    lastMine = p
    if (source) {
      command('drain',p)
      sound('pour')
      return
    }
    if (job.hammer && !charge && job.harvest) {
      let left=job.survival ? gear.durability.pick-1 : 8
      const axis=p.findIndex((v,i)=>v!==job.near[i])
      for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) {
        if (!a && !b || !left) continue
        const q=p.slice()
        q[(axis+1)%3]+=a
        q[(axis+2)%3]+=b
        const kind=world.kindAt(...q)
        if (!editable(q[1]) || !world.solid(...q) || materialSound(kind)!=='stone' || pendingMines.has(q.join())) continue
        left--
        sendMine({...job,p:q,kind},now)
      }
    }
    sendMine(job,now)
  }
  function sendMine (job,now) {
    const {p,charge}=job
    if (!charge && game.guest) {
      job.sent = now
      pendingMines.set(p.join(),job)
      command('mine',p)
      return
    }
    command(charge ? 'recover' : 'mine',p)
    rewardMine(job,now)
  }
  function confirmMine ([x,y,z]) {
    const key = [x,y,z].join()
    const job = pendingMines.get(key)
    if (!job) return
    pendingMines.delete(key)
    rewardMine(job,game.now)
  }
  function rewardMine ({p,kind,charge,harvest,held,survival},now) {
    const item = charge ? 'tnt' : materials.find(m=>m.kind!==undefined && m.kind===kind)
    if (survival && item && harvest) {
      toss(item,p.map(n=>n+.5),[0,.35,0],now,charge ? 'TNT' : item.name)
    } else if (harvest && !charge) gear.mine(kind,now,p)
    if (survival && held) gear.wear(now,held)
    burst(p,now,false,materialSound(kind))
  }
  return game
}
