// Dialogue is a graph of authored questions. Only the selected branch is
// expanded. Every variable line comes from a local fact or a named speaker.
// Each row is a kind of person: where they live, title, coat, then lines.
// The first seven are sought by quests. Any one of a kind will do.
export const villagers = [
  ['village','Smith',0x466584,'my sister. She farms out by the windmills','The first bell I forged cracked in two. She planted mint in it.','A bent blade can be straightened. So can a bad day.','I heard the anvil sing when the last star went out.'],
  ['tower','Scout',0x367657,'the engineers. We race to every tower','They call it a shortcut. I always take the stairs.','I draw my maps on bark. Ink runs in the rain.','I saw waterfalls hanging in the sky above the western hills.'],
  ['mill','Farmer',0xb56438,'my brother, a smith','He made a bell so loud the hens stopped laying for a week.','I keep a pouch of seed sewn into every coat.','The barley bends towards the old domes, even without wind.'],
  ['village','Engineer',0x416dac,'the scouts. They keep me honest','They call it reckless. I call it a controlled explosion.','I count the seconds between the flash and the boom.','The dial has islands carved on the back. Who put a river in the sky?'],
  ['peak','Scholar',0x7755a2,'the keepers down in the woods','A keeper can read a fox track better than I can read a chart.','There are three different names for dawn in the old books.','Light all three domes and the dial can point beneath us.'],
  ['lodge','Keeper',0x237d83,'the scholars up on the peaks','A scholar taught me the constellations. I taught her to whistle.','Foxes remember where the earth was turned. Follow one.','The oldest fox watches the road every night.'],
  ['cave','Delver',0x8a6f4d,'nobody much. The crystals keep me company','I came down for one season. That was nine winters ago.','I tap every wall twice. Hollow rock answers back.','Some nights the crystals hum the same note as a bell.'],
  ['village','Carter',0x9a7a3c,'whoever is at the far end of the road','I once carried a wedding cake over forty hills without cracking the icing.','I grease the axle before the wheel complains.','There are wheel ruts on a cliff face where no cart could climb.'],
  ['village','Baker',0xb8875e,'the millers. Good flour is half the loaf','My first loaf could have shod a horse.','I knead at dawn, while the oven is still deciding.','Bread rises faster on nights when the stars are out.'],
  ['village','Weaver',0x8c4f7d,'the shepherds. I know every fleece by name','I wove a blanket long enough for the whole street.','I count my rows out loud. It keeps the moths away.','Thread left on the loom overnight knots itself into constellations.'],
  ['village','Shepherd',0x5f8a52,'the old ram. He thinks he runs the village','I lost one lamb in a storm and found three.','I whistle two notes for home and one for supper.','The flock lies down facing the mountain when a star falls.']
]
// A village has six households. Hermits live alone at the other places.
export const households = [0,7,8,3,9,10]
export const hermits = {tower:1,mill:2,peak:4,lodge:5,cave:6}
const pool = ['Bran','Mira','Bea','Pip','Sol','Kit','Tam','Wren','Odo','Fen','Ivy','Jory','Lark','Moss','Nell','Oak',
  'Perrin','Quill','Rue','Sage','Tully','Una','Vale','Wynn','Ash','Bryn','Cleo','Dara','Elm','Finn','Gale','Hazel',
  'Juno','Kai','Lumi','Nico','Orla','Reed','Skye','Thea']
