import { favor } from './favors.js'
import { advanceBell, bellScene } from './bell.js'
import { blocks } from './blocks.js'
import { villagers, policies, projects, supplies, costText, request, beds, conversation } from './council.js'

const names=['Hearthvale','Rowan Ford','Mistwick','Copper Hollow','Foxglove','Cloudmere','Starfall','Westreach']
const partner=[2,3,0,1,5,4]
const clamp=(n,max=40)=>Math.max(0,Math.min(max,n))
const range=(t,p)=>Math.hypot(t.x-p[0],t.z-p[2],t.y-p[1])
const reputation=(t,name)=>t.trust.find(r=>r[0]===name)?.[1]||0
function remember (t,text,who=0) {
  if (t.news[0]===text) return
  t.news.unshift(text)
  t.news.length=Math.min(t.news.length,6)
  t.memories[who]=text
}
function respect (t,name,amount) {
  const score=reputation(t,name)
  t.trust=t.trust.filter(r=>r[0]!==name).slice(-15)
  t.trust.push([name,Math.min(12,Math.max(-6,score+amount))])
}
function found (x,y,z,i) {
  return {x,y,z,name:names[i],people:i?4:6,grain:12,timber:3,stone:2,tools:1,damage:0,level:0,
    risk:2,mood:65,policy:0,day:1,houses:0,posts:[],news:[],trust:[],memories:[],bonds:[0,0,0,0,0,0],
    path:[],completed:0,arrivals:0,carts:0,defenses:0,shift:0,woodland:i%3,orders:0,festival:0,raids:0,repairs:0}
}

// A shift is half a world hour. No block queries, pathfinding or agents
// are needed to keep a distant settlement trading and growing.
export function shift (t,night) {
  t.shift++
  if (t.shift%48===0) t.day++
  const farm=t.policy===0, build=t.policy===1, patrol=t.policy===2
  if (!night) {
    t.grain+=1+Number(farm)+Number(t.woodland===2)+(t.level>=1?2:0)
    t.timber+=Number(build)+Number(t.woodland===1 || t.shift%3===0)
    t.stone+=Number(build || t.woodland===0 || t.shift%3===0)
    if (t.shift%4===0 && t.stone>=2 && t.timber && (build || t.level>=3)) {
      t.stone-=2;t.timber--;t.tools++
    }
  }
  if (t.shift%2===0) t.grain-=Math.ceil(t.people/6)
  t.risk=clamp(t.risk+(night?1:-1)-Number(patrol)-Number(t.level>=2 && t.shift%2===0),10)
  if (t.risk>=9) {
    t.raids++
    t.risk=4
    t.grain-=3
    t.mood-=7
    remember(t,'Bandits took grain from the stores. We need a patrol.',1)
  }
  if (t.damage && t.timber>=3 && t.tools && (build || t.shift%4===0)) {
    t.timber-=3;t.tools--;t.damage--;t.repairs++
    remember(t,'The builders reopened two beds in the shelter.',0)
  }
  for (const k of ['grain','timber','stone','tools']) t[k]=clamp(t[k])
  t.mood=clamp(t.mood+(t.grain?1:-4)-(t.risk>=5?2:0)-t.damage,100)
  if (t.shift%6===0) {
    if (t.people>2 && (t.mood<30 || t.people>beds(t))) {
      t.people--;remember(t,'A family left to look for a safer home.',2)
    } else if (t.grain>=t.people && t.people<beds(t) && t.mood>=70) {
      t.people++;t.arrivals++;t.grain-=2;remember(t,'A traveler settled here. We shared our bread.',2)
    }
    if (t.level===4 && t.mood>=85 && t.grain>=12 && !t.festival) {
      t.festival=6;t.grain-=6;remember(t,'Lantern festival! The guild is paying part of every trade.',4)
    }
  }
  if (t.festival) t.festival--
  const i=t.shift%6
  if (t.memories[i]) t.memories[partner[i]]=t.memories[i]
}
function caravan (a,b) {
  if (a.risk>=6 && a.level<4) return
  for (const k of ['grain','tools','timber','stone']) {
    if (a[k]<b[k]+5) continue
    a[k]-=3;b[k]+=3;b.carts++
    remember(b,'A cart from '+a.name+' brought three '+k+'.',1)
    a.mood=clamp(a.mood+2,100)
    break
  }
}

