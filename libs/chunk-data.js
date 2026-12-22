import { skyMap } from './sky-map.js'
import { geology } from './geology.js'
import { stairRotation } from './orientation.js'
import { cavePlanner, carve } from './caves.js'
import { seededRandom, simplex2 } from './noise.js'
import { index, floorY, ceiling, layers } from './height.js'
import { blocks } from './blocks.js'
import { tower, keep, library, targetTower, targetHeight } from './landmarks.js'
import { settlements } from './settlements.js'
import { landscape, entranceDistance } from './landscape.js'

const tile = {}
for (const [name, block] of Object.entries(blocks)) tile[name] = ((block.index + 1) << 5) | 24
const { stone, grass, dirt, oakLog, oakPlanks, cobblestone, glass, leaves, pumpkin } = tile

export { index }

export default function terrain (seed, open = false) {
  const random = seededRandom(seed)
  const dx = random(0, 0, 73) * 10000
  const dz = random(0, 0, 91) * 10000
  const { ridge, woodland, flower, bank } = landscape(random,dx,dz)

  function grand (i,j) {
    // One large landmark per 6×6 districts, with a one-district jitter.
    // Even neighboring regions leave at least 210 blocks between centers.
    const a = Math.round(i/6), b = Math.round(j/6)
    if (!a && !b) return
    if (a===-1 && !b) return i===-6 && !j ? 5 : undefined
    if (a===1 && !b) return i===6 && !j ? 3 : undefined
    if (!a && b===1) return !i && j===6 ? 4 : undefined
    if (i !== a*6 + Math.floor(random(a,b,303)*3)-1 ||
        j !== b*6 + Math.floor(random(a,b,304)*3)-1) return
    if (random(a,b,309)<.16) return 5
    return random(a,b,302)<.5 ? 3 : 4
  }
  const { sites,landmark,lane,height,clusterAt } = settlements(random,ridge,woodland,grand,pondsNear,open)
  generate.sites = sites
  generate.open = open
  generate.height = height
  // The cottages of the village around a square, for its people's mornings.
  generate.homes = (x,z) => open ? (clusterAt(x,z)?.lots.filter(s=>s.type===0) || []) :
    Math.hypot(x-13,z-15)<40 ? sites(0,0).filter(s=>s.village) : []
  generate.sky = skyMap(random,height,woodland,landmark,sites,pondsNear)

  // Reserve ponds before choosing dry building sites.
  // Pad the banks so a spring cannot immediately flood the valley below.
  function pondsNear (left, back) {
    const result = []
    function add (x,z,y,r) {
      if (x >= left-13 && x <= left+28 && z >= back-13 && z <= back+28) {
        result.push({ x,z,y,r, stretch: .82 + random(x,z,85)*.17 })
      }
    }
    add(21,21,8,4.25)
    add(-9,-7,8,3.7)
    const cx = Math.round(left/64), cz = Math.round(back/64)
    for (let i=cx-1; i<=cx+1; i++) for (let j=cz-1; j<=cz+1; j++) {
      if (grand(i,j) || (!i && !j) || random(i,j,80) > .68) continue
      const x = i*64 + 8 + (random(i,j,1) < .5 ? 19 : -19)
      const z = j*64 + 8 + (random(i,j,2) < .5 ? 19 : -19)
      if (x >= -22 && x <= 47 && z >= -22 && z <= 52) continue
      const a = i+(x>i*64+8 ? 1 : -1), b = j+(z>j*64+8 ? 1 : -1)
      if (grand(a,j) || grand(i,b) || grand(a,b)) continue
      add(x,z,Math.max(5,Math.round(ridge(x,z))),3.1 + random(i,j,81)*1.3)
    }
    return result
  }

  const strata = geology(tile,dx,dz)
  const cavesNear = cavePlanner(random,(x,z) => {
    const site = landmark(x,z)
    if (Math.max(Math.abs(x-site.x),Math.abs(z-site.z)) < (site.type>=3 ? 24 : 11)) return false
    return height(x,z)<=15 && !pondsNear(x,z).some(p => Math.hypot(x-p.x,z-p.z)<13)
  })
  generate.cave = cavesNear
  generate.site = landmark
  // Crates are entities. The host can stream them for a distant guest
  // without generating or meshing the guest's terrain.
  generate.powder = (i,j,add) => {
    for (const site of sites(i,j)) stock(site,add)
  }
  function stock (site,add) {
    const {x,y,z,type} = site
    if (site.village && x===8 && z===8) {
      // Approach and two stacks on either side of the starter cottage aisle.
      add(x,y+1,z+7)
      add(x,y+1,z+4)
      for (const side of [-3,3]) add(x+side,y+1,z+4)
      for (const row of [2,0]) for (const side of [-2,2]) {
        add(x+side,y+1,z+row)
        add(x+side,y+2,z+row)
      }
    } else if (type===5) {
      // The fixed central line survives a direct impact. Side crates can fly.
      for (let h=targetHeight-4;h>0;h-=5) {
        add(x,y+h,z,true)
        if (h===36 || h===26 || h===16 || h===6) {
          for (const sign of [-1,1]) {
            add(x+sign*5,y+h,z)
            add(x,y+h,z+sign*5)
            add(x,y+h,z+sign*10)
          }
        }
      }
    } else if (type===3) {
      for (const side of [-1,1]) for (const end of [-1,1]) {
        const top = y+(end>0 ? 17 : 20)
        for (const a of [-3,3]) add(x-end*10,top,z+side*(14+a))
      }
    } else if (type===1) {
      for (const a of [-3,3]) for (const b of [0,1]) {
        add(x+[a,b,-a,-b][site.turn],y+12,z+[b,-a,-b,a][site.turn])
      }
    } else if (site.powder) {
      const a = x+[-2,1,2,-1][site.turn], b = z+[1,2,-1,-2][site.turn]
      add(a,y+1,b)
      add(a,y+2,b)
    }
  }
  return generate

  function dominant (x,z,rank,r) {
    for (let a=-r;a<=r;a++) for (let b=-r;b<=r;b++) {
      if (a*a+b*b<=r*r && random(x+a,z+b,5)<rank) return false
    }
    return true
  }

  function generate (cx, cz, water, flowers, lava) {
    const data = new Uint16Array(layers*256)
    const left = cx * 16
    const back = cz * 16
    const caves = cavesNear(left,back)
    const pool = lava && ((x,y,z) => lava.push(index(x,y,z)))
    const ponds = water ? pondsNear(left, back) : []
    function put (x, y, z, value) {
      if (x >= left && x < left + 16 && z >= back && z < back + 16 && y >= floorY && y < ceiling) {
        data[index(x, y, z)] = value
      }
    }
    for (let z = back; z < back + 16; z++) {
      for (let x = left; x < left + 16; x++) {
        strata(data,x,z)
        const site = landmark(x, z)
        let h = bank(height(x,z),x,z,caves)
        let depth = 0, beach = false
        for (const pond of ponds) {
          const distance = Math.hypot((x-pond.x)*pond.stretch,z-pond.z)
          if (distance >= 10) continue
          beach = distance < pond.r + .95
          const t = Math.max(0,(distance-5.5)/4.5)
          depth = Math.min(4,Math.max(0,Math.ceil(pond.r-distance)))
          h = Math.round(pond.y + (h-pond.y)*t*t*(3-2*t)) - depth
          for (let y=h+1; y<=h+depth; y++) water.push(index(x,y,z))
        }
        const a = x - site.x, b = z - site.z
        const u = site.turn === 1 ? -b : site.turn === 2 ? -a : site.turn === 3 ? b : a
        const v = site.turn === 1 ? a : site.turn === 2 ? -b : site.turn === 3 ? -a : b
        const path = lane(x,z) || (!site.village && site.type===0 && v>=3 && v<14 &&
          Math.abs(u-Math.round(Math.sin((v-3)/3)))<=1)
        const alpine = h >= 18 && !beach && !path
        const surface = beach ? tile.sand : path ? dirt : h >= 24 ? tile.snow : alpine ? stone : grass
        for (let y = 0; y <= h; y++) {
          data[index(x, y, z)] = y === h ? surface : (alpine || y < h - 2 ? stone : dirt)
        }
        const extent = site.type>=3 ? 18 : site.build ? 7 : 6
        if (Math.abs(u)<=extent && Math.abs(v)<=extent) {
          const stack = (y, value, du=0, dv=-1) => {
            if (value===tile.stair) {
              const turn = site.turn
              value = (value & ~31) | stairRotation([du,dv,-du,-dv][turn],[dv,-du,-dv,du][turn])
            }
            put(x, site.y + y, z, value)
          }
          if (site.build) site.build(u,v,stack,tile)
          else if (site.type === 0) cottage(u, v, stack, site.variant)
          else if (site.type === 1) tower(u,v,stack,tile)
          else if (site.type === 3) keep(u,v,stack,tile)
          else if (site.type === 4) library(u,v,stack,tile)
          else if (site.type === 5) targetTower(u,v,stack,tile)
          else arch(u, v, stack)
        }
        carve(x,z,caves,put,tile,pool,water)
        if (flowers && data[index(x,h,z)] === grass && !path && !depth) {
          const kind = flower(x,z)
          if (kind >= 0) flowers.push(index(x,h,z),kind)
        }
      }
    }
    // Local minima of a seeded field give trees breathing room without
    // lining trunks up in cells. Include crowns rooted in adjacent chunks.
    for (let x=left-6;x<=left+21;x++) {
      for (let z=back-6;z<=back+21;z++) {
        const rank = random(x,z,5)
        if (rank>.14) continue
        const density = woodland(x,z)
        const patch = simplex2((x+dx)/21,(z+dz)/21)
        const cover = density+.32*patch+.12*simplex2((x+dx)/8,(z+dz)/8)
        const giant = density>.48 && rank<.012 && Math.hypot(x-12,z-15)>56 && dominant(x,z,rank,8)
        if (!giant && (x<left-2 || x>left+17 || z<back-2 || z>back+17 ||
          rank>Math.max(.00035,.115*(cover+.09)) || !dominant(x,z,rank,2))) continue
        if (caves && entranceDistance(caves,x,z)<10) continue
        const site = landmark(x,z)
        const gap = site.type>=3 ? 21 : site.build ? 11 : 9
        if (Math.max(Math.abs(x-site.x),Math.abs(z-site.z))<gap+(giant?4:0)) continue
        if (Math.hypot(x-15,z-22)<10 || lane(x,z)) continue
        if (ponds.some(p => Math.hypot(x-p.x,z-p.z)<10)) continue
        const h = bank(height(x,z),x,z,caves)
        if (h >= 18) continue
        if (giant) {
          const top = h+28+Math.floor(random(x,z,94)*12)
          for (let y=h-2;y<=top;y++) {
            const d = top-y
            const crown = y<h+10 ? 0 : Math.min(6,Math.ceil(d/3)) - (d%4===0 ? 1 : 0)
            const trunk = y<=h+3 ? 2 : d>12 ? 1 : 0
            const radius = Math.max(trunk,crown)
            for (let a=-radius;a<=radius;a++) for (let b=-radius;b<=radius;b++) {
              const r = a*a+b*b
              if (r>radius*radius || (r>9 && r>(radius-1)**2 && random(x+a,z+b,600+y)<.28) || (y<=h && data[index(x+a,y,z+b)])) continue
              if (d>1 && (r<=trunk*trunk || (d%4===3 && (!a || !b) && r<crown*crown))) {
                put(x+a,y,z+b,oakLog)
              } else if (!data[index(x+a,y,z+b)]) put(x+a,y,z+b,tile.fir)
            }
          }
          continue
        }
        const fir = density > .28 && random(x,z,85) < .62
        const top = h + (density > .28 ? 7 : 5) + Math.floor(random(x,z,7) * 5)
        for (let y = h + 1; y <= top; y++) {
          const r = y < h+3 ? -1 : y === top ? 0 : y >= top-2 ? 1 :
            fir ? 2-(top-y)%2 : y === h+4 ? 1 : 2
          for (let a = -r; a <= r; a++) {
            for (let b = -r; b <= r; b++) {
              if (a*a + b*b <= r*r + 1 && (a*a+b*b<4 || random(x+a,z+b,600+y)>.25) && !data[index(x+a,y,z+b)]) put(x+a,y,z+b,fir ? tile.fir : leaves)
            }
          }
          if (y < top) put(x, y, z, oakLog)
        }
      }
    }
    // Keep the whole shaft solid and the chest clear of caves and buildings.
    if (random(cx,cz,410)<.52) search: for (let n=0;n<8;n++) {
      const x = left+1+Math.floor(random(cx,cz,411+2*n)*14)
      const z = back+1+Math.floor(random(cx,cz,412+2*n)*14)
      const site = landmark(x,z)
      if (Math.max(Math.abs(x-site.x),Math.abs(z-site.z)) < (site.type>=3 ? 21 : 10)) continue
      let top = ceiling-1
      while (top>0 && !data[index(x,top,z)]) top--
      const surface = data[index(x,top,z)]
      if (surface!==grass && surface!==tile.snow && surface!==stone) continue
      const y = top-4-Math.floor(random(x,z,430)*4)
      for (let h=top-1;h>=y;h--) {
        const block = data[index(x,h,z)]
        if (block!==dirt && block!==stone) continue search
      }
      const at = index(x,y,z)
      if (!data[index(x,y-1,z)] || !data[at-1] || !data[at+1] || !data[at-16] || !data[at+16]) continue
      data[at] = tile.treasure
      break
    }
    generate.sky.arenas(left,back,put,tile,water,lava,index)
    return data
  }
}

