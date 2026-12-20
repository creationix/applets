import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'
import { createProgram } from './gl.js'

const vertex = `#version 300 es
in vec4 data;
uniform mat4 vp;
uniform vec3 offset;
void main() {
  // Skip transparent window panes, which have bit 23 set on every vertex.
  gl_Position = data.w >= 8388608. ? vec4(2.,2.,2.,1.) : vp*vec4(data.xyz+offset,1.);
}`
const fragment = `#version 300 es
precision mediump float;
void main() {}`

export function makeShadows (gl) {
  if (document.body.classList.contains('tv')) return
  const setting = new URLSearchParams(location.search).get('shadows')
  const xr = location.pathname.startsWith('/xr/')
  const low = navigator.hardwareConcurrency<=4 || navigator.deviceMemory<=4
  if (setting==='off' || (low && !setting)) return
  const high = setting==='high' || (!setting && !xr && navigator.hardwareConcurrency>=8)
  const size = high ? 1024 : 512
  const span = high ? 35 : 21
  const depth = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,depth)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,size,size)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  gl.bindTexture(gl.TEXTURE_2D,null)
  const target = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  if (!ok) {
    gl.deleteFramebuffer(target)
    gl.deleteTexture(depth)
    return
  }

  const {program,attributes,uniforms} = createProgram(gl,vertex,fragment)
  const projection = mat4.ortho(mat4.create(),-span,span,-span,span,1,145)
  const view = mat4.create(), vp = mat4.create()
  const origin = [0,13,0]
  let next = 0, strength = 0
  function update (now,day,body,framebuffer,terrain,mobs) {
    const sun = day.sun
    strength = Math.min(1,Math.max(0,(sun[1]-.05)*5))
    if (!strength || now<next) return
    next = now+(high ? 50 : 110)
    // Use a camera-relative origin even far from the world spawn.
    origin[0] = Math.round(body.feet[0])
    origin[2] = Math.round(body.feet[2])
    mat4.lookAt(view,[72*sun[0],72*sun[1],72*sun[2]],[0,0,0],[0,0,1])
    mat4.multiply(vp,projection,view)
    gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    gl.viewport(0,0,size,size)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.4,2)
    gl.useProgram(program)
    gl.uniformMatrix4fv(uniforms.vp.location,false,vp)
    terrain(vp,origin,attributes.data.location,uniforms.offset.location,span+24)
    gl.disable(gl.POLYGON_OFFSET_FILL)
    mobs.draw(vp,{eyePos:origin,avatar:body.observer ? null : body,casting:true},day)
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
    // XR sets the viewport for each eye directly after this shared pass.
    if (!framebuffer) gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
  }
  function bind (u,eye) {
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,depth)
    gl.uniform1i(u.sunDepth.location,2)
    gl.uniformMatrix4fv(u.sunVP.location,false,vp)
    gl.uniform3f(u.relativeEye.location,eye[0]-origin[0],eye[1]-origin[1],eye[2]-origin[2])
    gl.uniform1f(u.shadowStrength.location,strength)
    gl.activeTexture(gl.TEXTURE0)
  }
  function dispose () {
    gl.deleteProgram(program)
    gl.deleteFramebuffer(target)
    gl.deleteTexture(depth)
  }
  return {update,bind,dispose}
}
