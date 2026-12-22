import { pages } from './quest-book.js'
import { recipes, choices, ingredients, hint } from './gear.js'
import { maxHearts } from './mobs.js'
import { createProgram } from './gl.js'

const vertex = `#version 300 es
uniform vec4 panel;
uniform mat4 panelProjection;
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = panelProjection * vec4(panel.xy + (corner - 0.5) * panel.zw, 0.0, 1.0);
}`
const fragment = `#version 300 es
precision mediump float;
uniform sampler2D art;
in vec2 uv;
out vec4 color;
void main() {
  color = texture(art, uv);
}`

const screen = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
function canvas (w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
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
// Only upload new pixels when the displayed values change.
function paintJournal (ctx,gear) {
  const rows=gear.quest.rows(gear.page)
  ctx.fillStyle='#142332'
  ctx.fillRect(0,0,720,520)
  ctx.textAlign='left'
  ctx.font='bold 30px system-ui'
  ctx.fillStyle='#91fff1'
  const p=gear.page===0 && gear.quest.target
  ctx.fillText(pages[gear.page]+' · '+(gear.page>=4 ? gear.town.view().town.name : gear.quest.title)+(p?' · '+p.join(', '):''),24,42,670)
  const talk=gear.page===5
  const count=talk?3:4, height=talk?125:94
  const first=Math.max(0,gear.line-count+1)
  for (let i=first;i<Math.min(first+count,rows.length);i++) {
    const [icon,name,desc,status]=rows[i], y=62+height*(i-first)
    ctx.fillStyle=i===gear.line?'#785327':'#263c4d'
    ctx.fillRect(18,y,684,height-6)
    ctx.fillStyle='#fff'
    ctx.font='bold 27px system-ui'
    ctx.fillText(icon+' '+name,30,y+34,355)
    ctx.fillStyle='#ffdd95'
    ctx.fillText(status,392,y+34,296)
    ctx.font='24px system-ui'
    if (talk && desc.length>54) {
      const split=desc.indexOf(' ',Math.floor(desc.length/2))
      ctx.fillText(desc.slice(0,split),30,y+69,652)
      ctx.fillText(desc.slice(split+1),30,y+100,652)
    } else ctx.fillText(desc,30,y+69,652)
  }
  ctx.fillStyle='#fff'
  ctx.fillText(gear.result || 'Right grip changes page · Trigger selects',25,466,670)
  ctx.fillText('Left trigger/grip scroll · X crafts · Y closes',25,501,670)
}

function paintGear (ctx, gear) {
  if (gear.reading) return paintJournal(ctx,gear)
  const selected = choices[gear.cursor]
  ctx.fillStyle = '#142332'
  ctx.fillRect(0, 0, 720, 520)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#91fff1'
  ctx.font = 'bold 30px system-ui'
  ctx.fillText(gear.status(selected)==='Need more' ? hint(selected,gear) : selected.effect, 28, 46, 664)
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
    const status = gear.status(r)
    const need = status==='Need more'
    ctx.fillText(need ? 'Need '+ingredients(gear.cost(r),gear.stats) : status, 278, y + 23, 405)
    ctx.font = '23px system-ui'
    ctx.fillText(need || status==='Craft' ? 'Cost · '+ingredients(gear.cost(r)) : r.effect, 34, y + 52, 645)
  })
  ctx.fillStyle = '#fff'
  ctx.fillText('Left trigger/grip choose · Right trigger crafts · X quests · Y closes', 28, 490)
}

// Top edges in the headset texture. Leave unused rows transparent.
const xrRows = { air:204, reward:250, gems:356, notice:414, height:462 }
export function makeCombatView (gl, game, seed) {
  const { program, uniforms } = createProgram(gl, vertex, fragment)
  const panel = gl.createTexture()
  const vao = gl.createVertexArray()
  const ctx = canvas(420, 74)
  const tv = document.body.classList.contains('tv')
  const stats = game.mobs.stats
  const gear = game.gear
  let menu
  gl.bindTexture(gl.TEXTURE_2D, panel)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let last
  function draw ({ hud, avatar }) {
    const dead = !!stats.respawn
    const hurt = stats.hit > game.now
    const healed = stats.pickup > game.now
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindTexture(gl.TEXTURE_2D, panel)
    const reward = !dead && gear.rewardUntil > game.now && gear.reward
    const gems = !dead && gear.gemUntil > game.now
    const digging = game.mining?.tool
    const notice = digging ? (game.mining.harvest ? 'Mining · '+digging : 'Pickaxe needed for drops') : gear.until > game.now && !dead && !hurt && !reward ? gear.message : !dead && !reward && gear.survival ? game.quest?.title || '' : ''
    const air = stats.airUntil != null && !dead ? Math.ceil(stats.air*10) : -1
    const fixed = !!hud && !dead && !gear.open
    const [x,y,z] = avatar.feet
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z)
    const key = [bx,by,bz,fixed, gear.version, reward?.id, gems, gear.healed, gear.equipped.size, air, dead, hurt, healed, stats.hearts, stats.gems, notice, gear.open, gear.cursor, gear.reading,gear.line,gear.page,gear.result, stats.wood, stats.stone, gear.selected].join()
    if (key !== last) {
      last = key
      const badges = !dead && gear.equipped.size > 0 && !reward
      const height = fixed ? xrRows.height : (dead ? 74 : 158) + (gear.selected ? 46 : 0) + (air >= 0 ? 46 : 0) +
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
        ctx.fillStyle = '#102031'
        ctx.fillRect(0,74,420,84)
        ctx.font = 'bold 32px monospace'
        ctx.fillStyle = '#d3e6f5'
        ctx.fillText('X '+bx,70,97,134)
        ctx.fillText('Z '+bz,350,97,134)
        ctx.fillStyle = '#ffe17c'
        ctx.fillText('Y '+by,210,97,134)
        ctx.fillStyle = '#b3d1df'
        ctx.font = 'bold 28px monospace'
        ctx.fillText('Seed '+seed,210,138,400)
      }
      let row = dead ? 74 : 158
      if (gear.selected) {
        ctx.fillStyle = '#142332'
        ctx.fillRect(0,row,420,46)
        ctx.fillStyle = '#ffdd95'
        ctx.font = 'bold 32px system-ui'
        const count = gear.survival && gear.selected!=='Fire' ? gear.held ? ' · '+gear.durability[gear.held]+' left' : ' ×'+gear.count(gear.selected) : ''
        ctx.fillText('‹   '+gear.selected+count+'   ›',210,row+22,405)
        row += 46
      }
      if (fixed) row = xrRows.reward
      if (reward) {
        ctx.fillStyle = '#ffe17c'
        ctx.fillRect(0,row,420,106)
        ctx.fillStyle = '#362038'
        ctx.font = 'bold 36px system-ui'
        ctx.fillText(reward.icon+' '+reward.name+(reward.quest ? '' : reward.uses ? ' in pack!' : ' equipped!'),210,row+30,396)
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
      const scale = tv ? gl.drawingBufferWidth/window.innerWidth : 1
      const hudScale = tv ? .68*scale : 1
      const w = Math.min((reward || gems ? 296 : 210)*(1+pop)*hudScale, gl.drawingBufferWidth*.52)
      const h = w*ctx.canvas.height/420
      const sx = w/gl.drawingBufferWidth, sy = h/gl.drawingBufferHeight
      gl.uniform4f(uniforms.panel.location, dead ? 0 : -1+sx+20*scale/gl.drawingBufferWidth,
        dead ? 0 : 1-sy-20*scale/gl.drawingBufferHeight, sx*2, sy*2)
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
