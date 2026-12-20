// Two game minutes per real second. Both eyes use the same clock sample.
export const dayLength = 720000
export function makeDay (start = 8) {
  let epoch
  const sun = new Float32Array(3)
  const tint = new Float32Array(3)
  const fog = new Float32Array(3)
  const sky = { sun, tint, fog, update }
  function update (now, hostHour) {
    epoch ??= now
    const hour = hostHour ?? (start + (now - epoch)*24/dayLength) % 24
    sky.hour = hour
    sky.night = hour < 6 || hour >= 18
    const angle = (hour-6)*Math.PI/12
    sun[0] = Math.cos(angle)*.8
    sun[1] = Math.sin(angle)
    sun[2] = Math.cos(angle)*.6
    const t = Math.min(1, Math.max(0, (sun[1]+.26)/.52))
    const light = t*t*(3-2*t)
    const dusk = 4*light*(1-light)
    tint[0] = .24+.76*light+.29*dusk
    tint[1] = .32+.68*light-.07*dusk
    tint[2] = .52+.48*light-.20*dusk
    fog[0] = .045+.695*light+.56*dusk
    fog[1] = .074+.766*light+.04*dusk
    fog[2] = .17+.75*light-.19*dusk
  }
  return sky
}
