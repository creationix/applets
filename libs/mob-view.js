import { villagers } from './council.js'
import { ranged } from './tactics.js'
import { skyView } from './sky-view.js'
import { comet } from './comet.js'
import { attacks } from './combat.js'
import { nameplates } from './nameplates.js'
import { strikePose } from './held-tool.js'
import { fox } from './fox.js'
import { materialSound } from './mining.js'
import { explorer } from './avatar.js'
import { createProgram, visible } from './gl.js'
import { mobLimit, hostileLimit, enemyHealth } from './mobs.js'

const chips = { wood:0xc78c51, soil:0x916240, metal:0xcedce2, dust:0xffffff, glass:0xbceffe, cloth:0xecc376 }

// One instanced batch for every animal, including feet, faces and hearts.
const vertex = `#version 300 es
uniform mat4 vp;
uniform vec3 tint;
uniform vec3 haze;
in vec3 center;
in vec3 size;
in vec3 paint;
in vec4 heading;
out vec3 rgb;
void main() {
  int face = gl_VertexID / 6;
  int corner = int[6](0,1,2,2,1,3)[gl_VertexID % 6];
  float side = (face & 1) == 0 ? 1. : -1.;
  vec3 v = vec3((float(corner & 1)-.5)*side, float(corner >> 1)-.5, side*.5);
  if (face >= 4) v = v.yzx;
  else if (face >= 2) v = v.zxy;
  v *= abs(size);
  v.yz = mat2(heading.z,heading.w,-heading.w,heading.z) * v.yz;
  v.xz = mat2(heading.x,-heading.y,heading.y,heading.x) * v.xz;
  float light = face >= 4 ? (side * heading.z > 0. ? 1. : .53) : face >= 2 ? .74 : .91;
  vec3 lit = size.y < 0. ? paint*(.82+.18*light) : paint * light * mix(tint,vec3(1.),.45);
  rgb = mix(lit, haze, smoothstep(28.,46.,length(center.xz)));
  gl_Position = vp * vec4(center + v,1.);
}`
const fragment = `#version 300 es
precision mediump float;
in vec3 rgb;
out vec4 color;
void main() { color = vec4(rgb,1.); }`

