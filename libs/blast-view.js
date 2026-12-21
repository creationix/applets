import { stackLimit } from './salvage.js'
import { rotations } from './orientation.js'
import { fireLimit } from './fire.js'
import { blastGravity, maxFragments, maxCharges } from './blast.js'
import { blocks, blockNames } from './blocks.js'
import { createProgram } from './gl.js'

// One instanced draw for charges, the targeting outline and flying chips.
const vertex = `#version 300 es
in vec4 cube;
in vec2 style;
uniform mat4 vp;
uniform mat3 previewRotation;
uniform ivec3 tiles[${blockNames.length * 2}];
flat out int layer;
mat2 rotation(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}
out vec2 uv;
out float light;
flat out vec2 paint;
flat out int face;
void main() {
  face = gl_VertexID / 6;
  int corner = int[6](0,1,2,2,1,3)[gl_VertexID % 6];
  uv = vec2(corner & 1, corner >> 1);
  float side = (face & 1) == 0 ? 1.0 : -1.0;
  vec3 v = vec3((uv.x - 0.5) * side, uv.y - 0.5, side * 0.5);
  if (face >= 4) v = v.yzx;
  else if (face >= 2) v = v.zxy;
  light = face >= 4 ? (side > 0.0 ? 1.15 : 0.54) : face >= 2 ? 0.75 : 1.0;
  if (style.x == -1.0) v.y = v.y * 1.55 + 0.275;
  // Two boxes in local stair space share the terrain's uphill rotation.
  bool preview = style.y <= -100.0;
  bool outlineStep = style.x > 7.0 && style.x < 8.0;
  if (outlineStep || (preview && style.x == ${8+blocks.stair.index}.0)) {
    bool upper = outlineStep ? style.x == 7.5 : style.y == -101.0;
    v.y = v.y*.5 + (upper ? .25 : -.25);
    if (upper) v.z = v.z*.5 + .25;
    if (outlineStep) v = previewRotation * v;
  }
  layer = -1;
  if (style.x >= 8.0) {
    int kind = int(style.x) - 8;
    int sideIndex = (face + 4) % 6;
    layer = tiles[kind * 2 + sideIndex / 3][sideIndex % 3];
    if (face >= 4) uv = vec2(side * v.x, v.z) + 0.5;
    else if (face >= 2) uv = vec2(-side * v.z, -v.y) + 0.5;
    else uv.y = 1.0 - uv.y;
    vec3 normal = face >= 4 ? vec3(0,side,0) : face >= 2 ? vec3(side,0,0) : vec3(0,0,side);
    if (preview) {
      v = previewRotation * v;
      normal = previewRotation * normal;
    }
    float angle = preview ? 0.0 : style.y;
    mat2 pitch = rotation(angle);
    mat2 yaw = rotation(angle * 0.71);
    v.yz = pitch * v.yz;
    v.xz = yaw * v.xz;
    normal.yz = pitch * normal.yz;
    normal.xz = yaw * normal.xz;
    light = 0.84 + dot(normal, vec3(0.12, 0.29, 0.10));
  }
  gl_Position = vp * vec4(cube.xyz + v * cube.w, 1.0);
  paint = style;
}`
const fragment = `#version 300 es
precision mediump float;
in vec2 uv;
in float light;
flat in vec2 paint;
flat in highp int face;
uniform sampler2D label;
uniform highp sampler2DArray terrain;
flat in highp int layer;
out vec4 color;
void main() {
  int kind = int(paint.x);
  if (kind < -1) {
    vec2 edge = min(uv, 1.0 - uv);
    if (min(edge.x,edge.y) > .035 && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),4.) > 0.) discard;
    color = vec4(kind == -2 ? vec3(.25,.88,1.) : vec3(1.,.54,.08),1.);
  } else if (kind == -1) {
    if (face >= 4) discard;
    vec2 cell = floor(uv * vec2(12.0, 18.0));
    float t = paint.y;
    float wave = sin(cell.x * 1.1 + t) + 0.6 * sin(cell.x * 2.4 - t * 1.6);
    float heat = 0.66 + wave * 0.17 - cell.y / 18.0;
    if (heat < 0.0) discard;
    color = vec4(heat > 0.52 ? vec3(1,.93,.40) :
                 heat > 0.29 ? vec3(1,.64,.05) :
                 heat > 0.12 ? vec3(1,.29,.02) : vec3(.93,.10,.02), 1.0);
  } else if (layer >= 0) {
    vec4 texel = texture(terrain, vec3(uv, float(layer)));
    if (paint.y <= -100.0) {
      vec2 edge = min(uv, 1.0 - uv);
      if (min(edge.x, edge.y) < 0.027) color = vec4(.52,1.,.85,1.);
      else {
        if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
        color = vec4(mix(texel.rgb * light, vec3(.25,.95,.83), .25), 1.);
      }
    } else {
      if (texel.a < 0.5) discard;
      color = vec4(texel.rgb * light, 1.0);
    }
  } else if (kind == 0) {
    vec3 c = texture(label, vec2((uv.x + (face >= 4 ? 1.0 : 0.0)) * 0.5, 1.0 - uv.y)).rgb;
    color = vec4(mix(c * light, vec3(1.0,0.88,0.4), paint.y),1.0);
  } else if (kind == 7) {
    vec2 edge = min(uv, 1.0-uv);
    float border = min(edge.x,edge.y);
    vec2 pixel = floor(uv * 16.0);
    vec2 d = abs(pixel - vec2(8.0));
    bool chip = abs(d.x - d.y) < 1.0 || pixel.x == 7.0 + floor(mod(pixel.y, 5.0)/2.0)
      || (pixel.x > 8.0 && pixel.y == 8.0 + floor(mod(pixel.x, 4.0)/2.0));
    if (border < 0.023) color = vec4(1.0,0.94,0.56,1.0);
    else if (chip && length(d) < paint.y * 13.0) color = vec4(0.12,0.07,0.04,1.0);
    else discard;
  } else {
    vec3 colors[6] = vec3[6](vec3(1,.95,.57), vec3(1,.55,.04), vec3(1,.19,.03),
      vec3(.27,.24,.24),vec3(.52,.33,.17),vec3(.68,.63,.55));
    color = vec4(colors[kind-1] * light,1.0);
  }
}`

