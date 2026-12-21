import { blocks } from './blocks.js'

// Shared order for the picker, D-pad and XR buttons.
export const materials = [
  ['Planks', blocks.oakPlanks], ['Log', blocks.oakLog],
  ['Timber', blocks.strippedOak], ['Glass', blocks.glass],
  ['Stone', blocks.stone], ['Cobble', blocks.cobblestone],
  ['Grass', blocks.grass], ['Dirt', blocks.dirt],
  ['Books', blocks.bookshelf], ['Barrel', blocks.barrel],
  ['Furnace', blocks.furnace], ['Firebox', blocks.furnaceOn],
  ['Hay', blocks.hay], ['Pumpkin', blocks.pumpkin],
  ['Bench', blocks.craftingTable], ['Leaves', blocks.leaves]
].map(([name, faces]) => ({ name, faces, kind: faces.index }))

materials.push({ name: 'Water', liquid: 'water' }, { name: 'Lava', liquid: 'lava' })

for (const [name,faces] of [['Snow',blocks.snow],['Basalt',blocks.basalt],
  ['Sand',blocks.sand],['Fir',blocks.fir],['Crystal',blocks.crystal],
  ['Loom',blocks.loom], ['Jukebox',blocks.musicBox],
  ['Masonry',blocks.stoneBrick],
  ['Moss',blocks.mossBrick],
  ['Slate',blocks.slateBrick],
  ['Brick',blocks.redBrick],
  ['Spruce',blocks.spruce],
  ['Cherry',blocks.cherry],
  ['Quartz',blocks.quartz],
  ['Copper',blocks.copper],
  ['Patina',blocks.patina],
  ['Gold',blocks.gold],
  ['Checker',blocks.checker],
  ['Parquet',blocks.parquet],
  ['Lantern',blocks.lantern],
  ['IceLight',blocks.aquaLamp],
  ['Rosette',blocks.roseTile],
  ['Stars',blocks.starTile],
  ['Ruby',blocks.ruby],
  ['Orange',blocks.tangerine],
  ['Yellow',blocks.lemon],
  ['Lime',blocks.lime],
  ['Teal',blocks.teal],
  ['Blue',blocks.blue],
  ['Violet',blocks.violet],
  ['Pink',blocks.pink], ['Step',blocks.stair], ['Ice',blocks.ice],
  ['Sandstone',blocks.sandstone],
  ['Limestone',blocks.limestone],
  ['Shale',blocks.shale],
  ['Marble',blocks.marble],
  ['Granite',blocks.granite],
  ['Gabbro',blocks.gabbro]]) {
  materials.push({ name, faces, kind: faces.index })
}
