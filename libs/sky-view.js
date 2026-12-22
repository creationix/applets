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
  const bar=()=>{
    const span=3*f.hp/guardians[id][4]
    box(0,5.48,0,3.12,.26,.18,dark)
    if (span>0) box((span-3)*.5,5.48,.11,span,-.15,.08,core)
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
  const bulk=(id===2 ? 2.5 : 1.85)*(1+.12*rage)
  box(0,1.6+lift-sag,0,bulk,1.65,1.28,color)
  box(0,2.7+lift-sag,0,1.7,1.14,1.48,id===0?0x784325:dark)
  box(0,1.62+lift-sag,.69,1,-.78,.2,core,time,.78)
  // A mouth that opens wide as it winds up.
  const jaw=f.warn ? .1+.3*f.progress : .06
  box(0,2.42+lift-sag,.75,.9,-jaw,.1,0x0b0812)
  if (f.warn) for(let i=-1;i<=1;i++) box(i*.28,2.42+lift+jaw*.5,.78,.14,-.14,.08,white)
  for(const sign of [-1,1]) {
    box(sign*.38,2.82+lift-sag,.76,.38,-(f.warn ? .26 : .16),.1,glare)
    box(sign*.38,3.02+lift-sag,.78,.5,-.1,.1,dark,0,sign*-.45)
    if (id!==1 && id<5) box(sign*.61,.55,(f.leap ? 0 : .45*Math.sin(time*9)*sign*(f.active && !f.warn ? 1 : 0)),.72,1.1,.9,dark)
    const raise=f.warn?f.progress:0
    box(sign*1.38,1.7+lift+raise-sag,0,.74,1.45,.98,color,0,raise)
    box(sign*1.38,1.08+lift+raise-sag,.25,.82,.65,.95,dark)
    if (id===0) {
      box(sign*1.12,3.44,0,1.55,1.3,1.8,0x247245)
      box(sign*.48,4.14,0,1.36,1.04,1.62,0x67c449)
      box(sign*1.12,.25,.58,1.68,.45,.64,0x814c2b,sign*.46)
    } else if(id===1) {
      for(let i=0;i<4;i++) {
        const h= .7+raise*(1.6+.45*Math.cos(time*5+i))
        box(sign*(i+.65),h/2,1.5-i*.55,.52,h,.52,color)
        box(sign*(i+.65),h,1.5-i*.55,.56,.25,.56,teal)
      }
    } else {
      for(let i=0;i<3;i++) box(sign*(.72+.24*i),3.22+lift+i*.28,0,.36,.53,.42,i===2?core:color)
      if (id===3) for(let i=0;i<4;i++) box(sign*(1.6+i*.26),2.6+lift,0,.23,1.6-i*.32,.38,0xceffff)
      if (id===4) for(let i=0;i<3;i++) box(sign*.65,1.24+i*.42,.68,.58,-.12,.12,0xffc52c)
    }
  }
  if(id===5) for(let i=0;i<14;i++) {
    const a=time+i*Math.PI/7
    box(Math.cos(a)*2.3,2.8+Math.sin(a)*2.3,Math.cos(a*3)*.45,.31,-.31,.31,i%2?teal:gold,a)
  }
  bar()
}
