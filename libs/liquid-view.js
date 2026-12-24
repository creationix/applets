import { slotY } from './height.js'
import { createProgram, cubeCorner, instances } from './gl.js'
import { liquidLimit } from './liquids.js'

// Each instance describes one exposed quad. The four sides only cover the
// difference in height between neighbors, avoiding internal water walls.
const vertex = `#version 300 es
in vec4 cell;
in vec3 shape;
uniform mat4 vp;
uniform vec3 eye;
out vec2 uv;
out float depth;
flat out float kind;
flat out float shade;
${cubeCorner}
void main() {
  int face = int(cell.w);
  vec3 p = cubeCorner(face, gl_VertexID, uv) + .5;
  uv = face >= 4 ? p.xz : vec2(face >= 2 ? p.z : p.x, p.y);
  p.y = mix(shape.x, shape.y, p.y);
  vec3 rel = cell.xyz - eye + p;
  depth = length(rel.xz);
  gl_Position = vp * vec4(rel, 1.0);
  kind = shape.z;
  shade = face == 4 ? 1.0 : face >= 2 ? .77 : .86;
  uv += (face >= 4 ? cell.xz : vec2(face >= 2 ? cell.z : cell.x, cell.y));
}`

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in float depth;
flat in float kind;
flat in float shade;
uniform float time;
uniform vec3 tint;
uniform vec3 haze;
uniform float horizon;
out vec4 color;
void main() {
  bool lava = kind < 0.;
  vec2 pixel = floor(uv * 16.) / 16.;
  float t = time * (lava ? .65 : 1.6);
  float wave = shade < .9
    ? sin(pixel.x*14. + sin(pixel.y*4. + t*4.)) + sin(pixel.y*7. + t*5.)
    : sin(pixel.x*8. + t + sin(pixel.y*12. - t)) + sin(pixel.y*17. - t*1.6);
  vec3 c = lava ? mix(vec3(.89, .13, .01), vec3(1., .54, .02), wave*.25+.5)
                : mix(vec3(.015, .33, .81), vec3(.06, .79, 1.), wave*.2+.5);
  if (wave > 1.55) c = lava ? vec3(1., .86, .19) : vec3(.55, .96, 1.);
  vec2 d = abs(fract(pixel) - .5);
  if (abs(kind) > 1. && max(d.x, d.y) == .3125) c = mix(c, vec3(1.), .58);
  float fog = smoothstep(horizon*.53, horizon, depth);
  if (!lava) c *= tint;
  color = vec4(mix(c*shade, haze, fog), lava ? 1. : .68);
}`

export function makeLiquidView (gl, game, world) {
  const { program, attributes, uniforms } = createProgram(gl, vertex, fragment)
  const batch = instances(gl,attributes,[['cell',4],['shape',3]],liquidLimit*6)
  const { data } = batch
  const flow = game.liquids
  const sides = [[0, 1], [0, -1], [1, 0], [-1, 0]]
  let version = -1, waterVersion = -1, n = 0
  const origin = [0, 0, 0]
  const height = flow.height
  // A pond's slots never change, so find the ones with no water above once.
  const surfaces = new WeakMap()
  function surface (pond) {
    if (!surfaces.has(pond)) {
      const slots = new Set(pond)
      surfaces.set(pond,pond.filter(slot => !slots.has(slot+256)))
    }
    return surfaces.get(pond)
  }
  function rebuild (eye) {
    n = 0
    origin[0] = Math.floor(eye[0])
    origin[2] = Math.floor(eye[2])
    function quad (cell, face, bottom, top) {
      data[n++] = cell.x - origin[0]
      data[n++] = cell.y
      data[n++] = cell.z - origin[2]
      data[n++] = face
      data[n++] = bottom
      data[n++] = top
      data[n++] = (cell.type === 'water' ? 1 : -1) * (cell.source && !cell.natural ? 2 : 1)
    }
    for (const cell of flow.cells.values()) {
      const { x, y, z } = cell
      if (!game.loaded(x, z)) continue
      const top = height(cell)
      if (top < 1) quad(cell, 4, 0, top)
      if (!flow.get(x, y - 1, z)) quad(cell, 5, 0, top)
      for (let i = 0; i < sides.length; i++) {
        const [dx, dz] = sides[i]
        const bottom = height(flow.get(x+dx, y, z+dz))
        if (bottom < top) quad(cell, i, bottom, top)
      }
    }
    // Beyond the active area only the top of each pond is visible.
    for (const c of world.columns.values()) {
      if (c.active || !c.pond?.length) continue
      for (const slot of surface(c.pond)) {
        if (n+7>data.length) break
        const x=c.x*16+(slot&15), y=slotY(slot), z=c.z*16+((slot>>4)&15)
        if (c.kinds[slot] || flow.missing(x,y,z)) continue
        quad({x,y,z,type:'water'},4,0,.9)
      }
    }
    waterVersion = world.waterVersion
    batch.upload(n)
    version = flow.version
  }
  function draw (vp, { eyePos }, sky) {
    if (waterVersion !== world.waterVersion || version !== flow.version) rebuild(eyePos)
    if (!n) return
    gl.useProgram(program)
    gl.uniformMatrix4fv(uniforms.vp, false, vp)
    gl.uniform3f(uniforms.eye, eyePos[0]-origin[0], eyePos[1], eyePos[2]-origin[2])
    gl.uniform3fv(uniforms.tint, sky.tint)
    gl.uniform3fv(uniforms.haze, sky.fog)
    gl.uniform1f(uniforms.horizon,world.horizon)
    gl.uniform1f(uniforms.time, (game.now % 60000) / 1000)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    batch.draw(n, 6)
    gl.disable(gl.BLEND)
  }
  function dispose () {
    batch.dispose()
    gl.deleteProgram(program)
  }
  return { draw, dispose }
}