function makeLabel () {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const c = canvas.getContext('2d')
  function rect (color, ...args) {
    c.fillStyle = color
    c.fillRect(...args)
  }
  rect('#651e22', 0, 0, 128, 64)
  for (let i = 0; i < 8; i++) {
    rect('#e93424', i * 8 + 1, 2, 6, 60)
    rect('#ff7742', i * 8 + 2, 2, 2, 58)
    for (let j = 0; j < 8; j++) {
      rect('#e73922', 65 + i * 8, 1 + j * 8, 7, 7)
      rect('#ff7b37', 66 + i * 8, 2 + j * 8, 4, 3)
    }
  }
  rect('#311d25', 0, 13, 64, 38)
  rect('#ffce4c', 0, 16, 64, 32)
  rect('#fff1a3', 0, 16, 64, 3)
  c.fillStyle = '#361b1e'
  c.textAlign = 'center'
  c.font = '900 25px sans-serif'
  c.fillText('TNT', 32, 41, 56)
  rect('#331d29', 86, 22, 20, 20)
  rect('#ffbf35', 91, 27, 10, 10)
  return canvas
}

export function makeBlastView (gl, game, terrain) {
  const { program, attributes, uniforms } = createProgram(gl, vertex, fragment)
  gl.useProgram(program)
  gl.uniform1i(uniforms.terrain.location, 1)
  gl.uniform3iv(uniforms['tiles[0]'].location, new Int32Array(blockNames.flatMap(name => blocks[name])))
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const data = new Float32Array((430 + stackLimit*3 + maxCharges * 6 + maxFragments * 3 + fireLimit * 4) * 6)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  for (const [name, size, offset] of [['cube',4,0], ['style',2,16]]) {
    const loc = attributes[name].location
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 24, offset)
    gl.vertexAttribDivisor(loc, 1)
  }
  gl.bindVertexArray(null)
  const label = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, label)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeLabel())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.generateMipmap(gl.TEXTURE_2D)

  function draw (vp, { eyePos }) {
    let n = 0
    function cube (p, size, kind, progress = 0, x = 0, y = 0, z = 0) {
      data[n++] = p[0] + 0.5 - eyePos[0] + x
      data[n++] = p[1] + 0.5 - eyePos[1] + y
      data[n++] = p[2] + 0.5 - eyePos[2] + z
      data[n++] = size
      data[n++] = kind
      data[n++] = progress
    }
    const { now, target, mining } = game
    for (const {p,kind,count} of game.piles) {
      const rise = -.27+.05*Math.sin(now/210+p[0])
      const size = Math.min(3,count)
      for (let i=0;i<size;i++) cube(p,.29,8+kind,now/850,i*.11,rise+i*.12,i*.07)
    }
    for (const { p, item } of game.drops) {
      const rise = 0.07 + 0.045 * Math.sin(now / 210)
      if (item === 'gem' || item === 'cache') continue // Draw colored gem facets in the mob batch.
      if (item === 'mine') {
        for (let i = 0; i < 3; i++) cube(p, 0.09, 5, 0, i * 0.06, rise + i * 0.06)
        cube(p, 0.15, 6, 0, 0.12, rise + 0.15)
      } else if (item === 'tnt') cube(p, 0.28, 0, 0, 0, rise)
      else if (item === 'fire') cube(p, 0.21, -1, now / 150, 0, rise)
      else if (item.liquid) cube(p, 0.26, item.liquid === 'water' ? -2 : -3, 0, 0, rise)
      else cube(p, 0.25, 8 + item.kind, now / 850, 0, rise)
    }
    for (const { p, due } of game.charges) {
      if (!game.loaded(Math.floor(p[0] + 0.5), Math.floor(p[2] + 0.5))) continue
      if (Math.abs(p[0] - eyePos[0]) > 56 || Math.abs(p[2] - eyePos[2]) > 56) continue
      const lit = due !== Infinity
      cube(p, 0.995, 0, lit ? 0.28 + 0.23 * Math.cos((due - now) * 0.013) : 0)
      cube(p, 0.12, 4, 0, 0, 0.55)
      if (lit) {
        for (let i = 0; i < 4; i++) {
          const a = now / 110 + i * 3
          cube(p, 0.09, 1 + i % 2, 0, 0.13 * Math.cos(a), 0.72 + 0.17 * Math.sin(a), 0.12 * Math.sin(a))
        }
      }
    }
    for (const { p, start, surface } of game.flames.values()) {
      const age = (now - start) / 1000
      const phase = age * 6 + (p[0] * 3 + p[2] * 7 + p[1]) % 17
      if (surface) {
        const size = 0.52 * Math.min(1, (1 - age) * 4)
        if (size <= 0) continue
        const offset = 0.5 + size * 0.49
        const x = (surface[0] - p[0]) * offset
        const y = (surface[1] - p[1]) * offset
        const z = (surface[2] - p[2]) * offset
        cube(p, size, -1, phase, x, y, z)
        cube(p, size * 0.38, 2, 0, x, y, z)
        continue
      }
      cube(p, 1.018, -1, phase)
      for (let i = 0; i < 3; i++) {
        const rise = (phase * 0.15 + i / 3 + 3) % 1
        const angle = phase * 0.36 + i * 2.1
        const smoke = rise > 0.72
        cube(p, (smoke ? 0.29 : 0.36) * (1 - rise * 0.74),
          smoke ? 4 : 1 + i % 3, 0, Math.sin(angle) * 0.33,
          0.47 + rise * 1.15, Math.cos(angle) * 0.33)
      }
    }
    for (const d of game.debris) {
      const t = (now - d.born) / 1000
      cube(d.p, d.size * Math.max(0, 1 - t), d.color, 0, d.vx * t, d.vy * t - 0.5 * d.gravity * t * t, d.vz * t)
    }
    for (const d of game.fragments) {
      const t = (now - d.born) / 1000
      const age = t - d.split
      if (age >= 0.5) continue
      const x = d.vx * t, y = d.vy * t - 0.5 * blastGravity * t * t, z = d.vz * t
      const spin = d.spin * t
      if (age < 0) {
        cube(d.p, 0.9 - 0.46 * t, 8 + d.kind, spin, x, y, z)
      } else {
        const size = 0.3 * (1 - age * 2)
        const spread = age * 1.7
        cube(d.p, size, 8 + d.kind, spin, x + spread, y, z)
        cube(d.p, size, 8 + d.kind, -spin, x - spread, y + spread, z + spread)
        cube(d.p, size, 8 + d.kind, spin * 2, x, y - spread, z - spread)
      }
    }
    const focus = mining?.p ?? target
    const stair = !game.preview && focus && game.stairAt?.(...focus)
    if (stair) {
      const progress = mining ? (now-mining.start)/mining.duration : 0
      cube(focus,1.009,7.25,progress)
      cube(focus,1.009,7.5,progress)
    } else if (game.preview?.kind===blocks.stair.index) {
      cube(game.preview.p,.99,8+blocks.stair.index,-100)
      cube(game.preview.p,.99,8+blocks.stair.index,-101)
    } else if (game.preview?.liquid) cube(game.preview.p, 0.97, game.preview.liquid === 'water' ? -2 : -3)
    else if (game.preview) cube(game.preview.p, 0.99, 8 + game.preview.kind, -100)
    else if (mining) cube(mining.p, 1.009, 7, (now - mining.start) / mining.duration)
    else if (target) cube(target, 1.009, 7)
    if (!n) return
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrain)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, label)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
    if (stair || game.preview?.rotation !== undefined) gl.uniformMatrix3fv(uniforms.previewRotation.location, false, rotations[stair || game.preview.rotation])
    gl.uniformMatrix4fv(uniforms.vp.location, false, vp)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n / 6)
    gl.bindVertexArray(null)
  }
  function dispose () {
    gl.deleteTexture(label)
    gl.deleteProgram(program)
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(buffer)
  }
  return { draw, dispose }
}
