// 10 bits for texture index
const BARREL_TOP = 0
const BARREL_SIDE = 1
const BARREL_BOTTOM = 2
const BARREL_OPEN = 3
const BOOKSHELF = 4
const OAK_PLANKS = 5
const OAK_LOG = 6
const OAK_END = 7
const STRIPPED_OAK_LOG = 8
const STRIPPED_OAK_END = 9
const STONE = 10
const GRASS_BLOCK_TOP = 11
const GRASS_BLOCK_SIDE = 12
const DIRT_BLOCK = 13
const HAY_TOP = 14
const HAY_SIDE = 15
const GLASS = 16
const FURNACE_BOTTOM = 17
const FURNACE_SIDE = 18
const FURNACE_FRONT = 19
const FURNACE_FRONT_ON = 20
const MUSIC_BOX_TOP = 21
const MUSIC_BOX_SIDE = 22
const LOOM_TOP = 23
const LOOM_FRONT = 24
const LOOM_SIDE = 25
const COBBLESTONE = 26
const CRAFTING_TABLE_TOP = 27
const CRAFTING_TABLE_FRONT = 28
const CRAFTING_TABLE_SIDE = 29
const PUMPKIN_TOP = 30
const PUMPKIN_SIDE = 31

const all = face => Array(6).fill(face)

export const blocks = {
  barrel: [BARREL_SIDE, BARREL_SIDE, BARREL_TOP, BARREL_BOTTOM, BARREL_SIDE, BARREL_SIDE],
  barrelOpen: [BARREL_SIDE, BARREL_SIDE, BARREL_OPEN, BARREL_BOTTOM, BARREL_SIDE, BARREL_SIDE],
  bookshelf: [BOOKSHELF, BOOKSHELF, OAK_PLANKS, OAK_PLANKS, BOOKSHELF, BOOKSHELF],
  cobblestone: all(COBBLESTONE),
  craftingTable: [CRAFTING_TABLE_SIDE, CRAFTING_TABLE_SIDE, CRAFTING_TABLE_TOP, OAK_PLANKS, CRAFTING_TABLE_FRONT, CRAFTING_TABLE_SIDE],
  dirt: all(DIRT_BLOCK),
  furnace: [FURNACE_SIDE, FURNACE_SIDE, FURNACE_BOTTOM, FURNACE_BOTTOM, FURNACE_SIDE, FURNACE_FRONT],
  furnaceOn: [FURNACE_SIDE, FURNACE_SIDE, FURNACE_BOTTOM, FURNACE_BOTTOM, FURNACE_SIDE, FURNACE_FRONT_ON],
  glass: all(GLASS),
  grass: [GRASS_BLOCK_SIDE, GRASS_BLOCK_SIDE, GRASS_BLOCK_TOP, DIRT_BLOCK, GRASS_BLOCK_SIDE, GRASS_BLOCK_SIDE],
  hay: [HAY_SIDE, HAY_SIDE, HAY_TOP, HAY_TOP, HAY_SIDE, HAY_SIDE],
  loom: [LOOM_SIDE, LOOM_SIDE, LOOM_TOP, OAK_PLANKS, LOOM_FRONT, LOOM_SIDE],
  musicBox: [MUSIC_BOX_SIDE, MUSIC_BOX_SIDE, MUSIC_BOX_TOP, MUSIC_BOX_TOP, MUSIC_BOX_SIDE, MUSIC_BOX_SIDE],
  oakLog: [OAK_LOG, OAK_LOG, OAK_END, OAK_END, OAK_LOG, OAK_LOG],
  oakPlanks: all(OAK_PLANKS),
  pumpkin: [PUMPKIN_SIDE, PUMPKIN_SIDE, PUMPKIN_TOP, PUMPKIN_TOP, PUMPKIN_SIDE, PUMPKIN_SIDE],
  stone: all(STONE),
  strippedOak: [STRIPPED_OAK_LOG, STRIPPED_OAK_LOG, STRIPPED_OAK_END, STRIPPED_OAK_END, STRIPPED_OAK_LOG, STRIPPED_OAK_LOG],
  leaves: all(32),
  snow: all(33),
  basalt: all(34),
  sand: all(35),
  fir: all(36),
  crystal: all(37),
  treasure: [38, 38, 39, 39, 38, 38],
  stoneBrick: all(40),
  mossBrick: all(41),
  slateBrick: all(42),
  redBrick: all(43),
  spruce: all(44),
  cherry: all(45),
  quartz: all(46),
  copper: all(47),
  patina: all(48),
  gold: all(49),
  checker: all(50),
  parquet: all(51),
  lantern: all(52),
  aquaLamp: all(53),
  roseTile: all(54),
  starTile: all(55),
  ruby: all(56),
  tangerine: all(57),
  lemon: all(58),
  lime: all(59),
  teal: all(60),
  blue: all(61),
  violet: all(62),
  pink: all(63),
  stair: [44, 44, 51, 44, 44, 44],
  ice: all(64),
  sandstone: all(65),
  limestone: all(66),
  shale: all(67),
  marble: all(68),
  granite: all(69),
  gabbro: all(70)
}

export const transLevel = {
  glass: 1
}

export const blockNames = Object.keys(blocks)
blockNames.forEach((n, i) => { blocks[n].index = i })
