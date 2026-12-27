import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [game='Torrente-Offline.html',dir='qa/torrente/vertigo/actual',mode='check']=process.argv.slice(2)
mkdirSync(dir,{recursive:true})
const errors=[],series=[]
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const baseline=mode==='baseline'
 let first
 for(const rays of baseline?[false]:[true,false]){
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('WARNING:')){errors.push(m.text().slice(0,1500));console.log(errors.at(-1))}})
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  await p.addInitScript(rays=>{
   localStorage.setItem('torrente-rays',JSON.stringify(rays))
   window.requestAnimationFrame=fn=>{window.cb=fn;return 1}
   window.ms=0
   window.tick=(dt=1000/60)=>window.cb(window.ms+=dt)
  },rays)
  await p.goto(pathToFileURL(game).href+'#qa')
  await p.evaluate(async()=>{await document.fonts.ready;document.querySelector('#keys').click()})
  await p.waitForFunction(()=>torrente.mode==='start',null,{polling:100,timeout:60000})
  await p.evaluate(()=>{
   for(let i=0;i<35&&torrente.mode==='start';i++)tick(100)
   if(torrente.mode!=='ride')throw Error('load')
   // Compare the sky from the neutral seated view before leaning over the paddle.
   tick(2)
  })
  const snap=async(name,n=0)=>{
   const info=await p.evaluate(n=>{
    for(let i=0;i<n;i++)tick()
    const {s,t,up,heave,wet,film,airGap,speed,airSpeed,leftWash,rightWash}=torrente.state
    return {s,t,up,heave,wet,film,airGap,speed,airSpeed,leftWash,rightWash,rays:torrente.rays}
   },n)
   if(!baseline)assert.equal(info.rays,rays)
   series.push({name,...info})
   await p.screenshot({path:dir+'/'+name+'.jpg',quality:95})
  }
  await p.evaluate(()=>{torrente.seek(973);for(let j=0;j<20;j++)tick()})
  if(!baseline){
   const image=await p.evaluate(()=>{tick();return document.querySelector('#world').toDataURL()})
   const label=rays?'rayos':'planar'
   writeFileSync(dir+'/'+label+'.png',Buffer.from(image.split(',')[1],'base64'))
   await snap(label)
   if(!rays){
    const diff=await p.evaluate(async inputs=>{
     const c=document.createElement('canvas')
     c.width=1280;c.height=720
     const ctx=c.getContext('2d',{willReadFrequently:true})
     const pixels=[]
     for(const src of inputs){
      const im=new Image()
      im.src=src;await im.decode()
      ctx.drawImage(im,0,0)
      pixels.push(ctx.getImageData(0,0,c.width,c.height).data)
     }
     const [a,b]=pixels
     let pixelsChanged=0,peak=0,sky=0
     for(let i=0;i<a.length;i+=4){
      const d=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))
      if(d>=3){pixelsChanged++;if(i<1280*4*220)sky++}
      peak=Math.max(peak,d)
     }
     return {pixelsChanged,peak,sky}
    },[first,image])
    console.log(diff);series.push(diff)
    assert.ok(diff.pixelsChanged>100&&diff.sky<100,'check ray vs planar')
    await p.close()
    break
   }
   first=image
  }else await p.evaluate(()=>tick())
  await p.evaluate(()=>{
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
   torrente.seek(12)
  })
  await snap('rapidos',66)
  await p.evaluate(()=>torrente.seek(2126))
  await snap('borde',13)
  await p.evaluate(()=>{
   for(let i=0;i<45&&!torrente.state.air;i++)tick(100)
   if(!torrente.state.air)throw Error('No se produjo el salto')
  })
  await snap('vuelo',55)
  await snap('picada',51)
  if(baseline){await p.close();break}
  await p.evaluate(()=>{
   if(!torrente.state.air)throw Error('early landing')
   for(let i=0;i<130&&torrente.state.air;i++)tick()
   if(torrente.state.landing<.5)throw Error('missing impact')
  })
  for(const [name,n] of [['contacto',3],['cortina',6],['rebote',6],['bruma',8],['salida',18],['escurrido',29]])await snap(name,n)
  const checks=await p.evaluate(()=>{
   const click=id=>document.querySelector('#content [data-action="'+id+'"]').click()
   const input=key=>document.querySelector('input[name="'+key+'"]')
   document.querySelector('#pause').click()
   const before=JSON.stringify(torrente.state)
   click('setup')
   const values=[input('rays').checked]
   input('eco').click()
   values.push(input('rays').disabled,!input('rays').checked)
   input('eco').click()
   values.push(!input('rays').disabled,input('rays').checked)
   input('rays').click()
   click('back')
   click('continue')
   for(let i=0;i<28&&torrente.mode==='start';i++)tick(100)
   values.push(!torrente.rays,torrente.mode==='ride',before===JSON.stringify(torrente.state))
   return values
  })
  assert.ok(checks.every(Boolean),JSON.stringify(checks))
  console.log('Ajustes de rayos, modo ligero y reanudación verificados')
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{
 writeFileSync(dir+'/vertigo.json',JSON.stringify(series,null,2))
 await b.close()
}
