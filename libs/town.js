import { favor } from './favors.js'
import { advanceBell, bellScene } from './bell.js'
import { blocks } from './blocks.js'
import { villagers, households, hermits, nameOf, policies, projects, supplies, costText, request, beds, conversation } from './council.js'
import { atlas, hash, placeKinds } from './places.js'

const front=['Hearth','Rowan','Mist','Copper','Fox','Cloud','Star','West','Amber','Birch','Clover','Dawn',
  'Elder','Fern','Heron','Juniper','Kestrel','Linden','Maple','Otter','Quarry','Raven','Thistle','Willow']
const back=['vale',' Ford','wick',' Hollow','glove','mere','fall','reach','brook','stead','haven','moor']
const partner=[2,3,0,1,5,4]
const elders=['Bran','Tam','Wren','Pip','Odo','Fen']
const limit=16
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
function found (x,y,z,name,people) {
  return {x,y,z,name,key:'village:'+x+','+z,people,grain:12,timber:3,stone:2,tools:1,damage:0,level:0,
    risk:2,mood:65,policy:0,day:1,houses:0,posts:[],news:[],trust:[],memories:[],bonds:[0,0,0,0,0,0],
    path:[],completed:0,arrivals:0,carts:0,defenses:0,shift:0,woodland:hash(x+','+z)%3,orders:0,festival:0,raids:0,repairs:0}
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
  const open=!!gen.open
  const places=gen.sites ? atlas(gen) : {near:()=>[],nearest:()=>undefined}
  let towns,lost,letter,sent,feet=[13,9,15],hour=8,elapsed=0,last,next=0,persist,dirty,version=0
  let scan=0,nextGuard=0
  let selected=0, pending, ticket=0, nextFire=0
  const doors=new Map(), memo=new Map()
  const identity=()=>game.look?.name || 'Explorer'
  const guest=()=>game.coop && !game.coop.hosting
  const alive=t=>t && !t.lost
  const gone=key=>lost.includes(key)
  const near=(p)=>towns.find(t=>alive(t) && range(t,p)<36)
  const townAt=key=>towns.find(t=>t.key===key)
  const asPlace=t=>({kind:'village',x:t.x,y:t.y,z:t.z,key:t.key,stand:[t.x,t.y,t.z]})
  const flat=(a,p)=>Math.hypot(a.x-p[0],a.z-p[2])
  function update () { dirty=true;version++;memo.clear() }
  function save () {
    if (dirty && !guest()) persist?.({towns,elapsed,lost,letter,sent})
    dirty=false
  }
  function reset () {
    towns=open ? [] : [found(13,9,15,'Hearthvale',6)]
    lost=[]
    letter=null
    elapsed=next=nextFire=selected=sent=0
    pending=last=undefined
    nextGuard=0
    update()
  }
  reset()
  function townName (key) {
    const h=hash(key)
    for (let k=0;;k++) {
      const name=front[(h+k)%front.length]+back[((h>>>8)+k)%back.length]
      if (!towns.some(t=>t.name===name)) return name
    }
  }
  // A household that lost its person stays empty. Their neighbor takes
  // over any promise they made.
  const home=(t,who)=>{
    const slot=households.indexOf(who)
    return slot>=0 && !t.gone?.includes(slot)
  }
  function localFavor (t) {
    const f=favor(t,towns.filter(alive).length,beds)
    for (let k=0;k<6 && t.gone?.includes(f.who);k++) f.who=(f.who+1)%6
    return f
  }
  function view () {
    const town=towns[selected] || towns[0]
    if (!town) return {towns,hour,near:false,trust:0}
    return {town,towns,hour,near:alive(town) && range(town,feet)<36,trust:reputation(town,identity()),job:request(town),favor:localFavor(town)}
  }
  // Names come from the place, so a village keeps its people when it is
  // found again and every player reads the same nameplate.
  // The starter village of older worlds keeps the smith and the engineer
  // its players already know.
  const personAt=(key,slot)=>!open && key==='village:13,15' ? elders[slot] : nameOf(hash(key),slot)
  const name=(t,slot=0)=>personAt(t.key,slot)
  const title=who=>villagers[who][1].toLowerCase()
  const nameAt=(place,who)=>personAt(place.key,place.kind==='village' ? households.indexOf(who) : 0)
  const tenant=place=>place.kind==='village' ? 0 : hermits[place.kind]
  function byKey (key) {
    const t=townAt(key)
    if (t) return asPlace(t)
    const [kind,at]=key.split(':'), [x,z]=at.split(',').map(Number)
    return places.near([x,0,z],1).find(place=>place.key===key) || {kind,x,y:0,z,key,stand:[x,0,z]}
  }
  // The nearest home of this kind of person that still stands. Villages
  // count before anyone has visited them.
  function find (who,p=feet,except) {
    const kind=villagers[who][0]
    const id=who+'|'+(p[0]>>5)+','+(p[2]>>5)+'|'+except
    if (memo.has(id)) return memo.get(id)
    const lives=key=>{
      const t=kind==='village' && townAt(key)
      return !t || home(t,who)
    }
    let best=places.nearest(p,place=>place.kind===kind && place.key!==except && !gone(place.key) && lives(place.key))
    if (kind==='village') for (const t of towns) {
      if (alive(t) && t.key!==except && home(t,who) && (!best || flat(t,p)<flat(best,p))) best=asPlace(t)
    }
    if (memo.size>=96) memo.clear()
    memo.set(id,best)
    return best
  }
  function where (place,p=feet) {
    const t=townAt(place.key)
    const label=place.kind==='village' ? (t ? 'in '+t.name : 'in a village') : placeKinds[place.kind][1]
    if (flat(place,p)<40 && Math.abs(place.y-p[1])<24) {
      return place.kind==='village' ? 'here in '+(t?.name || 'this village') : 'right here, '+label
    }
    return label+', '+Math.round(flat(place,p))+'m away at X '+place.x+', Z '+place.z+
      (place.mouth ? '. Go in at X '+place.mouth[0]+', Z '+place.mouth[1]+' and follow the cave down to Y '+place.y : '')
  }
  const call=who=>{
    const place=find(who)
    return place ? nameAt(place,who)+' the '+title(who) : 'a '+title(who)
  }
  function locate (who) {
    const place=find(who)
    if (!place) return 'No '+title(who)+' lives within a day’s walk. Explore further out.'
    return nameAt(place,who)+' the '+title(who)+' is '+where(place)+'.'+(place.kind==='cave' ? '' : ' Visit by day.')
  }
  const resident=(t,slot)=>name(t,slot)+' the '+title(households[slot])+' is '+where(asPlace(t))+'.'
  // Every home a player is standing at, nearest first.
  function around (p) {
    const t=near(p)
    const list=places.near(p,40).filter(place=>place.kind!=='village' && !gone(place.key) && Math.abs(place.y-p[1])<24)
    if (t) list.push(asPlace(t))
    return list.sort((a,b)=>flat(a,p)-flat(b,p))
  }
  const hereAt=p=>around(p)[0]
  const present=(who,p)=>around(p).some(place=>place.kind===villagers[who][0] &&
    (place.kind!=='village' || home(townAt(place.key),who)))
  function routes (key) {
    const from=byKey(key), p=[from.x,from.y,from.z]
    const lone=places.nearest(p,place=>place.kind!=='village' && place.key!==key && !gone(place.key))
    return [find(0,p,key),lone].filter(Boolean).map(place=>({place,
      label:nameAt(place,tenant(place))+' the '+title(tenant(place))+', '+Math.round(flat(place,p))+'m away'}))
  }
  function address () {
    if (!letter) return 'You aren’t carrying a letter.'
    const place=byKey(letter.to)
    return 'The letter is for '+nameAt(place,tenant(place))+' the '+title(tenant(place))+', '+where(place)+'.'
  }
  function neighbors (key) {
    const lines=routes(key).map(({place})=>nameAt(place,tenant(place))+' the '+title(tenant(place))+' lives '+where(place)+'.')
    return lines.join(' ') || 'I don’t know of anyone nearby. Explore further out.'
  }
  const seek={stage:0,who:0,title:'The Hollow Bell',lead:'A broken bell rang by itself. A village smith knows more.',
    guide:'',goal:'Find a village.',ready:false,line:'',answers:['','']}
  const story=()=>towns.length ? bellScene(towns[0],game.quest,towns,call) : seek
  // What the compass should point at between other goals.
  function lead () {
    if (letter) {
      const place=byKey(letter.to)
      return {title:'Letter for '+nameAt(place,tenant(place)),p:place.stand}
    }
    const s=story()
    const place=s.answers && find(s.who)
    if (place) return {title:(s.ready?'Talk to ':'Find ')+nameAt(place,s.who)+' the '+title(s.who),p:place.stand}
  }
  const chat=conversation(game,view,{name,call,locate,resident,routes,address,neighbors,place:byKey,
    get letter(){return letter},get first(){return towns[0]}})
  // A letter never waits on someone who is gone. It goes to the next
  // person of the same kind.
  function reroute (key) {
    if (letter?.to!==key) return
    const from=byKey(key), p=[from.x,from.y,from.z]
    const next=from.kind==='village' ? find(0,p,letter.from) :
      places.nearest(p,place=>place.kind===from.kind && place.key!==letter.from && !gone(place.key))
    letter=next ? {...letter,to:next.key} : null
  }
  // Nobody stays where the ground has been blown away or the last
  // neighbor has died. Quests then look for the next such place, however far.
  function lose (key,text) {
    if (guest() || gone(key)) return
    lost.push(key)
    if (lost.length>256) lost.shift()
    memo.clear()
    const t=townAt(key)
    if (t) {
      t.lost=true
      remember(t,'Everyone has left '+t.name+'.',0)
    }
    reroute(key)
    gear.notice((text || (t ? t.name+' is abandoned' : 'A home was lost'))+' · Your journal has a new lead',game.now)
    update()
  }
  function fallen (m) {
    if (guest()) return
    if (m.place) return lose(m.place.key,m.name ? m.name+' the '+title(m.role)+' is gone' : '')
    const t=m.town, slot=m.resident
    if (!alive(t) || !(slot>=0 && slot<6) || t.gone?.includes(slot)) return
    ;(t.gone??=[]).push(slot)
    t.people=Math.max(1,t.people-1)
    t.mood=clamp(t.mood-10,100)
    remember(t,'We lost '+name(t,slot)+'. The village is in mourning.',(slot+1)%6)
    memo.clear()
    if (t.gone.length>=6) return lose(t.key)
    if (!slot) reroute(t.key)
    gear.notice(name(t,slot)+' the '+title(households[slot])+' is gone'+(slot%3 ? '' : ' · Your journal has a new lead'),game.now)
    update()
  }
  const folk=p=>places.near(p,34).filter(place=>place.kind!=='village' && !gone(place.key))
    .map(place=>({place,role:hermits[place.kind],name:personAt(place.key,0)}))
  function work (m) {
    // People who live alone wait at their own door.
    if (m.place) return [m.place.stand[0]+.5,m.place.stand[2]+.5]
    const {town:t,resident:i}=m
    if (hour<12 && t.risk<6) {
      if (!doors.has(t.key)) doors.set(t.key,gen.homes?.(t.x,t.z) || [])
      const list=doors.get(t.key)
      const s=list[i%list.length]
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
  // Make room for a new village by forgetting an abandoned one.
  function room () {
    if (towns.length<limit) return true
    const i=towns.findIndex((t,n)=>n && t.lost)
    if (i>0) towns.splice(i,1)
    return i>0
  }
  function settle (x,y,z,key,now) {
    const town=found(x,y,z,townName(key),towns.length ? 5 : 6)
    towns.push(town)
    remember(town,towns.length>1 ? 'We joined the caravan road to '+towns[0].name+'.' : 'A traveler found our village.',1)
    gear.notice(town.name+(towns.length>1 ? ' joined the road' : ' · Tap someone to talk')+' · Open Town',now)
    update()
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
      if (visitor[1]>0 && visitor[1]<48 && !near(visitor)) {
        if (open) {
          const s=places.near(visitor,26).find(v=>v.kind==='village' && !gone(v.key) && !townAt(v.key) && Math.abs(visitor[1]-v.y)<16)
          if (s && room()) settle(s.x,s.y,s.z,s.key,now)
        } else {
          const s=gen.site(Math.floor(visitor[0]),Math.floor(visitor[2]))
          // Mills, lodges and towers belong to the people who live alone.
          if (s && s.type===0 && !s.build && Math.abs(visitor[1]-s.y)<16 && !gone('village:'+s.x+','+s.z) &&
              Math.hypot(visitor[0]-s.x,visitor[2]-s.z)<14 && towns.every(t=>Math.hypot(t.x-s.x,t.z-s.z)>=80) && room()) {
            settle(s.x,s.y+1,s.z,'village:'+s.x+','+s.z,now)
          }
        }
      }
      scan++
      const living=towns.filter(alive)
      for (const a of living) housing(a)
      if (elapsed>=15000) {
        elapsed-=15000
        for (const a of living) shift(a,h<6 || h>=18)
        if (living.length>1 && living[0].shift%(towns[0].path[4]===1?2:4)===0) {
          living.forEach((a,i)=>caravan(a,living[(i+1)%living.length]))
        }
        update()
      }
      if (now>=nextGuard) {
        nextGuard=now+3000
        for (const a of living) if (a.level>=2) {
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
    const blast=reason!=='fire'
    for (const t of towns) {
      if (!alive(t)) continue
      // The starter village of older worlds sits beside its own powder.
      if (blast && range(t,p)<r+1 && (open || t!==towns[0])) { lose(t.key); continue }
      if (range(t,p)>r+26 || (t.lastLoss===t.shift && t.damage)) continue
      t.lastLoss=t.shift
      t.damage=clamp(t.damage+(r>10?2:1),3)
      t.mood=clamp(t.mood-14,100)
      t.risk=clamp(t.risk+2,10)
      if (actor) respect(t,actor,-2)
      remember(t,(actor?actor+' caused ':'We had ')+(reason==='fire'?'a fire.':'a blast.')+' Two beds need repairs.',3)
      update()
    }
    if (blast) for (const place of places.near(p,r+2)) {
      if (place.kind!=='village' && Math.hypot(place.x-p[0],place.y-p[1],place.z-p[2])<r+1) {
        lose(place.key,personAt(place.key,0)+' the '+title(hermits[place.kind])+' has moved away')
      }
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
  // Story and letter choices happen wherever the right person lives.
  // Everything else belongs to the town the player is standing in.
  function decide (id,op,n,p,name) {
    if (!Number.isInteger(n)) return 'Visit the town first'
    let result,reward=0
    if (op==='bell') {
      const scene=story()
      if (!towns.length || !present(scene.who,p)) return 'Find '+call(scene.who)+' first'
      const answer=advanceBell(towns[0],scene,n,towns)
      if (!answer) return 'Check the next clue in Story'
      const here=near(p)
      if (here) respect(here,name,1)
      result=story().title+' · '+story().goal
      remember(towns[0],name+' said “'+answer+'”',0)
    } else if (op==='letter') {
      const here=hereAt(p)
      const road=here && routes(here.key)[n]
      if (letter) return 'Deliver the letter you carry first'
      if (!road) return 'Nobody here has a letter'
      letter={to:road.place.key,from:here.key}
      result='Letter for '+road.label
    } else if (op==='deliver') {
      if (!letter || !around(p).some(place=>place.key===letter.to)) return 'This letter is for someone else'
      letter=null
      sent++
      reward=2
      const here=near(p)
      if (here) {
        respect(here,name,1)
        remember(here,name+' brought a letter up the road.',1)
      }
      result='Letter delivered · +2 gems'
    } else {
      const t=towns[id]
      if (!Number.isInteger(id) || !alive(t) || range(t,p)>=36) return 'Visit the town first'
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
          remember(t,name+' kept a promise to '+personAt(t.key,f.who)+'.',f.who)
        } else {
          t.favor={id:f.id,before:f.progress}
          result=f.goal
          remember(t,name+' took on “'+f.title+'”.',f.who)
        }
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
      } else if (op==='tell' && partner[n]!==undefined) {
        t.memories[partner[n]]=t.memories[n] || t.news[0] || 'The council met in the square.'
        if (t.visits?.[n]!==t.shift) {
          t.bonds[n]++
          ;(t.visits??=[])[n]=t.shift
        }
        result='Word passed on'
      } else return 'The council has a new request'
    }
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
    const roaming=op==='bell' || op==='letter' || op==='deliver'
    if (!roaming && !view().near) return 'Visit the town first'
    if (pending && performance.now()-pending.at<5000) return 'Waiting for the council'
    if ((roaming || op==='favor') && !gear.survival) return 'Switch to Survival to decide'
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
  const atlasRows=()=>towns.map(a=>['🗺',a.name,a.lost ? 'Abandoned after a blast' :
    a.people+' villagers · '+a.mood+'% happy · X '+a.x+' Z '+a.z,a.lost ? 'Empty' : range(a,feet)<36 ? 'Here' : 'Trade road'])
  function rows () {
    const {town:t,job,trust,favor:f}=view()
    if (!t) return [['🧭','No village found yet',locate(0),'Explore']]
    if (t.lost) return [['🏚',t.name+' is empty','The square was blown up and everyone left. '+locate(0),'Abandoned'],...atlasRows()]
    const [item,cost,where]=supplies[job]
    const level=t.level
    const plan=projects[level]
    const list=[
      ['📦','Deliver '+item,where+' Earn 1 gem and trust.',costText(cost),()=>action('supply',job)],
      ['🏠','Households',t.people+' residents · '+beds(t)+' beds · '+t.damage+' damaged homes',t.mood+'% happy'],
      ['🌾','Stores',t.grain+' grain · '+t.timber+' timber · '+t.stone+' stone · '+t.tools+' tools','Trust '+trust],
      ['🛡','Night watch','Bandits raid at 9 danger. Patrol to protect trade.',t.risk+'/10 danger']
    ]
    list.splice(1,0,['✉',f.title,f.goal+' '+resident(t,f.who),(f.ready?'Report to ':f.active?'Helping ':'Ask ')+name(t,f.who)])
    if (plan) list.push(['🔨','Build '+plan[0],plan[1]+'. Uses town stores.',plan[2]+' timber + '+plan[3]+' stone',()=>action('project',level)])
    else list.push(['✨','Star beacon','Happy towns with spare grain hold festivals.','✓ Lit'])
    policies.forEach((p,i)=>list.push([['🌱','🪚','⚔'][i],p,['Grow grain for new families','Stock stone and timber, forge tools and repair beds','Hold back raids and keep the caravan road open'][i],i===t.policy?'✓ Priority':'Choose',()=>action('policy',i)]))
    list.push(['🛏','Build a home','Place a Bench under a roof 2–5 blocks above it. Space tables 4 blocks apart.',t.houses+' homes'])
    list.push(...atlasRows())
    for (const text of t.news) list.push(['📜','Village news',text,''])
    return list
  }
  const sound=t=>t && [t.x,t.y,t.z,t.level,t.people].every(Number.isFinite) && (!t.gone || Array.isArray(t.gone)) &&
    typeof t.name==='string' && [t.path,t.news,t.bonds,t.trust,t.memories,t.posts].every(Array.isArray)
  const api={locate,resident,name,call,find,lead,folk,fallen,gone,address,favor:localFavor,work,steal,recover,zone,story,tick,rows,view,action,decide,complete,reset,save,disaster,victory,near,chat,price,
    market:open ? null : [13,9,15],
    bind(data,write) {
      persist=write
      if (!data?.towns || !(data.towns.length || open)) return
      towns=data.towns
      for (const t of towns) t.key??='village:'+t.x+','+t.z
      elapsed=data.elapsed||0
      lost=data.lost||[]
      letter=data.letter||null
      sent=data.sent||0
      memo.clear()
    },
    receive(data) {
      const list=Array.isArray(data) ? data : data?.towns
      if (!Array.isArray(list) || list.length>limit || !(list.length || open) || !list.every(sound)) return
      towns=list
      for (const t of towns) t.key??='village:'+t.x+','+t.z
      if (!Array.isArray(data)) {
        lost=Array.isArray(data.lost) ? data.lost.filter(k=>typeof k==='string').slice(-256) : []
        const mail=data.letter
        letter=mail && typeof mail.to==='string' && typeof mail.from==='string' ? {to:mail.to,from:mail.from} : null
      }
      memo.clear()
      gear.version++
    },
    get shared(){return {towns,lost,letter}},get letter(){return letter},get sent(){return sent},
    get version(){return version},get towns(){return towns}}
  return api
}
