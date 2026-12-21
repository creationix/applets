// The warning locks in both direction and range. The renderer draws the
// same attack the simulation will resolve, even if the player moves.
export const attacks = {
  hopper:  { range:4.5, windup:620, duration:480, reach:1.55, hint:'Dodge the landing' },
  ram:     { range:6, windup:800, duration:640, reach:1.1, speed:11, hint:'Sidestep the charge' },
  bandit:  { range:3.3, windup:700, duration:0, reach:3.5, hint:'Back up or get behind' },
  snapper: { range:3.5, windup:440, duration:420, reach:1.15, speed:9, hint:'Dodge sideways' }
}

export function pursue (m,now,feet,distance,angle,aggressive,clear,hurtPlayer,sound) {
  if (m.stunned>now || m.recover>now || m.recoil>now) return false
  const attack = attacks[m.type]
  const leap = m.type==='hopper', slash = m.type==='bandit'
  if (m.warning) {
    if (now<m.warning) return false
    m.warning = 0
    m.charge = now+attack.duration
    if (leap) m.vy = 5.3
  }
  if (m.charge) {
    // A leap only hurts on landing. Rushes can connect anywhere along
    // their path, while a sword swing covers the front half-circle.
    if (leap && now<m.charge) return true
    const contact = distance<=attack.reach && (!slash || Math.cos(angle-m.goal)>=0) &&
      Math.abs(feet[1]-m.p[1])<1.25 && clear(m.p,feet)
    if (!contact && now<m.charge) return true
    m.charge = m.speed = 0
    if (contact) {
      hurtPlayer(now,m.type==='ram' ? 1.5 : 1)
      m.recoil = now+280
      m.ready = now+(aggressive ? 900 : 1300)
    } else {
      m.exposed = m.recover = now+1400
      m.ready = m.recover+250
      sound('opening')
    }
    return false
  }
  m.goal = angle
  if (now>=m.ready && distance<=attack.range && (m.grounded || m.aquatic) && clear(m.p,feet)) {
    m.warning = now+attack.windup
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

export function strike (m,now,gear,stats,damage,sound) {
  if (now<stats.swing) return
  const rested = !stats.swing || now-stats.swing>=310
  stats.swing = now+340
  m.angry = true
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
  damage(m,(gear.held==='sword' ? 2 : 1)*(counter ? 3 : 1),now,true)
  gear.wear(now)
}
