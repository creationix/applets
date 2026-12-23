// Two game minutes per real second. Both eyes use the same clock sample.
export const dayLength = 720000
// The moon takes 28 days to go round, falling a little further behind the
// sun each day. A new moon rides beside the sun and a full moon is opposite
// it. A new world's first midnight has a full moon.
export const month = 28
// The start may run past 24 hours: its whole days set the moon's age.
export function makeDay (start = 8) {
  let epoch
  const sun = new Float32Array(3)
  const tint = new Float32Array(3)
  const fog = new Float32Array(3)
  const moonAt = new Float32Array(3)
  const sky = { sun, tint, fog, moonAt, update }
  function update (now, hostHour) {
    epoch ??= now
    // A host sends its whole clock, so guests see the same moon.
    const time = (hostHour ?? start + (now - epoch)*24/dayLength) % (24*month)
    const hour = time % 24
    sky.time = time
    sky.hour = hour
    // 0 is new, a half is full.
    sky.moon = (time/24+month/2-1) % month / month
    sky.night = hour < 6 || hour >= 18
    const angle = (hour-6)*Math.PI/12
    sun[0] = Math.cos(angle)*.8
    sun[1] = Math.sin(angle)
    sun[2] = Math.cos(angle)*.6
    const lag = angle-2*Math.PI*sky.moon
    moonAt[0] = Math.cos(lag)*.8
    moonAt[1] = Math.sin(lag)
    moonAt[2] = Math.cos(lag)*.6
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