// Seven and forty share no factor, so six neighbors never share a name.
export const nameOf = (seed,slot=0) => pool[(seed+slot*7)%pool.length]
export const policies=['Harvest','Construction','Patrol']
export const projects=[
  ['Granary','Feeds two more households per shift',4,2],
  ['Watchtower','Turns back raiders and guards the square',5,5],
  ['Guild hall','Makes tools and adds four beds',7,6],
  ['Star beacon','Protects trade and lights the night',7,9]
]
export const supplies=[
  ['timber',{wood:5},'Chop logs or recycle planks.','The builders need beams for the next roof.'],
  ['stone',{stone:6},'Mine rock with a pickaxe.','A solid foundation keeps a tower standing.'],
  ['grain',{fiber:4},'Gather fiber from hay or leaves.','We trade the fiber for sacks of seed.'],
  ['tools',{copper:2},'Look for copper roofs or dig into a cave.','Copper blades turn spare shifts into repairs.']
]
export const costText = cost=>Object.entries(cost).map(([k,v])=>v+' '+k).join(' + ')
export const beds = t=>Math.max(2,8+(t.path[4]===0?2:0)+(t.level>=3?4:0)+t.houses*2-t.damage*2)
export function request (t) {
  if (t.grain<t.people) return 2
  if (t.damage) return t.timber<3 ? 0 : 3
  if (t.risk>=5 && t.tools<2) return 3
  const plan=projects[t.level]
  if (plan) return t.timber<plan[2]?0:t.stone<plan[3]?1:3
  return ['timber','stone','grain','tools'].reduce((a,k,i)=>t[k]<t[supplies[a][0]]?i:a,0)
}

// What each kind of person remembers about the night the bell rang.
const witnesses=[
  ['My hands were on the bell when it rang. The bronze was cold as ice.', 'Was the forge cold too?', 'The coals were still red. I melted the frost off my gloves over them.'],
  ['I watched a silver footprint appear on the wall as the bell rang.', 'Who left it?', 'I wish I knew. I was alone up there.'],
  ['When the bell rang, every leaf of mint stood straight up.', 'Even the ones you picked?', 'Especially those. One went right up my nose.'],
  ['I timed the echo of the bell. It came back a second early.', 'Before the bell rang?', 'Yes. I took my clock apart twice. There’s nothing wrong with it.'],
  ['When the bell rang, a star vanished from my chart. Ink doesn’t do that.', 'Which star vanished?', 'The one we call the Lantern. My apprentice and I used to find our way home by it.'],
  ['When the bell rang, every fox sat down facing the nearest well.', 'What were they watching?', 'Their own reflections, I think. The foxes in the water were still running.'],
  ['The whole vault rang like a struck glass that night.', 'Did anything break?', 'One crystal split clean in half. Both halves still glow.'],
  ['My cart rolled a full length by itself when the bell rang.', 'Uphill or down?', 'Uphill. I checked the brake twice.'],
  ['Every loaf in my oven rose at once when the bell rang.', 'Were they any good?', 'The best batch of my life. I can’t repeat it.'],
  ['The shuttle jumped out of my hand when the bell rang.', 'Where did it land?', 'In the well bucket, three doors down.'],
  ['The flock stood stock-still when the bell rang, all facing the same way.', 'Which way?', 'Toward the square. Even the lambs.']
]
const hints=[
  ['A ram lowers its horns before a charge.','Step aside in front of stone. A crash leaves its flank open.','Wait for the green mark before swinging.'],
  ['Archers draw a bright line across the ground.','Move across that line after the bow is drawn.','A wall between you and the archer stops a shot.'],
  ['A bandit with friends will circle you.','Stay out of the orange arc. Hit from behind during the windup.','A bandit on the run may be carrying stolen grain.'],
  ['Shamans mend the wounds of their pack.','Look for a violet staff. Strike while it glows.','A broken spell gives you time to counter.'],
  ['An ember beetle hides its latch on its back.','Circle around the fuse and hit the green latch.','Water puts out the fuse too.'],
  ['A snapper can drag you away from shore.','Move sideways when the water churns.','Stay on land until you have a clear way out.']
]
const solitude={tower:'Not many climb all the way up here.',mill:'Visitors! The sails don’t talk back.',
  peak:'You climbed all this way? Sit. Catch your breath.',lodge:'Mind the step. The foxes like it quiet.',
  cave:'A lamp! I haven’t seen one that wasn’t mine in years.'}
