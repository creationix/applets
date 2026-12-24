import { choices, sources, levels } from '../libs/gear.js'

const groups=[
  ['Equipment','Fire TNT Bucket Pickaxe Stone_sword Axe Shovel Shears Water Lava'],
  ['Nature','Grass Dirt Leaves Fir Hay Pumpkin Snow Ice Sand Log Spruce Cherry'],
  ['Rock','Stone Cobble Basalt Sandstone Limestone Shale Marble Granite Gabbro Crystal'],
  ['Building','Planks Timber Glass Step Masonry Moss Slate Brick Quartz Copper Patina Gold'],
  ['Decor','Books Barrel Furnace Firebox Bench Loom Jukebox Checker Parquet Lantern IceLight Rosette'],
  ['Colors','Ruby Orange Yellow Lime Teal Blue Violet Pink Stars']
]

// The headset has no pause menu, so its last row sets how hard monsters are.
const monsters={name:'Monsters',effect:'How hard they and guardians are for you',cost:{}}
const rows=[...choices,monsters]

export function workshop (gear,items,available,select) {
  const categories=groups.map(([name,names])=>({
    name,slots:names.split(' ').map(n=>items.indexOf(n.replace('_',' ')))
  }))
  const parents=[]
  let pack,group=0,index=0
  function refresh () { gear.version++ }
  function reset () {
    pack=null
    parents.length=0
    refresh()
  }
  function openPack () {
    pack=categories.map(g=>({...g,slots:g.slots.filter(i=>i>=0 && available(i))})).filter(g=>g.slots.length)
    const held=items.indexOf(gear.selected)
    group=Math.max(0,pack.findIndex(g=>g.slots.includes(held)))
    index=Math.max(0,pack[group].slots.indexOf(held))
    refresh()
  }
  function browse (step,next,confirm,back) {
    if (back) return reset()
    if (next) {
      group=(group+1)%pack.length
      index=0
    }
    const slots=pack[group].slots
    // A short last row should stay in the same column when wrapping.
    if (Math.abs(step)===3 && slots.length>3) {
      const column=index%3
      const last=column+3*Math.floor((slots.length-1-column)/3)
      index=index+step<0?last:index+step>last?column:index+step
    } else index=(index+slots.length+Math.sign(step))%slots.length
    if (confirm) {
      if (!available(slots[index])) return openPack()
      if (items[slots[index]]!==gear.selected) select(slots[index])
      gear.open=false
      return reset()
    }
    if (step || next) refresh()
  }
  function component (recipe) {
    const cost=gear.cost(recipe)
    return choices.findIndex(r=>cost[r.id]>gear.stats[r.id])
  }
  function craft (step,confirm,now) {
    if (step) {
      parents.length=0
      gear.cursor=(gear.cursor+rows.length+step)%rows.length
    }
    if (!confirm) return
    const recipe=rows[gear.cursor]
    if (recipe===monsters) return gear.setLevel((gear.level+1)%levels.length,now)
    const child=component(recipe)
    if (gear.status(recipe)==='Need more' && child>=0) {
      parents.push(gear.cursor)
      gear.cursor=child
    } else if (gear.craft(gear.cursor,now) && parents.length) gear.cursor=parents.pop()
  }
  function draw (ctx) {
    ctx.fillStyle='#102332'
    ctx.fillRect(0,0,720,520)
    ctx.textAlign='left'
    function text (label,x,y,width,color='#fff',size=26) {
      ctx.fillStyle=color
      ctx.font='600 '+size+'px system-ui'
      ctx.fillText(label,x,y,width)
    }
    const gold='#ffdb83',mint='#96f2ce'
    if (pack) {
      const {name,slots}=pack[group]
      text('Pack   /   '+name,24,44,400,mint,32)
      text((group+1)+' / '+pack.length+'   Right grip  ›',448,43,250,gold)
      slots.forEach((slot,i)=>{
        const x=18+i%3*230,y=66+Math.floor(i/3)*88
        ctx.fillStyle=index===i?'#91662b':'#243f51'
        ctx.fillRect(x,y,222,80)
        const item=items[slot]
        text(item,x+12,y+34,198)
        const tool=choices.find(r=>r.uses && r.name===item)
        const count=!gear.survival || item==='Fire'?'Unlimited':tool?gear.durability[tool.id]+' uses':'× '+gear.count(item)
        text(item===gear.selected?'In hand':count,x+12,y+64,198,mint,22)
      })
      text('Stick to move  ·  Right trigger to equip',24,457,670)
      text('X  Craft       Y  Close',24,495,670,gold,24)
      return
    }
    const selected=rows[gear.cursor], status=selected===monsters?levels[gear.level]:gear.status(selected)
    text('Craft',22,44,290,mint,32)
    text('Right grip   Pack       X   Quests',302,42,394,gold)
    const first=Math.max(0,Math.min(gear.cursor-3,rows.length-7))
    for (let i=first;i<first+7;i++) {
      const y=64+(i-first)*53
      ctx.fillStyle=i===gear.cursor?'#91662b':'#243f51'
      ctx.fillRect(18,y,245,48)
      text(rows[i].name,30,y+33,220)
    }
    text(selected.name,283,99,410,gold,32)
    text(selected.effect,283,135,416,'#d3e5ed',23)
    const cost=gear.cost(selected)
    let row=0
    if (status==='Need more' || status==='Craft') {
      for (const [key,need] of Object.entries(cost)) {
        const have=gear.stats[key]||0, y=190+row++*78
        text(key+'    '+have+' / '+need,283,y,400,have<need?gold:mint)
        text(have>=need?'Ready':sources[key],283,y+31,415,'#d3e5ed',22)
      }
    } else text(status,283,195,400,mint)
    const child=component(selected)
    const action=status==='Need more' ? child<0?'Gather the missing materials':'Right trigger   ›   Make '+choices[child].name :
      selected===monsters?'Right trigger   ›   Change level':selected.id==='mode'?'Right trigger   ›   Switch mode':status==='Craft'?'Right trigger   ›   Craft':'Equip items from the Pack'
    text(action,22,460,677,mint)
    text(parents.length?'Making a part for '+choices[parents[parents.length-1]].name:'Stick or left trigger / grip to browse   ·   Y to close',22,496,675,gold,24)
  }
  return {reset,openPack,browse,craft,draw,get browsing(){return !!pack}}
}
