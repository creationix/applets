// Residents make a promise against a counter, so old work can't instantly
// clear the next favor. The same contract is visible to everyone in town.
const favors=[
  ['Ash and nails','The rafters are gone. I can mend the shelter if someone stocks the forge.','Finish a repair with three timber and one tool. Choose Construction.','repairs',0,2],
  ['The empty sack','I found a torn grain sack at the gate. The tracks lead into the dark.','Defeat a monster within 36 blocks of town.','defenses',2,1],
  ['A bed for two','Two travelers share one blanket at my forge. Where will they sleep?','Put a Bench under a roof 2–5 blocks above it, four blocks from other tables.','houses',0,5],
  ['The silent road','The road is too quiet. I miss the sound of the cart wheels.','Receive a caravan from another town. Keep danger below six on the sending road.','carts',1,4],
  ['A copper promise','The smith lent me his last pair of tongs. I’d like to pay him back.','Deliver the requested supplies in Town.','orders',3,0],
  ['The long table','I set a place at supper for someone I haven’t met yet.','Attract a new resident. Keep spare beds, one grain per person and 70% morale.','arrivals',5,2]
]
export function favor (t,count,beds) {
  const id=t.favor?.id ?? (t.damage?0:t.risk>=5?1:t.people>=beds(t)?2:
    count>=2 && t.completed%3===1?3:t.completed%2?5:4)
  const [title,line,goal,key,start,end]=favors[id]
  const progress=t[key]||0
  const active=!!t.favor,ready=active && progress>t.favor.before
  const who=ready?end:start
  return {id,title,line,goal,active,ready,who,progress,code:t.completed*16+2*id+Number(active)}
}
