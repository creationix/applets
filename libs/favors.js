// Residents make a promise against a counter, so old work can't instantly
// clear the next favor. Each one is something a player can go and do.
const favors=[
  ['A copper promise','The smith lent me his last pair of tongs. I’d like to pay him back.','Deliver the supplies the village needs in Town.','orders',3,0],
  ['The empty sack','I found a torn grain sack at the gate. The tracks lead into the dark.','Defeat a monster within 36 blocks of town.','defenses',2,1],
  ['The silent road','The road is too quiet. I miss the sound of news coming in.','Ask anyone here for a letter and deliver it.','letters',1,4]
]
export function favor (t) {
  const id=t.favor ? favors.findIndex(f=>f[3]===t.favor.key) : t.completed%3
  const [title,line,goal,key,start,end]=favors[id]
  const active=!!t.favor,ready=active && t[key]>t.favor.before
  return {title,line,goal,key,active,ready,who:ready?end:start,progress:t[key],code:t.completed*2+Number(active)}
}
