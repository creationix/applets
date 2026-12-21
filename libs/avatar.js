import { heldTool } from './held-tool.js'
import { colors } from './profile.js'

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
  if (body.armOnly) {
    arm(-1,0)
    return
  }
  // Quilted jacket, belt, scarf and a small camping pack.
  box(0,chest,back,.51,shoulder-hip+.10,.33,coat)
  box(0,hip,back,.53,.095,.35,navy)
  box(0,hip,back+.18,.135,.086,.025,gold)
  if (!first) box(0,shoulder+.036,back,.52,.1,.38,gold)
  if (!first) box(.14,shoulder-.09,back+.185,.102,.25,.04,gold)
  if (!first) {
    if (look?.pack===1) {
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
    box(0,height+bob,0,.51,.45,.47,navy)
    box(0,height+bob+.163,0,.56,.19,.52,coat)
    if (look?.hat===1) {
      box(0,height+bob+.24,0,.59,.105,.55,gold)
      for (const side of [-1,0,1]) box(side*.227,height+bob+.33,.21,.11,.14,.1,gold)
      box(0,height+bob+.255,.28,.095,.095,.03,0xe64763)
    } else if (look?.hat===2) {
      for (const side of [-1,1]) {
        box(side*.2,height+bob+.31,.08,.155,.2,.16,coat)
        box(side*.2,height+bob+.31,.17,.08,.11,.03,gold)
      }
    } else {
      box(0,height+bob+.098,.115,.59,.055,.46,coat)
      box(0,height+bob+.195,.267,.12,.11,.03,cream)
    }
    box(0,height+bob-.02,.237,.46,.17,.045,0x0c2236)
    for (const side of [-1,1]) {
      box(side*.26,height+bob-.025,0,.073,.19,.18,gold)
      box(side*.109,height+bob-.02,.264,.065,.087,.018,0xacffff)
    }
  }
  for (const side of [-1,1]) {
    const step = side*swing
    const ankle = .1 + .12*Math.max(0,step)
    const z = (first ? .06 : 0) + .225*step
    const x = side*.135
    const knee = (hip+ankle)*.5
    const bend = (first ? .03 : 0) + .12*step + .105*Math.abs(step) + Math.max(0,1-h)*.3
    limb(box,x,hip,back,x,knee,bend,.212,0x364f70)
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
    limb(box,ex,ey,ez,ax,ay,az,.139,navy)
    box(ax,ay,az,.148,.15,.195,coat,yaw,tilt)
    box(ax,ay,az,.156,.064,.209,gold,yaw,tilt)
    box(ax-side*.073*Math.cos(yaw),ay+.018,az+side*.073*Math.sin(yaw),.067,.079,.11,cream,yaw,tilt)
  }
}

// Rotate a box's local Y axis onto the segment between two joints.
function limb (box, x,y,z, a,b,d, width, color) {
  const dx = a-x, dy = b-y, dz = d-z
  const horizontal = Math.hypot(dx,dz)
  box((x+a)/2,(y+b)/2,(z+d)/2,width,Math.hypot(horizontal,dy)+.037,width,color,
    Math.atan2(dx,dz),Math.atan2(horizontal,dy))
}
