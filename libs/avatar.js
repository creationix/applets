import { heldTool } from './held-tool.js'
import { colors, skinColors } from './profile.js'

// Draw the explorer in the same instanced box batch as the creatures.
// Body coordinates are in blocks, with +Z forward and +X to the left.
const jackets = [0x19c5bd, 0xff8757, 0xa583fc, 0x529bf7, 0x8bce47, 0xf65d96]
const navy = 0x21344a, boot = 0x182433, cream = 0xffefbf

export function explorer (box, body, time, first, stride) {
  const look = body.look
  const coat = colors[look?.coat] ?? jackets[body.seat % jackets.length]
  const gold = colors[look?.trim] ?? 0xffb737
  const height = Math.max(.55, body.eye[1]-body.feet[1])
  const h = height/1.62
  const swing = Math.sin(stride.phase)*stride.amount
  const bob = .035*Math.abs(swing)
  const back = first ? -.28 : 0
  const hip = .72*h + bob
  const shoulder = 1.29*h + bob
  const chest = (hip+shoulder)/2
  const outfit = look?.outfit || 0
  const skin = skinColors[look?.skin]
  const steel = 0x91a7bf
  if (body.armOnly) {
    arm(-1,0)
    return
  }
  const pants = outfit===2 ? steel : outfit===3 ? gold : outfit===5 ? coat : 0x364f70
  box(0,chest,back,.51,shoulder-hip+.10,.33,coat)
  box(0,hip,back,.53,.095,.35,outfit===1 || outfit===6 ? gold : navy)
  box(0,hip,back+.18,.135,.086,.025,gold)
  if (!first) {
    if (outfit===1 || outfit===6 || outfit===4) {
      const gown = outfit===6
      const w = gown ? .79 : outfit===1 ? .67 : .57
      const length = hip*(outfit===1 ? .32 : gown ? .79 : .62)
      box(0,hip-length/2,0,w,length,.49,coat)
      box(0,hip-length,0,w+.04,.066,.52,gold)
      box(0,shoulder-.02,.176,.26,.13,.04,gold)
      if (gown) box(0,hip-length*.51,0,w+.02,.05,.51,cream)
      if (outfit===4) box(0,chest,.19,.048,shoulder-hip,.05,gold)
    } else if (outfit===2) {
      box(0,chest,.16,.46,.43,.09,steel)
      box(0,chest,.215,.11,.33,.04,gold)
      for (const d of [-1,1]) box(d*.35,shoulder,0,.26,.2,.38,steel)
    } else if (outfit===3) {
      box(0,chest-.15,.16,.48,.33,.05,gold)
      for (const d of [-1,1]) box(d*.15,chest+.13,.16,.09,.38,.07,gold)
    } else if (outfit===5 || outfit===7) {
      for (let i=-1;i<=1;i++) box(0,chest+.16*i,0,.52,.066,.345,gold)
      if (outfit===7) box(.16,hip-.09,.2,.12,.32,.05,0xcd3738)
    } else {
      box(0,shoulder+.036,back,.52,.1,.38,gold)
      box(.14,shoulder-.09,back+.185,.102,.25,.04,gold)
    }
    if (look?.pack===3) {
      box(0,chest-.17,-.24,.56,.96,.086,gold)
      box(0,chest-.17,-.29,.4,.95,.04,coat)
    } else if (look?.pack===4) {
      for (const d of [-1,1]) {
        box(d*.48,shoulder,-.29,.64,.43,.1,gold)
        box(d*.38,chest-.11,-.29,.43,.29,.09,coat)
        box(d*.63,shoulder+.16,-.29,.45,.26,.12,cream)
      }
    } else if (look?.pack===5) {
      box(.09,chest,-.28,.24,.51,.2,0x824a30)
      for (const d of [-1,1]) box(.09+d*.062,shoulder,-.31,.046,.45,.05,gold)
    } else if (look?.pack===1) {
      for (const side of [-1,1]) {
        box(side*.145,chest,-.27,.23,.5,.23,0x556d90)
        box(side*.145,chest+.15,-.27,.235,.08,.24,gold)
        box(side*.145,chest-.27,-.27,.16,.08,.16,0x66edff)
      }
    } else if (!look?.pack) {
      box(0,chest,-.23,.39,.47,.18,0x673f31)
      box(0,chest+.105,-.254,.42,.18,.19,0xab6439)
      box(0,chest+.024,-.36,.09,.11,.03,gold)
      box(0,chest+.285,-.25,.53,.13,.15,0x447174)
      for (const side of [-1,1]) box(side*.145,chest+.285,-.25,.045,.14,.16,cream)
    }
    const glance = body.glance
    if (glance) {
      const c = Math.cos(glance), s = Math.sin(glance)
      head((x,y,z,w,h,d,color)=>box(c*x+s*z,y,c*z-s*x,w,h,d,color,glance),look,height+bob,coat,gold,skin)
    } else head(box,look,height+bob,coat,gold,skin)
  }
  for (const side of [-1,1]) {
    const step = side*swing
    const ankle = .1 + .12*Math.max(0,step)
    const z = (first ? .06 : 0) + .225*step
    const x = side*.135
    const knee = (hip+ankle)*.5
    const bend = (first ? .03 : 0) + .12*step + .105*Math.abs(step) + Math.max(0,1-h)*.3
    limb(box,x,hip,back,x,knee,bend,.212,pants)
    limb(box,x,knee,bend,x,ankle,z,.198,navy)
    box(x,ankle,z+.04,.235,.185,.34,boot)
    box(x,ankle+.085,z+.012,.23,.05,.29,coat)
    arm(side,step)
  }

  function arm (side,step) {
    const hand = body.hands?.[side > 0 ? 0 : 1]
    if (first && !hand) return
    let ax = side*.358, ay = shoulder-.61*h, az = back+.09-.22*step
    let yaw = 0, tilt = 0
    const striking = side<0 && body.phase!=null
    // Quick downstroke followed by a longer, eased recovery.
    const t = body.phase || 0
    const stroke = .5-.5*Math.cos(Math.PI*(t<.32 ? t/.32 : (1-t)/.68))
    if (hand) {
      const c = Math.cos(body.yaw), s = Math.sin(body.yaw)
      const dx = hand[0]-body.feet[0], dz = hand[2]-body.feet[2]
      ax = dx*c-dz*s
      az = dz*c+dx*s
      ay = hand[1]-body.feet[1]
      yaw = Math.atan2(hand[3], hand[5])-body.yaw
      tilt = -Math.asin(Math.max(-1,Math.min(1,hand[4])))
    } else if (striking) {
      const pitch = body.pitch || 0
      const aim = body.aim || 0
      const reach = (body.armOnly ? .53 : .38) + stroke*(body.tool ? .16 : .31)
      const drop = body.tool ? .34+.09*stroke : .35-.24*stroke
      const forward = reach*Math.cos(pitch)+drop*Math.sin(pitch)
      const right = body.armOnly ? .41-.14*stroke : .51-.16*stroke
      ax = forward*Math.sin(aim)-right*Math.cos(aim)
      ay = height + reach*Math.sin(pitch)-drop*Math.cos(pitch)
      az = forward*Math.cos(aim)+right*Math.sin(aim)
      yaw = aim+.14
      tilt = -pitch
    } else if (side < 0 && body.using) {
      ay += .43 + .13*Math.sin(time*.023)
      az += .48
    }
    if (striking && body.tool) heldTool(box,body.tool,ax,ay,az,yaw+(hand ? 0 : .52*(1-stroke)),tilt,stroke,!!hand)
    const reach = Math.hypot(ax-side*.32,ay-shoulder,az-back)
    const flex = Math.sqrt(Math.max(0,.34**2-(reach*.5)**2))
    const ex = (side*.32+ax)*.5 + side*flex*.48
    const ey = (shoulder+ay)*.5 - flex*.64
    const ez = (back+az)*.5 - flex*.6
    limb(box,side*.32,shoulder,back,ex,ey,ez,.168,coat)
    limb(box,ex,ey,ez,ax,ay,az,.139,outfit===2 ? steel : navy)
    box(ax,ay,az,.148,.15,.195,look?.skin ? skin : coat,yaw,tilt)
    box(ax,ay,az,.156,.064,.209,gold,yaw,tilt)
    box(ax-side*.073*Math.cos(yaw),ay+.018,az+side*.073*Math.sin(yaw),.067,.079,.11,look?.skin ? skin : cream,yaw,tilt)
  }
}

