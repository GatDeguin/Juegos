import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Reloj real y perfil nuevo. Leer después del volumen de usuario sin cambiar
// la ruta de audio, el silencio del sistema, el micrófono ni la cámara.
const web=process.argv.includes('--web')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,240)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
  await p.addInitScript(()=>{
    const routes=new Set(),connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(to,...args){
      if(to===this.context.destination)routes.add(this)
      return connect.call(this,to,...args)
    }
    let sources=0
    for(const type of [AudioBufferSourceNode,OscillatorNode]){
      const start=type.prototype.start
      type.prototype.start=function(...args){sources++;return start.apply(this,args)}
    }
    window.probe={
      count:()=>sources,
      attach(){
        const a=vectorTest.audio,ctx=a.context,master=a.master
        const split=ctx.createChannelSplitter(2)
        master.connect(split)
        const meters=[0,1].map(i=>{
          const meter=ctx.createAnalyser()
          meter.fftSize=2048
          split.connect(meter,i)
          return meter
        })
        const samples=new Float32Array(2048)
        this.measure=async()=>{
          if(a.context!==ctx||a.master!==master||ctx.state!=='running'||routes.size!==1||!routes.has(master))
            throw Error('Se perdió el contexto o existe otra salida sin control maestro')
          const sum=[0,0]
          let peak=0
          for(let n=0;n<6;n++){
            await new Promise(ok=>setTimeout(ok,42))
            for(const [i,meter] of meters.entries()){
              meter.getFloatTimeDomainData(samples)
              for(const v of samples){sum[i]+=v*v;peak=Math.max(peak,Math.abs(v))}
            }
          }
          const [left,right]=sum.map(x=>Math.sqrt(x/(samples.length*6)))
          return {left,right,peak,volume:a.volume}
        }
      }
    }
  })
  await p.goto(pathToFileURL((web?'docs/':'')+'VectorZero-Webcam.html').href+'#qa')
  await p.evaluate(()=>document.fonts.ready)
  const rows={}
  const waitFor=id=>p.waitForFunction(id=>window.vectorTest.page===id,id)
  const click=async(key,id)=>{
    await p.locator('#ui [data-a="'+key+'"]').click()
    await waitFor(id)
  }
  const measure=async(label,silent=false,settle=150)=>{
    await p.waitForTimeout(settle)
    const row=rows[label]=await p.evaluate(()=>probe.measure())
    assert.ok(Number.isFinite(row.peak)&&row.peak<1,label+' fuera de rango')
    assert.ok(silent?row.volume===0&&row.peak<.00001:row.volume>0&&Math.min(row.left,row.right)>.00005,
      label+' '+JSON.stringify(row))
  }
  await click('modes','select')
  await p.waitForFunction(()=>window.vectorTest.audio.context?.state==='running')
  await p.evaluate(()=>probe.attach())
  await measure('primerGesto',false,15)
  const missing=await p.evaluate(async()=>await vectorTest.audio.ready)
  assert.deepEqual(missing,[],'No se decodificaron todas las fuentes')
  await measure('modos',false,510)
  const before=await p.evaluate(()=>probe.count())
  await click('home','home')
  await click('settings','settings')
  assert.ok(await p.evaluate(()=>probe.count())>before,'Navegación sin eventos sonoros')
  await measure('ajustes')
  const range=p.locator('[data-key="volume"]')
  await range.fill('0')
  await measure('silencio',true)
  await click('back','home')
  await measure('navegacionSilenciosa',true)
  await click('settings','settings')
  await range.fill('0.56')
  await measure('recuperado')
  await p.evaluate(()=>vectorTest.audio.setHidden(true))
  await p.waitForTimeout(380)
  const hidden=await p.evaluate(()=>probe.measure())
  assert.equal(hidden.volume,.56)
  assert.ok(hidden.peak<.00001,'Audio con la pestaña oculta')
  await p.evaluate(()=>vectorTest.audio.setHidden(false))
  await measure('visible')
  assert.equal(rows.visible.volume,.56)
  await click('back','home')
  await click('continue','play')
  await measure('partida')
  await p.keyboard.press('Escape')
  await waitFor('pause')
  const time=await p.evaluate(()=>{
    const n=probe.count()
    vectorTest.audio.play('shot',.68,0)
    if(probe.count()!==n)throw Error('Disparo de combate activo en pausa')
    return vectorTest.g.t
  })
  await measure('pausa',false,750)
  assert.equal(await p.evaluate(()=>vectorTest.g.t),time)
  await click('settings','settings')
  await range.fill('0')
  await click('back','pause')
  await measure('pausaSilenciosa',true)
  await click('settings','settings')
  await range.fill('0.56')
  await click('back','pause')
  await click('play','play')
  await measure('reanudar',false,410)
  assert.equal(rows.reanudar.volume,.56)
  assert.ok(await p.evaluate(()=>vectorTest.g.t)>time)
  await p.waitForFunction(()=>vectorTest.g.phase==='fight')
  const shots=await p.evaluate(()=>vectorTest.g.file.shots)
  await p.mouse.click(640,353)
  await p.waitForFunction(n=>vectorTest.g.file.shots>n,shots)
  await measure('disparo',false,0)
  assert.deepEqual(errors,[])
  console.log(web?'Web':'Portátil',Object.entries(rows).map(([key,{left,right,peak}])=>
    key+' L/R/P '+[left,right,peak].map(v=>v.toFixed(5)).join('/')).join('\n'))
}finally{await browser.close()}
