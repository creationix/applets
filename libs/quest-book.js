// Journal text and actions are shared by the flat and stereo menus.
export const chapters = [
  ['🌱','First steps','Pip found a broken star dial. Help the village rebuild it.','Copper edge · faster mining'],
  ['🏠','A place to call home','Kit needs a roof before the night patrol arrives.','Iron mail · lighter hits'],
  ['💎','Into the depths','Sol needs a crystal lens. The rivers on Pip’s dial run between stars.','Crystal lamp · brighter caves'],
  ['🔭','The lost observatories','Gather five guardian shards and relight three mountain domes.','The village portal opens'],
  ['☄','The final descent','Return to the village gate and face the Star Eater.','Sky crown · Free flight']
]
export const tasks = [
  ['🪵','Gather 5 wood','Mine logs or planks and pick up the drops.'],
  ['🍃','Gather 3 fiber','Break leaves or hay. Pick up the drops.'],
  ['⛏','Craft a pickaxe','Make cord, then a handle, then a pickaxe.'],
  ['💬','Meet a villager','Visit the village market at X 13, Z 15.'],
  ['🧱','Place 12 blocks','Choose blocks in your pack and build a shelter.'],
  ['🏠','Sleep under cover','Spend 20 seconds under a roof at night with walls on three sides.'],
  ['🕳','Descend to Y −17','Find a timber arch or dig a safe staircase.'],
  ['💎','Gather a crystal','Use an equipped pickaxe on the blue crystal rock.'],
  ['🔑','Open an old chest','Mine a gold-trimmed chest. Check caves or follow a fox.']
]
export const guardians = [
  ['🌳','Ancient Treant','Use Fire on the roots, then strike the glowing heart.',0x58b45a,12],
  ['🐙','Leviathan','Dodge the wave. Attack while the tentacles drop.',0x20bebe,14],
  ['🗿','Stone Colossus','Strike with a pickaxe to break its rock armor.',0xa99f91,16],
  ['❄','Frost Giant','Use Fire to melt the shell. Sidestep the ice beam.',0x8beaff,18],
  ['🌋','Magma King','Use a water bucket to cool it. Dodge the lava ring.',0xff5c23,20],
  ['☄','Star Eater','Break each new shell with Fire, pickaxe or water.',0xae6aff,30]
]
export const badges = {
  pick:['⛏','Toolmaker','Craft a pickaxe'], home:['🏠','Home sweet home','Spend a night under cover'],
  deep:['🕳','Rock bottom','Reach Y −31'], high:['☁','Cloud nine','Reach Y 500'],
  cave:['💎','Spelunker','Explore a mega cavern'], comet:['☄','Shooting star','Fall 100 blocks'],
  crater:['💥','Extinction event','Blast a crater 50 blocks wide'], target:['🎯','Bullseye','Land on the target tower'],
  strike:['☄','Comet strike','In Survival, fall 32+ blocks onto the target tower’s gold center'],
  tnt:['🧨','Chain reaction','Detonate 100 charges in a burst'], build:['🏰','Architect','Place 1,000 blocks'],
  sky:['🗼','Skyscraper','Build at Y 63'], family:['🏕','Family reunion','Play with four people'],
  team:['⚔','Teamwork','Defeat a guardian in co-op'], guardian:['🛡','Shard keeper','Defeat a guardian'],
  steward:['🏡','Steward','Open a guild hall in the valley'], trade:['🛒','Caravan master','Connect three towns'], dawn:['🏮','Lightkeeper','Hold a lantern festival'],
  victory:['👑','Skykeeper','Restore the sky']
}
export const traders = [
  ['⚒','Bran · Smith','Repair equipped tool', {stone:3},'repair'],
  ['🧭','Mira · Explorer','Trade for a crystal', {wood:8},'Crystal'],
  ['🌾','Bea · Farmer','Heal two hearts', {fiber:3},'heal'],
  ['🧨','Pip · Engineer','Trade for two TNT', {copper:1,sand:2},'TNT'],
  ['🔬','Sol · Scientist','Trade for copper', {stone:6},'Copper'],
  ['🐾','Kit · Keeper','Trade for a gem', {wood:4,fiber:3},'gem']
]
export const upgrades = [
  ['👢','Spring boots','Jump higher',{copper:2,stone:8},'spring'],
  ['☄','Comet boots','Safe landings · Double-tap Jump to fly for 1 gem',{crystal:3,gems:3},'comet'],
  ['🔥','Fire armor','Resist flames and lava',{coil:2,gems:3},'fire'],
  ['🪂','Glider','Hold Jump to glide',{fiber:10,copper:3},'glider'],
  ['⚒','Mining hammer','Sneak with a pick to mine a 3×3 face',{stone:16,coil:1},'hammer'],
  ['🪝','Grappling hook','Use with a pick to pull toward a ledge',{cord:3,copper:4},'hook']
]
export const pages=['Story','Market','Gear','Badges','Town','Talk']
