// Dialogue is a graph of authored questions. Only the selected branch is
// expanded. Every variable line comes from a local fact or a named speaker.
export const villagers = [
  ['Bran','Smith',0x466584,'my sister Bea','The first bell I forged cracked in two. Bea planted mint in it.','A bent blade can be straightened. So can a bad day.','I heard the anvil sing when the last star went out.'],
  ['Mira','Scout',0x367657,'my rival Pip','Pip races me to every tower. I always take the stairs.','I draw my maps on bark. Ink runs in the rain.','I saw waterfalls hanging in the sky above the western hills.'],
  ['Bea','Farmer',0xb56438,'my brother Bran','Bran made a bell so loud the hens stopped laying for a week.','I keep a pouch of seed sewn into every coat.','The barley bends towards the old domes, even without wind.'],
  ['Pip','Engineer',0x416dac,'my rival Mira','Mira calls it a shortcut. I call it a controlled explosion.','I count the seconds between the flash and the boom.','The dial has islands carved on the back. Who put a river in the sky?'],
  ['Sol','Scholar',0x7755a2,'my apprentice Kit','Kit can read a fox track better than I can read a chart.','There are three different names for dawn in the old books.','Light all three domes and the dial can point beneath us.'],
  ['Kit','Keeper',0x237d83,'my teacher Sol','Sol taught me the constellations. I taught Sol to whistle.','Foxes remember where the earth was turned. Follow one.','The oldest fox watches the village gate every night.']
]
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

