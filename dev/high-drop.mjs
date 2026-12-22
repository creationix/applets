// Run on ryze against a live Craft preview. See dev/README.md.
// Disposable, signed-out contexts keep the room and save isolated.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const origin = new URL(process.argv[2]).origin
assert.match(origin, /^https:\/\/craft---[a-z0-9-]+\.revision\.site$/, 'Pass a Craft preview URL')
const browser = await chromium.launch({
  channel:'chrome', args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
})
const errors = []

async function open (code) {
  const page = await browser.newPage({viewport:{width:480,height:320},serviceWorkers:'block'})
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    // Ignore any controllers attached to the test machine.
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    window.times = {}
  })
  // Instrument only this test's page, with no hooks in the deployed game.
  async function instrument (path, edits) {
    await page.route('**/'+path,async route=>{
      const response = await route.fetch()
      let body = await response.text()
      for (const [anchor,extra] of edits) {
        assert.ok(body.includes(anchor),'Update the test hook in '+path+' at '+anchor)
        body = body.replace(anchor,anchor+extra)
      }
      await route.fulfill({response,body})
    })
  }
  await instrument('fly/app.js',[['makeScene(gl).then(scene => {','window.scene=scene;']])
  await instrument('libs/chunk.js',[
    ['busy = true\n    publish()', '; window.previewBatch=!!prediction'],
    ['columns.set(id,column)', "; if(window.previewBatch && id==='0,1') window.times.previewUpload ??= Date.now()"]
  ])
  await page.goto(origin+'/fly/?view=5&seed=dive&coop='+encodeURIComponent(code))
  await page.waitForFunction(()=>window.scene?.coop?.synced && scene.blast.loaded(12,23))
  return page
}

async function observe (page) {
  await page.waitForFunction(()=>[[-19,23],[43,23],[12,-8],[12,54]].every(([x,z])=>scene.blast.loaded(x,z)))
  await page.evaluate(()=>{
    const game=scene.blast
    // Record collision changes only at voxels that started solid.
    const rim=[[-19,23],[43,23],[12,-8],[12,54]].map(([x,z])=>{
      const y=[2,1,0,3,4,5,6,7,8].find(y=>scene.solid(x,y,z))
      if (y===undefined) throw Error('No solid rim sample. Check the dive seed.')
      return [x,y,z]
    })
    if (!scene.solid(12,8,23)) throw Error('Landing site changed. Check the dive seed.')
    const update=game.update, burst=game.impact, blast=game.liquids.blast
    game.update=(...args)=>{
      if (args[4]?.fall>1000) {
        times.touchdown=Date.now()
        times.distance=Math.round(args[4].fall)
      }
      return update(...args)
    }
    game.impact=(p,boom)=>{
      if (boom && p[0]===12 && p[1]===8 && p[2]===23) times.burst ??= Date.now()
      return burst?.(p,boom)
    }
    game.liquids.blast=(p,r)=>{
      if (r===39) times.authoritative ??= Date.now()
      return blast(p,r)
    }
    function sample () {
      if (!scene.solid(12,7,23)) times.floor ??= Date.now()
      if (times.floor && rim.every(p=>!scene.solid(...p))) times.rim=Date.now()
      else requestAnimationFrame(sample)
    }
    sample()
  })
}

try {
  const host=await open('new')
  const guest=await open(await host.evaluate(()=>scene.coop.room.code))
  await host.waitForFunction(()=>scene.coop.players.size===1)
  await observe(host)
  await observe(guest)
  await guest.evaluate(()=>{
    scene.blast.gear.equipped.add('comet')
    scene.blast.quest.warp=[12,2057,23]
  })
  await guest.waitForFunction(()=>times.touchdown,null,{timeout:60000})
  const start=await guest.evaluate(()=>times.touchdown)
  for (const [name,page] of [['guest',guest],['host',host]]) {
    await page.waitForFunction(()=>times.rim && times.authoritative,null,{timeout:15000})
    const result=await page.evaluate(()=>({...times,synced:scene.coop.synced}))
    assert.ok(result.synced)
    if (name==='guest') assert.equal(result.distance,2048)
    const elapsed={}
    for (const key of ['burst','previewUpload','authoritative','floor','rim']) {
      if (key==='previewUpload' && !result[key]) continue
      assert.ok(result[key],name+' missing '+key)
      elapsed[key]=result[key]-start
    }
    console.log(name,'ms from guest touchdown',elapsed)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
