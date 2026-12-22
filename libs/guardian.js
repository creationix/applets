import { materials } from './materials.js'
import { guardians } from './quest-book.js'

// One row per guardian. The Star Eater changes shell with its health,
// and the sky tyrants after it alternate between attacks.
const shells = ['Fire','Dodge','Pickaxe','Fire','Water','','Dodge','Fire','Water']
const patterns = [['roots'],['wave'],['slam'],['beam'],['ring'],['roots','wave','slam','beam','ring'],
  ['wave','slam'],['beam','roots'],['ring','wave','beam']]
export function encounter (game,sound,send) {
  const gear=game.gear
  const api={tick,attack,reset}
  let now, start, ready, exposed, hit, stage, round, cooldown, feet
  function reset () {
    api.active=false
    api.p=null
    exposed=hit=ready=cooldown=0
    round=-1
  }
  reset()
  function tick (pos,state,player,time) {
    now=time
    feet=player
    api.p=pos
    api.id=state.wins
    api.hp=state.hp
    if (!pos || !gear.survival || Math.hypot(feet[0]-pos[0],feet[2]-pos[2])>12 || Math.abs(feet[1]-pos[1])>6) {
      api.active=false
      return
    }
    const id=state.wins
    const phase=id===5 ? Math.floor((30-state.hp)/10) : 0
    if (!api.active || stage!==id*3+phase) {
      reset()
      stage=id*3+phase
      api.p=pos
      api.active=true
      start=now
    }
    const period=id===5 ? 2600 : id>5 ? 3000 : 3400
    const cycle=Math.floor((now-start)/period)
    const age=(now-start)%period
    const pattern=patterns[id][cycle%patterns[id].length]
    const shell=id===5 ? ['Fire','Pickaxe','Water'][phase] : shells[id]
    const dx=feet[0]-pos[0]-.5, dz=feet[2]-pos[2]-.5
    const r=Math.hypot(dx,dz)
    if (cycle!==round) {
      round=cycle
      api.aim=Math.atan2(dx,dz)
      api.mark=[dx,dz]
      api.radius=Math.max(2,r)
      hit=false
      sound('fuse')
    }
    const open=age>=1550
    api.pattern=pattern
    api.warn=!open
    api.progress=Math.min(1,age/1550)
    if (open && !hit) {
      hit=true
      const across=Math.abs(dx*Math.cos(api.aim)-dz*Math.sin(api.aim))
      const danger=pattern==='beam' ? across<1.45 : pattern==='wave' ? feet[1]<pos[1]+.6 :
        pattern==='ring' ? Math.abs(r-api.radius)<1.6 : pattern==='slam' ? r<4.2 :
        Math.hypot(dx-api.mark[0],dz-api.mark[1])<2.2
      if (danger) game.mobs.hurtPlayer(now,id>=5?2:1)
      sound('smack')
      if (shell==='Dodge') exposed=now+1700
    }
    api.shell=shell
    api.open=now<exposed
    api.hint=state.hp+' HP · '+(api.open ? 'Strike!' : shell!=='Dodge' ? shell+' to break shell' :
      id===1 ? 'Jump the wave' : pattern==='wave' ? 'Fly above the gust' : 'Back away from the dive')
  }
  function attack (input,direction,obstacle) {
    if (!api.active || !(input.mine || input.ignite || input.build)) return false
    const [x,y,z]=api.p
    const dx=x+.5-input.origin[0],dy=y+1.6-input.origin[1],dz=z+.5-input.origin[2]
    const d=Math.hypot(dx,dy,dz)
    // Hovering is less exact than standing, so a tyrant can be hit from further off.
    if (d>(api.id>5 ? 6.5 : 5.1) || dx*direction[0]+dy*direction[1]+dz*direction[2]<d*.62 ||
      (obstacle && Math.hypot(...obstacle.p.map((n,i)=>n+.5-input.origin[i]))<d-1.6)) return false
    if (now<ready) return true
    if (!api.open) {
      const ok=api.shell==='Fire' ? input.ignite : api.shell==='Pickaxe' ? input.mine && gear.held==='pick' :
        api.shell==='Water' && input.build && materials[input.material]?.name==='Water' && gear.count('Water')
      if (ok) {
        if (api.shell==='Pickaxe') gear.wear(now)
        exposed=now+4800
        ready=now+280
        sound('opening')
        gear.notice('Shell cracked · Attack!',now)
      } else gear.notice(guardians[api.id][2],now)
      return true
    }
    if (!(input.mine || input.finger) || now<cooldown) return true
    const damage=gear.held==='sword' ? 3 : gear.held ? 2 : 1
    cooldown=now+520
    gear.wear(now)
    sound('counter')
    send('hit',api.id*4+damage)
    return true
  }
  return api
}
