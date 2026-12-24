import { blastRadius } from './crater.js'

// The warning locks in both direction and range. The renderer draws the
// same attack the simulation will resolve, even if the player moves.
export const attacks = {
  archer:  { range:12, windup:1100, hint:'Step across the red line or interrupt the shot' },
  shaman:  { range:10, windup:1450, hint:'Hit the staff to interrupt the spell' },
  ember:   { range:2.8, fuse:2100, reach:blastRadius, hint:'Hit the green latch from behind' },
  streak:  { range:7, windup:800, speed:10, fuse:1650, reach:blastRadius, hint:'Sidestep, then hit the back' },
  hopper:  { range:4.5, windup:620, duration:480, reach:1.55, hint:'Dodge the landing' },
  ram:     { range:6, windup:800, duration:640, reach:1.1, speed:11, hint:'Sidestep the charge' },
  bandit:  { range:3.3, windup:700, duration:0, reach:3.5, hint:'Back up or get behind' },
  snapper: { range:3.5, windup:440, duration:420, reach:1.15, speed:9, hint:'Dodge sideways' }
}

// Openings run 15 to 50 percent past their base time and the next windup
// waits a little longer, so a counter has room and the rhythm isn't fixed.
// `m.slack` stretches every warning and opening on Easy and trims them on Hard.
export function open (m,now,base,rest=250) {
  m.exposed = m.recover = now+base*(m.slack || 1)*(1.15+.35*Math.random())
  m.ready = m.recover+rest+250*Math.random()
}

function arm (m,now,sound) {
  m.charge = m.speed = 0
  m.fuse = now+attacks[m.type].fuse
  sound('fuse')
  return false
}

export function defuse (m,now,sound) {
  m.fuse = 0
  open(m,now,1800,350)
  sound('opening')
}

export function pursue (m,now,feet,distance,angle,aggressive,clear,hurtPlayer,sound) {
  if (m.stunned>now || m.recover>now || m.recoil>now) return false
  const attack = attacks[m.type]
  const leap = m.type==='hopper', slash = m.type==='bandit'
  if (m.warning) {
    if (now<m.warning) return false
    m.warning = 0
    m.charge = now+(attack.fuse ? 1000*m.aim/attack.speed : attack.duration)
    if (leap) m.vy = 5.3
  }
  if (m.charge) {
    if (attack.fuse) {
      if (now<m.charge && distance>1) return true
      return arm(m,now,sound)
    }
    // A leap only hurts on landing. Rushes can connect anywhere along
    // their path, while a sword swing covers the front half-circle.
    if (leap && now<m.charge) return true
    const contact = distance<=attack.reach && (!slash || Math.cos(angle-m.goal)>=0) &&
      Math.abs(feet[1]-m.p[1])<1.25 && clear(m.p,feet)
    if (!contact && now<m.charge) return true
    m.charge = m.speed = 0
    if (contact) {
      hurtPlayer(now,m.type==='ram' ? 1.5 : 1,m.type)
      m.recoil = now+280
      m.ready = now+((aggressive ? 900 : 1300)+400*Math.random())*(m.slack || 1)
    } else {
      open(m,now,1400)
      sound('opening')
    }
    return false
  }
  m.goal = angle
  if (now>=m.ready && distance<=attack.range && (m.grounded || m.aquatic) && clear(m.p,feet)) {
    if (attack.fuse && !attack.speed) return arm(m,now,sound)
    m.warning = now+attack.windup*(m.slack || 1)
    m.aim = distance
    m.speed = 0
    m.rush = leap ? distance*1000/attack.duration : attack.speed
    sound('windup')
    return false
  }
  if (leap && m.grounded && distance>attack.range && now>=m.hop) {
    m.vy = 4.8
    m.hop = now+760
  }
  return distance>1.95
}

export function strike (m,now,gear,stats,damage,sound,origin) {
  if (now<stats.swing) return
  const rested = !stats.swing || now-stats.swing>=310
  stats.swing = now+340
  m.angry = true
  if (m.fuse) {
    const dx = origin[0]-m.p[0], dz = origin[2]-m.p[2]
    if (dx*Math.sin(m.yaw)+dz*Math.cos(m.yaw) < -.35*Math.hypot(dx,dz)) {
      defuse(m,now,sound)
      gear.notice('Disarmed! Wait for a counter',now)
    } else {
      sound('hit')
      gear.notice(attacks.ember.hint,now)
    }
    return
  }
  if (m.warning && m.tactical) {
    const back=(origin[0]-m.p[0])*Math.sin(m.goal)+(origin[2]-m.p[2])*Math.cos(m.goal)<0
    const parry=rested && gear.held==='sword' && m.warning-now<=260
    if (parry || (m.type==='bandit' && back) || m.type==='shaman' || m.type==='archer') {
      m.warning=0
      m.patient=null
      open(m,now,1150,300)
      gear.wear(now)
      damage(m,parry?3:1,now,true)
      gear.notice(parry?'Parry! Wait for green':'Interrupted · Counter now',now)
      sound('counter')
      return
    }
  }
  if (m.warning || m.charge) {
    sound('hit')
    if (m.warning && m.warned!==m.warning) {
      m.warned = m.warning
      gear.notice(attacks[m.type].hint,now)
    }
    return
  }
  const counter = rested && now<m.exposed
  if (counter) {
    gear.notice('Counter! ×3',now)
    sound('counter')
  }
  // A rushed swing spends the opening, even if it isn't a counter.
  m.exposed = 0
  damage(m,(gear.held==='sword' ? gear.tier===5 ? 4 : 2 : 1)*(counter ? 3 : 1),now,true)
  gear.wear(now)
}
