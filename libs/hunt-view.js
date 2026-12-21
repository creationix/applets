import { recipes, choices } from './gear.js'
import { maxHearts } from './mobs.js'
import { createProgram } from './gl.js'
import { goal, lives } from './hunt.js'

const vertex = `#version 300 es
in vec4 item;
uniform mat4 vp;
uniform vec3 eye;
in float wave;
uniform vec4 panel;
uniform mat4 panelProjection;
out vec2 uv;
out float alpha;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(corner.x, 1.0 - corner.y);
  alpha = 1.0;
  if (panel.z > 0.0) {
    gl_Position = panelProjection * vec4(panel.xy + (corner - 0.5) * panel.zw, 0.0, 1.0);
    return;
  }
  vec3 pos = item.xyz - eye;
  bool danger = item.w > 0.5;
  pos.y += danger ? 0.54 + 0.22 * wave * wave : 1.08 + wave * 0.27;
  vec3 right = normalize(vec3(-pos.z, 0.0, pos.x) + vec3(0.0001,0,0));
  vec3 up = normalize(cross(right, pos));
  float size = danger ? 1.65 : 2.25 + 0.08 * wave;
  alpha = 1.0 - smoothstep(24.0,32.0,length(pos));
  float tilt = wave * (danger ? 0.16 : 0.23);
  vec2 local = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * (corner - 0.5);
  pos += (right * local.x + up * local.y) * size;
  gl_Position = vp * vec4(pos, 1.0);
  uv.x = (uv.x + item.w) * 0.5;
}`
const fragment = `#version 300 es
precision mediump float;
uniform sampler2D art;
in vec2 uv;
in float alpha;
out vec4 color;
void main() {
  color = texture(art, uv);
  color.a *= alpha;
}`

const screen = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
function canvas (w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}

function sprites () {
  const ctx = canvas(512, 256)
  for (const danger of [false, true]) {
    ctx.save()
    ctx.translate(danger ? 384 : 128, 128)
    const glow = ctx.createRadialGradient(0, 0, 25, 0, 0, 127)
    glow.addColorStop(0, danger ? '#ff2424ef' : '#fff952ff')
    glow.addColorStop(1, danger ? '#ff242400' : '#ffdc3300')
    ctx.fillStyle = glow
    ctx.fillRect(-128, -128, 256, 256)
    const points = danger ? 22 : 10
    ctx.beginPath()
    for (let i = 0; i < points; i++) {
      const a = i * 2 * Math.PI / points
      const r = danger ? (i % 2 ? 57 : 91) : (i % 2 ? 34 : 69)
      ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
    }
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 12
    ctx.strokeStyle = danger ? '#520f27' : '#ab5706'
    ctx.stroke()
    const fill = ctx.createLinearGradient(0, -60, 0, 60)
    fill.addColorStop(0, danger ? '#ff7960' : '#fffeb2')
    fill.addColorStop(0.55, danger ? '#fc263c' : '#ffd822')
    fill.addColorStop(1, danger ? '#a30640' : '#ff9700')
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = danger ? '#ff6b62' : '#fffeb3'
    ctx.stroke()
    for (const sign of [-1, 1]) {
      ctx.save()
      ctx.scale(sign, 1)
      if (danger) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(8, -14, 31, 27)
        ctx.fillStyle = '#370c26'
        ctx.fillRect(12, -10, 12, 19)
        ctx.rotate(-0.39)
        ctx.fillRect(6, -16, 41, 11)
      } else {
        ctx.fillStyle = '#713416'
        ctx.fillRect(10, -11, 8, 17)
        ctx.fillStyle = 'white'
        ctx.fillRect(72, -43 * sign - 3, 24, 6)
        ctx.fillRect(81, -43 * sign - 15, 6, 30)
      }
      ctx.restore()
    }
    ctx.restore()
  }
  return ctx.canvas
}

