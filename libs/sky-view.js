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
  const color=guardians[id][3], bob=.12*Math.sin(time*3)
  const core=f.open ? teal : f.shell==='Water' ? 0x3b91ff : f.shell==='Fire' ? 0xff5723 : gold
  if (f.active && f.warn) {
    for(let i=0;i<36;i++) {
      const a=i*Math.PI/18
      let r=f.pattern==='ring'?f.radius:f.pattern==='wave'?11*(1-f.progress):4.2
      let u=r*Math.cos(a), v=r*Math.sin(a)
      if (f.pattern==='roots') {
        u=f.mark[0]+2.2*Math.cos(a)
        v=f.mark[1]+2.2*Math.sin(a)
      } else if (f.pattern==='beam') {
        const d=Math.floor(i/2)-9
        const edge=i%2?1.45:-1.45
        u=d*Math.sin(f.aim)+edge*Math.cos(f.aim)
        v=d*Math.cos(f.aim)-edge*Math.sin(f.aim)
      }
      box(u,.18,v,.3,-(.08+f.progress*.4),.3,f.progress>.72?0xff2626:gold)
    }
  }
  anchor(f.p,f.aim||0)
  const lift=id>=5 ? .7+bob : bob
  if (aloft) {
    // A thread of light hangs down to the dome, and wings beat above it.
    box(0,-24,0,.18,-46,.18,color)
    const beat=Math.sin(time*(f.active ? 7 : 4))
    for(const sign of [-1,1]) for(let k=0;k<4;k++) {
      box(sign*(2.1+k*1.3),2.1+lift+beat*(.2+k*.42),-.15-k*.12,1.4,.36,1.7-k*.3,k===3 ? (id===8 ? dark : white) : color)
    }
    for(let i=0;i<5;i++) box(0,1.3+lift+.1*Math.sin(time*4+i),-1.05-i*.62,.92-i*.15,.5,.66,i%2 ? dark : color)
    if (id===7) for(let i=0;i<6;i++) {
      const a=time*2+i*Math.PI/3
      box(2.6*Math.cos(a),1.7+lift+.4*Math.sin(a*2),2.6*Math.sin(a),.5,-.5,.5,white,a)
    }
    if (id===8) for(let i=0;i<10;i++) {
      const a=-time+i*Math.PI/5
      box(2.2*Math.cos(a),1.7+lift,2.2*Math.sin(a),.28,-.28,.28,i%2 ? gold : dark,a)
    }
  }
  const bulk=id===2 ? 2.5 : 1.85
  box(0,1.6+lift,0,bulk,1.65,1.28,color)
  box(0,2.7+lift,0,1.7,1.14,1.48,id===0?0x784325:dark)
  box(0,1.62+lift,.69,1,-.78,.2,core,time,.78)
  for(const sign of [-1,1]) {
    box(sign*.38,2.77+lift,.75,.35,-.16,.1,white)
    if (id!==1 && id<5) box(sign*.61,.55,0,.72,1.1,.9,dark)
    const raise=f.warn?f.progress:0
    box(sign*1.38,1.7+lift+raise,0,.74,1.45,.98,color,0,raise)
    box(sign*1.38,1.08+lift+raise,.25,.82,.65,.95,dark)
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
  const span=3*f.hp/guardians[id][4]
  box(0,5.48,0,3.12,.26,.18,dark)
  if (span>0) box((span-3)*.5,5.48,.11,span,-.15,.08,core)
}