// Send only the chosen branch to the flat and XR views. Each reply lives
// next to the line it answers. A deliberate subject change opens other paths.
export function conversation (game,view,life) {
  let session
  function meet (actor) {
    const {town,near}=view()
    const place=actor.place ?? (actor.home?.[0]==='@' ? life.place(actor.home.slice(1)) : undefined)
    const t=place ? null : town
    if (!place && (!near || !actor.home?.startsWith(town.name+'/'))) return
    const slot=actor.resident
    const who=actor.role ?? households[slot]
    if (!villagers[who]) return
    const name=actor.name || life.name(t || place,slot)
    const [,role,,friend,memory,habit,myth]=villagers[who]
    const here=place?.key ?? t.key
    const current=session={actor,name,role,history:[]}
    let encounters=0
    function say (line,replies=[],note='') {
      if (session!==current) return
      const answers=[...replies]
      if (answers.length<3) answers.push(['Let’s change the subject.',topics])
      answers.push(['Goodbye',close])
      Object.assign(current,{line,note,answers})
      game.gear.version++
      api.changed?.()
    }
    function send (op,n,success) {
      const result=game.town.action(op,n,(error,text)=>{
        if (session!==current) return
        if (error) return say(text)
        success()
      })
      if (result) say(result)
    }
    function bell (s=game.town.story()) {
      if (!s.answers) return say(s.line,[],s.goal)
      if (s.who!==who) {
        const visit=['Where do I find '+life.call(s.who)+'?',()=>say(life.locate(s.who),[],s.title)]
        const [observation,question,answer]=witnesses[who]
        return say(observation+' '+s.lead,[visit,[question,()=>say(answer,[visit])]])
      }
      if (!s.ready) {
        return say(s.line,[['I’ll help. How do I start?',()=>say(s.guide,[],s.goal)]],s.goal)
      }
      const answers=s.answers.map((answer,i)=>[answer,()=>send('bell',s.stage*2+i,()=>{
        const next=game.town.story()
        if (!next.answers) return say(next.line,[],next.goal)
        say(next.lead,[],life.locate(next.who))
      })])
      say(s.line,answers,game.coop?'Your choice changes the story for everyone.':'')
    }
    function favor () {
      const {favor:f}=view()
      const person=life.name(t,f.who)
      if (f.who!==slot) {
        const reason=f.ready?' saved two gems for you.':f.active?' is counting on you.':' needs someone to take this job.'
        return say(person+reason,[['Where is '+person+'?',()=>say(life.resident(t,f.who),[],f.title)]],f.ready?f.title:f.goal)
      }
      if (f.active && !f.ready) return say('I’m still counting on you to help with “'+f.title+'”.',[],f.goal)
      const accept=()=>send('favor',f.code,()=>{
        if (f.ready) say('Thank you. People here will remember this.',[],'Favor complete · +2 gems')
        else say('Thank you! Your journal will tell you who to see when you’re done.',[],f.goal)
      })
      say(f.ready?'I heard what you did. I saved these two gems for you.':f.line,
        [[f.ready?'Thank you.':'I’ll help.',accept],['Maybe later.',()=>say('Of course. Take your time.')]],f.ready?f.title:f.goal)
    }
    // A letter always offers two roads: the next village or someone who
    // lives alone. Whoever receives it has letters of their own.
    function letter () {
      const carried=life.letter
      if (carried) return say('You already carry a letter. One at a time, or they get mixed up.',[
        ['Who is it for?',()=>say(life.address(),[],'Letter')]],'Letter')
      const roads=life.routes(here)
      if (!roads.length) return say('Everyone I write to has moved on. Explore further out and ask again.')
      say('I’ve written two letters and I only have one pair of feet. Will you carry one?',
        roads.map((road,i)=>['To '+road.label+'.',()=>send('letter',i,()=>say('Thank you! '+life.address(),[],'Letter · +2 gems on delivery'))]),
        '+2 gems on delivery')
    }
    function deliver () {
      say('Is that a letter for me? Nobody has written in ages!',[
        ['Here you are.',()=>send('deliver',0,()=>say('Wonderful news. Take these two gems for your trouble. I have a reply to send, if you’re heading on.',
          [['I’ll carry it.',letter]],'Letter delivered · +2 gems'))]
      ],'Letter')
    }
    function topics () {
      say(place ? 'I know this country and the people scattered across it. What do you need?' :
        'I know the people here and the roads out of town. What are you interested in?',[
        ['I’m looking for work.',work],['Tell me about yourself.',about],['I’m planning a trip.',travel]
      ])
    }
    function work () {
      if (!t) return letter()
      const {favor:f,job}=view()
      const person=life.name(t,f.who)
      const [item,cost,where,why]=supplies[job]
      const line=f.ready?(f.who===slot?'I have':person+' has')+' a reward for you.':
        (f.who===slot?'I':person)+' could use a hand with “'+f.title+'”.'
      say(line+' The village also needs '+item+'.',[
        [f.ready?'I’m here for the reward.':'Tell me about the job.',favor],
        ['I can bring '+item+'.',()=>say(why+' '+where,[],'Town → Deliver '+item+' · '+costText(cost)+' · +1 gem')],
        ['Any letters to carry?',letter]
      ])
    }
    function about () {
      const replies=[
        ['Who are you close to?',()=>say('That would be '+friend+'. '+memory)],
        ['Ever seen anything strange?',()=>say(myth,[['Tell me about the bell.',bell]])]
      ]
      if (t) {
        const {trust}=view()
        const news=t.memories[slot] || t.news[0]
        replies.push(['What’s the latest news?',()=>say(news || 'It’s quiet today. We have '+t.grain+' grain for '+t.people+' people.',
          news?[['Pass the news on.',()=>send('tell',slot,()=>say('I’ll pass it along.'))]]:[['I can help with supplies.',work]])])
        if (trust<0) return say('We could use help repairing the damage. '+habit,replies)
      }
      say(habit,replies)
    }
    function travel () {
      const danger=t?.risk>=5
      say(danger?'Raiders are close. You’ll want to know how to dodge them.':'The roads are quiet, but keep an eye out for monsters.',[
        ['Teach me how to fight.',fight],
        ['Who else lives out here?',()=>say(life.neighbors(here),[
          ['Can I fly there?',()=>say(game.gear.flight?'Double-tap Jump to take off.':'Get Comet Boots from Gear. Save a gem for takeoff.')]
        ])],
        ['Tell me about the bell.',bell]
      ])
    }
    function fight () {
      const [warning,dodge,tip]=hints[(who+(t?.day||0)+encounters++)%hints.length]
      say(warning,[['How do I stay safe?',()=>say(dodge+' '+tip,[['Teach me about another monster.',fight]])]])
    }
    const story=game.town.story()
    const f=t && view().favor
    if (life.letter?.to===here) deliver()
    else if (f && f.who===slot && (f.ready || !story.answers || story.who!==who)) favor()
    else if (story.answers && (story.who===who || t===life.first)) bell(story)
    else say((place ? solitude[place.kind]+' ' : '')+'I’m '+name+', the '+role.toLowerCase()+(t ? ' here in '+t.name : '')+'.',[
      ['I’m looking for work.',work],['Tell me about yourself.',about],['I’m planning a trip.',travel]
    ])
    return current
  }
  function choose (i) {
    const answer=session?.answers[i]
    if (!answer) return
    session.history.push([session.line,answer[0]])
    if (session.history.length>16) session.history.shift()
    answer[1]()
  }
  function close () {
    session=null
    game.gear.version++
    api.changed?.()
  }
  const api={meet,choose,close,get current(){return session}}
  return api
}
