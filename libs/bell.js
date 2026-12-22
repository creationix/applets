// A shared quest across the whole country. Each step asks for a kind of
// person, not one villager, so a lost home only sends you further out.
// call(kind) names the nearest one still around, such as "Bea" or "a farmer".
export function bellScene (t,quest,towns,call) {
  const stage=t.path.length
  const garden=t.path[0]===0
  const lantern=t.path[1]===0
  const share=t.path[2]===0
  const sky=t.path[3]===0
  const tasks=quest?.state?.tasks||0
  const living=towns.filter(a=>!a.lost)
  const orders=towns.reduce((n,a)=>n+a.orders,0)
  const level=Math.max(0,...living.map(a=>a.level))
  const Name=who=>call(who).replace(/^a /,'A ')
  // The witness points to a person for a reason. That person asks for
  // help until the task is done, then poses the decision it unlocked.
  const beat=(who,title,lead,task,guide,goal,ready,question,left,right)=>({
    stage,who,title,lead,guide,goal,ready,line:ready?question:task,answers:[left,right]
  })
  switch(stage) {
    case 0: return beat(0,'The Hollow Bell',
      Name(0)+' needs help figuring out how a broken bell could ring.',
      '','','Talk to a village smith.',true,
      'My bell rang with no clapper to strike it! A farmer heard it out at a windmill. A scout heard it from a watchtower. Where should we listen?',
      'At the windmill. Feed the searchers.','At the watchtower. Double the watch.')
    case 1: return beat(garden?2:1,garden?'Roots in the bronze':'Footsteps on the wall',
      garden?Name(2)+' found a clue in the mint by the windmill.':Name(1)+' found silver footprints below the watchtower.',
      garden?'The mint bends toward a light under the village well. The village needs supplies before anyone goes down there.':'I followed silver tracks to a village well. A village needs a watchtower of its own to see who comes back.',
      garden?'In any village, check Town for the delivery it needs. Bring the supplies there and choose Deliver.':'In any village, open Town. Build the granary first, then the watchtower.',
      garden?'Complete a Town delivery in any village.':'Build the watchtower in a village’s Town.',
      garden?orders>t.startOrders:level>=2,
      garden?'They’re packed. The well is glowing, but the piece that struck the bell is still missing. Which clue should we follow?':'From the new tower they can see a light in the well and a trail leading away. Which clue should we follow?',
      'Follow the light down the well.','Search for the missing clapper.')
    case 2: return beat(lantern?4:5,lantern?'The drowned stars':'A fox with a key',
      lantern?Name(4)+' saw stars in a well in broad daylight, from the mountain.':Name(5)+' saw a fox run off with something from the bell.',
      lantern?'There’s a map of the stars under the water. I need a deep crystal to read it.':'A fox buried a brass key. I think it opens an old chest. Look inside for the mark of a bell.',
      lantern?'Take a pickaxe. Look for crystals deep underground, below Y −16. A delver in a deep cave can show you.':'Follow a fox to buried treasure, or search a cave. Mine the chest to open it.',
      lantern?'Descend to Y −17 and gather a crystal.':'Open an old chest. Follow a fox or search a cave.',
      lantern?(tasks&192)===192:!!(tasks&256),
      (lantern?'The crystal brought the map into focus!':'The mark inside the chest is a map!')+' It shows every well in the country. Who should see it?',
      'Send copies to every village.','Keep it in one safe archive.')
    case 3: return beat(3,share?'A chorus of wells':'The last page',
      share?Name(3)+' heard a second bell after the maps went out.':Name(3)+' found a warning on the back of the map.',
      share?'The well is calling out. I need a second village on the road to answer it.':'I need a table big enough to unroll the map and read the warning. Can you help build a guild hall?',
      share?'Villages lie a few hundred blocks apart. Walk into another village square to open the road.':'Open Town in a village and build up to the guild hall. Choose Construction if it’s short on stone or timber.',
      share?'Walk into a second village to link it.':'Build the guild hall in a village’s Town.',
      share?living.length>1:level>=3,
      (share?'Another well answered!':'The map is spread out in the hall.')+' I can tune the bell to reach the stars or to hear danger coming. Which do we need?',
      'Call the stars home.','Warn us of danger.')
    case 4: return beat(0,sky?'A voice in the sky':'The warning bell',
      sky?Name(0)+' heard voices above the peaks when the bell was tuned.':Name(0)+' can hear raiders through the bell now.',
      sky?'The stars are calling back. Will you help them find their way home?':'I can hear raiders three hills away. We need a beacon to warn the whole country.',
      sky?'Follow the clues in Story. The stars need all five shards and three lit domes.':'The star beacon is a village’s last building. Check Town for the next project.',
      sky?'Restore the sky in Story.':'Build the star beacon in a village’s Town.',
      sky?quest.chapter()===5:level>=4,
      (sky?'The stars are home.':'The beacon is lit.')+' The bell is ready to ring. Who should hear it first?',
      'The families who stayed.','The travelers still coming.')
    default: {
      const hearth=t.path[4]===0
      return {stage,who:0,title:hearth?'Homecoming':'The road of bells',
        line:(garden?'Mint flowers fill the square. ':'The watch stands down. ')+
          (lantern?'The well glows blue. ':'A fox sleeps by the bell. ')+
          (share?'The wells echo. ':'The map is safe. ')+
          (sky?'The stars sing back. ':'The shadows retreat. ')+
          (hearth?'There’s a seat for you at every table.':'A new lantern answers on the horizon.'),
        goal:hearth?'Two permanent beds in '+t.name+'.':'Caravans cross the country twice as often.'}
    }
  }
}

export function advanceBell (t,scene,n,towns=[t]) {
  if (!scene.ready || (n!==2*scene.stage && n!==2*scene.stage+1)) return
  const choice=n%2
  t.path.push(choice)
  if (scene.stage===0) {
    t.startOrders=towns.reduce((sum,a)=>sum+a.orders,0)
    t.policy=choice?2:0
  }
  if (scene.stage===1) t[choice?'tools':'stone']+=2
  if (scene.stage===2) t[choice?'timber':'grain']+=4
  if (scene.stage===3 && choice) t.risk=0
  if (scene.stage===4) t.festival=8
  return scene.answers[choice]
}
