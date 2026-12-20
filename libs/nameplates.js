import { createProgram } from './gl.js'

// Billboards share the world's depth buffer, so names disappear behind walls.
const vertex = `#version 300 es
uniform mat4 vp;
uniform vec3 head;
uniform float aspect;
out vec2 uv;
void main(){
  vec2 corner = vec2(gl_VertexID & 1,gl_VertexID >> 1);
  uv = vec2(corner.x,1.-corner.y);
  gl_Position = vp * vec4(head,1.);
  float size = clamp(gl_Position.w*.045,.18,.42);
  gl_Position.xy += (corner-.5)*vec2(size*aspect,size)*
    vec2(length(vec3(vp[0].x,vp[1].x,vp[2].x)),length(vec3(vp[0].y,vp[1].y,vp[2].y)));
}`
const fragment = `#version 300 es
precision mediump float;
uniform sampler2D label;
in vec2 uv;
out vec4 color;
void main(){ color = texture(label,uv); }`

export function nameplates (gl) {
  const {program,uniforms:u} = createProgram(gl,vertex,fragment)
  const labels = new Map()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const font = 'bold 26px system-ui'
  function draw (vp,players) {
    for (const [id,entry] of labels) if (!players?.has(id)) {
      gl.deleteTexture(entry.texture)
      labels.delete(id)
    }
    if (!players?.size) return
    gl.useProgram(program)
    gl.activeTexture(gl.TEXTURE0)
    gl.uniformMatrix4fv(u.vp.location,false,vp)
    for (const [id,p] of players) {
      const head = p.head
      if (!head || Math.hypot(...head)>20) continue
      const text = p.look?.name || (p.seat ? 'Player '+(p.seat+1) : 'Host')
      let entry = labels.get(id)
      if (!entry) {
        entry = {texture:gl.createTexture()}
        labels.set(id,entry)
      }
      gl.bindTexture(gl.TEXTURE_2D,entry.texture)
      if (entry.text!==text) {
        entry.text = text
        ctx.font = font
        canvas.width = Math.min(384,Math.ceil(ctx.measureText(text).width)+24)
        canvas.height = 40
        entry.aspect = canvas.width/40
        ctx.fillStyle = '#142332'
        ctx.fillRect(0,0,canvas.width,40)
        ctx.fillStyle = '#cafce1'
        ctx.font = font
        ctx.fillText(text,12,29,canvas.width-24)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
      }
      gl.uniform3fv(u.head.location,head)
      gl.uniform1f(u.aspect.location,entry.aspect)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
  }
  function dispose () {
    for (const entry of labels.values()) gl.deleteTexture(entry.texture)
    gl.deleteProgram(program)
  }
  return {draw,dispose}
}
