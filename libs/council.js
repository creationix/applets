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
const echoes=[
  'How are the stores now?', 'Any more news?', 'What about the other monsters?',
  'What else do you remember?', 'Another legend?', 'What should I look for next?'
]
const rumors=['The first lanterns are up.','The market has opened.','There is a new face at the well.']
export function conversation (game,view) {
  let who=0, topic=-1, line='', turn=0, place, last=-1, tales=0
  function meet (id) {
    if (who!==id || place!==view().town.name) {last=-1;tales=0}
    who=id
    topic=-1
    line=''
    turn=0
    place=view().town.name
  }
  function rows () {
    const {town:t,trust,job,near,towns,hour,favor:f}=view()
    if (place!==t.name) meet(0)
    const [name,role,,friend,memory,habit,myth]=villagers[who]
    const relation=t.bonds[who]||0
    const tone=trust<0?'Wary':relation>=3?'Friend':trust>=3?'Welcome':'Neighbor'
    const [item,cost,where,why]=supplies[job]
    const news=t.memories[who] || t.news[0] || rumors[who%3]
    const danger=hints[(who+t.day+tales)%hints.length]
    const open=t.risk>=5?'Raiding parties are near.':'The roads are quiet for now.'
    const next=towns.find(a=>a!==t)
    const destination=next ? next.name+' at X '+next.x+', Z '+next.z : 'a distant cottage, at least 80 blocks from here'
    const lore=game.quest.chapter()===5?'The stars are back. Look for the Cascades.':game.quest.title
    const work=hour>=18 || hour<6?'I’m on the night watch.':hour<12?'I work close to home until noon.':'I meet the others in the square.'
    const roots=[
      ['We could use '+item+'.',t.grain+' grain for '+t.people+' villagers.',projects[t.level]?projects[t.level][0]+' is next.':'The beacon is lit.'].join(' '),
      news, danger[0], 'Ask '+friend+' about me. '+habit, last===4?villagers[(who+1+tales)%6][6]:myth, work+' Beyond us lies '+destination+'.'
    ]
    const follow=[
      [costText(cost)+'. '+where,why,'Ask '+friend+'. The council posts requests under Town.'],
      [t.memories[who]?'I remember it. '+news:'I heard it at the well.',friend+' will hear it by supper.',t.damage?'We lost beds. Send the builders timber and tools.':open],
      [danger[1],danger[2],open+' Watch for the street lanterns.'],
      [memory,trust<0?'Help us repair the damage first.':relation>=3?'I would lend you my last lantern.':'Keep coming back. I remember who helps us.',myth],
      [memory,'Sol says the stars left us a trail. '+lore,'Check your story. '+lore],
      [destination+'.',game.gear.flight?'Fly over the ridge. Double-tap Jump.':'Comet boots turn a spare gem into a flight.',where+' '+why]
    ]
    const choose=(label,desc,fn)=>['💬',label,desc,'',fn]
    const reply=text=>{line=text;return name+' · '+text}
    if (!near) return [['🧭','Visit '+t.name,'Come within 36 blocks to talk.','X '+t.x+' Z '+t.z]]
    const choices=[['☀',name+' · '+role,line || (trust<0?'We can make things right.':tone==='Friend'?'There you are! I saved you a seat.':'What brings you to '+t.name+'?'),tone]]
    if (turn===0 && t===towns[0]) {
      const scene=game.town.story()
      const speaker=villagers[scene.who][0]
      if (scene.who!==who) choices.push(choose('Speak to '+speaker,scene.title,()=>{
        meet(scene.who)
        line=scene.line
        return speaker+' · '+line
      }))
      else {
        if (!line) choices[0][2]=scene.line
        choices.push(['🔔',scene.title,scene.ready?'Your answer changes the shared story.':scene.goal,scene.answers?scene.ready?'Choose':'Quest':'✓ Ending'])
        if (scene.ready) scene.answers.forEach((answer,i)=>choices.push(choose(answer,'Decide for the valley',()=>{
          const result=game.town.action('bell',scene.stage*2+i)
          if (game.town.story().stage!==scene.stage) meet(game.town.story().who)
          return result
        })))
      }
    }
    if (turn===0) {
      if (f.who!==who) {
        const other=villagers[f.who][0]
        choices.push(['✉',f.title,(f.ready?'Report to ':f.active?'Helping ':'Ask ')+other+' · '+f.goal,'Favor',()=>{
          meet(f.who)
          line=f.ready?'Word travels fast. I hear you kept your promise.':f.line
          return other+' · '+line
        }])
      } else {
        const label=f.ready?'I kept my promise':f.active?f.title:'I’ll take this on'
        choices.push(['✉',label,f.active?f.goal:f.line+' '+f.goal,'2 gems',()=>{
          if (f.active && !f.ready) return reply(f.goal)
          const result=game.town.action('favor',f.code)
          line=game.town.view().favor.code===f.code?result:f.ready?'Thank you. People here will remember this.':f.line
          return result
        }])
      }
    }
    if (turn===0) ask.forEach((a,i)=>choices.push(choose(last===i?echoes[i]:a[(who+t.day)%3],'Ask '+name,()=>{
      topic=i;turn=1;return reply(roots[i])
    })))
    if (turn===1) replies[topic].forEach((q,i)=>choices.push(choose(q,'Ask about it',()=>{
      turn=2;return reply(follow[topic][i])
    })))
    if (turn===2) conclusions[topic].forEach((q,i)=>choices.push(choose(q,'Reply to '+name,()=>{
      turn=0
      last=topic
      if (topic===2 || topic===4) tales++
      const help=['Bring '+costText(cost)+' to Town for the current request.',f.goal,
        'Choose Patrol in Town. Fight close to the square so our watch can help.',
        'We need a hand with “'+f.title+'”. Ask '+villagers[f.who][0]+'.',game.town.story().goal,
        where+' Save enough for the trip.']
      if (i===0) return reply(help[topic])
      if (i===1) {
        game.town.action('tell',who)
        return reply('I’ll tell '+friend+'. You can speak to them here.')
      }
      return reply(['We’ll put a sack aside for the little ones.','Thank you. The well has ears.',
        'Watch the shade at sunrise. They can hide there.','Come back soon.','Listen for the bell.',
        'Meet us in the square this afternoon.'][topic])
    })))
    if (turn) choices.push(choose('Another question','Change the subject',()=>{meet(who);return name}))
    for (let i=0;i<villagers.length;i++) if (i!==who) {
      const [other,title]=villagers[i]
      choices.push(['↪',other,title,'Talk',()=>{meet(i);return other+' · '+title}])
    }
    return choices
  }
  return {rows,meet,get who(){return who}}
}
