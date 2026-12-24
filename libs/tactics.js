import { attacks, pursue, open } from './combat.js'
import { blocks } from './blocks.js'

const fragile=new Set([blocks.glass,blocks.oakPlanks,blocks.leaves,blocks.hay,blocks.dirt].map(b=>b.index))
export const ranged=type=>type==='archer' || type==='shaman'
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// Reconsider opponents at most five times a second. Never switch players
// after a warning starts. A lost target leaves a location to investigate.
export function sense (m,game,feet,now,clear) {
  if (now>= (m.searchAt || 0) && !m.warning && !m.charge) {
    m.searchAt=now+200
    let best=Infinity, chosen
    function consider (id,p,survival,dead) {
      if (!p || dead || !(survival || m.angry)) return
      const d=gap(m.p,p)
      if (d>=best || d>(m.angry?20:14) || (m.aquatic && !game.liquids.underwater(p,.1))) return
      if (Math.abs(p[1]-m.p[1])>(ranged(m.type)?5:2.1)) return
      if (d>3 && !clear(m.p,p)) {
        if (d<7) {m.heard=p.slice();m.listen=now+2000}
        return
      }
      best=d;chosen=id
      m.heard=p.slice();m.listen=now+3600
    }
    consider(null,feet,game.gear.survival,game.mobs.stats.respawn)
    if (game.coop) for (const [id,p] of game.coop.players) consider(id,p.feet,p.survival,p.respawning)
    m.prey=chosen
  }
  if (m.prey===null) return game.mobs.stats.respawn || !(game.gear.survival || m.angry) ? null : feet
  const target=game.coop?.players.get(m.prey)
  if (target && !target.respawning && (target.survival || m.angry)) return target.feet
}

export function crash (m,world,x,y,z,now,sound) {
  if (m.type!=='ram' || !m.charge || !world.loaded(x,z)) return
  const weak=fragile.has(world.kindAt?.(x,y,z))
  if (weak) world.edits.push([x,y,z,0])
  m.speed=m.charge=0
  open(m,now,weak?900:2300)
  sound('opening')
}

// The bow and staff lock their line at the beginning of the tell. A target
// can leave the line, build cover, or lead the shot into another monster.
function cast (m,now,feet,d,angle,all,clear,hurt,damage,call,sound) {
  if (now<m.recover || now<m.stunned) return false
  const healer=m.type==='shaman'
  const a=attacks[m.type]
  if (m.warning) {
    if (now<m.warning) return false
    m.warning=0
    m.ready=now+(healer?3900:2500)*(m.slack || 1)
    m.recover=now+800
    m.exposed=now+1150*(m.slack || 1)*(1.15+.35*Math.random())
    if (m.patient && !m.patient.dead && gap(m.patient.p,m.p)<10 && clear(m.p,m.patient.p)) {
      m.patient.hp=Math.min(m.patient.maxHP,m.patient.hp+2)
      m.patient.heartUntil=now+900
      m.patient=null
      sound('equip')
    } else {
      m.patient=null
      const sx=Math.sin(m.goal), sz=Math.cos(m.goal)
      const line=p=>Math.abs((p[0]-m.p[0])*sz-(p[2]-m.p[2])*sx)<.76 &&
        (p[0]-m.p[0])*sx+(p[2]-m.p[2])*sz>0 && gap(p,m.p)<=a.range+.5 && clear(m.p,p)
      let victim=line(feet) ? feet : null
      for (const other of all) if (other!==m && other.hostile && !other.dead &&
          (!victim || gap(m.p,other.p)<gap(m.p,victim.p||victim)) && line(other.p)) victim=other
      if (victim===feet) hurt(now,1)
      else if (victim) damage(victim,3,now)
      m.shot=now+220
      if (healer && !m.summoned) m.summoned=call(m)
      sound('smack')
    }
    return false
  }
  if (now>=m.ready && d<=a.range && clear(m.p,feet)) {
    m.patient=healer && all.find(o=>o!==m && o.hostile && !o.dead && o.hp<o.maxHP && gap(o.p,m.p)<9 && clear(m.p,o.p))
    m.goal=m.patient ? Math.atan2(m.patient.p[0]-m.p[0],m.patient.p[2]-m.p[2]) : angle
    m.warning=now+a.windup*(m.slack || 1)
    m.aim=a.range
    m.speed=0
    sound('windup')
    return false
  }
  m.goal=d<4 ? angle+Math.PI : d>9 ? angle : angle+(m.side||1)*1.45
  return true
}

export function tactics (m,game,now,feet,d,angle,aggressive,clear,hurt,damage,call,sound) {
  const all=game.mobs.animals
  if (!m.warning && !m.charge && !m.fuse && now>=m.recover && now>=m.stunned) {
    if (m.type==='bandit' && m.hp<=2 && !m.retreat) {
      m.retreat=now+2600
      m.stolen=game.town?.steal(m.p)
    }
    if (m.retreat>now) {m.goal=angle+Math.PI;return true}
    if (now>=(m.plan||0)) {
      m.plan=now+650
      m.side=m.x%2 ? 1 : -1
      m.flank=false
      for (const ally of all) {
        if (!ally.hostile || ally.dead || ally===m || gap(m.p,ally.p)>9) continue
        if (ally.prey===undefined) { ally.heard=feet.slice();ally.listen=now+2800 }
        if (m.type==='bandit' || m.type==='streak') m.flank=true
      }
    }
    if (m.flank && d>attacks[m.type].range && d<11) {
      m.goal=angle+m.side*.88
      return true
    }
  }
  if (ranged(m.type)) return cast(m,now,feet,d,angle,all,clear,hurt,damage,call,sound)
  return pursue(m,now,feet,d,angle,aggressive,clear,hurt,sound)
}