// Rotate a box's local Y axis onto the segment between two joints.
function limb (box, x,y,z, a,b,d, width, color) {
  const dx = a-x, dy = b-y, dz = d-z
  const horizontal = Math.hypot(dx,dz)
  box((x+a)/2,(y+b)/2,(z+d)/2,width,Math.hypot(horizontal,dy)+.037,width,color,
    Math.atan2(dx,dz),Math.atan2(horizontal,dy))
}

function head (box,look,y,coat,trim,skin) {
  const hair = look?.hair || 0, hat = look?.hat || 0
  const dye = colors[look?.dye] ?? 0x48291f
  const pair = (x,dy,z,w,h,d,c) => {
    box(-x,y+dy,z,w,h,d,c)
    box(x,y+dy,z,w,h,d,c)
  }
  box(0,y,0,.51,.45,.47,skin ?? navy)
  if (look?.skin) {
    pair(.11,-.008,.241,.079,.093,.022,cream)
    pair(.1,-.01,.258,.051,.091,.018,0x201727)
    box(0,y-.128,.24,.106,.029,.021,0x8e3a38)
  } else {
    box(0,y-.02,.237,.46,.17,.045,0x0c2236)
    pair(.109,-.02,.264,.065,.087,.018,0xacffff)
    if (!hair && hat!==7) pair(.26,-.025,0,.073,.19,.18,trim)
  }
  if (hair) {
    box(0,y+.185,0,.545,.16,.509,dye)
    box(0,y+.026,-.204,.55,.36,.122,dye)
    if (hair===1) pair(.235,.08,0,.072,.13,.434,dye)
    if (hair===2 || hair===5) pair(.25,-.038,.027,.096,.434,.451,dye)
    if (hair===3) {
      pair(.334,-.05,-.08,.177,.46,.21,dye)
      pair(.326,.1,-.08,.198,.075,.24,trim)
    }
    if (hair===4) {
      pair(.256,.045,-.021,.163,.31,.48,dye)
      pair(.143,.171,.207,.26,.16,.14,dye)
    }
    if (hair===5) {
      box(0,y-.265,-.351,.136,.62,.123,dye)
      box(0,y-.498,-.351,.146,.075,.13,trim)
    }
    if (hair===6) box(0,y+.304,0,.142,.21,.52,dye)
    if (hair===7) {
      box(-.111,y+.105,.245,.327,.098,.065,dye)
      box(-.218,y+.048,.246,.103,.1,.067,dye)
    }
    if (hair===8) {
      pair(.194,-.132,.227,.124,.19,.079,dye)
      box(0,y-.217,.227,.4,.105,.095,dye)
    }
  }
  if (hat<=2) box(0,y+.19,0,.56,.17,.52,coat)
  if (hat===0) {
    box(0,y+.108,.115,.59,.055,.46,coat)
    box(0,y+.195,.267,.12,.11,.03,cream)
  } else if (hat===1) {
    box(0,y+.26,0,.59,.105,.55,trim)
    pair(.227,.344,.21,.11,.14,.1,trim)
    box(0,y+.344,.21,.11,.14,.1,trim)
    box(0,y+.271,.28,.095,.095,.03,0xe64763)
  } else if (hat===2 || hat===8) {
    const long = hat===8
    pair(.18,.32,.08,.155,long ? .38 : .2,.16,coat)
    pair(.18,.32,.17,.08,long ? .29 : .11,.03,trim)
  } else if (hat===4) {
    pair(.117,.254,.22,.167,.176,.096,trim)
    box(0,y+.254,.227,.103,.106,.13,coat)
  } else if (hat===5) {
    box(0,y+.178,0,.808,.074,.727,trim)
    box(0,y+.282,0,.49,.181,.49,coat)
    box(0,y+.416,0,.29,.13,.29,coat)
    box(0,y+.51,0,.144,.084,.144,trim)
  } else if (hat===6) {
    box(0,y+.178,0,.61,.19,.592,0x91a7bf)
    pair(.263,-.024,0,.096,.327,.532,0x778ca8)
    box(0,y+.327,0,.109,.154,.411,trim)
  } else if (hat===7) {
    box(0,y+.24,0,.62,.086,.133,trim)
    pair(.301,.116,0,.046,.29,.139,trim)
    pair(.325,-.04,0,.142,.211,.207,coat)
  }
}
