import { slotY } from './height.js'
import { createProgram, instances } from './gl.js'

// Nearby flowers share one instance buffer and one draw per eye. They
// don't add faces to the terrain mesh or obstruct movement and mining.
const vertex = `#version 300 es
in vec4 flower;
uniform mat4 vp;
uniform vec3 eye;
out vec2 uv;
flat out int kind;
void main () {
  vec3 p = flower.xyz - eye;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 right = normalize(vec3(-p.z, 0., p.x) + vec3(.0001,0.,0.));
  float scale = (1.-smoothstep(31.,46.,length(p)))*(.49+.045*flower.w);
  p += right*(corner.x-.5)*scale*.78;
  p.y += corner.y*scale;
  gl_Position = vp*vec4(p,1.);
  uv = corner;
  kind = int(flower.w);
}`
const fragment = `#version 300 es
precision mediump float;
in vec2 uv;
flat in int kind;
uniform vec3 tint;
out vec4 color;
void main () {
  vec2 pixel = floor(uv*vec2(9.,12.));
  float x = abs(pixel.x-4.), y = abs(pixel.y-8.);
  vec3 petals[5] = vec3[5](vec3(1.,.22,.2),vec3(1.,.76,.05),vec3(.99,.97,.91),
    vec3(.64,.39,1.),vec3(1.,.39,.68));
  vec3 c;
  if (max(x,y)<=1.) c = vec3(1.,.55,.02);
  else if (max(x,y)<=3. && x+y<=4.) c = petals[kind];
  else if (pixel.y<=5. && x==0.) c = vec3(.15,.48,.08);
  else if (pixel.y<5. && x<=3. && abs(pixel.y-x-1.)<=.5) c = vec3(.42,.76,.12);
  else discard;
  color = vec4(c*tint,1.);
}`

export function makeFlowers (gl, columns) {
  const { program, attributes, uniforms } = createProgram(gl,vertex,fragment)
  const batch = instances(gl,attributes,[['flower',4]],4096)
  const { data } = batch
  let dirty = true, count = 0
  function draw (vp, eye, tint, cx, cz) {
    if (dirty) {
      dirty = false
      count = 0
      const left = cx*16, back = cz*16
      for (const column of columns.values()) {
        const { flowers,x,z } = column
        if (Math.abs(x-cx)>3 || Math.abs(z-cz)>3) continue
        for (let i=0; i<flowers.length && count<data.length; i+=2) {
          const slot = flowers[i]
          data[count++] = x*16-left+(slot&15)+.28+((slot*13)%47)*.01
          data[count++] = slotY(slot)+1
          data[count++] = z*16-back+((slot>>4)&15)+.28+((slot*17)%43)*.01
          data[count++] = flowers[i+1]
        }
      }
      batch.upload(count)
    }
    if (!count) return
    gl.useProgram(program)
    gl.uniformMatrix4fv(uniforms.vp,false,vp)
    gl.uniform3fv(uniforms.tint,tint)
    gl.uniform3f(uniforms.eye,eye[0]-cx*16,eye[1],eye[2]-cz*16)
    batch.draw(count,4,gl.TRIANGLE_STRIP)
  }
  function dispose () {
    batch.dispose()
    gl.deleteProgram(program)
  }
  return { draw, dispose, refresh () { dirty = true } }
}