export function settlementLife (game,world,gen) {
  const gear=game.gear
  let towns,feet=[13,9,15],hour=8,elapsed=0,last,next=0,persist,dirty,version=0
  let doors,scan=0,nextGuard=0
  let selected=0, pending, ticket=0, nextFire=0
  const identity=()=>game.look?.name || 'Explorer'
  const guest=()=>game.coop && !game.coop.hosting
  const near=(p)=>towns.find(t=>range(t,p)<36)
  function update () { dirty=true;version++ }
  function save () {
    if (dirty && !guest()) persist?.({towns,elapsed})
    dirty=false
  }
  function reset () {
    towns=[found(13,9,15,0)]
    elapsed=next=nextFire=selected=0
    pending=last=undefined
    nextGuard=0
    update()
  }
  reset()
  const localFavor=t=>favor(t,towns.length,beds)
  function view () {
    const town=towns[selected] || towns[0]
    return {town,towns,hour,near:range(town,feet)<36,trust:reputation(town,identity()),job:request(town),favor:localFavor(town)}
  }
  const story=()=>bellScene(towns[0],game.quest,towns.length)
  const chat=conversation(game,view)
  function locate (who,t=towns[0]) {
    const name=villagers[who][0]
    const resident=game.mobs.animals.find(m=>m.home===t.name+'/'+who && !m.dead)
    if (resident) {
      const [x,,z]=resident.p
      return 'Look for '+name+' near X '+Math.floor(x)+', Z '+Math.floor(z)+'.'
    }
    if (!who && t===towns[0]) return 'Bran is at the market in Hearthvale, X 13, Z 15.'
    return 'Look for '+name+' by day in '+t.name+', near X '+t.x+', Z '+t.z+'.'
  }
  function work (m) {
    const {town:t,resident:i}=m
    if (hour<12 && t.risk<6 && t===towns[0]) {
      doors??=gen.sites(0,0).filter(s=>s.village)
      const s=doors[i%doors.length]
      if (s) return [s.x+[0,5,0,-5][s.turn],s.z+[5,0,-5,0][s.turn]]
    }
    const angle=i*1.047+(hour>=15?.5:0)
    const r=t.risk>=6?2:hour<12?7:4
    return [t.x+r*Math.sin(angle),t.z+r*Math.cos(angle)]
  }
  function steal (p) {
    const t=near(p)
    if (!t?.grain) return
    t.grain--
    remember(t,'A bandit stole a sack of grain! Catch the thief.',2)
    update()
    return t
  }
  function recover (t) {
    t.grain=clamp(t.grain+1)
    remember(t,'The missing grain came home.',2)
    update()
  }
  function zone (p,kind) {
    if (kind!==blocks.craftingTable.index) return
    const t=near(p)
    if (!t || t.posts.length>=12 || t.posts.some(a=>Math.hypot(a[0]-p[0],a[2]-p[2])<4)) return
    t.posts.push(p.slice())
    update()
  }
  function housing (t) {
    if (!t.posts.length) return
    const i=scan%t.posts.length,p=t.posts[i]
    const [x,y,z]=p
    if (!world.loaded(x,z)) return
    const before=!!p[3]
    const exists=world.kindAt(x,y,z)===blocks.craftingTable.index
    const covered=exists && [2,3,4,5].some(h=>world.solid(x,y+h,z))
    if (!exists) t.posts.splice(i,1)
    else p[3]=covered
    if (before!==covered) {
      t.houses+=covered?1:-1
      remember(t,covered?'A new roof! Two more beds for travelers.':'A shelter closed. We lost two beds.',0)
    }
    if (!exists || before!==covered) update()
  }
  function tick (now,p,h) {
    feet=p;hour=h
    if (!guest()) elapsed+=Math.max(0,Math.min(1000,now-(last??now)))
    last=now
    if (now<next) return
    next=now+500
    if (!guest()) {
      // Limit site lookups to one explorer per check, including guests.
      const peers=game.coop?.players
      const slot=peers?.size ? scan%(peers.size+1) : 0
      const visitor=slot?[...peers.values()][slot-1].feet:p
      if (towns.length<names.length && visitor[1]>0 && visitor[1]<48 && !near(visitor)) {
        const s=gen.site(Math.floor(visitor[0]),Math.floor(visitor[2]))
        if (s && (s.type===0 || s.type===1) && Math.abs(visitor[1]-s.y)<16 &&
            Math.hypot(visitor[0]-s.x,visitor[2]-s.z)<14 && towns.every(t=>Math.hypot(t.x-s.x,t.z-s.z)>=80)) {
          const town=found(s.x,s.y+1,s.z,towns.length)
          towns.push(town)
          remember(town,'We joined the caravan road to Hearthvale.',1)
          gear.notice(town.name+' joined the valley · Open Town',now)
          update()
        }
      }
      scan++
      for (const a of towns) housing(a)
      if (elapsed>=15000) {
        elapsed-=15000
        for (const a of towns) shift(a,h<6 || h>=18)
        if (towns.length>1 && towns[0].shift%(towns[0].path[4]===1?2:4)===0) {
          towns.forEach((a,i)=>caravan(a,towns[(i+1)%towns.length]))
        }
        update()
      }
      if (now>=nextGuard) {
        nextGuard=now+3000
        for (const a of towns) if (a.level>=2) {
          const target=game.mobs.animals.find(m=>m.hostile && !m.dead && range(a,m.p)<10)
          if (target) game.mobs.guard(target,now)
        }
      }
      if (game.flames.size && now>=nextFire) {
        for (const flame of game.flames.values()) if (flame.surface===null && near(flame.p)) {
          disaster(flame.p,0,'fire')
          nextFire=now+12000
          break
        }
      }
      save()
    }
    const town=near(p)
    if (town) selected=towns.indexOf(town)
  }
  function disaster (p,r,reason,actor) {
    if (guest()) return
    for (const t of towns) {
      if (range(t,p)>r+26 || (t.lastLoss===t.shift && t.damage)) continue
      t.lastLoss=t.shift
      t.damage=clamp(t.damage+(r>10?2:1),3)
      t.mood=clamp(t.mood-14,100)
      t.risk=clamp(t.risk+2,10)
      if (actor) respect(t,actor,-2)
      remember(t,(actor?actor+' caused ':'We had ')+(reason==='fire'?'a fire.':'a blast.')+' Two beds need repairs.',3)
      update()
    }
  }
  function victory (p,actor) {
    const t=near(p)
    if (!t || guest()) return
    t.risk=clamp(t.risk-2,10)
    t.mood=clamp(t.mood+3,100)
    if (actor) {
      t.defenses++
      respect(t,actor,1)
      remember(t,actor+' defended the road. The watch owes them a favor.',5)
    }
    update()
  }
  function price (base) {
    const {town:t,near:here,trust}=view()
    if (!here) return base
    const discount=t.festival || trust>=4
    const cost={...base}
    for (const k in cost) {
      if (cost[k]<2) continue
      cost[k]+=discount ? -1 : t.mood<35 || trust<0 ? 1 : 0
      break
    }
    return cost
  }
  function decide (id,op,n,p,name) {
    const t=towns[id]
    if (!Number.isInteger(id) || !t || range(t,p)>=36 || !Number.isInteger(n)) return 'Visit the town first'
    let result,reward=0
    if (op==='favor') {
      const f=localFavor(t)
      if (f.code!==n || (f.active && !f.ready)) return 'Check the favor in Town'
      if (f.ready) {
        t.completed++
        t.favor=null
        respect(t,name,2)
        t.bonds[f.who]++
        result=f.title+' · +2 gems'
        reward=2
        remember(t,name+' kept a promise to '+villagers[f.who][0]+'.',f.who)
      } else {
        t.favor={id:f.id,before:f.progress}
        result=f.goal
        remember(t,name+' took on “'+f.title+'”.',f.who)
      }
    } else if (op==='bell' && id===0) {
      const answer=advanceBell(t,story(),n)
      if (!answer) return 'Check the next clue in Story'
      respect(t,name,1)
      result=story().title+' · '+story().goal
      remember(t,name+' said “'+answer+'”',story().who)
    } else if (op==='policy' && policies[n]) {
      t.policy=n
      result=policies[n]+' is the priority'
      remember(t,name+' asked us to focus on '+policies[n].toLowerCase()+'.',4)
    } else if (op==='project' && n===t.level && projects[n]) {
      const [title,,wood,stone]=projects[n]
      if (t.timber<wood || t.stone<stone) return 'Need '+wood+' timber and '+stone+' stone in town'
      t.timber-=wood;t.stone-=stone;t.level++
      result=title+' built'
      remember(t,name+' opened the '+title.toLowerCase()+'.',0)
    } else if (op==='supply' && supplies[n] && n===request(t)) {
      const item=supplies[n][0]
      t[item]=clamp(t[item]+6)
      t.orders++;t.mood=clamp(t.mood+4,100)
      t.bonds[n]++
      respect(t,name,1)
      result='Delivery complete · +1 gem'
      remember(t,name+' brought the '+item+' we needed.',n)
    } else if (op==='tell' && villagers[n]) {
      t.memories[partner[n]]=t.memories[n] || t.news[0] || 'The council met in the square.'
      if (t.visits?.[n]!==t.shift) {
        t.bonds[n]++
        ;(t.visits??=[])[n]=t.shift
      }
      result='Word passed on'
    } else return 'The council has a new request'
    update()
    save()
    return {result,reward}
  }
  function complete (reply) {
    if (!pending || pending.ticket!==reply.ticket) return
    const {cost,respond}=pending
    pending=null
    let text=reply.error || reply.result
    if (!reply.error && cost) {
      if (gear.spend(cost)) gear.gem(game.now,0)
      else text='Supplies no longer in pack'
    }
    if (!reply.error && reply.reward===2 && !cost) {
      gear.gem(game.now,0)
      gear.gem(game.now,0)
    }
    gear.notice(text,game.now)
    gear.version++
    if (respond) {
      respond(!!reply.error,text)
      return
    }
    if (guest()) {
      gear.result=text
      api.onReply?.(text)
    }
    return text
  }
  function action (op,n,respond) {
    const {near:here}=view()
    if (!here) return 'Visit the town first'
    if (pending && performance.now()-pending.at<5000) return 'Waiting for the council'
    if ((op==='bell'||op==='favor') && !gear.survival) return 'Switch to Survival to decide'
    const cost=op==='supply' && supplies[n][1]
    if (cost && (!gear.survival || Object.entries(cost).some(([k,v])=>!(gear.stats[k]>=v)))) return 'Bring '+costText(cost)+' in Survival'
    pending={respond,cost,ticket:++ticket,at:performance.now()}
    if (guest()) {
      game.coop.council({id:selected,op,n,ticket})
      return 'Sent to the council'
    }
    const reply=decide(selected,op,n,feet,identity())
    return complete(typeof reply==='string'?{ticket,error:reply}:{ticket,...reply})
  }
  function rows () {
    const {town:t,job,trust,favor:f}=view()
    const [item,cost,where]=supplies[job]
    const level=t.level
    const plan=projects[level]
    const list=[
      ['📦','Deliver '+item,where+' Earn 1 gem and trust.',costText(cost),()=>action('supply',job)],
      ['🏠','Households',t.people+' residents · '+beds(t)+' beds · '+t.damage+' damaged homes',t.mood+'% happy'],
      ['🌾','Stores',t.grain+' grain · '+t.timber+' timber · '+t.stone+' stone · '+t.tools+' tools','Trust '+trust],
      ['🛡','Night watch','Bandits raid at 9 danger. Patrol to protect trade.',t.risk+'/10 danger']
    ]
    list.splice(1,0,['✉',f.title,f.goal+' '+locate(f.who,t),(f.ready?'Report to ':f.active?'Helping ':'Ask ')+villagers[f.who][0]])
    if (plan) list.push(['🔨','Build '+plan[0],plan[1]+'. Uses town stores.',plan[2]+' timber + '+plan[3]+' stone',()=>action('project',level)])
    else list.push(['✨','Star beacon','Happy towns with spare grain hold festivals.','✓ Lit'])
    policies.forEach((p,i)=>list.push([['🌱','🪚','⚔'][i],p,['Grow grain for new families','Stock stone and timber, forge tools and repair beds','Hold back raids and keep the caravan road open'][i],i===t.policy?'✓ Priority':'Choose',()=>action('policy',i)]))
    list.push(['🛏','Build a home','Place a Bench under a roof 2–5 blocks above it. Space tables 4 blocks apart.',t.houses+' homes'])
    for (const a of towns) list.push(['🗺',a.name,a.people+' villagers · '+a.mood+'% happy · X '+a.x+' Z '+a.z,a===t?'Here':'Trade road'])
    for (const text of t.news) list.push(['📜','Village news',text,''])
    return list
  }
  const api={locate,favor:localFavor,work,steal,recover,zone,story,tick,rows,view,action,decide,complete,reset,save,disaster,victory,near,chat,price,
    bind(data,write) {persist=write;if(data?.towns?.length){towns=data.towns;elapsed=data.elapsed||0}},
    receive(data) {if (Array.isArray(data) && data.length && data.length<=8 && data.every(t=>t && [t.x,t.y,t.z,t.level,t.people].every(Number.isFinite) &&
        typeof t.name==='string' && [t.path,t.news,t.bonds,t.trust,t.memories,t.posts].every(Array.isArray))) {towns=data;gear.version++}},
    get version(){return version},get towns(){return towns}}
  return api
}
