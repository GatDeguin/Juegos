import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// El ajuste de perfil y los insertos se construyen después de las piezas
// de taller. Verificar el resultado cuantizado en sus respectivos pivotes.
const parts=JSON.parse(readFileSync('src/vector02/parts.json'))
const spec=JSON.parse(readFileSync('tools/vector02-parts/parts.json'))
for(const [group,s] of Object.entries(spec.parts)){
 if(!/^2[5-9]_/.test(group))continue
 const box=s.fitted_envelope??s.envelope
 let total=0
 for(const {prefix:key,pivot} of s.items){
   const bytes=Buffer.from(parts[key].v,'base64')
   total+=Buffer.from(parts[key].i,'base64').length/6
   for(let i=0;i<bytes.length;i+=10){
     const point=[0,4,2].map((n,k)=>pivot[k]+bytes.readInt16LE(i+n)*(k===1?-1:1)/60000)
     point.forEach((v,j)=>assert.ok(v>=box.min[j]-.0006&&v<=box.max[j]+.0006,key+' fuera de asiento '+point))
   }
 }
 assert.ok(total<=(s.budget??14000))
 console.log(group,total)
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1600,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,240)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-340))})
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await p.goto(pathToFileURL((process.argv.includes('--web')?'docs/':'')+'VectorZero-Webcam.html').href+'#qa')
 await p.evaluate(()=>document.fonts.ready)
 const result=await p.evaluate(async()=>{
   const v=window.vectorTest
   const check=(x,msg)=>{if(!x)throw Error(msg)}
   const cases=[]
   let first=null
   for(const [quality,reduced,mission] of [[2,false,0],[0,true,0],[2,false,29]]){
     v.prefs.quality=quality;v.prefs.native=true;v.prefs.reduced=reduced
     v.begin(v.checkpoint(mission,1))
     const {g,view:w}=v
     for(let i=0;i<378;i++)g.update(1/120,{aim:{x:.5,y:.5},covered:false,swap:-1})
     check(!w.portrait,'La partida no necesita un retrato')
     g.armory=3
     for(const slot of [0,1,2,3]){
       g.slot=slot;g.cover=1;g.reload=.48;v.paint()
       const hands=[]
       w.hand.root.traverseVisible(m=>{if(m.name==='Vector/vbracer')hands.push(m)})
       check(hands.length===2&&hands[0].geometry===hands[1].geometry,'Par de brazales '+slot)
       check(hands.every(m=>m.matrixWorld.elements.every(Number.isFinite)),'Muñecas')
     }
     const before=[g.t,g.phase,g.hp,g.slot,g.reload].join()
     const render=w.gl.render.bind(w.gl)
     let frames=0,pose,flight,wet,births
     w.gl.render=(s,c)=>{
       const head=s.getObjectByName('Vector/vhelm')
       if(head){
         frames++
         for(const id of ['vhelm','vchest','vface','vscarf']){
           const obj=s.getObjectByName('Vector/'+id),mat=obj.material
           check(mat.isMeshPhysicalMaterial&&mat.vertexColors&&obj.geometry.hasAttribute('finish'),'Faltan materiales de taller '+id)
           check(!obj.geometry.hasAttribute('uv')&&!mat.map&&!('tint' in mat.userData)&&!('poster' in mat.userData),'Proyección de portada en '+id)
         }
         check(s.getObjectByName('Vector/vhinge').parent===head.parent,'Eje de la sien')
         check(s.getObjectByName('Vector/vrivet').parent===head.parent.parent,'Rejilla')
         check(s.getObjectByName('Vector/vwear')&&s.getObjectByName('Vector/vnick'),'Esmalte')
         pose=head.parent.rotation.toArray().join()
         flight=s.getObjectByName('Vector/vscarf').material.userData.nodes.at(-1).toArray().join()
         wet=head.material.userData.rainFilm.value
         births=s.children.find(x=>x.geometry?.attributes?.birth).geometry.attributes.birth.array.join()
       }
       return render(s,c)
     }
     document.getElementById('pause').click()
     const initial=pose,cloth=flight
     if(!first)first=births
     check(first===births,'Origen de lluvia tras reiniciar')
     for(let i=1;i<=36;i++)w.vectorPortrait(g,i/30,false)
     check(v.page==='pause'&&before===[g.t,g.phase,g.hp,g.slot,g.reload].join(),'La pausa alteró la partida')
     check((pose===initial)===reduced&&(flight===cloth)===reduced,'Movimiento reducido')
     check(!reduced||frames===1,'Redibujado con movimiento reducido')
     check(wet===Number(mission===0),'Lluvia en el sector equivocado')
     await v.act('controls');await v.act('back');await v.act('play')
     check(v.page==='play'&&w.hand.root.visible,'Reanudar')
     v.paint()
     if(mission===29){
       g.phase='clear';g.file.finished=true;g.file.index=30;v.summary()
       check(v.page==='result'&&w.portrait,'Resumen')
     }
     check(w.gl.getContext().getError()===0,'Error WebGL')
     w.gl.render=render
     await v.act('home')
     check(!w.portrait,'Recursos de pausa retenidos')
     cases.push({quality,reduced,mission,frames,wet})
   }
   return cases
 })
 assert.deepEqual(errors,[])
 console.log(result)
}finally{await browser.close()}
