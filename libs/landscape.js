import { simplex2 } from './noise.js'

const clamp = t => Math.max(0, Math.min(1,t))
const smooth = t => clamp(t)**2 * (3-2*clamp(t))

export function landscape (random, dx, dz) {
  // Large-scale masks are sampled in world space. Smaller noise breaks up
  // their edges without changing the forest or mountain at chunk seams.
  function ridge (x,z) {
    const X = x+dx, Z = z+dz
    const rolling = 9 + 5*simplex2(X/57,Z/57) + 2*simplex2(X/21,Z/21)
    // Blend out of the original village terrain into broader regions.
    const blend = smooth((Math.hypot(x-12,z-15)-48)/72)
    const ranges = (1-blend)*simplex2(X/106+8,Z/106) + blend*simplex2(X/330+8,Z/330)
    const foothills = smooth((Math.hypot(x-12,z-15)-22)/17)
    const massif = Math.max(smooth((ranges-.12)/.52), smooth(1-Math.hypot(x+31,z+18)/24))
    const spine = 1-Math.abs(simplex2(X/32,Z/32))
    const rib = 1-Math.abs(simplex2(X/15+7,Z/15))
    const peak = 19 + 10*spine + 2*simplex2(X/12,Z/12) +
      blend*(14*spine*spine + 9*rib + 3*simplex2(X/7,Z/7))
    return Math.max(4, Math.min(53, rolling + (peak-rolling)*massif*foothills))
  }

  function woodland (x,z) {
    const blend = smooth((Math.hypot(x-12,z-15)-48)/72)
    const moisture = (1-blend)*simplex2((x+dx)/72,(z+dz)/72+27) +
      blend*simplex2((x+dx)/240,(z+dz)/240+27)
    const grove = 1-Math.hypot(x+24,z-22)/16
    const meadow = 1-Math.hypot(x-9,z-48)/19
    return Math.min(Math.max(moisture,grove),.8-meadow*1.55)
  }

  function flower (x,z) {
    const garden = Math.hypot(x-4,z-19) < 4.6 || Math.hypot(x-21,z-10) < 4.5
    const patch = simplex2((x+dx)/12,(z+dz)/12)
    const density = garden ? .49 : woodland(x,z) < -.19 ? .36 + .28*patch : .015
    if (random(x,z,201) >= density) return -1
    return Math.floor(random(x,z,202)*4 + patch*2 + 4) % 5
  }

  function bank (h,x,z,cave) {
    if (!cave) return h
    const d = entranceDistance(cave,x,z)
    return d<9 ? Math.round(8+(h-8)*smooth((d-4)/5)) : h
  }
  return { ridge, woodland, flower, bank }
}

export function entranceDistance (cave,x,z) {
  const d = Math.hypot(x-cave.x,z-cave.z)
  return cave.exit ? Math.min(d,Math.hypot(x-cave.exit.x,z-cave.exit.z)) : d
}
