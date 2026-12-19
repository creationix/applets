import makeSky from './sky.js'
import makeWorld from './chunk.js'
import { makeHunt } from './hunt.js'
import { makeHuntView } from './hunt-view.js'

export default async function makeScene (gl) {
  const sky = await makeSky(gl, '../imgs/blue-sky.webp')
  const game = new URLSearchParams(location.search).has('hunt') ? makeHunt() : null
  const world = await makeWorld(gl, !!game)
  const hunt = game && makeHuntView(gl, game)
  return {
    game,
    update (eye, feet, replay) {
      world.update(eye)
      if (!game) return false
      const reset = game.update(world.columns, feet, performance.now(), replay)
      hunt.update()
      return reset
    },
    solid: world.solid,
    draw (viewProjection, positions) {
      world.draw(viewProjection, positions)
      sky.draw(viewProjection)
      hunt?.draw(viewProjection, positions)
    },
    dispose () {
      hunt?.dispose()
      world.dispose()
      sky.dispose()
    }
  }
}