export function makeMobView (gl, game = { mobs: { animals: [] }, drops: [] }) {
  const { program, attributes, uniforms } = createProgram(gl, vertex, fragment)
  const vao = gl.createVertexArray()
  const buffer = gl.createBuffer()
  const data = new Float32Array(((mobLimit + hostileLimit) * 54 + 32 * 7 + 32 * (64 + 72) + 480) * 13)
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  for (const [name, count, offset] of [['center',3,0], ['size',3,12], ['paint',3,24], ['heading',4,36]]) {
    const loc = attributes[name].location
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, count, gl.FLOAT, false, 52, offset)
    gl.vertexAttribDivisor(loc, 1)
  }
  gl.bindVertexArray(null)

  let n, x, y, z, c, s
  function box (a,b,d,w,h,l,color,yaw = 0,tilt = 0) {
    data[n++] = x + c*a + s*d
    data[n++] = y + b
    data[n++] = z + c*d - s*a
    data[n++] = w
    data[n++] = h
    data[n++] = l
    data[n++] = (color >> 16) / 255
    data[n++] = ((color >> 8) & 255) / 255
    data[n++] = (color & 255) / 255
    const u = Math.cos(yaw), v = Math.sin(yaw)
    data[n++] = c*u - s*v
    data[n++] = s*u + c*v
    data[n++] = Math.cos(tilt)
    data[n++] = Math.sin(tilt)
  }
  function flames (height) {
    for (let i = 0; i < 3; i++) {
      const phase = game.now*.009 + i*2.094
      const a = .4*Math.sin(phase*.5+i), d = .4*Math.cos(phase*.5+i)
      const h = height*(.6+.25*Math.sin(phase))
      box(a,h*.5,d,.22,h,.22,0xff731d)
      box(a,h*.28,d,.23,h*.55,.23,0xffdc52)
    }
  }
  function person (m,wave) {
    const bandit = m.hostile
    const waveHello = !bandit && m.petUntil > game.now
    const attack = m.warning > game.now || m.charge > game.now
    const coat = m.hurt > game.now ? 0xff7280 : m.type==='archer'?0x2c6652:m.type==='shaman'?0x7138aa:bandit?0x433550:(villagers[m.role]?.[2]??0x258a79)
    const accent = bandit ? 0xe34235 : 0xffcd59
    const boots = 0x402b36, skin = 0xdc935e
    y += Math.abs(wave)*.04
    box(0,.88,0,.57,.74,.4,coat)
    box(0,.71,0,.6,.12,.42,boots)
    box(0,.71,.22,.16,.11,.04,0xffbf39)
    box(0,1.49,0,.56,.55,.5,skin)
    box(0,1.53,-.19,.59,.53,.21,bandit ? coat : boots)
    for (const side of [-1,1]) {
      const step = side*wave
      const raised = side === 1 && (attack || waveHello)
      const lift = raised ? .42+.075*Math.sin(game.now*.018) : 0
      const reach = raised ? .32 : -.17*step
      box(side*.14,.34,.14*step,.225,.56,.24,0x34415d)
      box(side*.14,.11,.14*step+.04,.24,.21,.32,boots)
      box(side*.37,.99+lift*.5,reach*.5,.18,.44,.22,coat)
      box(side*.37,.75+lift,reach,.18,.2,.2,skin)
      box(side*.115,1.51,.256,.075,.1,.025,0x261d32)
      if (!bandit) box(side*.18,1.43,.256,.1,.045,.025,0xf17c56)
    }
    if (bandit) {
      box(0,1.72,0,.65,.32,.61,coat)
      box(0,1.35,.05,.59,.19,.51,accent)
      box(-.18,1.11,.24,.13,.33,.06,accent)
      if (m.type==='shaman') {
        box(.41,.99,.39,.09,1.88,.09,0x674022)
        box(.41,1.98,.39,.31,-.33,.31,attack?0xffed85:0xdf76ff)
      } else if (m.type==='archer') {
        box(.37,1,.49,.07,.9,.07,0xcb8741)
        for(const dy of [-1,1]) box(.37,1+dy*.52,.37,.07,.07,.3,0xcb8741)
        box(.37,1,.23,.025,1,.025,0xffefbb)
      } else {
      box(.37,.75+(attack ? .42 : 0),attack ? .44 : .14,.34,.08,.09,0xffbd35)
      box(.37,1.01+(attack ? .42 : 0),attack ? .44 : .14,.135,.46,.07,0xb9deef)
      }
    } else {
      box(0,1.73,0,.93,.09,.85,0xffcf65)
      box(0,1.84,0,.63,.19,.56,0xe6a43b)
      box(0,1.8,0,.65,.07,.58,0xad5035)
      box(0,1.36,.26,.12,.04,.02,boots)
      box(0,1.03,.21,.09,.26,.025,accent)
      box(-.19,1.09,.22,.055,.17,.03,0xffffff)
      box(-.19,1.09,.22,.17,.055,.03,0xffffff)
    }
  }

  function snapper (m,wave) {
    const fin = 0x145077, gold = 0xffab38
    const skin = m.hurt > game.now ? 0xff7280 : m.warning ? gold : 0x18bfc2
    const swing = .18*Math.sin(game.now*.008+m.x) + .1*wave
    y += .04*Math.sin(game.now*.005+m.x)
    box(0,.38,0,.78,.59,.94,skin)
    box(0,.18,.04,.72,.21,.92,0xa6f4df)
    box(0,.74,-.14,.12,.28,.34,fin)
    box(swing,.39,-.59,.28,.33,.38,fin)
    box(swing*1.6,.39,-.81,.12,.62,.18,gold)
    box(0,.34,.48,.62,m.charge > game.now ? .22 : .11,.06,0x102444)
    for (const side of [-1,1]) {
      box(side*.46,.37+swing*.3,-.1,.26,.11,.35,fin)
      box(side*.22,.59,.45,.21,.22,.12,0xffffff)
      box(side*.2,.59,.52,.11,.14,.045,0x142843)
      box(side*.19,.36,.52,.09,.11,.04,0xfffae9)
    }
  }

  function beetle (m,wave,hit) {
    const fast = m.type==='streak'
    const shell = hit ? 0xffadb6 : fast ? 0x358bfc : 0xeb4326
    const dark = 0x292039, gold = 0xffc242
    const pulse = m.fuse ? .5+.5*Math.sin(game.now*.016) : 0
    const y = .53+.035*Math.abs(wave)+.08*pulse
    box(0,y-.12,0,.79,.38,.88,dark)
    box(0,y,.39,.63,.36,.25,dark)
    for (const side of [-1,1]) {
      box(side*.21,y+.1,-.11,.36,.52,.7,shell)
      box(side*.21,y+.12,-.11,.37,.54,.12,gold)
      box(side*.17,y+.02,.53,.16,.12,.04,m.fuse ? 0xff6633 : 0xffeb85)
      box(side*.25,y+.26,.38,.065,.24,.065,dark,0,-.4)
      box(side*.25,y+.38,.43,.1,.1,.1,gold)
      for (let i=-1;i<=1;i++) {
        const lift = Math.max(0,wave*side*(i ? 1 : -1))
        box(side*.43,.18+.1*lift,i*.32,.17,.34,.15,dark,0,.35*wave*side)
      }
    }
    box(0,y,-.48,.35,.28,.09,m.fuse ? 0x5aff91 : gold)
    box(0,y+.41,-.25,.08,.23,.08,dark)
    if (m.fuse) {
      const size = .13+.12*pulse
      box(0,y+.54,-.25,size,size,size,pulse>.5 ? 0xfff3a3 : 0xff5614)
    }
  }

  function danger (m) {
    const a = attacks[m.type], color = 0xff7029
    const h = m.aquatic ? .35 : .055
    if (m.fuse) {
      for (let i=0;i<24;i++) {
        const angle = i*Math.PI/12
        box(Math.sin(angle)*a.reach,h,Math.cos(angle)*a.reach,.82,.07,.11,color,angle)
      }
    } else if (m.type==='hopper' || m.type==='bandit') {
      const leap = m.type==='hopper'
      for (let i=0;i<12;i++) {
        const angle = ((i+.5)/12-.5)*Math.PI*(leap ? 2 : 1)
        box(Math.sin(angle)*a.reach,h,Math.cos(angle)*a.reach+(leap ? m.aim : 0),
          .56,.055,.09,color,angle)
      }
    } else {
      for (const side of [-1,1]) box(side*(ranged(m.type)?.76:a.fuse ? .55 : a.reach),h,m.aim/2,.075,.06,m.aim,color)
    }
  }

  function monster (m, wave, casting) {
    const now = game.now
    const ram = m.type === 'ram'
    const pulse = Math.sin(now * .006 + m.x)
    const warning = m.fuse || m.warning > now
    const strike = m.charge > now
    const hit = m.hurt > now
    const squash = m.dead ? (m.dead-now)/320 : 1
    const scale = squash * (warning ? .7 : !m.grounded ? 1.12 : 1 + .06*pulse)
    const width = .95 + (1-scale)*.25
    const skin = hit ? 0xff8194 : warning ? 0xff642e : ram ? 0x8d52da : 0x69ce39
    const trim = hit ? 0xffbec4 : ram ? 0x472277 : 0x228d59
    const mouth = strike ? .26 : .095
    const front = strike ? .16 : 0
    if (m.grounded) box(0,.008,0,.78,.012,.78,0x4b5039)
    if (m.dead) {
      for (let i = 0; i < 7; i++) {
        const r = (1-squash)*.95, size = .17*squash
        box(Math.sin(i*3)*r,.55+r*(i%3)*.5,Math.cos(i*3)*r,size,size,size,i%2 ? trim : skin)
      }
      return
    }
    if (attacks[m.type]?.fuse) beetle(m,wave,hit)
    else if (m.type === 'bandit' || ranged(m.type)) person(m,wave)
    else if (m.aquatic) snapper(m,wave)
    else beast(m,wave,ram,scale,width,front,skin,trim,mouth,warning)
    if (warning && !casting) danger(m)
    if (m.ward>now && !casting) box(0,3,0,.19,-6,.19,0x86f7ff)
    if (m.shot>now && !casting) box(0,1.08,m.aim/2,.07,-.07,m.aim,0xffec79)
    const angle = Math.atan2(-x,-z)
    c = Math.cos(angle)
    s = Math.sin(angle)
    const top = m.height+.36+.04*pulse
    if (casting) return
    if (m.exposed>now) {
      for (const side of [-1,1]) {
        box(side*.16,top,0,.08,.4,.08,0x65ffaf)
        box(0,top+side*.16,0,.32,.08,.08,0x65ffaf)
      }
      box(0,top,0,.1,.1,.08,0xffffff)
    } else if (warning) {
      box(0,top,0,.11,.31,.11,0xff4020)
      box(0,top-.26,0,.11,.11,.11,0xffe96a)
    } else if (m.hp < enemyHealth[m.type]) {
      const remaining = m.hp / enemyHealth[m.type]
      box(0,top,0,.84,.1,.04,0x431d31)
      box(.4*(remaining-1),top,0,.8*remaining,.075,.06,0xff475d)
    }
  }
  function beast (m,wave,ram,scale,width,front,skin,trim,mouth,warning) {
    y += ram ? .18 + .045*Math.abs(wave) : .03
    box(0,.46*scale,front,width,.84*scale,.88,skin)
    box(0,.19*scale,front+.01,width+.025,.25*scale,.89,trim)
    box(0,.31*scale,front+.46,.42,mouth,.045,0x341634)
    for (const side of [-1,1]) {
      const a = side*.225
      box(a,.59*scale,front+.46,.235,.21,.06,0x231633)
      box(a,.58*scale,front+.5,.115,.12,.03,warning ? 0xfffcf1 : 0xffd73d)
      box(side*.14,.68*scale,front+.5,.18,.07,.045,trim)
      box(side*.14,.33*scale+mouth*.35,front+.49,.08,.11,.06,0xfff4c3)
      if (ram) {
        box(side*.48,.79*scale,front,.21,.23,.24,0xffb85b)
        box(side*.555,.96*scale,front,.135,.22,.155,0xffefad)
        box(side*.3,-.05,.22+wave*.15*side,.23,.24,.27,trim)
        box(side*.3,-.05,-.22-wave*.15*side,.23,.24,.27,trim)
      } else {
        box(side*.32,.08,0,.38,.15,.69,trim)
        box(side*.39,.49*scale,front+.451,.067,.06,.02,0xd3ef58)
      }
    }
    if (!ram) {
      box(.06,.96*scale,0,.09,.24,.09,trim)
      box(-.08,1.07*scale,0,.28,.1,.14,0xc0ff60)
    }
  }
  let names
  const heads=new Map()
  const strides = new Map()
  function draw (vp, { eyePos, avatar, casting }, sky) {
    n = 0
    const now = performance.now()
    function player (id, body, first) {
      if (!body) return
      if (id === 'self' && game.look) body.look = game.look
      if (game.quest?.chapter()===5) body.look={...body.look,hat:1,trim:2}
      if (id==='self' && game.gear) {
        const strike = strikePose(game,body.eye,body.yaw)
        if (strike) Object.assign(body,strike)
      } else if (body.strike) {
        Object.assign(body,body.strike)
        body.phase = (body.phase+Math.min(110,now-body.at)/350)%1
      }
      const heat = id==='self' ? Math.max(game.comet || 0,game.wake || 0) : body.comet
      const hidden = body.armOnly && body.phase==null
      if (hidden && !heat) return
      const { feet, yaw } = body
      x = feet[0]-eyePos[0]
      y = feet[1]-eyePos[1]
      z = feet[2]-eyePos[2]
      if (Math.hypot(x,z) > 48 || (!casting && !first && !body.armOnly && Math.hypot(x,z) < .44 && Math.abs(body.eye[1]-eyePos[1]) < .55)) return
      c = Math.cos(yaw)
      s = Math.sin(yaw)
      let stride = strides.get(id)
      if (!stride) {
        stride = { x: feet[0], y: feet[1], z: feet[2], tail:[0,1,0], time: now, phase: 0, amount: 0 }
        strides.set(id,stride)
      }
      const dt = now-stride.time
      if (dt > 0) {
        const distance = Math.min(.5, Math.hypot(feet[0]-stride.x, feet[2]-stride.z))
        stride.phase += distance * 4.2
        stride.amount += (Math.min(1,distance*420/dt)-stride.amount)*Math.min(1,dt*.014)
        // A wake trails the way the body came from. A guest's pose arrives
        // in steps, so only a frame that moved turns it.
        const back = [stride.x-feet[0],stride.y-feet[1],stride.z-feet[2]]
        const moved = Math.hypot(...back)
        if (moved>.01) {
          const blend = Math.min(1,dt/90), tail = stride.tail
          for (let i=0;i<3;i++) tail[i] += (back[i]/moved-tail[i])*blend
          const size = Math.hypot(...tail)
          if (size>.001) for (let i=0;i<3;i++) tail[i] /= size
          else tail.splice(0,3,back[0]/moved,back[1]/moved,back[2]/moved)
        }
        stride.y = feet[1]
        stride.x = feet[0]
        stride.z = feet[2]
        stride.time = now
      }
      if (!hidden) {
        if (body.burning && !first) flames(body.eye[1]-feet[1])
        explorer(box, body, now, first, body.stride ?? stride)
      }
      if (heat && !casting) {
        c = 1
        s = 0
        comet(box,heat,game.now,x,y,z,stride.tail,first || body.armOnly)
      }
    }
    player('self', avatar, avatar?.xr)
    // Small chips kick out from the struck face, then fall under gravity.
    const job = game.mining
    if (job && !casting && !job.source) {
      const t = ((game.now-job.start)%350)/Math.min(350,job.duration)-.32
      if (t>=0) {
        const color = chips[materialSound(job.kind)] ?? 0xacabb1
        const {p,near} = job
        x = p[0]+.5-eyePos[0]+(near[0]-p[0])*(.54+.48*t)
        y = p[1]+.5-eyePos[1]+(near[1]-p[1])*(.54+.48*t)
        z = p[2]+.5-eyePos[2]+(near[2]-p[2])*(.54+.48*t)
        c = 1
        s = 0
        for (let i=0;i<6;i++) {
          const a = i*2.4
          const size = (.68-t)*(.07+i*.012)
          box(Math.sin(a)*t*.54,t*(.54+i*.12-2.1*t),Math.cos(a)*t*.54,
            size,size*.7,size,color,a+t*7,a+t*13)
        }
      }
    }
    if (game.coop) {
      for (const key of strides.keys()) if (key !== 'self' && !game.coop.players.has(key)) strides.delete(key)
      for (const [id, remote] of game.coop.players) {
        const t = Math.min(1,(now-remote.at)/100)
        const mix = (p,q) => p.map((v,i) => v + (q[i]-v)*t)
        const feet = mix(remote.from,remote.feet)
        const hands = remote.hands?.map((hand,i) => hand && remote.oldHands?.[i] ? mix(remote.oldHands[i],hand) : hand)
        const turn = remote.yaw-remote.oldYaw
        const yaw = remote.oldYaw + t*Math.atan2(Math.sin(turn),Math.cos(turn))
        const eye = mix(remote.oldEye,remote.eye)
        if (!casting) remote.head = [feet[0]-eyePos[0],eye[1]+.64-eyePos[1],feet[2]-eyePos[2]]
        player(id, { ...remote, feet, hands, yaw, eye }, false)
      }
    }
    const talking=game.town?.chat.current?.actor
    if (!casting) heads.clear()
    for (const body of game.mobs.animals) {
      const speaking=talking && body.home===talking.home
      const m=speaking?talking:body
      const mix=!speaking && m.from ? Math.max(0,1-(now-m.arrival)/100) : 0
      x = m.p[0] - eyePos[0] + (mix?(m.from[0]-m.p[0])*mix:0)
      y = m.p[1] - eyePos[1] + (mix?(m.from[1]-m.p[1])*mix:0)
      z = m.p[2] - eyePos[2] + (mix?(m.from[2]-m.p[2])*mix:0)
      const npc=villagers[m.role]
      if (!casting && !talking && npc && !m.dead && x*x+y*y+z*z<225) {
        heads.set('@'+m.home,{head:[x,y+2.35,z],look:{name:(m.name ? m.name+' · ' : '')+npc[1]}})
      }
      // Count either eye in XR, never the sun's shadow camera. Beyond
      // 46 blocks the mob shader has already blended completely into haze.
      if (m.departing && !casting && x*x+z*z<48*48 && visible(vp,x-1,y,z-1,2)) m.lastSeen = game.now
      const angle=speaking?Math.atan2(-x,-z):m.warning && Number.isFinite(m.goal)?m.goal:m.yaw
      c = Math.cos(angle)
      s = Math.sin(angle)
      if (!m.dead && m.burning > game.now) flames(m.height)
      const wave = Math.sin(m.stride) * Math.min(1, m.speed * 1.5)
      if (m.hostile) {
        monster(m, wave, casting)
        continue
      }
      const blink = (game.now + m.x*414) % 3700 < 130
      const flap = m.grounded ? .035 * wave : .15 * Math.sin(game.now * .028)
      const bob = Math.abs(wave) * .045 + .015 * Math.sin(game.now * .003 + m.x)
      const sheep = m.type === 'sheep', bird = m.type === 'chicken'
      const wool = 0xfff6dc, pink = 0xff9ba0, dark = 0x302131
      const face = bird ? .68 : sheep ? .94 : .72
      const front = bird ? .35 : sheep ? .71 : .66
      const fur = sheep ? 0x714b43 : pink
      if (m.grounded) box(0,.009,0,m.r*1.55,.01,m.r*1.6,0x596044)
      y += bob
      if (m.type === 'villager') person(m,wave)
      else if (m.type==='fox') fox(box,m,wave,blink,game.now)
      else if (bird) {
        box(0,.4,0,.48,.42,.55,wool)
        box(0,face,.16,.4,.4,.38,0xfffcf1)
        box(0,.89,.15,.12,.16,.24,0xe33230)
        box(0,.65,.43,.2,.105,.17,0xffad1f)
        box(0,.535,.37,.11,.13,.095,0xd92730)
        box(0,.55,-.27,.29,.24,.21,0xf0d2a6)
      } else {
        box(0,sheep ? .74 : .56,0,.82,sheep ? .83 : .57,1.04,sheep ? wool : pink)
        box(0,face,front-.26,.65,.58,.52,fur)
        box(0,face-.1,front+.065,.35,.2,.15,sheep ? 0xb78b7e : 0xff737f)
        if (sheep) {
          box(0,1.23,.43,.75,.22,.64,wool)
          box(0,1.17,-.1,.58,.1,.54,0xfffbed)
        }
        box(.09*Math.sin(game.now*.01+m.x),sheep ? .79 : .62,-.55,.15,.15,.16,sheep ? wool : 0xe97887)
      }
      if (m.type !== 'villager' && m.type !== 'fox') for (const side of [-1,1]) {
        const a = side * (bird ? .125 : .2)
        box(a,face+.055,front,.092,blink ? .026 : .12,.032,dark)
        if (!blink) box(a-.018,face+.083,front+.019,.032,.035,.012,0xffffff)
        if (bird) {
          box(side*(m.grounded ? .255 : .35),.42+flap,.01,m.grounded ? .115 : .31,.23,.43,0xffdfaa)
          box(side*.105,.14,side*wave*.11,.065,.26,.07,0xf79114)
          box(side*.105,.036,side*wave*.11+.035,.115,.07,.17,0xffae22)
          continue
        }
        box(side*.08,face-.095,front+.145,.052,.067,.02,0x91434b)
        box(side*.335,face+.24,.36,.17,sheep ? .15 : .26,.16,sheep ? fur : 0xe87080)
        if (sheep) box(side*.39,.86,-.12,.14,.53,.52,0xeee1bd)
        for (const end of [-1,1]) {
          const swing = wave * end * side
          const lift = Math.max(0, swing)*.11 - bob
          box(side*.25,.205+lift,end*.33+swing*.12,.195,.39,.2,fur)
          box(side*.25,.055+lift,end*.33+swing*.12,.2,.11,.21,sheep ? dark : 0xb85564)
        }
      }
      if (m.heartUntil > game.now) {
        const h = m.height + .28 + (1 - (m.heartUntil - game.now)/1300)*.55
        const angle = Math.atan2(-x, -z)
        c = Math.cos(angle)
        s = Math.sin(angle)
        box(0,h,0,.39,.14,.08,0xff305b)
        box(0,h-.105,0,.21,.075,.08,0xff305b)
        box(0,h-.18,0,.09,.075,.08,0xff305b)
        for (const side of [-1,1]) box(side*.1,h+.11,0,.13,.08,.08,0xff6581)
      }
    }
    const trail = game.mobs.stats?.trail
    if (trail && !casting) {
      const {path,chest} = trail
      const tick = game.now*.003
      c = Math.cos(tick)
      s = Math.sin(tick)
      for (let i=0;i<path.length-1;i++) {
        const p = path[i], q = path[i+1]
        const t = tick%1
        x = p[0]+.5+(q[0]-p[0])*t-eyePos[0]
        z = p[2]+.5+(q[2]-p[2])*t-eyePos[2]
        const lift = Math.max(0,1-(i+t)/5)
        y = Math.max(p[1],q[1])+.39+lift*1.32+.1*Math.sin(tick+i)-eyePos[1]
        const size = .14+.05*Math.sin(i*1.5-tick*2)
        box(0,0,0,size,size,size,i%3 ? 0xffc422 : 0xfffa8c,0,tick)
        if (i%3===0) box(0,0,0,.055,size*1.9,.055,0xfffbd5,0,tick)
      }
      x = chest[0]+.5-eyePos[0]
      z = chest[2]+.5-eyePos[2]
      y = path[path.length-1][1]+.12+.06*Math.sin(tick*2)-eyePos[1]
      c = s = Math.SQRT1_2
      box(0,0,0,1,.08,.16,0xffc422)
      box(0,0,0,.16,.08,1,0xffc422)
    }
    if (!casting) for (const { item, p } of game.drops) {
      if (item !== 'gem' && item !== 'cache') continue
      x = p[0]+.5-eyePos[0]
      y = p[1]+.7-eyePos[1]+.075*Math.sin(game.now*.005)
      z = p[2]+.5-eyePos[2]
      c = Math.cos(game.now*.003)
      s = Math.sin(game.now*.003)
      if (item === 'cache') {
        y += .26
        box(0,0,0,.68,.42,.5,0x9f4214)
        box(0,.18,0,.71,.15,.54,0xffbc21)
        for (const side of [-1,1]) box(side*.22,0,0,.075,.51,.55,0xffdc68)
        box(0,.04,.27,.13,.18,.05,0xffffa8)
        const shine = .17 + .09*Math.sin(game.now*.009)
        box(0,.54,0,.062,shine*1.6,.062,0xfff99c)
        box(0,.54,0,shine,.062,.062,0xffffff)
        continue
      }
      box(0,0,0,.36,.17,.36,0x00e2db)
      box(0,.135,0,.24,.1,.24,0xaffff6)
      box(0,-.13,0,.24,.095,.24,0x119fcd)
      box(0,-.22,0,.11,.09,.11,0x2369a9)
      box(.08,.02,.19,.07,.08,.018,0xffffff)
    }
    if (!casting && game.quest) {
      const anchor=(p,yaw=0,reach=48)=>{
        x=p[0]+.5-eyePos[0]
        y=p[1]-eyePos[1]
        z=p[2]+.5-eyePos[2]
        c=Math.cos(yaw)
        s=Math.sin(yaw)
        return x*x+y*y+z*z<reach*reach
      }
      // The town's skyline changes as projects open. These markers leave
      // player-built blocks and collision untouched.
      if (game.town) for (const t of game.town.towns) {
        if (!anchor([t.x,t.y,t.z])) continue
        const time=game.now*.001
        if (t.path.length) {
          box(0,3.66,0,.43,-.55,.43,0xffc343,time)
          box(0,3.42,0,.67,-.12,.67,0xffac36,time)
          if (t.path.length===5) box(0,3.28,0,.14,-.2,.14,0xffefbf)
        }
        for (let i=0;i<t.level;i++) {
          const a=time*.35+1.57*i
          box(1.65*Math.cos(a),3.6+.2*Math.cos(time+a),1.65*Math.sin(a),.29,-.38,.29,
            [0xffb733,0x81e8ff,0xff78b1,0x94ff94][i],a,.78)
        }
        if (t.level===4) box(0,10,0,.12,-12,.12,0x86fff6)
        if (t.festival) for (let i=0;i<14;i++) {
          const a=i*2.4
          box(Math.sin(a)*6,4+(i+time)%6,Math.cos(a)*6,.36,-.5,.36,i%2?0xff7843:0xffdc4d,a)
        }
      }
      skyView(game.quest,game.now,anchor,box,wave=>{
        if (talking===game.mobs.merchant) {
          const angle=Math.atan2(-x,-z)
          c=Math.cos(angle)
          s=Math.sin(angle)
        } else if (!talking && x*x+y*y+z*z<225) {
          heads.set('@market',{head:[x,y+2.9,z],look:{name:game.town.name(game.town.towns[0],0)+' · Smith'}})
        }
        person({type:'villager',role:0,petUntil:Infinity},wave)
      })
    }
    if (!casting) {
      if (game.coop) for (const [id,p] of game.coop.players) heads.set(id,p)
      if (!names && heads.size) names = nameplates(gl)
      names?.draw(vp,heads)
    }
    if (!n) return
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
    gl.uniform3fv(uniforms.tint.location, sky.tint)
    gl.uniform3fv(uniforms.haze.location, sky.fog)
    gl.uniformMatrix4fv(uniforms.vp.location, false, vp)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n / 13)
    gl.bindVertexArray(null)
  }
  function dispose () {
    names?.dispose()
    gl.deleteBuffer(buffer)
    gl.deleteVertexArray(vao)
    gl.deleteProgram(program)
  }
  return { draw, dispose }
}