// What each villager remembers about the night the bell rang.
const witnesses=[
  ['My hands were on the bell when it rang. The bronze was cold as ice.', 'Was the forge cold too?', 'The coals were still red. I melted the frost off my gloves over them.'],
  ['I watched a silver footprint appear on the wall as the bell rang.', 'Who left it?', 'I wish I knew. I was alone up there.'],
  ['When the bell rang, every leaf of mint stood straight up.', 'Even the ones you picked?', 'Especially those. One went right up my nose.'],
  ['I timed the echo of the bell. It came back a second early.', 'Before the bell rang?', 'Yes. I took my clock apart twice. There’s nothing wrong with it.'],
  ['When the bell rang, a star vanished from my chart. Ink doesn’t do that.', 'Which star vanished?', 'The one we call the Lantern. Kit and I used to find our way home by it.'],
  ['When the bell rang, every fox sat down facing the well.', 'What were they watching?', 'Their own reflections, I think. The foxes in the water were still running.']
]
const hints=[
  ['A ram lowers its horns before a charge.','Step aside in front of stone. A crash leaves its flank open.','Wait for the green mark before swinging.'],
  ['Archers draw a bright line across the ground.','Move across that line after the bow is drawn.','A wall between you and the archer stops a shot.'],
  ['A bandit with friends will circle you.','Stay out of the orange arc. Hit from behind during the windup.','A bandit on the run may be carrying our grain.'],
  ['Shamans mend the wounds of their pack.','Look for a violet staff. Strike while it glows.','A broken spell gives you time to counter.'],
  ['An ember beetle hides its latch on its back.','Circle around the fuse and hit the green latch.','Water puts out the fuse too.'],
  ['A snapper can drag you away from shore.','Move sideways when the water churns.','Stay on land until you have a clear way out.']
]
// Send only the chosen branch to the flat and XR views. Each reply lives
// next to the line it answers. A deliberate subject change opens other paths.
export function conversation (game,view) {
  let session
  function meet (actor) {
    const who=actor.resident
    const {town,towns,near}=view()
    if (!near || !villagers[who] || !actor.home.startsWith(town.name+'/')) return
    const [name,role,,friend,memory,habit,myth]=villagers[who]
    const current=session={actor,name,role,history:[]}
    const home=town===towns[0]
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
        const visit=['I’ll go see '+villagers[s.who][0]+'.',()=>say(game.town.locate(s.who),[],s.title)]
        const [observation,question,answer]=witnesses[who]
        return say(observation+' '+s.lead,[visit,[question,()=>say(answer,[visit])]])
      }
      if (!s.ready) {
        return say(s.line,[['I’ll help. How do I start?',()=>say(s.guide,[],s.goal)]],s.goal)
      }
      const answers=s.answers.map((answer,i)=>[answer,()=>send('bell',s.stage*2+i,()=>{
        const next=game.town.story()
        if (!next.answers) return say(next.line,[],next.goal)
        say(next.lead,[],game.town.locate(next.who))
      })])
      say(s.line,answers,game.coop?'Your choice changes the story for everyone.':'')
    }
    function favor () {
      const {favor:f,town:t}=view()
      const person=villagers[f.who][0]
      if (f.who!==who) {
        const reason=f.ready?' saved two gems for you.':f.active?' is counting on you.':' needs someone to take this job.'
        return say(person+reason,[['I’ll find '+person+'.',()=>say(game.town.locate(f.who,t),[],f.title)]],f.ready?f.title:f.goal)
      }
      if (f.active && !f.ready) return say('I’m still counting on you to help with “'+f.title+'”.',[],f.goal)
      const accept=()=>send('favor',f.code,()=>{
        if (f.ready) say('Thank you. People here will remember this.',[],'Favor complete · +2 gems')
        else say('Thank you! Your journal will tell you who to see when you’re done.',[],f.goal)
      })
      say(f.ready?'I heard what you did. I saved these two gems for you.':f.line,
        [[f.ready?'Thank you.':'I’ll help.',accept],['Maybe later.',()=>say('Of course. Take your time.')]],f.ready?f.title:f.goal)
    }
    function topics () {
      say('I know the people here and the roads out of town. What are you interested in?',[
        ['I’m looking for work.',work],['I’d like to hear about life here.',village],['I’m planning a trip.',travel]
      ])
    }
    function work () {
      const {favor:f,job}=view()
      const person=villagers[f.who][0]
      const [item,cost,where,why]=supplies[job]
      const line=f.ready?(f.who===who?'I have':person+' has')+' a reward for you.':
        (f.who===who?'I':person)+' could use a hand with “'+f.title+'”.'
      say(line+' The village also needs '+item+'.',[
        [f.ready?'I’m here for the reward.':'Tell me about the job.',favor],
        ['I can bring '+item+'.',()=>say(why+' '+where,[],'Town → Deliver '+item+' · '+costText(cost)+' · +1 gem')]
      ])
    }
    function village () {
      const {town:t,trust}=view()
      const news=t.memories[who] || t.news[0]
      const welcome=trust<0?'We could use help repairing the damage.':t.bonds[who]>=3?'You’ve been a good friend to us.':'There’s always a story to tell in '+t.name+'.'
      const replies=[
        ['Tell me about yourself.',()=>say(habit,[
          ['Who are you close to?',()=>say('That would be '+friend+'. '+memory)],
          ['Ever seen anything strange?',()=>say(myth)]
        ])],
        ['What’s the latest news?',()=>say(news || 'It’s quiet today. We have '+t.grain+' grain for '+t.people+' people.',
          news?[['Pass the news on.',()=>send('tell',who,()=>say('I’ll tell '+friend+' when I see them.'))]]:[['I can help with supplies.',work]])]
      ]
      if (home) replies.push(['Tell me about the bell.',bell])
      say(welcome,replies)
    }
    function travel () {
      const {town:t,towns}=view()
      const next=towns.find(a=>a!==t)
      const road=next?'The road to '+next.name+' is open.':'Look for a cottage or tower at least 80 blocks away to open a new road.'
      say(t.risk>=5?'Raiders are close. You’ll want to know how to dodge them.':'The roads are quiet, but keep an eye out for monsters.',[
        ['Teach me how to fight.',danger],
        ['I’m looking for another town.',()=>say(road,[
          ['Can I fly there?',()=>say(game.gear.flight?'Double-tap Jump to take off.':'Get Comet Boots from Gear. Save a gem for takeoff.')]
        ],next?'X '+next.x+', Z '+next.z:'')]
      ])
    }
    function danger () {
      const [warning,dodge,tip]=hints[(who+view().town.day+encounters++)%hints.length]
      say(warning,[['How do I stay safe?',()=>say(dodge+' '+tip,[['Teach me about another monster.',danger]])]])
    }
    const {favor:f}=view()
    const story=home ? game.town.story() : null
    if (f.who===who && (f.ready || !story?.answers || story.who!==who)) favor()
    else if (story?.answers) bell(story)
    else village()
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