function paint (ctx, game, art, xr) {
  ctx.clearRect(0, 0, 640, 210)
  const play = game.phase === 'play'
  const won = game.phase === 'won'
  ctx.fillStyle = '#10182bea'
  ctx.beginPath()
  // Rounded outline using arcs for older browsers.
  const w = play ? 424 : 612
  const x = (640 - w) / 2
  const h = play ? 142 : 198
  ctx.moveTo(320, 6)
  for (const [a, b, c, d] of [[x+w,6,x+w,h],[x+w,h,x,h],[x,h,x,6],[x,6,x+w,6]]) {
    ctx.arcTo(a, b, c, d, 26)
  }
  ctx.closePath()
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = won ? '#ffdc50' : '#ffffff59'
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (play) {
    ctx.drawImage(art, 0, 0, 256, 256, 109, -9, 110, 110)
    ctx.fillStyle = '#ffde58'
    ctx.font = 'bold 44px system-ui'
    ctx.fillText(game.score + ' / ' + goal, 253, 47)
    paintHearts(ctx,game.hearts,lives,365,50,55)
    ctx.font = 'bold 26px system-ui'
    ctx.fillStyle = '#fff'
    ctx.fillText(game.message || 'Find stars. Dodge spikes!', 320, 106)
  } else {
    ctx.font = 'bold 59px system-ui'
    ctx.fillStyle = won ? '#ffdf55' : '#ff8794'
    ctx.fillText(won ? 'You won!' : 'Out of hearts!', 320, 68)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 28px system-ui'
    ctx.fillText(won ? (xr ? 'Press A to play again' : 'Play again · Tap, Space or A') : 'Back to the cottage…', 320, 144)
  }
}

export function makeHuntView (gl, game) {
  const { program, uniforms, attributes } = createProgram(gl, vertex, fragment)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  const data = new Float32Array(256 * 5)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  const loc = attributes.item.location
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 20, 0)
  const wave = attributes.wave.location
  gl.enableVertexAttribArray(wave)
  gl.vertexAttribPointer(wave, 1, gl.FLOAT, false, 20, 16)
  gl.vertexAttribDivisor(wave, 1)
  gl.vertexAttribDivisor(loc, 1)
  gl.bindVertexArray(null)
  const atlas = sprites()
  const score = canvas(640, 210)
  const icons = gl.createTexture()
  const panel = gl.createTexture()
  function upload (texture, image) {
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  }
  upload(icons, atlas)
  let last, count = 0
  function update () {
    count = 0
    for (const item of game.visible) {
      const i = count++ * 5
      data[i] = item.x
      data[i + 1] = item.y
      data[i + 2] = item.z
      data[i + 3] = +item.danger
      data[i + 4] = item.wave
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    if (count) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 5)
  }

  function draw (vp, { eyePos, projection, hud }) {
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.uniformMatrix4fv(uniforms.vp.location, false, vp)
    gl.uniform3fv(uniforms.eye.location, eyePos)
    gl.uniform4f(uniforms.panel.location, 0, 0, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, icons)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)

    const key = game.phase + game.score + game.hearts + game.message
    if (last !== key) {
      paint(score, game, atlas, projection)
      upload(panel, score.canvas)
      last = key
    }
    gl.disable(gl.DEPTH_TEST)
    gl.bindTexture(gl.TEXTURE_2D, panel)
    const play = game.phase === 'play'
    gl.uniformMatrix4fv(uniforms.panelProjection.location,false,hud || screen)
    if (hud) {
      gl.uniform4f(uniforms.panel.location, 0, play ? .32 : 0, .74, .74 * 210 / 640)
    } else {
      const width = Math.min(play ? (document.body.classList.contains('tv') ? 238 : 372) : 460, gl.drawingBufferWidth * (play ? 1.15 : 0.96), gl.drawingBufferHeight * 1.25)
      const height = width * 210 / 640
      gl.uniform4f(uniforms.panel.location, 0, play ? 1 - (height + 20) / gl.drawingBufferHeight : 0,
        width * 2 / gl.drawingBufferWidth, height * 2 / gl.drawingBufferHeight)
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }
  function dispose () {
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(buffer)
    gl.deleteTexture(panel)
    gl.deleteTexture(icons)
    gl.deleteProgram(program)
  }
  return { draw, update, dispose }
}

// Eight equal columns per heart. The smallest Creative hit costs 1/8.
// Font glyphs have variable side bearings and can even be full-color emoji.
export function paintHearts (ctx,value,total,x,y,spacing) {
  for (let i=0;i<total;i++,x+=spacing) {
    const filled = Math.min(8, Math.max(0, Math.round((value-i)*8)))
    for (let column=0;column<8;column++) {
      const edge = Math.min(column,7-column)
      const top = edge===0 || edge===3 ? 1 : 0
      const left = x-20+column*5, upper = y-17+top*5, h = (4+edge-top)*5
      ctx.fillStyle = column<filled ? '#ff6079' : '#06101d'
      ctx.fillRect(left,upper,5,h)
      if (column>=filled) {
        ctx.fillStyle = '#95a8be'
        ctx.fillRect(left,upper,5,2)
        ctx.fillRect(left,upper+h-2,5,2)
      }
    }
  }
}

