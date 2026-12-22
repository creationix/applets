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

const ask=[
  ['How are things?','How are the stores?','Who needs help?'],
  ['Any news?','What happened here?','What did you hear?'],
  ['Is it safe?','What hunts here?','How do I fight back?'],
  ['Tell me about yourself','Who do you know?','What do you miss?'],
  ['What about the stars?','Seen anything strange?','Tell me a legend'],
  ['Where should I go?','Where do you work?','What lies beyond town?']
]
const hints=[
  ['A ram lowers its horns before a charge.','Step aside in front of stone. A crash leaves its flank open.','Wait for the green mark before swinging.'],
  ['Archers draw a bright line across the ground.','Move across that line after the bow is drawn.','A wall between you and the archer stops a shot.'],
  ['A bandit with friends will circle you.','Stay out of the orange arc. Hit from behind during the windup.','A bandit on the run may be carrying our grain.'],
  ['Shamans mend the wounds of their pack.','Look for a violet staff. Strike while it glows.','A broken spell gives you time to counter.'],
  ['An ember beetle hides its latch on its back.','Circle around the fuse and hit the green latch.','Water puts out the fuse too.'],
  ['A snapper can drag you away from shore.','Move sideways when the water churns.','Stay on land until you have a clear way out.']
]
const replies=[
  ['What can I bring?','What if I do nothing?','Who should I ask?'],
  ['Did you see it?','Who else knows?','What changed?'],
  ['Show me the trick','And if I miss?','What about tonight?'],
  ['Tell me more','Do you trust me?','What do you dream of?'],
  ['What did you find?','What does it mean?','Can we fix it?'],
  ['Show me the way','Is there a shortcut?','What should I pack?']
]
const conclusions=[
  ['I’ll bring supplies','Tell the others','Save some for tomorrow'],
  ['How can I help?','Pass the news on','I’ll keep it quiet'],
  ['I’ll help the watch','Warn your friend','I’ll wait for dawn'],
  ['Can we work together?','Send your friend my regards','Until next time'],
  ['What can I do?','Share that story','I need to think'],
  ['Help me prepare','Tell the others where I’m going','I’ll stay nearby']
]
const rumors=['The first lanterns are up.','The market has opened.','There is a new face at the well.']
// A session belongs to one resident. Renderers only display the current
// line and the answers that belong to it. No menu can change the speaker.
export function conversation (game,view) {
  let session
  function meet (actor) {
    const who=actor.resident
    const {town,towns,near,trust}=view()
    if (!near || !villagers[who] || !actor.home.startsWith(town.name+'/')) return
    const [name,role,,friend,memory,habit,myth]=villagers[who]
    const current=session={actor,name,role,history:[]}
    let tales=0
    function say (line,answers=[],note='') {
      if (session!==current) return
      Object.assign(current,{line,note,answers:[...answers,['Goodbye',close]]})
      game.gear.version++
      api.changed?.()
    }
    function send (op,n,success) {
      const result=game.town.action(op,n,(error,text)=>{
        if (session!==current) return
        if (error) return menu(text)
        success(text)
      })
      if (result) say(result,[['Ask something else',topics]])
    }
    function menu (line,note='',answered) {
      const {favor:f}=view()
      const answers=[]
      if (town===towns[0] && answered!=='bell') {
        const scene=game.town.story()
        answers.push(scene.who===who ? ['About the bell…',bell] :
          ['Where’s '+villagers[scene.who][0]+'?',()=>menu(game.town.locate(scene.who),scene.goal,'bell')])
      }
      if (answered!=='favor') {
        const request=f.ready?'I kept my promise.':f.active?'Remind me what you need.':'Do you need a hand?'
        answers.push([f.who===who?request:'Who needs help?',favor])
      }
      answers.push(['Can I ask you something?',topics])
      say(line,answers,note)
    }
    function bell () {
      const s=game.town.story()
      if (s.who!==who) return menu(game.town.locate(s.who))
      if (!s.ready) return menu(s.line,s.goal,'bell')
      const answers=s.answers.map((answer,i)=>[answer,()=>send('bell',s.stage*2+i,()=>{
        const next=game.town.story()
        if (!next.answers) return menu(next.line,next.goal,'bell')
        menu('We’ll do that. '+game.town.locate(next.who),next.goal,'bell')
      })])
      say(s.line,[...answers,['Let’s talk about something else.',()=>menu(habit)]],
        game.coop?'Your choice changes the story for everyone.':'')
    }
    function favor () {
      const {favor:f}=view()
      if (f.who!==who) return menu(game.town.locate(f.who,view().town),f.active?f.goal:f.title,'favor')
      if (f.active && !f.ready) return menu('I’m counting on you. '+f.goal,f.title,'favor')
      const accept=()=>send('favor',f.code,()=>{
        if (f.ready) menu('Thank you. People here will remember this.','Favor complete · +2 gems')
        else menu('Thank you! '+f.goal,'Added to your journal · '+f.title,'favor')
      })
      say(f.ready?'I heard what you did. I saved these two gems for you.':f.line+' '+f.goal,
        [[f.ready?'Thank you.':'I’ll help.',accept],['Maybe later.',()=>menu('Of course. Take your time.')]],f.title)
    }
    function topics () {
      say('What’s on your mind?',[
        ['The village',()=>questions(0)],['You and the valley',()=>questions(3)],['Back to our conversation',greet]
      ])
    }
    function questions (start) {
      const {town:t}=view()
      say(start?'Ask away.':'What would you like to know?',ask.slice(start,start+3).map((a,i)=>
        [a[(who+t.day)%3],()=>topic(start+i)]))
    }
    function topic (i) {
      const {town:t,towns,trust,job,hour,favor:f}=view()
      const [,cost,where,why]=supplies[job]
      const news=t.memories[who] || t.news[0] || rumors[who%3]
      const danger=hints[(who+t.day+tales)%hints.length]
      const open=t.risk>=5?'Raiding parties are near.':'The roads are quiet for now.'
      const next=towns.find(a=>a!==t)
      const destination=next ? next.name+' at X '+next.x+', Z '+next.z : 'a distant cottage, at least 80 blocks from here'
      const work=hour>=18 || hour<6?'I’m on the night watch.':hour<12?'I work close to home until noon.':'I meet the others in the square.'
      const lore=game.town.story().goal
      const roots=[
        why+' Could you bring us '+costText(cost)+'?',news,danger[0],habit,
        tales?villagers[(who+tales)%6][6]:myth,work+' Beyond us lies '+destination+'.'
      ]
      const follow=[
        [costText(cost)+'. '+where,'We’ll have to wait for supplies. '+why,'Ask '+friend+'. You can deliver supplies in Town.'],
        [t.memories[who]?'I remember it. '+news:'I heard it at the well.',friend+' will hear it by supper.',t.damage?'We lost beds. Send the builders timber and tools.':open],
        [danger[1],danger[2],open+' Watch for the street lanterns.'],
        [memory,trust<0?'Help us repair the damage first.':t.bonds[who]>=3?'I would lend you my last lantern.':'Keep coming back. I remember who helps us.',myth],
        [memory,'Sol says the stars left us a trail. '+lore,'Here’s our next clue. '+lore],
        [destination+'.',game.gear.flight?'Fly over the ridge. Double-tap Jump.':'Comet boots turn a spare gem into a flight.',where+' '+why]
      ]
      function conclude (j) {
        if (i===2 || i===4) tales++
        if (j===1) return send('tell',who,()=>menu('I’ll tell '+friend+' when I see them.'))
        const help=['Bring '+costText(cost)+' to Town for the current request.',f.goal,
          'Choose Patrol in Town. Fight close to the square so our watch can help.',
          'We need a hand with “'+f.title+'”. Ask '+villagers[f.who][0]+'.',lore,where+' Save enough for the trip.']
        menu(j===0?help[i]:['We’ll put a sack aside for the little ones.','Thank you. The well has ears.',
          'Watch the shade at sunrise. They can hide there.','Come back soon.','Listen for the bell.',
          'Meet us in the square this afternoon.'][i])
      }
      say(roots[i],replies[i].map((question,j)=>[question,()=>
        say(follow[i][j],conclusions[i].map((answer,k)=>[answer,()=>conclude(k)]))]))
    }
    function greet () {
      if (town===towns[0] && game.town.story().who===who) return bell()
      menu(trust<0?'We can make things right.':town.bonds[who]>=3?'There you are! I saved you a seat.':'What brings you to '+town.name+'?')
    }
    greet()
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
