// WebGL2. Checks every RGBA map produced by the booth texture baker in an isolated page.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const files=process.argv.slice(2)
if(!files.length)files.push('Feria-Nocturna-Offline.html')
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
let ref
try{
 for(const file of files){
  const p=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  const tag='cG(A),eI("preparacion").value=3'
  const html=readFileSync(file,'utf8').replace(tag,
    'window.t0Bake=performance.now(),cG(A),window.bake={ms:performance.now()-t0Bake,T:q.T},await new Promise(()=>{}),eI("preparacion").value=3')
  assert.ok(html.includes('window.t0Bake='))
  p.setDefaultTimeout(130000)
  await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html; charset=utf-8'}):r.abort())
  await p.goto('https://feria.invalid/')
  await p.waitForFunction(()=>window.bake)
  const {ms,checks}=await p.evaluate(async()=>{
    const checks={}
    for(const [id,m] of Object.entries(bake.T))for(const k of ['map','normal','orm']){
     const {data,width,height}=m[k].image
     const bytes=await crypto.subtle.digest('SHA-256',data)
     checks[id+'/'+k]=[width,height,Array.from(new Uint8Array(bytes)).join('-')]
    }
    return {ms:bake.ms,checks}
  })
  await p.close()
  assert.deepEqual(errors,[])
  const maps=Object.keys(checks)
  assert.equal(maps.length,54)
  console.log(file,{ms,maps:maps.length})
  if(ref)assert.deepEqual(maps.filter(key=>JSON.stringify(ref[key])!==JSON.stringify(checks[key])),[])
  ref=checks
 }
}finally{await browser.close()}
