import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'

const spec=JSON.parse(readFileSync('tools/vector02-parts/parts.json','utf8'))
const parts=JSON.parse(readFileSync('src/vector02/parts.json','utf8'))
// La cuantización puede conservar el área de una cara invertida. Verificar
// también la orientación contra las normales divididas de los tres bucles.
function checkWinding(key){
 const {i,v}=parts[key],indices=Buffer.from(i,'base64'),points=Buffer.from(v,'base64')
 const xyz=j=>[0,2,4].map(k=>points.readInt16LE(j+k))
 for(let p=0;p<indices.length;p+=6){
  const offsets=[0,2,4].map(k=>10*indices.readUInt16LE(p+k))
  const [a,b,c]=offsets.map(xyz),[u,w,r]=b.map((n,j)=>n-a[j]),[l,h,t]=c.map((n,j)=>n-a[j])
  const normal=[w*t-r*h,r*l-u*t,u*h-w*l]
  const outward=off=>normal.reduce((d,n,k)=>d+n*points.readInt8(off+6+k),0)>0
  assert.ok(offsets.every(outward),key+' · cara '+p/6+' invertida o degenerada')
 }
}
const names=[]
let faces=0
for(const [name,group] of Object.entries(spec.parts)){
 const n=parseInt(name)
 if(n<41||n>46)continue
 let total=0
 for(const item of group.items){
  const key=item.prefix
  if(n!==45)names.push(key)
  const count=Buffer.from(parts[key].i,'base64').length/6
  if(n===46)checkWinding(key)
  if(n===45)assert.ok(count>=750&&count<=1300,key)
  total+=count
 }
 assert.ok(total<=(n===45?4600:n===46?6800:14000),name)
 faces+=total
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-270))})
 await p.goto(pathToFileURL((process.argv.includes('--local')?'':'docs/')+'VectorZero-Webcam.html').href+'#qa')
 await p.waitForFunction(()=>window.vectorTest)
 const result=await p.evaluate(()=>{
  const v=window.vectorTest
  const seen=new Set(),inverted=[]
  let checks=0,doors=0,sliding=0
  const test=(ok,label)=>{if(!ok)throw Error(label)}
  for(let n=0;n<33;n++){
   const i=n<30?n:n-12,route=n<30?1:2
   v.prefs.quality=(n+Math.floor(n/3))%3
   v.begin(v.checkpoint(i,route))
   if(v.page==='brief')v.act('play')
   const {g,view}=v,root=view.scene
   const entry=name=>root.getObjectByName('Línea 07 / '+name)
   const signature=['truss','hoist','vent','doglock',g.sector.s<2?'awning':'crest','crest',route===2?'array':'winch','pump','fiber','coil'][g.sector.m]
   test(entry(signature),n+' · falta '+signature)
   const {m,waves}=g.sector,d=g.access,{x,z,w}=d
   const graphic=root.getObjectByName('Línea 07 · gráfica ambiental')
   if([0,1].includes(m)||(m===6&&route===1)||i===12||m===9){
    test(graphic?.material.map?.isCanvasTexture,n+' · sin gráfica física')
    const a=graphic.geometry.getAttribute('position'),uv=graphic.geometry.getAttribute('uv')
    for(let j=0;j<a.count;j+=4){
     const dx=a.getX(j+1)-a.getX(j),dz=a.getZ(j+1)-a.getZ(j)
     const nx=-dz,nz=dx
     test(nx*a.getX(j)+nz*a.getZ(j)<0,n+' · cartel invertido')
     test(uv.getX(j+1)>uv.getX(j)&&uv.getY(j+2)>uv.getY(j),n+' · texto reflejado')
    }
   }
   if(m===0||m===9)test(entry('board')?.count===1,n+' · falta tablero')
   if(m===1&&v.prefs.quality>0)test(entry('camlock')?.count>=2,n+' · faltan cierres')
   test(entry('drain')||entry('runner'),n+' · piso')
   const guides=entry('guide'),sheets=entry('slat'),lock=root.getObjectByName('Línea 07 · bloqueo de puerta')
   const fitted=waves.length>0&&m!==9
   const slide=fitted&&m!==2&&m!==4,reverse=i===11||i===16
   const near=(a,b,what)=>test(Math.abs(a-b)<1e-5,n+' · '+what+' ('+a+' vs '+b+')')
   test((guides?.count??0)===(fitted?2:0),n+' · carriles')
   test((sheets?.count??0)===(slide?4:0),n+' · hojas')
   test(!!lock===(fitted&&!reverse),n+' · señal de bloqueo')
   if(lock){
    near(lock.position.x,x,'centro de bloqueo')
    near(lock.position.z,z+.616,'profundidad de bloqueo')
   }
   if(fitted)doors++
   if(slide)sliding++
   if(reverse)inverted.push(i)
   const {phase,transition,wave}=g,initial=d.open
   const coils=entry('coil')?.instanceMatrix.array
   const rest=coils?.slice()
   function step(open,clear=false){
    g.phase=clear?'clear':'fight'
    g.transition=clear ? .74 : 0
    d.open=open
    view.world.update(3,0,1,0,g,[])
    view.bays.update()
    // En Desacople y Cerco las hojas arrancan retiradas y cierran al salir.
    const travel=reverse?(clear?0:g.wave===0?1:open):clear?1:open
    for(let side=0;side<2&&fitted;side++){
     const sign=side?1:-1,a=guides.instanceMatrix.array,k=16*side
     near(a[k+12],x+sign*(w*.5+.431),'carril lateral')
     near(a[k+14],z+.574,'profundidad de carril')
     if(!slide)continue
     const b=sheets.instanceMatrix.array,width=w*.25
     for(let j=0;j<2;j++){
      const h=16*(2*side+j)
      const start=(j+.5)*width,end=2.5*width+.032
      near(b[h+12],x+sign*(start+(end-start)*travel),'hoja '+(side*2+j)+' con apertura '+open)
      near(b[h+13],.82,'altura de hoja')
      near(b[h+14],z+.411-j*.133,'capa de hoja')
      near(b[h]*1.6,width-.087,'ancho rígido')
      checks++
     }
    }
    if(coils){
     let lifted=0
     for(let k=0;k<coils.length;k+=16){
      const radial=Math.abs(rest[k+14]+14.665)<.001
      if(radial)lifted++
      near(coils[k+13],rest[k+13]+(radial?4.36*(open-initial):0),'alzado de bobina')
     }
     test(lifted===9,n+' · bobinas radiales')
    }
   }
   const cycle=[0,.13,.35,1,0]
   g.wave=0
   for(const open of cycle)step(open)
   step(0,true)
   if(reverse){
    g.wave=1
    for(const open of cycle)step(open)
   }
   Object.assign(g,{phase,transition,wave})
   d.open=initial
   view.bays.update()
   for(let k=0;k<350;k++)g.update(1/120,{aim:{x:.55,y:.41},swap:-1,covered:true})
   v.paint()
   root.traverse(o=>{
    if(!o.name.startsWith('Línea 07 / '))return
    seen.add(o.name.split(' / ')[1])
    test(o.material.isMeshStandardMaterial&&o.material.vertexColors&&o.geometry.attributes.finish?.itemSize===4,o.name+' · material')
    const a=o.instanceMatrix.array
    test(a.every(Number.isFinite),o.name+' · matriz inválida')
    if(o===entry('coil')){
     const verts=o.geometry.attributes.position
     for(let j=0;j<o.count;j++)for(let k=0;k<verts.count;k++){
      const e=j*16
      test(a[e+1]*verts.getX(k)+a[e+5]*verts.getY(k)+a[e+9]*verts.getZ(k)+a[e+13]>=-.0006,'bobina bajo el piso')
     }
    }
   })
   if(i===29){
    view.world.update(3,0,1,2,g,[])
    test(entry('coil').material.userData.power.value<.02&&entry('board').material.userData.power.value<.02&&graphic.material.color.r<.02,'apagado')
   }
   test(!view.gl.getContext().getError(),n+' · error WebGL')
  }
  return {seen:[...seen].sort(),doors,sliding,inverted,checks}
 })
 assert.deepEqual(errors,[])
 assert.deepEqual(result.seen,names.sort())
 assert.equal(result.doors,28)
 assert.equal(result.sliding,22)
 assert.deepEqual(result.inverted,[11,16])
 assert.equal(result.checks,22*4*6+2*4*5)
 console.log('Arquitectura · 33 escenarios',faces,'triángulos fuente',result)
}finally{await browser.close()}
