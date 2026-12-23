import { guardians } from './quest-book.js'

const gold=0xffbd41, dark=0x271d38, white=0xfff2c2, teal=0x28fff4

// Draw all encounter pieces and warning marks in the existing mob batch.
export function skyView (q,now,anchor,box,merchant) {
  const time=now*.001
  for (const tower of q.lit) if (anchor(tower)) {
    box(0,14,0,.16,-12,.16,teal)
    box(0,19,0,1.5,-1.5,1.5,gold,time,.78)
    for (let i=0;i<8;i++) {
      const a=time+i*Math.PI/4
      box(2*Math.cos(a),19+.45*Math.sin(2*a),2*Math.sin(a),.3,-.3,.3,white,a)
    }
  }
  if (q.market && anchor(q.market)) {
    merchant(Math.sin(time*3))
    const bounce=.1*Math.sin(time*3)
    box(0,2.45+bounce,0,.25,-.25,.25,gold,time,.78)
    box(0,2.15+bounce,0,.08,-.08,.08,white)
  }
  if (q.gate && anchor(q.gate)) {
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/12
      box(1.45*Math.cos(a),1.55+1.45*Math.sin(a),0,.34,-.34,.34,i%3?teal:gold,time)
      box(.9*Math.cos(a+time),1.55+.9*Math.sin(a+time),0,.12,-.12,.12,0xc699ff,time)
    }
  }
  if (q.celebrating && anchor(q.portal)) {
    for(let k=0;k<5;k++) {
      const age=(time*.65+k*.2)%1
      const color=guardians[k][3]
      for(let i=0;i<20;i++) {
        const a=i*Math.PI/10
        const r=age*6,w=.28*(1-age)
        box(10*Math.cos(k*5)+r*Math.sin(a),10+k+Math.cos(a)*r-age*age*4,10*Math.sin(k*5)+r*Math.sin(3*a),w,-w,w,color,a)
      }
    }
  }
  const f=q.fight
  // A sky tyrant shows from the ground below it, long before the fight.
  const id=f.id, aloft=id>5
  if (!f.p || !anchor(f.p,0,aloft ? 130 : 48)) return
  const color=guardians[id][3], bob=.12*Math.sin(time*3), rage=f.rage || 0
  const core=f.open ? teal : f.shell==='Water' ? 0x3b91ff : f.shell==='Fire' ? 0xff5723 : gold
  // Its eyes redden as it winds up, and stay red once it's badly hurt.
  const glare=(f.active && f.warn) || rage>.6 ? 0xff2626 : white
  if (f.active && f.warn && f.spot && anchor(f.spot)) {
    for(let i=0;i<36;i++) {
      const a=i*Math.PI/18
      const r=f.pattern==='ring' ? f.radius : f.pattern==='wave' ? 11*(1-f.progress) : f.pattern==='slam' ? 3.2 : 2.2
      let u=r*Math.cos(a), v=r*Math.sin(a)
      if (f.pattern==='beam') {
        const d=Math.floor(i/2)-9
        const edge=i%2?1.45:-1.45
        u=d*Math.sin(f.aim)+edge*Math.cos(f.aim)
        v=d*Math.cos(f.aim)-edge*Math.sin(f.aim)
      }
      box(u,.18,v,.3,-(.08+f.progress*.4),.3,f.progress>.72?0xff2626:gold)
    }
    // The leap's landing fills in as it falls.
    if (f.pattern==='slam') for(let i=0;i<8;i++) {
      const a=i*Math.PI/4+time*2, r=3.2*(1-f.progress)
      box(r*Math.cos(a),.2,r*Math.sin(a),.42,-.3,.42,0xff2626,a)
    }
  }
  // The Leviathan sinks and the Wraith thins to nothing between attacks.
  const gone=f.active && (id===1 || id===8) ? f.dive || 0 : 0
  const rise=3.2*(f.leap || 0)-(id===1 ? 3.6*gone : 0)
  if (aloft) {
    // A thread of light hangs down to the dome from where it roosts.
    if (anchor(f.home || f.p)) box(0,-24,0,.18,-46,.18,color)
  }
  const bar=(top=5.48)=>{
    const span=3*f.hp/guardians[id][4]
    box(0,top,0,3.12,.26,.18,dark)
    if (span>0) box((span-3)*.5,top,.11,span,-.15,.08,core)
  }
  if (id===7) {
    // The Cloud Serpent: a long body that follows where its head has been.
    const trail=f.trail || []
    for(let i=trail.length-1;i>0;i--) {
      const p=trail[i], q=trail[i-1]
      if (!anchor([p[0],p[1]+rise+.5*Math.sin(time*5-i*.8),p[2]],Math.atan2(q[0]-p[0],q[2]-p[2]))) continue
      const w=1.5-i*.075
      box(0,1.2,0,w,w*.8,1.1,i%2 ? color : 0x2b5cb0)
      box(0,1.12,0,w*.6,.2,1.12,white)
      if (i%3===0) box(0,1.2+w*.8,0,.16,.5,.7,gold)
      if (i===trail.length-1) box(0,1.5,-.9,.2,.2,1.4,gold)
    }
    anchor([f.p[0],f.p[1]+rise+.5*Math.sin(time*5),f.p[2]],f.face||0)
    const jaw=f.warn ? .25+.5*f.progress : .12+.08*Math.sin(time*4)
    box(0,1.5,.3,1.7,1,2.2,color)
    box(0,2.5,.1,1.5,.5,1.5,0x2b5cb0)
    box(0,1.5-jaw,.9,1.4,.3,1.7,dark,0,-jaw*.6)
    for(const sign of [-1,1]) {
      box(sign*.5,2.25,1.2,.4,-.3,.14,glare)
      box(sign*.55,2.9,-.3,.2,1.1,.2,gold,0,.5)
      box(sign*.5,1.42,1.6,.16,-.34,.16,white)
      box(sign*1.1,1.9,1.3,.1,-.1,1.5+.4*Math.sin(time*6+sign),white,sign*.5)
    }
    box(0,1.9,1.42,.8,-.6,.2,core,time,.78)
    for(let i=0;i<6;i++) {
      const a=time*2+i*Math.PI/3
      box(2.6*Math.cos(a),1.9+.4*Math.sin(a*2),2.6*Math.sin(a),.5,-.5,.5,white,a)
    }
    bar()
    return
  }
  anchor([f.p[0],f.p[1]+rise,f.p[2]],f.face||0)
  const lift=id>=5 ? .7+bob : bob
  if (gone>.6) {
    // Only a swirl shows where it went.
    for(let i=0;i<8;i++) {
      const a=time*6+i*Math.PI/4
      box(1.2*Math.cos(a),id===1 ? 3.7 : 1.6,1.2*Math.sin(a),.3,-.3,.3,id===1 ? 0xbff6ff : dark,a)
    }
    bar()
    return
  }
  if (id===6) {
    // The Storm Roc: beating wings, a hooked beak and talons that open as it dives.
    const beat=Math.sin(time*(f.active ? 9 : 4)), dive=f.leap || 0
    for(const sign of [-1,1]) {
      for(let k=0;k<5;k++) {
        box(sign*(1.6+k*1.25),2.2+lift+beat*(.15+k*.45)-dive*k*.2,-.1-k*.15,1.35,.3,2-k*.3,k===4 ? white : k%2 ? 0xd99a1c : color)
      }
      box(sign*.42,3.25+lift,.95,.34,-.3,.14,glare)
      box(sign*.5,.7+lift-dive*.5,.2,.28,.9+dive*.5,.28,dark)
      for(let i=-1;i<=1;i++) box(sign*.5+i*.22,.55+lift-dive*.5,.5,.12,.2,.5,white)
    }
    box(0,1.5+lift,0,1.5,1.5,2.3,color)
    box(0,1.7+lift,.9,1.1,.9,.6,white)
    box(0,2.7+lift,.6,1.15,1,1.15,0xd99a1c)
    box(0,2.85+lift,1.35,.4,.34,.7,dark)
    box(0,2.6+lift,1.55,.3,-.3,.3,dark)
    box(0,1.9+lift,1.2,.7,-.6,.2,core,time,.78)
    for(let i=0;i<4;i++) box(0,1.6+lift+.1*Math.sin(time*4+i),-1.3-i*.6,1.3-i*.2,.3,.7,i%2 ? dark : color)
    bar()
    return
  }
  if (id===8) {
    // The Eclipse Wraith: a hooded cloak in tatters under a black sun.
    for(let i=0;i<7;i++) {
      const sway=.25*Math.sin(time*3+i*.7)
      box(sway*i*.3,3.1+lift-i*.5,-.1*i,2.1-i*.24,.56,1.2-i*.1,i%2 ? dark : color)
    }
    for(let i=0;i<5;i++) box((i-2)*.34,-.2+lift+.2*Math.sin(time*4+i),-.7,.18,.9,.14,i%2 ? color : dark)
    box(0,3.6+lift,0,1.5,1.3,1.5,dark)
    box(0,3.75+lift,.72,.9,.8,.1,0x0b0812)
    for(const sign of [-1,1]) {
      box(sign*.26,4.2+lift,.8,.26,-.16,.1,glare)
      // Its arms reach for the player as it winds up.
      const reach=f.warn ? f.progress : .15
      box(sign*1.35,2.9+lift,.4+reach,.34,.34,1.3+reach*1.4,dark,sign*-.25)
      for(let i=-1;i<=1;i++) box(sign*1.35+i*.16,2.95+lift,1.3+reach*2.2,.08,-.08,.5,white,sign*-.25)
    }
    box(0,2.6+lift,.64,.8,-.7,.2,core,time,.78)
    for(let i=0;i<16;i++) {
      const a=-time+i*Math.PI/8
      box(2.7*Math.cos(a),3.2+lift+2.7*Math.sin(a),-.9,.34,-.34,.2,i%2 ? gold : 0x0b0812,a)
    }
    bar()
    return
  }
  // Spent after a miss, it sags until it recovers.
  const sag=f.active && f.open && f.shell==='Dodge' ? .35 : 0
  const raise=f.warn ? f.progress : 0
  const heart=(y,z,w=1)=>box(0,y,z,w,-.8*w,.2,core,time,.78)
  const eyes=(x,y,z,w=.38)=>{
    for(const sign of [-1,1]) box(sign*x,y,z,w,-(f.warn ? w*.7 : w*.42),.1,glare)
  }
  if (id===0) {
    // The Ancient Treant: a walking trunk under a wide crown, on four roots.
    const bark=0x784325, deep=0x5a3018, sway=.1*Math.sin(time*2)
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+.6+(f.active ? .2*Math.sin(time*7+i*2) : 0)
      box(1.4*Math.sin(a),.25,1.4*Math.cos(a),.6,.5,1.7,deep,a)
    }
    box(0,1.1,0,1.9,1.2,1.6,deep)
    box(0,2.6,0,1.5,2.4,1.3,bark)
    box(sway,4.4,0,4.6,1.5,3.8,0x247245)
    box(-sway,5.5,0,3.5,1.2,2.9,0x3c9a4a)
    box(sway,6.4,0,2.1,1,1.9,0x67c449)
    eyes(.36,3.1,.67)
    box(0,2.55,.67,.7,-(.14+.5*raise),.1,0x0b0812)
    for(const sign of [-1,1]) {
      box(sign*1.6,2.9+raise*.9,.1,1.9,.5,.5,bark,0,sign*(.35+raise*.5))
      box(sign*2.8,3.3+raise*1.9,.1,1.3,1.1,1.3,0x67c449)
      box(sign*.5,3.75,.4,.2,.5,.2,deep,0,sign*.4)
    }
    heart(1.9,.68)
    bar(7.5)
    return
  }
  if (id===1) {
    // The Leviathan: a low dome with wide eyes and eight arms that rear up to strike.
    const deepSea=0x178f8f, y=lift-sag
    box(0,1.5+y,0,3,2.2,2.6,color)
    box(0,2.85+y,-.2,2.2,.9,2,deepSea)
    box(0,2+y,-1.7,2,1.6,1.3,deepSea)
    for(const sign of [-1,1]) {
      box(sign*.85,1.95+y,1.32,.66,-(f.warn ? .7 : .5),.1,glare)
      box(sign*.85,1.95+y,1.38,.2,-.42,.1,dark)
    }
    box(0,1+y,1.34,.8,.3+.4*raise,.3,gold)
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4+Math.PI/8
      for(let k=0;k<4;k++) {
        const r=1.7+k*.95, w=.72-k*.13
        const h=.35+raise*(.9+k*.7)+.22*Math.sin(time*4+i+k*.9)
        box(r*Math.sin(a),h,r*Math.cos(a),w,w*.75,w,k===3 ? teal : k%2 ? deepSea : color,a)
      }
    }
    heart(2.55+y,1.06,.8)
    bar(4.6)
    return
  }
  if (id===2) {
    // The Stone Colossus: all shoulders and fists, with a slit for eyes.
    const slate=0x7d756b, y=lift
    for(const sign of [-1,1]) {
      box(sign*.95,.6,(f.active && !f.warn && !f.leap ? .4*Math.sin(time*8)*sign : 0),1.2,1.2,1.3,slate)
      box(sign*2.35,3.3+y,0,1.7,1.5,1.9,0x8b8378)
      box(sign*2.55,1.7+y+raise*1.5,.2,1.2,2.3,1.3,color,0,raise*.8)
      box(sign*2.55,.65+y+raise*2.6,.35,1.7,1.3,1.7,slate)
    }
    box(0,2.3+y,0,3.6,2.2,1.9,color)
    box(0,3.7+y,.3,1.1,.9,1.1,slate)
    box(0,3.72+y,.87,.84,-(f.warn ? .3 : .16),.1,glare)
    for(let i=0;i<3;i++) box((i-1)*1.15,3.6+y+(i%2)*.5,-1.05,.8,1.7,.5,0x6a635b)
    box(-.9,2.5+y,.97,.14,-1.5,.06,gold,0,.5)
    box(1,1.9+y,.97,.14,-1.1,.06,gold,0,-.4)
    heart(2.3+y,.97)
    bar(5.6)
    return
  }
  if (id===3) {
    // The Frost Giant: tall and thin, crowned and bearded with ice, carrying a frozen mace.
    const ice=0xceffff, deepIce=0x5fb8d9, y=lift
    for(const sign of [-1,1]) {
      box(sign*.5,1,(f.active && !f.warn && !f.leap ? .45*Math.sin(time*7)*sign : 0),.6,2,.7,deepIce)
      box(sign*1.2,3+y+raise*.8,0,.5,1.9,.6,deepIce,0,raise*sign*.6)
      for(let i=0;i<3;i++) box(sign*(1.05+i*.32),4.15+y+i*.28,0,.26,1.2-i*.25,.4,ice,0,sign*.45)
    }
    box(0,2.95+y,0,1.7,1.9,1.1,color)
    box(0,4.4+y,0,1.1,1,1.1,white)
    for(let i=0;i<5;i++) box((i-2)*.3,5.25+y+(i%2 ? 0 : .3),0,.2,.9,.2,ice)
    for(let i=0;i<3;i++) box((i-1)*.3,3.72+y-(i===1 ? .15 : 0),.55,.22,.9-(i===1 ? 0 : .3),.2,ice)
    eyes(.27,4.5+y,.57,.26)
    box(1.75,2.7+y+raise*1.6,.5,.26,4.4,.26,white)
    box(1.75,5.1+y+raise*1.6,.5,.95,.95,.95,ice,time)
    heart(2.95+y,.58,.8)
    bar(6.6)
    return
  }
  if (id===4) {
    // The Magma King: a squat basalt body in a pool of lava, horned and crowned with fire.
    const basalt=0x2a2028, y=lift
    box(0,.15,0,3.6,-.3,3.2,color)
    box(0,1.5+y,0,2.8,2.2,2.2,basalt)
    for(let i=0;i<3;i++) box(0,.85+y+i*.6,1.12,2.4-i*.35,-.14,.1,i%2 ? gold : color)
    box(0,3.1+y,0,1.6,1.1,1.5,basalt)
    eyes(.4,3.2+y,.77)
    box(0,2.82+y,.77,.9,-(.1+.4*raise),.1,gold)
    for(const sign of [-1,1]) {
      box(sign*1.05,3.75+y,0,.4,1.2,.4,color,0,sign*-.5)
      box(sign*1.45,4.35+y,0,.3,-.5,.3,gold,0,sign*-.5)
      box(sign*1.95,1.9+y+raise,0,.9,1.8,1,basalt,0,raise*sign*.5)
      box(sign*1.95,.85+y+raise*2.2,.2,1.15,-.95,1.15,color)
    }
    for(let i=0;i<6;i++) {
      const a=time*1.5+i*Math.PI/3
      box(.7*Math.cos(a),4.05+y+.2*Math.sin(time*8+i),.7*Math.sin(a),.3,-(.6+.3*Math.sin(time*9+i)),.3,i%2 ? gold : color,a)
    }
    for(let i=0;i<5;i++) {
      const a=-time+i*Math.PI*.4
      box(3*Math.cos(a),1.6+.7*Math.sin(a*2),3*Math.sin(a),.62,.62,.62,basalt,a)
      box(3*Math.cos(a),1.6+.7*Math.sin(a*2),3*Math.sin(a),.3,-.3,.66,color,a)
    }
    heart(1.75+y,1.13)
    bar(5.7)
    return
  }
  // The Star Eater: a dark orb that floats, with a ring of teeth round its one bright core.
  const y=2.7+lift, void_=0x1a1030, gape=.6+.5*raise
  box(0,y,0,2.7,2.7,2.7,void_)
  box(0,y,0,2.35,2.35,2.35,color,Math.PI/4)
  box(0,y,1.36,1.5+raise*.5,-(1.5+raise*.5),.1,0x0b0812)
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5+time*.6
    box(gape*Math.cos(a),y+gape*Math.sin(a),1.44,.24,-.24,.14,white)
  }
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2+Math.PI/4
    box(1.05*Math.cos(a),y+1.05*Math.sin(a),1.38,.26,-(f.warn ? .26 : .14),.1,glare)
  }
  box(0,y,1.46,.6,-.6,.14,core,time,.78)
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3+time*.4
    for(let k=0;k<3;k++) {
      const r=1.9+k*.8+raise*.5, w=.52-k*.13
      box(r*Math.cos(a),y+r*Math.sin(a),-.4,w,-w,w,k===2 ? gold : color,a)
    }
  }
  for(let i=0;i<14;i++) {
    const a=time+i*Math.PI/7
    box(Math.cos(a)*3.2,y+Math.sin(a)*.5,Math.sin(a)*3.2,.31,-.31,.31,i%2?teal:gold,a)
  }
  bar(6.4)
}
