// Run with Bun from the repository root. Both wrappers use the same local
// document. Blob workers avoid file-origin module and fetch restrictions.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const read = file => readFileSync(file,'utf8')
const data = (file,type) => 'data:'+type+';base64,'+readFileSync(file).toString('base64')
const tiles = data('imgs/minecraft-block-textures.webp','image/webp')
const sky = data('imgs/blue-sky.webp','image/webp')
const sound = data('libs/craft.mp3','audio/mpeg')
const wasm = data('libs/mesh.wasm','application/wasm')
let worker
async function bundle (entry) {
  const result = await Bun.build({
    entrypoints:[entry], target:'browser', format:'iife', minify:true,
    external:['/_revision/*'],
    plugins:[{name:'local assets',setup(build){
      build.onLoad({filter:/\.js$/},({path})=>{
        const contents = read(path)
          .replace("new URL('./mesh.wasm', import.meta.url)",JSON.stringify(wasm))
          .replace("new URL('./craft.mp3',import.meta.url)",JSON.stringify(sound))
          .replace("new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' })",
            ()=>"new Worker(URL.createObjectURL(new Blob(["+JSON.stringify(worker)+"],{type:'text/javascript'})))")
          .replaceAll('../imgs/minecraft-block-textures.webp',tiles)
          .replaceAll('../imgs/blue-sky.webp',sky)
          .replaceAll('new URLSearchParams(location.search)','new URLSearchParams(window.craftOptions)')
          .replace('navigator.onLine === false','true')
          .replace("navigator.serviceWorker?.register","undefined?.register")
        return {contents,loader:'js'}
      })
    }}]
  })
  if (!result.success) throw new AggregateError(result.logs)
  return result.outputs[0].text()
}
worker = await bundle('./libs/terrain-worker.js')
const game = await bundle('./fly/app.js')
const tvScript = '<script>'+read('fly/tv.js')+'</script>'
// The apps show their own copy of the website's privacy page.
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;')
const privacy = '<dialog id="privacy" style="max-width:680px;background:#172737;color:white"><button autofocus style="width:auto;margin:0;padding:10px 20px" onclick="this.parentNode.close()">Close</button>'+
  '<pre style="white-space:pre-wrap;text-align:left;font:15px/1.5 system-ui">'+escape(read('privacy.md').replace(/^#+ /gm,''))+'</pre></dialog>'+
  '<script>document.addEventListener("click",e=>{if(e.target.closest?.(\'a[href="/privacy"]\')){e.preventDefault();document.getElementById("privacy").showModal()}})</script>'
const html = read('fly/index.html')
  .replace('<script src="/fly/tv.js"></script>',()=>tvScript)
  .replace(/<link [^>]*>/g,'')
  .replace('<head>',()=>'<head><meta name="version" content="'+(process.env.CRAFT_VERSION || 'package').replace(/[^\w.+-]/g,'').slice(0,40)+'">')
  .replaceAll('../imgs/minecraft-block-textures.webp',tiles)
  .replace(/<script type="module" src="[^"]+"><\/script>/g,'')
  .replace('href="/app/">← Game lobby','href="index.html">← Game menu')
  .replace('</body>',()=>privacy+'<script>'+read('native/input.js')+';\n'+game.replaceAll(/<\/script/gi,'<\\/script')+'</script></body>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/game.html',html)
const solo = await bundle('./native/solo.js')
for (const [file,source] of [['index','native/index.html'],['tv','native/android/home.html']]) {
  const script = solo+';'+read('fly/menu-pad.js')+(file==='tv' ? ';'+read('fly/tv.js') : '')
  writeFileSync('dist/'+file+'.html',read(source).replace('</html>',()=>privacy+'<script>'+script+'</script></html>'))
}
