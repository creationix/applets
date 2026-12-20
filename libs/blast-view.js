import { createProgram } from './gl.js'

// One instanced draw for charges, the targeting outline and flying chips.
const vertex = `#version 300 es
in vec4 cube;
in vec2 style;
uniform mat4 vp;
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
out vec4 color;
void main() {
  int kind = int(paint.x);
  if (kind == 0) {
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

export function makeBlastView (gl, game) {
  const { program, attributes, uniforms } = createProgram(gl, vertex, fragment)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const data = new Float32Array(512 * 6)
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
    for (const d of game.debris) {
      const t = (now - d.born) / 1000
      cube(d.p, d.size * Math.max(0, 1 - t), d.color, 0, d.vx * t, d.vy * t - 9 * t * t, d.vz * t)
    }
    if (mining) cube(mining.p, 1.009, 7, (now - mining.start) / 300)
    else if (target) cube(target, 1.009, 7)
    if (!n) return
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindTexture(gl.TEXTURE_2D, label)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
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
