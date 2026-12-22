import { blocks } from './blocks.js'

// Hardness, preferred tool and impact sound. Only hard rock and ore need
// a pick to yield a collectible. Keep every decorative finish recoverable.
const profiles = new Map()
function group (names, hardness, tool, sound, needsPick=false) {
  for (const name of names.split(' ')) profiles.set(blocks[name].index,{hardness,tool,sound,needsPick})
}
group('oakLog strippedOak oakPlanks spruce cherry parquet stair',2,'axe','wood')
group('bookshelf loom musicBox',1.5,'axe','wood')
group('craftingTable barrel barrelOpen treasure',2.5,'axe','wood')
group('pumpkin',1,'axe','wood')
group('sandstone shale',.9,'pick','stone',true)
group('granite gabbro',2.5,'pick','stone',true)
group('stone limestone marble',1.5,'pick','stone',true)
group('basalt cobblestone',2,'pick','stone',true)
group('furnace furnaceOn',3.5,'pick','metal',true)
group('gold copper patina crystal',3,'pick','metal',true)
group('stoneBrick mossBrick slateBrick redBrick quartz checker',1.5,'pick','stone')
group('sand dirt',.5,'shovel','soil')
group('grass',.6,'shovel','soil')
group('snow',.3,'shovel','dust')
group('leaves fir',.2,'shears','soil')
group('hay ruby tangerine lemon lime teal blue violet pink',.8,'shears','cloth')
group('ice',.5,'pick','glass')
group('glass roseTile starTile lantern aquaLamp',.3,null,'glass')
export const materialSound = kind => profiles.get(kind)?.sound || 'rock'

export function miningPlan (kind,gear,submerged=false,airborne=false) {
  const profile = profiles.get(kind)
  if (!gear.survival || !profile) return { duration:gear.held === 'pick' ? 150 : 300, harvest:true }
  const { hardness,tool,needsPick } = profile
  const equipped = gear.held === tool
  const harvest = !needsPick || equipped
  const multiplier = equipped ? (gear.tier>=1 ? 1.35 : 1)*(tool==='shears' ? 5 : 2) : 1
  const penalty = (submerged ? 5 : 1) * (airborne ? 5 : 1)
  // Round to 20 Hz game ticks. A hand can destroy rock but cannot harvest it.
  const ticks = Math.ceil(hardness*(harvest ? 30 : 100)*penalty/multiplier)
  return { duration:Math.max(2,ticks)*50, harvest, tool:gear.held || 'hand', preferred:tool }
}
