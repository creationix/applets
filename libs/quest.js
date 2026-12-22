import { chapters, tasks, traders, upgrades, badges, guardians } from './quest-book.js'
import { ingredients, handTools } from './gear.js'
import { targetHeight } from './landmarks.js'
import { blocks } from './blocks.js'
import { encounter } from './guardian.js'

const distance = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const fresh = () => ({tasks:0,towers:0,wins:0,hp:guardians[0][4]})
const done = (bits,i) => !!(bits & (1<<i))
export function adventure (game,world,map,sound) {
  const {gear,mobs} = game
  const stats=mobs.stats
  // The star gate opens where players first land. Open country has no
  // leveled village there, so it sits on whatever ground there is.
  const portal = map.portal || [11,9,18]
  let state=fresh(), persist, feet, now=0, last=0, next=0, sheltered=0, merchantUntil=0
  let burst=0, lastBoom=0, title='', target, origin, celebration=0
  const fight = encounter(game,sound,send)
  // Older worlds keep a market beside the starter cottage.
  const market = () => game.town ? game.town.market : [13,9,15]
  const cooldown = new Map()
  // Six guardians, then three sky tyrants once the sky is restored.
  const final=9
  const lair = i => i<6 ? map.home(i) : map.roost?.(i-6)
  function chapter () {
    return state.tasks%16!==15 ? 0 : state.tasks%64!==63 ? 1 :
      state.tasks!==511 ? 2 : state.towers!==7 || state.wins<5 ? 3 : state.wins<6 ? 4 : 5
  }
  function set (value,initial=false) {
    if (!value || !Number.isInteger(value.tasks) || value.tasks<0 || value.tasks>511 ||
      !Number.isInteger(value.towers) || value.towers<0 || value.towers>7 ||
      !Number.isInteger(value.wins) || value.wins<0 || value.wins>final ||
      !Number.isInteger(value.hp) || value.hp<0 || value.hp>60) return
    const old=chapter(), wins=state.wins, towers=state.towers
    state={tasks:value.tasks,towers:value.towers,wins:value.wins,hp:value.hp}
    // A sky restored before the tyrants existed was saved with no health.
    if (state.wins>=6 && state.wins<final && !state.hp) state.hp=guardians[state.wins][4]
    gear.tier=chapter()
    if (towers!==state.towers) {
      api.lit=[0,1,2].filter(i=>done(state.towers,i)).map(map.tower).filter(Boolean)
      if (!initial && towers<state.towers) celebrate('🔭','Observatory lit',api.lit.length+' of 3 domes shining')
    }
    if (!initial && state.wins>wins) {
      if (feet && (wins===2 || wins===4) && distance(feet,map.home(wins))<14) api.warp=map.gate(wins)
      badge('guardian')
      if (game.coop?.players.size) badge('team')
      if (state.wins===final) {
        celebration=now+12000
        badge('storm')
      }
      if (state.wins<=5) celebrate(guardians[wins][0],'Shard recovered',state.wins+' of 5 guardians defeated')
      else if (state.wins>6) {
        celebrate(guardians[wins][0],guardians[wins][1]+' defeated',
          state.wins===final ? 'The skies are yours' : (state.wins-6)+' of 3 sky tyrants defeated · +3 gems')
        if (gear.survival) for (let i=0;i<3;i++) gear.gem(now,0)
      }
      fight.reset()
    }
    if (!initial && chapter()>old) {
      if (chapter()===5) {
        celebration=now+12000
        badge('victory')
        if (feet && distance(feet,map.home(5))<16) api.warp=portal
      }
      const [icon,name,,reward]=chapters[chapter()-1]
      celebrate(icon,chapter()===5?'Sky restored!':name,reward)
    }
    next=0
    gear.version++
  }
  function celebrate (icon,name,effect) {
    gear.reward={icon,name,effect,quest:true}
    gear.rewardUntil=now+3400
    sound('equip')
  }
  function badge (id) {
    if (gear.record.badges.includes(id)) return
    gear.record.badges.push(id)
    gear.save()
    const [icon,name]=badges[id]
    celebrate(icon,name,'Achievement unlocked')
  }
  function accept (event,id,p,who='self') {
    if (!p || !Number.isInteger(id) || id<0) return
    const changed={...state}
    if (event==='task' && id<tasks.length && !done(state.tasks,id)) changed.tasks|=1<<id
    else if (event==='tower' && id<3 && chapter()===3 && !done(state.towers,id)) {
      const tower=map.tower(id)
      if (!tower || distance(p,tower)>9) return
      changed.towers|=1<<id
    } else if (event==='hit' && chapter()>=3 && state.wins<final && (state.wins<5 || chapter()>=4)) {
      const at=lair(state.wins)
      if (!at || id>=final*4 || (id>>2)!==state.wins || !(id&3) || distance(p,at)>(state.wins>5 ? 14 : 12) || now<cooldown.get(who)) return
      cooldown.set(who,now+370)
      changed.hp-=id&3
      if (changed.hp<=0) changed.hp=guardians[++changed.wins]?.[4] ?? 0
    } else return
    set(changed)
    persist?.(state)
  }
  function send (event,id) {
    if (!gear.survival) return
    if (game.coop && !game.coop.hosting) game.coop.quest?.(event,id)
    else accept(event,id,feet)
  }
  function task (i) {
    if (!done(state.tasks,i)) send('task',i)
  }
  function event (name,p) {
    if (name==='boom') {
      burst=now-lastBoom>2000 ? 1 : burst+1
      lastBoom=now
      if (burst>=100) badge('tnt')
    }
    if (name==='impact') {
      if (p.radius>=25) badge('crater')
      const site=map.site?.(p.x,p.z)
      if (site?.type===5 && p.y===site.y+targetHeight && Math.hypot(site.x-p.x,site.z-p.z)<1.5 &&
          world.kindAt(p.x,p.y,p.z)===blocks.gold.index) {
        badge('target')
        if (gear.survival && p.radius>=3) badge('strike')
      }
    }
    if (name==='place') {
      if (++gear.record.placed===1000) badge('build')
      if (p[1]===63) badge('sky')
      if (gear.survival && ++gear.record.built>=12) task(4)
      gear.save()
    }
    if (name==='villager') merchantUntil=now+30000
    if (!gear.survival) return
    if (name==='pick') { task(2); badge('pick') }
    if (name==='chest') task(8)
    if (name==='villager') task(3)
    if (name==='collect') {
      if (stats.wood>=5) task(0)
      if (stats.fiber>=3) task(1)
      if (stats.crystal) task(7)
    }
  }
  function indoors () {
    const [x,y,z]=feet.map(Math.floor)
    const blocked=(a,b,c)=>{
      for (let k=1;k<=5;k++) if (world.solid(x+k*a,y+1+k*b,z+k*c)) return 1
      return 0
    }
    return blocked(0,1,0) && blocked(1,0,0)+blocked(-1,0,0)+blocked(0,0,1)+blocked(0,0,-1)>=3
  }
  function marketOpen () {
    return feet && ((market() && distance(feet,market())<6) || now<merchantUntil ||
      game.town?.towns.some(t=>!t.lost && distance(feet,[t.x,t.y,t.z])<8))
  }
  function trade (item,upgrade,effect) {
    const [,,,cost,id]=item
    if (!gear.survival) return 'Trades are for Survival'
    if (upgrade && gear.record.kit.includes(id)) {
      gear.record.off=gear.record.off.includes(id) ? gear.record.off.filter(k=>k!==id) : [...gear.record.off,id]
      gear.save()
      return gear.has(id) ? effect : 'Unequipped'
    }
    if (!marketOpen()) return 'Visit a village square to trade'
    if (upgrade && chapter()<1) return 'Finish First steps to unlock equipment'
    if (id==='repair' && !gear.held) return 'Hold a worn tool first'
    if (id==='repair' && gear.durability[gear.held]>=handTools.find(t=>t.id===gear.held).uses) return 'Already repaired'
    if (id==='heal' && stats.hearts>=5) return 'Already healthy'
    if (!gear.spend(cost)) return 'Need '+ingredients(cost,stats)
    if (upgrade) gear.record.kit.push(id)
    else if (id==='repair') gear.durability[gear.held]=handTools.find(t=>t.id===gear.held).uses
    else if (id==='heal') stats.hearts=Math.min(5,stats.hearts+2)
    else if (id==='gem') gear.gem(now,0)
    else gear.collect(id,now,id==='TNT'?2:1)
    gear.save()
    sound('equip')
    return effect
  }
  function rows (tab) {
    if (tab===4) return game.town.rows()
    if (tab===1 || tab===2) return (tab===1 ? traders : upgrades).map(item=>{
      const [icon,name,description,base,id]=item
      const cost=tab===1 && game.town ? game.town.price(base) : base
      const effect=id==='comet' && gear.freeFlight ? 'Safe landings · Flight is free' : description
      const owned=gear.record.kit.includes(id)
      return [icon,name,effect,owned ? gear.has(id)?'Equipped':'Equip' : ingredients(cost),()=>trade([icon,name,description,cost,id],tab===2,effect)]
    })
    if (tab===3) return Object.entries(badges).map(([id,row])=>[...row,gear.record.badges.includes(id)?'★ Earned':'Locked'])
    const list=tasks.map(([icon,name,hint],i)=>[icon,name,i===3 && game.town && !done(state.tasks,i) ? game.town.locate(0) : hint,done(state.tasks,i)?'✓ Done':
      [stats.wood+'/5',stats.fiber+'/3','','',Math.min(12,gear.record.built)+'/12',Math.floor(sheltered/1000)+'/20s'][i]||''])
    if (game.town) {
      const scene=game.town.story()
      const clue=scene.answers ? game.town.locate(scene.who) : ''
      list.unshift(['🔔',scene.title,(scene.ready?'':scene.goal+' ')+clue,scene.answers?scene.ready?'Talk to '+game.town.call(scene.who):'In progress':'✓ Ending'])
      if (game.town.letter) list.splice(1,0,['✉','A letter to deliver',game.town.address(),'+2 gems'])
      for (const t of game.town.towns) if (t.favor && !t.lost) {
        const f=game.town.favor(t)
        list.splice(1,0,['✉',f.title,(f.ready?'':f.goal+' ')+game.town.resident(t,f.who),f.ready?'Report to '+game.town.name(t,f.who):t.name])
      }
    }
    for(let i=0;i<5;i++) list.push([...guardians[i].slice(0,3),state.wins>i?'✓ Shard':chapter()>=3 && i===state.wins?'Hunt':'Locked'])
    for(let i=0;i<3;i++) {
      const p=chapter()>=3 && map.tower(i)
      list.push(['🔭','Observatory '+(i+1),p?'Walk to X '+p[0]+' Y '+p[1]+' Z '+p[2]:'Finish Into the depths',done(state.towers,i)?'✓ Lit':''])
    }
    list.push(['☄','Star Eater','Enter the star gate where you first landed, at X 11, Z 18, with five shards and three lit domes.',chapter()===5?'✓ Restored':''])
    for(let i=6;i<final;i++) {
      const [icon,name,hint]=guardians[i]
      const at=chapter()===5 && i===state.wins && lair(i)
      list.push([icon,name,hint+(at?' Fly up to X '+at[0]+', Y '+at[1]+', Z '+at[2]+'.':''),
        state.wins>i?'✓ Defeated':at?'Hunt':'Locked'])
    }
    return list
  }
  function tick (time,p,yaw) {
    now=time
    feet=p
    const dt=Math.min(250,time-last)
    last=time
    if (stats.respawn) { sheltered=0; fight.reset(); return }
    if (game.comet) badge('comet')
    if (now>=next && world.loaded(p[0],p[2])) {
      next=now+240
      if (game.town) {
        const towns=game.town.towns
        if (towns.some(t=>t.level>=3)) badge('steward')
        if (towns.length>=3) badge('trade')
        if (towns.some(t=>t.festival)) badge('dawn')
      }
      if (p[1]>=500) badge('high')
      if (p[1]<=-30.9) badge('deep')
      if (game.coop?.players.size>=3) badge('family')
      if (p[1]<-10 && !gear.record.badges.includes('cave')) {
        const v=map.cave?.(Math.floor(p[0]),Math.floor(p[2]))?.vault
        if (v && Math.hypot(p[0]-v.x,p[2]-v.z)<v.radius) badge('cave')
      }
      if (gear.survival) {
        if (marketOpen() && !done(state.tasks,3)) {
          task(3)
          gear.notice('Market open · Craft → Quests',now)
        }
        if (p[1]<=-17) task(6)
        if (gear.durability.pick) task(2)
        if (gear.record.built>=12) task(4)
        event('collect')
        if (chapter()===3) for(let i=0;i<3;i++) if (!done(state.towers,i)) {
          const tower=map.tower(i)
          if (tower && distance(p,tower)<6) { send('tower',i); sound('gem') }
        }
      }
      origin=game.night && gear.survival && !done(state.tasks,5) && indoors()
    }
    if (origin && !done(state.tasks,5)) {
      sheltered+=dt
      if (sheltered>=20000) { task(5); badge('home') }
    }
    const stage=chapter()
    target=api.gate=null
    if (stage<3) {
      const i=tasks.findIndex((_,j)=>!done(state.tasks,j))
      title=i===5 ? (game.night ? 'Shelter '+Math.floor(sheltered/1000)+'/20s' : 'Find shelter at night') : tasks[i][1]
      if (i===3) target=game.town?.find(0,p)?.stand || market()
    } else if (state.wins<5) {
      target=map.home(state.wins)
      title=guardians[state.wins][1]
      if ((state.wins===2 || state.wins===4) && p[1]>-10) {
        target=api.gate=map.gate(state.wins)
        if (gear.survival && distance(p,target)<1.65) api.warp=[target[0],-22,target[2]+6]
      }
    } else if (stage===3) {
      target=map.tower([0,1,2].find(i=>!done(state.towers,i)))
      title='Light the dome'
    } else if (stage===4) {
      api.gate=portal
      target=p[1]<-10 ? map.home(5) : portal
      title='Star Eater'
      if (gear.survival && distance(p,portal)<1.6) api.warp=[11,-23,24]
    } else if (state.wins<final && lair(state.wins)) {
      target=lair(state.wins)
      title=guardians[state.wins][1]
    } else title='Sky restored · Free flight'
    const boss=stage>=3 && (state.wins<5 || stage>=4) && state.wins<final
    fight.tick(boss ? lair(state.wins) : null,state,feet,now)
    if (fight.active) title=fight.hint
    else if (game.town && gear.survival && now%12000<4200) {
      // Every so often the compass swings to a letter or the bell story.
      const lead=game.town.lead()
      if (lead) {
        title=lead.title
        target=lead.p
      }
    }
    if (!fight.active && target) {
      const angle=Math.atan2(p[0]-target[0],p[2]-target[2])-yaw
      const arrow='↑↖←↙↓↘→↗'[(Math.round(angle*4/Math.PI)+8)&7]
      title=arrow+' '+title+' · '+Math.round(distance(p,target))+'m'
    }
  }
  function observe (time) {
    now=time
    const stage=chapter()
    api.gate=stage===4 ? portal : stage===3 && [2,4].includes(state.wins) ? map.gate(state.wins) : null
    fight.p=stage>=3 && (state.wins<5 || stage>=4) && state.wins<final ? lair(state.wins) : null
    fight.id=state.wins
    fight.hp=state.hp
  }
  const api={observe,lit:[],event,tick,accept,rows,chapter,fight,marketOpen,get market () { return market() },portal,
    get celebrating () { return celebration>now },
    get state () { return state }, get title () { return title }, get target () { return target },
    bind (saved,save) {persist=save;set(saved||fresh(),true)},
    receive (value,passive=false) { if (JSON.stringify(state)!==JSON.stringify(value)) set(value,passive) },
    reset () { set(fresh(),true); persist?.(state); fight.reset(); sheltered=merchantUntil=celebration=0; api.warp=null }
  }
  gear.quest=api
  return api
}