// The playground uses the same screen-space panel in Fly and stereo XR.
// Only upload new pixels when the health, gem count or feedback changes.
function paintGear (ctx, gear) {
  const { wood, stone, gems } = gear.stats
  ctx.fillStyle = '#142332'
  ctx.fillRect(0, 0, 720, 520)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#91fff1'
  ctx.font = 'bold 30px system-ui'
  ctx.fillText('Wood ' + wood + '     Stone ' + stone + '     Gems ' + gems, 28, 46)
  const first = Math.max(0,gear.cursor-5)
  choices.forEach((r, i) => {
    if (i<first || i>=first+6) return
    const y = 60 + (i-first)*69
    ctx.fillStyle = i === gear.cursor ? '#785327' : '#263c4d'
    ctx.fillRect(20, y, 680, 65)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 26px system-ui'
    ctx.fillText(r.name, 34, y + 23)
    ctx.fillStyle = '#ffdd95'
    const cost = Object.entries(r.cost).map(([k,n]) => n + ' ' + k).join(' + ')
    ctx.fillText(gear.status(r)==='Craft' || gear.status(r)==='Need more' ? cost : gear.status(r), 398, y + 23)
    ctx.font = '23px system-ui'
    ctx.fillText(r.effect, 34, y + 52)
  })
  ctx.fillStyle = '#fff'
  ctx.fillText('Left trigger/grip choose  ·  Right trigger selects  ·  Y closes', 28, 490)
}

