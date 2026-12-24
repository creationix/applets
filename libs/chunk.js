import { floorY, ceiling, editable, index, bit, word } from './height.js'
import { openFloor } from './crater.js'
import { blocks as kindsByName } from './blocks.js'
import { makeFlowers } from './flowers.js'
import { makeShadows } from './shadows.js'
import { viewDistance } from './view-distance.js'
import { visible, createArrayTexture, createProgram, loadImage } from './gl.js'

const vert = `#version 300 es
  precision highp float;

  uniform mat4 viewProjection;
  uniform vec3 offset;
  uniform float cameraY;

  in vec4 data;

  out vec3 uv;
  out vec3 normal;
  out vec3 position;
  out float elevation;
  out float ao;
  flat out int glassEdges;

  void main(void) {
    gl_Position = viewProjection * vec4(data.xyz + offset, 1.0);

    int meta = int(data.w);
    int ni = (meta >> 16) & 7;
    int ns = 1-(ni & 1)*2;
    uv = vec3((meta >> 11) & 31, (meta >> 6) & 31, (meta & 63) | ((meta >> 15) & 64));
    if ((meta & 4194304) != 0) uv.xy *= 0.5;
    normal = (ni&4)==4 ? vec3(0,0,ns) : (ni&2)==2 ? vec3(0,ns,0) : vec3(ns,0,0);
    elevation = data.y + offset.y + cameraY;
    position = data.xyz + offset;
    ao = 0.35 + 0.65 * float((meta >> 19) & 3) / 3.0;
    glassEdges = -1;
    if ((meta >> 23) != 0) {
      glassEdges = meta & 15;
      uv.z = 16.0;
    }
  }
`

const frag = `#version 300 es
  precision mediump float;

  uniform highp sampler2DArray blocks;
  uniform vec3 tint;
  uniform vec3 haze;
  uniform float horizon;
  uniform float lamp;
  uniform vec3 sun;
#ifdef SHADOWS
  uniform highp sampler2DShadow sunDepth;
  uniform highp mat4 sunVP;
  uniform highp vec3 relativeEye;
  uniform float shadowStrength;
#endif
  uniform vec3 light1Pos;
  uniform vec3 light2Pos;

  in vec3 uv;
  in vec3 normal;
  in vec3 position;
  in float elevation;
  in float ao;
  flat in int glassEdges;

  out vec4 outColor;

  void main(void) {
    if (glassEdges >= 0) {
      float edge = 1.0 / 16.0;
      bool left = uv.x < edge;
      bool right = uv.x >= 1.0 - edge;
      bool low = uv.y < edge;
      bool high = uv.y >= 1.0 - edge;
      bool keep = (left && (glassEdges & 1) == 0) || (right && (glassEdges & 2) == 0) || (low && (glassEdges & 4) == 0) || (high && (glassEdges & 8) == 0);
      if ((left || right || low || high) && !keep) discard;
    }
    vec4 textureColor = texture(blocks, uv);
    if (textureColor.a < 0.5) {
      discard;
    }
    float hemi = normal.y * 0.5 + 0.5;
    vec3 ambient = mix(vec3(0.30, 0.27, 0.24), vec3(0.52, 0.58, 0.66), hemi);
    float light1 = max(dot(normal, normalize(light1Pos - position)), 0.0) * 0.42;
    float light2 = max(dot(normal, normalize(light2Pos - position)), 0.0) * 0.50;
    float light = max(0.,dot(normal,sun));
    float shade = 0.;
#ifdef SHADOWS
    if (shadowStrength > 0.) {
      highp vec3 sc = (sunVP*vec4(position+relativeEye+normal*.038,1.)).xyz*.5+.5;
      float edge = max(abs(sc.x-.5),abs(sc.y-.5));
      if (edge<.5 && sc.z>0. && sc.z<1.) {
        float visibility = texture(sunDepth,vec3(sc.xy,sc.z-.00018));
        shade = (1.-visibility)*shadowStrength*(1.-smoothstep(.39,.50,edge));
      }
    }
#endif
    vec3 illumination = (ambient+light1+light2)*mix(vec3(1.),vec3(.55,.64,.75),shade);
    illumination += vec3(.19,.15,.10)*light*smoothstep(.0,.4,sun.y)*(1.-shade);
    vec3 color = illumination * ao * textureColor.rgb;
    float fog = smoothstep(horizon*.53, horizon, length(position.xz));
    float nearby = 1. - smoothstep(1., 7.+lamp*9., length(position));
    color *= mix(tint,vec3(1.,.89,.73),nearby * (1.-tint.g)*.67);
    if (elevation < 8.) {
      float depth = 1.-smoothstep(3.,8.,elevation);
      color *= mix(vec3(1.),vec3(.39,.29,.32)+nearby*vec3(.72,.6,.46),depth);
    }
    if (uv.z == 37. && textureColor.g > .46) color = textureColor.rgb;
    if ((uv.z >= 38. && uv.z <= 39.) || uv.z == 52. || uv.z == 53.) color = max(color,textureColor.rgb*.96);
    outColor = vec4(mix(color, haze, fog), 1.0);
  }
`

