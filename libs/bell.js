// A shared valley quest. Each decision points at a real world condition.
// The host rechecks the speaker's offer when a co-op reply arrives.
export function bellScene (t,quest,count) {
  const stage=t.path.length
  const garden=t.path[0]===0
  const lantern=t.path[1]===0
  const share=t.path[2]===0
  const sky=t.path[3]===0
  const tasks=quest?.state?.tasks||0
  const beat=(who,title,line,goal,ready,left,right)=>({stage,who,title,line,goal,ready,answers:[left,right]})
  switch(stage) {
    case 0: return beat(0,'The Hollow Bell',
      'My cracked bell rang last night. There’s no clapper. Someone answered from under the well. Where should we listen?',
      'Talk to Bran in Hearthvale.',true,
      'In Bea’s garden. Feed the searchers.','On the wall. Double the watch.')
    case 1: return beat(garden?2:1,garden?'Roots in the bronze':'Footsteps on the wall',
      garden?'The mint in that bell grows toward a buried light. Help stock our expedition.':'I followed a line of silver footprints to the well. We need a lookout.',
      garden?'Complete a Town delivery for the expedition.':'Build the watchtower in Town.',
      garden?t.orders>t.startOrders:t.level>=2,
      'Follow the light down the well.','Search for the missing clapper.')
    case 2: return beat(lantern?4:5,lantern?'The drowned stars':'A fox with a key',
      lantern?'A map of the night sky under the water! A deep crystal could bring it into focus.':'I saw a fox bury a piece of brass. Find an old chest and look for the mark of a bell.',
      lantern?'Descend to Y −17 and gather a crystal.':'Open an old chest. Follow a fox or search a cave.',
      lantern?(tasks&192)===192:!!(tasks&256),
      'Send copies of the map to every town.','Keep it here. Build a safe archive.')
    case 3: return beat(3,share?'A chorus of wells':'The last page',
      share?'Every well on the road echoes the same note. We need a second town to answer us.':'The last page hides a warning. I need a guild hall to lay the map out flat.',
      share?'Visit a cottage or tower 80+ blocks away to link a town.':'Build the guild hall in Town.',
      share?count>1:t.level>=3,
      'Tune the bell to call the stars home.','Tune it to warn us of danger.')
    case 4: return beat(0,sky?'A voice in the sky':'The warning bell',
      sky?'I hear voices above the tallest peaks. Can you give the sky its light back?':'The bell can hear raiders three hills away. Light the beacon so the whole valley can see it.',
      sky?'Restore the sky in Story.':'Build the star beacon in Town.',
      sky?quest.chapter()===5:t.level>=4,
      'Ring it for the families who stayed.','Ring it for the travelers still coming.')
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
