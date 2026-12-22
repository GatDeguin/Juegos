// Comparación emparejada en pestañas del mismo Chrome. Alterna el orden de dibujo.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const [label,prev]=process.argv.slice(2)
assert.ok(/^[\w-]+$/.test(label)&&prev)
const out=(process.env.LIZA_REPORTS||'informes/liza')+'/'+label+'/'
const {antes,ahora}=JSON.parse(fs.readFileSync(out+'pruebas.json','utf8'))
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const pages=[],errors=[],rows=[]
const count=16,rounds=10
try{
  for(const [file,expected] of [[prev,antes],['docs/Liza.html',ahora]]){
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),expected.sha256)
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
    pages.push(p)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    await p.addInitScript(()=>{
      window.seed=n=>{let x=n;Math.random=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)}
      seed(323215);window.PERFIL='alto'
    })
    await p.goto(pathToFileURL(file).href+'#quieto')
    await p.waitForFunction(()=>window.LISTO,null,{timeout:150000})
    const gpu=await p.evaluate(()=>{
      seed(7373)
      const run=Game.run=START()
      Post.grano=0;Opc.sangre=false
      input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
      input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8)
      Game.st='fight';Game.modo='torneo';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
      Game.nuevo(RIVALS[6],{...RIVALS[2].gear},'armas',{amb:'ocaso'})
      Game.fv=1;Game.en.zz=1.26;Game.en.set('guardia');Game.en.next=.45;Game.en.colocar()
      Game.show(null)
      seed(11234)
      const gl=renderer.getContext(),pixel=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      let clock=0
      window.batch=n=>{
        sync()
        const t=performance.now()
        for(let i=0;i<n;i++){seed(15432+clock++);Game.tick(1/60,Game.clock*1000);dibujar(1/60)}
        sync()
        const ms=(performance.now()-t)/n
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||canvas.width!==1280||canvas.height!==720)throw Error('WebGL no comparable')
        return {ms,pose:Game.en.p[3].toArray(),state:Game.st}
      }
      Post.warm=1;window.batch(16)
      return Game.gpu
    })
    assert.equal(gpu,expected.gpu)
  }
  for(let round=0;round<rounds;round++){
    const pair=[]
    for(const i of round%2?[1,0]:[0,1]){
      await pages[i].bringToFront()
      pair[i]=await pages[i].evaluate(n=>batch(n),count)
    }
    const [a,b]=pair
    assert.equal(a.state,b.state)
    assert.ok(a.pose.every((x,i)=>Math.abs(x-b.pose[i])<.001))
    rows.push({round,first:round%2,antes:a.ms,ahora:b.ms,state:a.state})
  }
  assert.deepEqual(errors,[])
  const median=k=>{
    const a=rows.map(r=>r[k]).sort((a,b)=>a-b)
    return (a[rounds/2-1]+a[rounds/2])*.5
  }
  const stats={count,rounds,antes:median('antes'),ahora:median('ahora'),gpu:ahora.gpu}
  console.log(stats)
  fs.writeFileSync(out+'rendimiento.json',JSON.stringify({stats,rows,errors},null,2)+'\n')
}finally{await browser.close()}
