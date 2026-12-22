import { slotY } from './height.js'
import { observatory } from './regional.js'

// Every seed has one home for each guardian. Survey small areas lazily,
// so generating the starter village doesn't search the whole map.
const regions = [[-104,72],[112,-64],[32,154],[112,142],[-158,-102],[0,0]]
export function skyMap (random,height,woodland,landmark,sites,pondsNear) {
  const homes = []
  function home (i) {
    if (homes[i]) return homes[i]
    const [a,b] = regions[i]
    if (i===5) return homes[i]=[11,-23,18]
    let best=-Infinity
    for (let k=0;k<20;k++) {
      const x=a+Math.floor(random(i,k,821)*60)-30
      const z=b+Math.floor(random(i,k,822)*60)-30
      const s=landmark(x,z), ground=height(x,z)
      const pond = pondsNear(x-8,z-8).some(p=>Math.hypot(p.x-x,p.z-z)<18)
      const slope = Math.max(...[[10,0],[-10,0],[0,10],[0,-10]].map(([a,b])=>Math.abs(height(x+a,z+b)-ground)))
      const score = (pond ? -200 : 0) - slope*.6 + (i===3 ? ground : i===0 ? woodland(x,z)*20-ground*.3 : -ground) -
        (Math.hypot(s.x-x,s.z-z)<24 ? 100 : 0)
      if (score<=best) continue
      best=score
      homes[i]=[x,i===2 || i===4 ? -22 : ground+1,z]
    }
    return homes[i]
  }
  const gates=[]
  function gate (i) {
    if (gates[i]) return gates[i]
    const [x,,z]=home(i)
    return gates[i]=[x,height(x,z)+1,z]
  }
  function arenas (left,back,put,t,water,lava,slot) {
    for (let i=0;i<regions.length;i++) {
      const [a,b]=regions[i]
      if (Math.abs(left+8-a)>52 || Math.abs(back+8-b)>52) continue
      const [x,y,z]=home(i)
      if (Math.abs(left+8-x)>20 || Math.abs(back+8-z)>20) continue
      const underground=y<0
      // Keep natural springs outside the arena. Retain wet caves that
      // pass above or below it.
      for (const sources of [water,lava]) if (sources) {
        for(let j=sources.length-1;j>=0;j--) {
          const n=sources[j], h=slotY(n)
          if (Math.hypot(left+(n&15)-x,back+((n>>4)&15)-z)<10.5 &&
              (underground ? h>=y-2 && h<y+13 : h>=0)) sources.splice(j,1)
        }
      }
      const rock=[t.oakLog,t.patina,t.granite,t.snow,t.basalt,t.slateBrick][i]
      for (let u=left;u<left+16;u++) for (let v=back;v<back+16;v++) {
        const dx=u-x,dz=v-z,r=Math.round(Math.hypot(dx,dz))
        if (r>10) continue
        const set = (h,block)=>put(u,y+h,v,block)
        if (i===2 || i===4) {
          const level=height(x,z)+1
          if (r<=2) {
            for(let h=level;h<level+5;h++) put(u,h,v,0)
            put(u,level-1,v,r===0 ? t.starTile : t.slateBrick)
          }
        }
        const pit = (i===1 || i===4) && r>=4 && r<=7 && Math.min(Math.abs(dx),Math.abs(dz))>1
        const depth=pit ? i===1 ? 4 : 2 : 1
        for(let h=underground ? -depth : -y;h<-depth;h++) set(h,t.stone)
        set(-depth,r===0 ? t.starTile : r===8 ? t.gold : rock)
        for(let h=1-depth;h<(underground ? 8+Math.floor((10-r)/2) : 64-y);h++) {
          set(h,0)
          if (h<0) (i===1 ? water : lava)?.push(slot(u,y+h,v))
        }
        if (r===9 && (!dx || !dz || Math.abs(dx)===Math.abs(dz))) {
          for(let h=0;h<=4;h++) set(h,h===3 ? t.aquaLamp : rock)
        }
      }
    }
  }
  const towers=[]
  let ring=0
  function tower (i) {
    while (towers.length<=i && ring<30) {
      for(let a=-ring;a<=ring;a++) for(let b=-ring;b<=ring;b++) {
        if (Math.max(Math.abs(a),Math.abs(b))!==ring) continue
        for(const s of sites(a,b)) if(s.build===observatory) towers.push([s.x,s.y+1,s.z])
      }
      ring++
    }
    return towers[i]
  }
  // The sky tyrants hover over the three domes, well above the build limit.
  const roost = i => {
    const t=tower(i)
    return t && [t[0],88,t[2]]
  }
  return {home,arenas,tower,gate,roost}
}