// Top edges in the headset texture. Leave unused rows transparent.
const xrRows = { air:120, reward:166, gems:272, notice:330, height:378 }
export function makeCombatView (gl, game) {
  const { program, uniforms } = createProgram(gl, vertex, fragment)
  const panel = gl.createTexture()
  const vao = gl.createVertexArray()
  const ctx = canvas(420, 74)
  const hudScale = document.body.classList.contains('tv') ? .68 : 1
  const stats = game.mobs.stats
  const gear = game.gear
  let menu
  gl.bindTexture(gl.TEXTURE_2D, panel)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let last
  function draw (vp, { hud }) {
    const dead = !!stats.respawn
    const hurt = stats.hit > game.now
    const healed = stats.pickup > game.now
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindTexture(gl.TEXTURE_2D, panel)
    const reward = !dead && gear.rewardUntil > game.now && gear.reward
    const gems = !dead && gear.gemUntil > game.now
    const digging = game.mining?.tool
    const notice = digging ? (game.mining.harvest ? 'Mining · '+digging : 'Pickaxe needed for drops') : gear.until > game.now && !dead && !hurt && !reward ? gear.message : ''
    const air = stats.airUntil != null && !dead ? Math.ceil(stats.air*10) : -1
    const fixed = !!hud && !dead && !gear.open
    const key = [fixed, gear.version, reward?.id, gems, gear.healed, gear.equipped.size, air, dead, hurt, healed, stats.hearts, stats.gems, notice, gear.open, gear.cursor, stats.wood, stats.stone, gear.selected].join()
    if (key !== last) {
      last = key
      const badges = !dead && gear.equipped.size > 0 && !reward
      const height = fixed ? xrRows.height : 74 + (gear.selected ? 46 : 0) + (air >= 0 ? 46 : 0) +
        (reward ? 106 : badges ? 44 : 0) + (gems ? 58 : 0) + (notice ? 48 : 0)
      if (ctx.canvas.height !== height) ctx.canvas.height = height
      else ctx.clearRect(0,0,420,height)
      ctx.fillStyle = hurt ? '#ad2238' : healed ? '#13685f' : '#142332'
      ctx.fillRect(0,0,420,74)
      ctx.lineWidth = 3
      ctx.strokeStyle = '#ffffff66'
      ctx.strokeRect(1,1,418,72)
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      if (dead) {
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 31px system-ui'
        ctx.fillText('Back to the cottage…',210,36)
      } else {
        ctx.font = 'bold 50px sans-serif'
        paintHearts(ctx,stats.hearts,maxHearts,35,38,48)
        ctx.fillStyle = '#6cfff6'
        ctx.fillText('◆',284,35)
        ctx.font = 'bold 40px system-ui'
        ctx.fillStyle = '#ffffff'
        ctx.fillText(String(stats.gems),357,36,96)
      }
      if (gear.selected) {
        ctx.fillStyle = '#142332'
        ctx.fillRect(0,74,420,46)
        ctx.fillStyle = '#ffdd95'
        ctx.font = 'bold 32px system-ui'
        const count = gear.survival && gear.selected!=='Fire' ? gear.held ? ' · '+gear.durability[gear.held]+' left' : ' ×'+gear.count(gear.selected) : ''
        ctx.fillText('‹   '+gear.selected+count+'   ›',210,96,405)
      }
      let row = fixed ? xrRows.reward : gear.selected ? 120 : 74
      if (reward) {
        ctx.fillStyle = '#ffe17c'
        ctx.fillRect(0,row,420,106)
        ctx.fillStyle = '#362038'
        ctx.font = 'bold 36px system-ui'
        ctx.fillText(reward.icon+' '+reward.name+(reward.uses ? ' in pack!' : ' equipped!'),210,row+30,396)
        ctx.font = 'bold 29px system-ui'
        ctx.fillText(reward.effect,210,row+76,398)
        row += 106
      } else if (badges) {
        ctx.fillStyle = '#203446'
        ctx.fillRect(0,row,420,44)
        ctx.fillStyle = '#ffe17c'
        ctx.font = 'bold 29px system-ui'
        ctx.fillText('Equipped   '+recipes.filter(r => gear.equipped.has(r.id)).map(r=>r.icon).join('  '),210,row+21,405)
        row += 44
      }
      if (gems) {
        if (fixed) row = xrRows.gems
        ctx.fillStyle = '#12394a'
        ctx.fillRect(0,row,420,58)
        ctx.font = 'bold 38px system-ui'
        ctx.fillStyle = '#79fff4'
        ctx.fillText('+'+gear.gained+' ◆',gear.healed ? 105 : 210,row+29)
        if (gear.healed) {
          ctx.fillStyle = '#ff8295'
          ctx.fillText('+'+gear.healed+' ♥',315,row+29)
        }
        row += 58
      }
      if (notice) {
        if (fixed) row = xrRows.notice
        ctx.fillStyle = '#153245'
        ctx.fillRect(0,row,420,48)
        ctx.fillStyle = '#91fff1'
        ctx.font = 'bold 30px system-ui'
        ctx.fillText(notice,210,row+24,398)
      }
      if (air >= 0) {
        const y = fixed ? xrRows.air + 23 : height - 23
        ctx.fillStyle = air <= 3 ? '#852936' : '#123952'
        ctx.fillRect(0,y-23,420,46)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 28px system-ui'
        ctx.fillText('AIR', 49, y)
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i < air ? '#94eeff' : '#071c30'
          ctx.beginPath()
          ctx.arc(104+i*32, y, 12, 0, Math.PI*2)
          ctx.fill()
        }
      }
      if (gear.open) {
        menu ??= canvas(720, 520)
        paintGear(menu, gear)
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gear.open ? menu.canvas : ctx.canvas)
    }
    gl.uniformMatrix4fv(uniforms.panelProjection.location,false,hud || screen)
    if (hud && gear.open) {
      gl.uniform4f(uniforms.panel.location, 0, 0, .92, .92*520/720)
    } else if (hud) {
      const width = .4, height = width*ctx.canvas.height/420
      gl.uniform4f(uniforms.panel.location, 0, dead ? 0 : .46-height/2, width, height)
      if (fixed) {
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      }
    } else {
      const age = game.now - Math.max(gear.rewardUntil-4200,gear.gemUntil-2500)
      const pop = age >= 0 && age < 320 ? .12*Math.sin(Math.PI*age/320) : 0
      const w = Math.min((reward || gems ? 296 : 210)*(1+pop)*hudScale, gl.drawingBufferWidth*.52)
      const h = w*ctx.canvas.height/420
      const sx = w/gl.drawingBufferWidth, sy = h/gl.drawingBufferHeight
      gl.uniform4f(uniforms.panel.location, dead ? 0 : -1+sx+20/gl.drawingBufferWidth,
        dead ? 0 : 1-sy-20/gl.drawingBufferHeight, sx*2, sy*2)
    }
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    if (fixed) gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
  }
  function dispose () {
    gl.deleteVertexArray(vao)
    gl.deleteTexture(panel)
    gl.deleteProgram(program)
  }
  return { draw, dispose }
}

// Keep the room code readable in the headset without putting it in the feed.
export function makeRoomLabel (gl) {
  const { program, uniforms } = createProgram(gl, vertex, fragment)
  const texture = gl.createTexture()
  const vao = gl.createVertexArray()
  const ctx = canvas(480, 66)
  let last
  function draw (hud, label) {
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    if (label !== last) {
      last = label
      ctx.fillStyle = '#142332'
      ctx.fillRect(0, 0, 480, 66)
      ctx.fillStyle = '#aaffcd'
      ctx.textAlign = 'center'
      ctx.font = 'bold 36px system-ui'
      ctx.fillText(label, 240, 46, 452)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas)
    }
    gl.uniformMatrix4fv(uniforms.panelProjection.location,false,hud)
    gl.uniform4f(uniforms.panel.location, 0, -.39, .48, .48*66/480)
    gl.disable(gl.DEPTH_TEST)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.enable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
  }
  function dispose () {
    gl.deleteVertexArray(vao)
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
  }
  return { draw, dispose }
}
