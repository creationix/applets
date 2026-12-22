// A shared valley quest. Each decision points at a real world condition.
// The host rechecks the speaker's offer when a co-op reply arrives.
export function bellScene (t,quest,count) {
  const stage=t.path.length
  const garden=t.path[0]===0
  const lantern=t.path[1]===0
  const share=t.path[2]===0
  const sky=t.path[3]===0
  const tasks=quest?.state?.tasks||0
  // The witness points to a person for a reason. That person asks for
  // help until the task is done, then poses the decision it unlocked.
  const beat=(who,title,lead,task,guide,goal,ready,question,left,right)=>({
    stage,who,title,lead,guide,goal,ready,line:ready?question:task,answers:[left,right]
  })
  switch(stage) {
    case 0: return beat(0,'The Hollow Bell',
      'Bran needs help figuring out how a broken bell could ring.',
      '','','Talk to Bran in Hearthvale.',true,
      'My bell rang with no clapper to strike it! Bea heard it in her garden. Mira heard it on the wall. Where should we listen?',
      'In Bea’s garden. Feed the searchers.','On the wall. Double the watch.')
    case 1: return beat(garden?2:1,garden?'Roots in the bronze':'Footsteps on the wall',
      garden?'Bea found a clue in her mint garden.':'Mira found silver footprints on the wall.',
      garden?'The mint bends toward a light under the well. We need supplies before anyone goes down there.':'I followed silver tracks to the well. We need a watchtower to see who comes back.',
      garden?'Check Town for the delivery we need. Bring the supplies here and choose Deliver.':'Build the granary first, then the watchtower. You’ll find both in Town.',
      garden?'Complete a Town delivery for the expedition.':'Build the watchtower in Town.',
      garden?t.orders>t.startOrders:t.level>=2,
      garden?'We’re packed. The well is glowing, but the piece that struck the bell is still missing. Which clue should we follow?':'From the new tower I can see a light in the well and a trail leading away. Which clue should we follow?',
      'Follow the light down the well.','Search for the missing clapper.')
    case 2: return beat(lantern?4:5,lantern?'The drowned stars':'A fox with a key',
      lantern?'Sol saw stars in the well in broad daylight.':'Kit saw a fox run off with something from the bell.',
      lantern?'There’s a map of the stars under the water. I need a deep crystal to read it.':'A fox buried a brass key. I think it opens an old chest. Look inside for the mark of a bell.',
      lantern?'Take a pickaxe. Look for crystals deep underground, below Y −16.':'Follow a fox to buried treasure, or search a cave. Mine the chest to open it.',
      lantern?'Descend to Y −17 and gather a crystal.':'Open an old chest. Follow a fox or search a cave.',
      lantern?(tasks&192)===192:!!(tasks&256),
      (lantern?'The crystal brought the map into focus!':'The mark inside the chest is a map!')+' It shows every well in the valley. Who should see it?',
      'Send copies to every town.','Keep it here in a safe archive.')
    case 3: return beat(3,share?'A chorus of wells':'The last page',
      share?'Pip heard a second bell after we sent out the maps.':'Pip found a warning on the back of the map.',
      share?'Our well is calling out. I need another town on the road to answer it.':'I need a table big enough to unroll the map and read the warning. Can you help build a guild hall?',
      share?'Look for a cottage or tower at least 80 blocks away. Walk right up to it to open the road.':'Open Town and build up to the guild hall. Choose Construction if we’re short on stone or timber.',
      share?'Visit a cottage or tower 80+ blocks away to link a town.':'Build the guild hall in Town.',
      share?count>1:t.level>=3,
      (share?'Another well answered!':'We spread out the map in the hall.')+' I can tune the bell to reach the stars or to hear danger coming. Which do we need?',
      'Call the stars home.','Warn us of danger.')
    case 4: return beat(0,sky?'A voice in the sky':'The warning bell',
      sky?'Bran heard voices above the peaks when Pip tuned the bell.':'Bran can hear raiders through the bell now.',
      sky?'The stars are calling back. Will you help them find their way home?':'I can hear raiders three hills away. We need a beacon to warn the whole valley.',
      sky?'Follow the clues in Story. The stars need all five shards and three lit domes.':'The star beacon is our last building. Check Town for the next project.',
      sky?'Restore the sky in Story.':'Build the star beacon in Town.',
      sky?quest.chapter()===5:t.level>=4,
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
        goal:hearth?'Two permanent beds in Hearthvale.':'Caravans cross the valley twice as often.'}
    }
  }
}

export function advanceBell (t,scene,n) {
  if (!scene.ready || (n!==2*scene.stage && n!==2*scene.stage+1)) return
  const choice=n%2
  t.path.push(choice)
  if (scene.stage===0) {
    t.startOrders=t.orders
    t.policy=choice?2:0
  }
  if (scene.stage===1) t[choice?'tools':'stone']+=2
  if (scene.stage===2) t[choice?'timber':'grain']+=4
  if (scene.stage===3 && choice) t.risk=0
  if (scene.stage===4) t.festival=8
  return scene.answers[choice]
}
