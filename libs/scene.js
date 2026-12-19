import makeSky from './sky.js'
import makeWorld from './chunk.js'

export default async function makeScene (gl) {
  const sky = await makeSky(gl, '../imgs/blue-sky.webp')
  const world = await makeWorld(gl)
  return {
    update: world.update,
    solid: world.solid,
    draw (viewProjection, positions) {
      world.draw(viewProjection, positions)
      sky.draw(viewProjection)
    },
    dispose () {
      world.dispose()
      sky.dispose()
    }
  }
}
