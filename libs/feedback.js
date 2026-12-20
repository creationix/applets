import { createProgram } from './gl.js'
import { lives } from './hunt.js'
import { maxHearts } from './mobs.js'

export function rumble (pad, strength) {
  if (!pad || !strength) return
  const duration = Math.round(35 + 155 * strength)
  try {
    const motor = pad.vibrationActuator
    const effect = motor?.playEffect
      ? motor.playEffect('dual-rumble', { duration, strongMagnitude: strength, weakMagnitude: strength * .75 })
      : (pad.hapticActuators?.[0] || motor)?.pulse?.(strength, duration)
    effect?.catch(() => {})
  } catch {
    // Haptics can disappear on disconnect or be denied by the browser.
  }
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(uv,0.,1.);
}`
const fragment = `#version 300 es
precision mediump float;
in vec2 uv;
uniform vec3 effect;
uniform vec2 center;
uniform float heat;
uniform bool immersed;
out vec4 color;
void main() {
  float loss = effect.x;
  float pulse = effect.y;
  float radius = length(uv + center);
  float edge = smoothstep(.83 - .65 * loss, 1.25 - .3 * loss, radius);
  float shade = edge * min(.94, loss * 1.14 + pulse * .5);
  vec3 tint = mix(vec3(.018,.02,.045), vec3(.68,.14,.08), effect.z);
  if (immersed) {
    tint = mix(vec3(.025,.39,.65), tint, shade);
    shade = max(shade, .21 + .21*edge);
  }
  if (heat > 0.) {
    vec2 pixel = floor((uv + center) * 38.) / 38.;
    float h = pixel.y + 1. - .18*abs(pixel.x);
    float flame = .11 + .065*sin(pixel.x*24. + heat) + .04*sin(pixel.x*53. - heat);
    float glow = 1. - smoothstep(flame, flame+.15, h);
    tint = mix(tint, vec3(1., .32 + .48*glow, .05), glow);
    shade = max(shade, .82 * glow);
  }
  color = vec4(tint, shade);
}`

export function makeFeedback (gl, blast, game) {
  const { program, uniforms } = createProgram(gl, vertex, fragment)
  const stats = blast ? blast.mobs.stats : game
  const max = blast ? maxHearts : lives
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let previous = max, pending = 0, power = 0, start = -Infinity, hit = -Infinity
  let lastPulse = -Infinity, now = 0, loss = 0
  const eye = [0,0,0]
  if (blast) blast.impact = (p, boom) => {
    const d = Math.hypot(p[0]+.5-eye[0], p[1]+.5-eye[1], p[2]+.5-eye[2])
    pending = Math.max(pending, boom ? 1-d/16 : .15-d/80)
  }
  function update (time, position, pad, sources) {
    now = time
    for (let i = 0; i < 3; i++) eye[i] = position[i]
    if (stats.hearts < previous || (stats.hit && stats.hit !== previousHit)) {
      hit = time
      pending = Math.max(.85, pending)
    }
    previousHit = stats.hit
    previous = stats.hearts
    loss = 1 - previous/max
    if (pending > 0) {
      power = Math.max(pending, strength())
      start = now
      if (time - lastPulse > 110 || hit === time) {
        if (sources) {
          for (const input of sources) {
            if (pending > .2 || input.handedness === 'right') rumble(input.gamepad, pending)
          }
        } else rumble(pad, pending)
        lastPulse = time
      }
      pending = 0
    }
  }
  let previousHit = 0
  function strength () {
    return power * Math.max(0, 1 - (now-start)/320) ** 2
  }
  function shake (vp) {
    const amount = strength()
    if (amount <= .15 || reduced.matches) return
    const dx = Math.cos((now-start)*.091) * amount * .018
    const dy = Math.sin((now-start)*.127 + .6) * amount * .024
    // Offset clip coordinates only. Aim, physics and headset poses don't move.
    for (let i = 0; i < 16; i += 4) {
      vp[i] += vp[i+3]*dx
      vp[i+1] += vp[i+3]*dy
    }
  }
  function draw (projection) {
    const flash = Math.max(0, 1 - (now-hit)/430)
    const pulse = Math.max(flash, strength() * .5)
    const burning = stats.burning > now
    const immersed = stats.airUntil != null
    if (!loss && pulse <= .075 && !burning && !immersed) return
    gl.useProgram(program)
    gl.uniform1i(uniforms.immersed.location, Number(immersed))
    gl.uniform1f(uniforms.heat.location, burning ? (reduced.matches ? 1 : 1 + (now*.007) % (2*Math.PI)) : 0)
    gl.uniform2f(uniforms.center.location, projection?.[8] || 0, projection?.[9] || 0)
    gl.uniform3f(uniforms.effect.location, loss, pulse, flash)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
  }
  return { update, draw, shake, dispose: () => gl.deleteProgram(program) }
}
