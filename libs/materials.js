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
  ['Sand',blocks.sand],['Fir',blocks.fir],['Crystal',blocks.crystal]]) {
  materials.push({ name, faces, kind: faces.index })
}
