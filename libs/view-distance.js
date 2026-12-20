// Measure delivered frames, including worker uploads. A sustained slowdown
// lowers the ceiling for this session so a borderline device won't oscillate.
export function viewDistance (requested, xr, cores, memory) {
  const fixed = Number(requested)
  if (Number.isInteger(fixed) && fixed >= 5 && fixed <= 12) return () => fixed
  let ceiling = cores < 6 || memory <= 4 ? 5 : xr ? 8 : 12
  let radius = 5, last, elapsed = 0, frames = 0
  return now => {
    const dt = now-last
    last = now
    if (!(dt>0 && dt<250)) return radius
    elapsed += dt
    if (++frames >= 150) {
      const ms = elapsed/frames
      if (ms < (xr ? 14.6 : 18.5)) radius = Math.min(ceiling,radius===5 ? 8 : 12)
      if (ms > (xr ? 16 : 24) && radius>5) {
        ceiling = radius = radius>8 ? 8 : 5
      }
      frames = elapsed = 0
    }
    return radius
  }
}