/** Block textures image */
const img = loadImage('../imgs/minecraft-block-textures.webp')

export default async function makeWorld (gl, seed, open = false) {
  const shadows = makeShadows(gl)
  const source = shadows ? frag.replace('#version 300 es','#version 300 es\n#define SHADOWS') : frag
  const { program, attributes, uniforms } = createProgram(gl, vert, source)
  const blocks = createArrayTexture(gl, 16, 16, 32, await img)
  const worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' })
  const range = viewDistance(document.body.classList.contains('tv') ? '5' : new URLSearchParams(location.search).get('view'),
    location.pathname.startsWith('/xr/'), navigator.hardwareConcurrency, navigator.deviceMemory)
  let radius = 5
  const columns = new Map()
  // Most lookups in a row land in the same column. Reset nearX whenever
  // the map changes.
  let near, nearX, nearZ
  function at (x, z) {
    const i = Math.floor(x / 16), j = Math.floor(z / 16)
    if (i !== nearX || j !== nearZ) {
      near = columns.get(i + ',' + j)
      nearX = i
      nearZ = j
    }
    return near
  }
  // Keep the simulation's copy of a column ahead of the mesh worker.
  function empty (column, slot) {
    column.kinds[slot] = 0
    column.occupancy[word(slot)] &= ~bit(slot)
  }
  function fill (column, slot, kind, rotation) {
    if (kind===kindsByName.stair.index) (column.stairs ??= new Map()).set(slot,rotation)
    column.kinds[slot] = kind + 1
    column.occupancy[word(slot)] |= bit(slot)
  }
  const fields = makeFlowers(gl,columns)
  const offset = new Float32Array(3)
  const light1Pos = new Float32Array(3)
  const light2Pos = new Float32Array(3)
  let cx, cz, busy = false, more = true
  const uploads = []
  let prediction, expires=0
  function predict (impact) {
    prediction=impact
    expires=performance.now()+1500
  }
  function confirmImpact (edit) {
    const cx=edit[0]>>4, cz=edit[2]>>4
    for (let i=cx-1;i<=cx+1;i++) for (let j=cz-1;j<=cz+1;j++) {
      openFloor(columns.get(i+','+j),edit)
    }
  }
  let reset = false
  const edits = []
  // Replication cannot wait for a free mesh worker. Remember the sent
  // prefix while the same edits wait in order for the next mesh request.
  let published = 0
  function publish () {
    if (!api.record || published===edits.length) return
    api.record(edits,published)
    published=edits.length
  }

  worker.onmessage = ({ data }) => {
    busy = data.streaming
    if (reset) return
    if (data.result) uploads.push(data.result)
    more = !!data.result?.more
    if (data.salvage?.length) api.salvage(data.salvage)
  }

  function release (column) {
    for (const part of column.parts) if (part) gl.deleteBuffer(part.buffer)
  }

  // Keep simulation local even when the renderer can see much farther.
  function activate (c, active, ready, gone) {
    if (active === c.active) return
    c.active = active
    if (active) ready?.(c.x,c.z,performance.now(),c.pond,c.lava)
    else gone?.(c.x,c.z)
    if (c.pond?.length) api.waterVersion++
  }

  // Keep a single batch in flight. Newly queued edits remain available to
  // patch stale collision masks until the entire batch has been consumed.
  function update (eye, scatter, columnReady, columnGone) {
    const nextRadius = range(performance.now())
    if (reset) {
      if (busy) return
      for (const column of columns.values()) release(column)
      columns.clear()
      nearX = undefined
      api.waterVersion++
      fields.refresh()
      uploads.length = 0
      more = true
    }
    const deadline = performance.now()+2
    while (uploads.length) {
      const pending = uploads.shift()
      const { x, z, meshes, occupancy, kinds, fuel } = pending
      const id = x + ',' + z
      if (columns.has(id)) release(columns.get(id))
      const parts = meshes.map(vertices => {
        if (!vertices?.length) return null
        const buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
        return { buffer, count: vertices.length / 4 }
      })
      // A worker reply may predate placements queued during its mesh job.
      for (const edit of edits) {
        const [bx, by, bz, radius, kind, rotation] = edit
        if (kind==='impact' && api.remote && radius>=16) openFloor(pending,edit)
        if ((bx >> 4) !== x || (bz >> 4) !== z) continue
        if (typeof kind === 'number') fill(pending,index(bx,by,bz),kind,rotation)
        else if (radius === 0) empty(pending,index(bx,by,bz))
      }
      if ((pending.flowers.length || columns.get(id)?.flowers.length) &&
          Math.abs(x-cx)<=3 && Math.abs(z-cz)<=3) fields.refresh()
      const old = columns.get(id)
      const column = { x,z,parts,occupancy,kinds,fuel,stairs:pending.stairs,flowers:pending.flowers, treasures:pending.treasures,
        pond:pending.pond ?? old?.pond, lava:pending.lava ?? old?.lava, active:false }
      columns.set(id,column)
      nearX = undefined
      if (old?.active) {
        column.active = true
        columnReady?.(x,z,performance.now())
      } else if (Math.hypot(x-cx,z-cz)<=6) activate(column,true,columnReady,columnGone)
      else if (column.pond?.length) api.waterVersion++
      if (pending.fragments) scatter(x, z, pending.fragments)
      if (performance.now()>=deadline) break
    }
    if (busy || uploads.length) return publish()
    const x = Math.floor(eye[0] / 16), z = Math.floor(eye[2] / 16)
    if (x !== cx || z !== cz || radius !== nextRadius) {
      radius = nextRadius
      cx = x
      cz = z
      fields.refresh()
      more = true
      for (const [id, column] of columns) {
        const distance = Math.hypot(column.x-x,column.z-z)
        activate(column,distance<=6,columnReady,columnGone)
        if (distance>radius+1) {
          release(column)
          columns.delete(id)
          nearX = undefined
          if (column.pond?.length) api.waterVersion++
        }
      }
    }
    if (expires && (performance.now()>=expires || edits.some(e=>e[3]))) {
      prediction=null
      expires=0
    }
    if (!more && !edits.length && prediction===undefined) return
    busy = true
    publish()
    worker.postMessage({ radius, seed, open, eye, edits, reset, prediction, saved: api.saved, salvage: !api.remote && !!edits.length })
    prediction=undefined
    api.saved = undefined
    api.save?.sent()
    edits.length = published = 0
    reset = false
  }

  function draw (viewProjection, positions, { tint, fog, sun, lamp }) {
    const { eyePos } = positions
    for (let i = 0; i < 3; i++) {
      light1Pos[i] = positions.light1Pos[i] - eyePos[i]
      light2Pos[i] = positions.light2Pos[i] - eyePos[i]
    }
    gl.useProgram(program)
    gl.uniform1f(uniforms.lamp,lamp ? 1 : 0)
    gl.uniform1f(uniforms.horizon,api.horizon)
    gl.uniform1f(uniforms.cameraY, eyePos[1])
    gl.uniform1i(uniforms.blocks, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, blocks)
    gl.uniformMatrix4fv(uniforms.viewProjection, false, viewProjection)
    gl.uniform3fv(uniforms.light1Pos, light1Pos)
    gl.uniform3fv(uniforms.light2Pos, light2Pos)
    gl.uniform3fv(uniforms.tint, tint)
    gl.uniform3fv(uniforms.haze, fog)
    gl.uniform3fv(uniforms.sun,sun)
    shadows?.bind(uniforms,eyePos)
    terrain(viewProjection,eyePos,attributes.data,uniforms.offset)
    fields.draw(viewProjection, eyePos, tint, cx, cz)
  }

  function terrain (viewProjection,eyePos,location,offsetLocation,reach=Infinity) {
    gl.enableVertexAttribArray(location)
    for (const { x, z, parts } of columns.values()) {
      offset[0] = x * 16 - eyePos[0]
      offset[2] = z * 16 - eyePos[2]
      if (Math.abs(offset[0]+8)>reach+8 || Math.abs(offset[2]+8)>reach+8) continue
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]
        offset[1] = floorY + i * 16 - eyePos[1]
        if (!part || !visible(viewProjection, offset[0], offset[1], offset[2])) continue
        gl.uniform3fv(offsetLocation, offset)
        gl.bindBuffer(gl.ARRAY_BUFFER, part.buffer)
        gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0)
        gl.drawArrays(gl.TRIANGLES, 0, part.count)
      }
    }
    // Later draws without buffers share this vertex state.
    gl.disableVertexAttribArray(location)
  }

  function cast (now,day,body,framebuffer,mobs) {
    shadows.update(now,day,body,framebuffer,terrain,mobs)
  }

  function dispose () {
    shadows?.dispose()
    fields.dispose()
    worker.terminate()
    for (const column of columns.values()) release(column)
    gl.deleteProgram(program)
    gl.deleteTexture(blocks)
  }
  function loaded (x, z) {
    return !!at(x,z)?.active
  }
  function solid (x, y, z) {
    if (y < floorY) return true
    const column = at(x,z)
    if (!column) return true
    const slot = index(x,y,z)
    return y < ceiling && !!(column.occupancy[word(slot)] & bit(slot))
  }
  function kindAt (x, y, z) {
    const column = at(x,z)
    if (!column || y<floorY || y>=ceiling) return
    return column.kinds[index(x,y,z)] - 1
  }
  solid.step = (x,y,z) => {
    const column = at(x,z)
    if (!column?.stairs || !editable(y)) return
    const slot = index(x,y,z)
    if (column.kinds[slot]===kindsByName.stair.index+1) return column.stairs.get(slot)
  }
  function melt (x,y,z) {
    // Water can start flowing before the mesh worker returns.
    empty(at(x,z),index(x,y,z))
    edits.push([x,y,z,0])
  }
  function place (x, y, z, kind, rotation) {
    // Reserve the new cell immediately so movement and rapid stacking see it.
    fill(at(x,z),index(x,y,z),kind,rotation)
    edits.push([x, y, z, 0, kind, rotation])
  }
  function flammable (x, y, z) {
    const slot = index(x,y,z)
    return editable(y) && !!((at(x,z)?.fuel[word(slot)] ?? 0) & bit(slot))
  }
  // Prevent re-ignition while the worker is still rebuilding this column.
  function clearFuel (x, y, z) {
    const slot = index(x,y,z), column = at(x,z)
    if (column && editable(y)) column.fuel[word(slot)] &= ~bit(slot)
  }
  function rebuild () {
    api.saved = undefined
    reset = true
    prediction=undefined
    expires=0
    edits.length = published = 0
  }
  const api = { seed, open, cast:shadows && cast, get horizon () { return radius*16-12 }, waterVersion:0, draw, update, dispose, solid, columns, edits, publish, predict, confirmImpact, rebuild, loaded, blocks, flammable, clearFuel, place, melt, kindAt }
  return api
}
