// Reuse the avatar instance batch. Negative heights mark self-lit sparks.
// Age is analytic, so one frame can draw the whole wake without a particle pool.
// The wake streams along `tail`, a unit vector that points away from the
// motion: up in a fall, down in a climb and behind in level flight.
const up = [0,1,0]
export function comet (box,heat,now,x,y,z,tail,first) {
  const [tx,ty,tz] = tail || up
  const flat = Math.hypot(tx,tz)
  // Two axes across the tail. A vertical tail keeps the world's own.
  const ux = flat>.001 ? tz/flat : 1, uz = flat>.001 ? -tx/flat : 0
  const wx = -ty*uz, wy = tx*uz-tz*ux, wz = ty*ux
  const turn = Math.atan2(tx,tz), tilt = Math.acos(Math.max(-1,Math.min(1,ty)))
  // The fire starts at the side of the body that leads: the boots in a
  // fall, the head in a climb and the chest in level flight.
  const half = .95*Math.abs(ty)+.42*flat
  const ox = -tx*half, oy = .95-ty*half, oz = -tz*half
  const girth = 1+.9*flat
  const length = 1+13*heat
  const width = .25+heat*.8
  const clock = now*.001
  const eyeY = y+1.5
  const distance2 = x*x+eyeY*eyeY+z*z
  if (!first && distance2<2) return
  function ember (a,b,d,w,h,color,angle) {
    const px = ox+a*ux+b*tx+d*wx, py = oy+b*ty+d*wy, pz = oz+a*uz+b*tz+d*wz
    const spin = flat<.05 ? angle : turn
    if (first) {
      // Keep the flames clear of both eyes, even while crouching.
      if (Math.hypot(px+x,py+y,pz+z)-h*.5 > .52) box(px,py,pz,w,-h,w,color,spin,tilt)
      return
    }
    // Looking along the tail puts the chase camera in it. Cut a
    // sightline to the head and keep near-camera sparks off the lens.
    const t = Math.max(0,Math.min(1,-(px*x+(py-1.5)*eyeY+pz*z)/distance2))
    if (t>.02 && (px+x*t)**2+(py-1.5+eyeY*t)**2+(pz+z*t)**2 < (.26+.54*w+.22*h+t*.68)**2) return
    box(px,py,pz,w,-h,w,color,spin,tilt)
  }
  // The leading edge hugs the body. Each tongue grows back from the
  // same plane, whichever way the player is moving.
  for (let i=0;i<12;i++) {
    const a = i*Math.PI/6
    const r = (.31+.34*heat+.04*Math.sin(clock*9+i))*girth
    const w = (.1+.18*heat)*(first ? .48 : 1)
    const h = (.26+1.3*heat)*(.72+.28*Math.sin(clock*12+i*2.4))*(first ? .44 : 1)
    ember(r*Math.cos(a),h*.5-.06,r*Math.sin(a),w,h,i%3 ? 0xffb018 : 0xfff5ae,a)
  }
  if (first) {
    for (let i=0;i<16;i++) {
      const t = (clock*1.8+i*.618)%1
      const a = i*2.4+.16*Math.sin(clock*6+i)
      const r = (.49+.6*heat+.6*t)*girth
      const w = (.022+.048*heat)*(1-t*.6)
      ember(r*Math.sin(a),t*(2*half+.9),r*Math.cos(a),w,w*3,i%2 ? 0xff7a14 : 0xffe364,a)
    }
    return
  }
  // Hot center, torn orange edges, then isolated tumbling embers.
  const back = 2*half+.04
  for (let i=0;i<12;i++) {
    const age = (i+clock*21)%12/12
    const r = width*(1-age)*.22
    const a = i*2.4+clock*3
    ember(Math.cos(a)*r,back+length*(.05+age),Math.sin(a)*r,width*(1-age)*.63,
      length*.12,age<.12 ? 0xfff4ac : age<.32 ? 0xffc628 : age<.59 ? 0xff7216 : 0xff3515,a)
  }
  for (let i=0;i<18+heat*30;i++) {
    const spark = i%3===0
    const age = (i*.618+clock*(1.3+(i%7)*.12))%1
    const angle = i*2.4+.26*Math.sin(clock*7+i)
    const r = (.44+width*.48)*(1-age*.65)*girth+(spark ? age*width*2 : 0)
    const w = (spark ? .095 : .36)*width*(1-age*.85)
    const h = w*(spark ? 3 : 4.4)
    const color = spark ? 0xffde56 : age<.24 ? 0xffcb32 : age<.6 ? 0xff7312 : 0xff3214
    ember(Math.sin(angle)*r,h*.5+age*(1.6+length*(spark ? 1.25 : .72)),Math.cos(angle)*r,w,h,color,angle)
  }
}