function cottage (u, v, stack, variant = 0) {
  const wall = variant === 2 ? tile.strippedOak : oakPlanks
  const roof = variant === 1 ? oakLog : variant === 3 ? oakPlanks : tile.strippedOak
  const a = Math.abs(u)
  const b = Math.abs(v)
  if (a <= 4 && b <= 3) {
    stack(0, cobblestone)
    if (a === 4 || b === 3) {
      for (let y = 1; y <= (b === 3 ? 8 - a : 4); y++) {
        if (v === 3 && !u && y <= 2) continue
        const window = (y === 2 || y === 3) && (a === 4 ? b <= 1 : a === 2)
        stack(y, a === 4 && b === 3 ? oakLog : window ? glass : wall)
      }
    }
    if (v === -2 && a <= 3) stack(1, [tile.craftingTable, tile.furnaceOn, tile.bookshelf, tile.barrel][a])
  }
  if (a <= 5 && b <= 4) {
    stack(9 - a, roof)
    // Join adjacent steps face-to-face so flames travel up the rafters.
    if (a < 5) stack(8 - a, roof)
  }
  if (variant && v >= 4 && v <= 5 && a <= 2) {
    stack(0, oakPlanks)
    stack(4, roof)
    if (a === 2 && v === 5) for (let y = 1; y <= 3; y++) stack(y, oakLog)
  }
  if (u === 3 && v === -2) for (let y = 2; y <= 9; y++) stack(y, cobblestone)
  if (u === -4 && v === 5 || u === -3 && v === 5) stack(1, pumpkin)
}

function arch (u, v, stack) {
  if (Math.abs(v) > 1 || Math.abs(u) > 6) return
  const a = Math.abs(u)
  const base = [8, 8, 7, 6, 4, 1, 1][a]
  for (let y = base; y <= 10 - Math.floor(a * a / 8); y++) stack(y, stone)
  stack(11 - Math.floor(a * a / 8), grass)
}
