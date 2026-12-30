import * as T from 'three'
import {workshop} from './shelter.js'

const stops=[-1,1],pi=Math.PI
const steel=0x899da8,body=0x354b5b,gasket=0x0c151e,brass=0xc58337
const paint=0,metal=1,matte=2
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)

// Rótulo e interruptor comparten una sola textura. El pictograma se
// imprime en la cara móvil, para que el estado se lea también sin color.
function graphics(resource,tint){
 const sheet=document.createElement('canvas')
 sheet.width=512;sheet.height=512
 const c=sheet.getContext('2d')
 const ink='#'+tint.toString(16).padStart(6,'0')
 c.fillStyle='#07121b';c.fillRect(0,0,512,512)
 c.fillStyle=ink;c.fillRect(0,4,512,7);c.fillRect(0,134,512,7)
 c.font='900 112px Arial';c.textAlign='center';c.textBaseline='middle'
 c.fillText({exit:'SALIDA',shock:'CORTE',pulse:'ESCUDO'}[resource],256,81,474)
 c.translate(256,330)
 const gradient=c.createLinearGradient(0,-167,0,164)
 gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.21,ink)
 gradient.addColorStop(.74,ink);gradient.addColorStop(1,'#7792a0')
 c.fillStyle=gradient;c.strokeStyle=gradient;c.lineWidth=8
 function poly(points){
   c.beginPath()
   for(const [x,y] of points)c.lineTo(x,y)
   c.closePath();c.fill()
 }
 if(resource==='exit'){
   c.fillRect(-160,-146,310,292)
   c.fillStyle='#181f22'
   poly([[-122,-22],[19,-22],[19,-82],[119,0],[19,82],[19,22],[-122,22]])
 }else if(resource==='shock'){
   c.beginPath();c.arc(0,0,148,0,2*pi);c.fill()
   c.fillStyle='#081924'
   poly([[6,-117],[66,-117],[12,-18],[80,-18],[-49,122],[-10,17],[-76,17]])
 }else{
   const crest=[[-136,-96],[0,-147],[136,-96],[118,47],[72,104],[0,147],[-72,104],[-118,47]]
   poly(crest)
   c.fillStyle='#08243c';poly(crest.map(([x,y])=>[x*.737,y*.737]))
   c.fillStyle=gradient
   poly([[0,-78],[67,-52],[56,19],[29,56],[0,78]])
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

export function breaker(scene,g,q=1){
 const a=g.aux
 if(!a)return {update(){},dispose(){}}
 const type=a.resource,exit=type==='exit',shock=type==='shock'
 const tint={exit:0xffb832,shock:0x45ffee,pulse:0xd2ecff}[type]
 const root=new T.Group(),side=Math.sign(a.x)
 root.name='Distrital 04 / '+type
 root.position.set(a.x,a.y,a.z);scene.add(root)
 const {block,slab,disc,pipe,finish}=workshop(q)
 const trim=exit?0xba7220:shock?0x246964:0x476382
 // Brazo mural, soporte inferior, manguera y conectores prensados.
 block(.573*side,.089,1.149,.181,-.127,.16,body,paint,.026)
 block(.746*side,.037,.763,.065,-.11,.019,steel,metal)
 pipe([[side*.929,-.068,-.203],[side*.719,-.185,-.189],[side*.421,-.213,-.158],[side*.289,-.128,-.134]],.024,gasket,matte)
 block(.32*side,-.104,.104,.078,-.086,.089,brass,metal,.017)
 block(0,.319,.637,.651,-.033,.171,body,paint,.077,.014)
 block(0,.288,.589,.592,-.01,.048,gasket,matte,.058)
 block(0,.277,.572,.566,.015,.049,steel,metal,.056)
 block(0,.26,.537,.533,.029,.032,trim,paint,.045)
 block(0,.232,.476,.458,.046,.029,gasket,matte,.047)
 // El cartel mantiene su tamaño aparente del interruptor anterior.
 block(0,.556,.821,.278,.042,.148,body,paint,.038,.01)
 block(0,.543,.785,.25,.055,.032,gasket,matte,.014)
 block(0,.566,.811,.027,.092,.19,steel,metal,.012)
 for(const s of stops){
   block(s*.257,.182,.026,.326,.052,.047,steel,metal,.009)
   for(const k of stops){
     disc(.236*s,k*.218,.02,.051,.023,gasket,matte,10)
     disc(.236*s,k*.218,.013,.055,.009,steel,metal,6)
     disc(.236*s,k*.218,.006,.057,.006,gasket,metal,6)
   }
   if(exit){
     block(.204*s,.185,.022,.322,.067,.046,brass,metal,.006)
     for(let j=-1;j<=1;j++)block(.207*s,.049*j,.025,.013,.074,.015,steel,metal)
   }else if(shock){
     disc(.187*s,.012,.039,.079,.046,steel,metal,12)
     disc(.187*s,.012,.021,.088,.025,gasket,matte,10)
     block(.189*s,-.118,.049,.063,.064,.021,brass,metal,.012)
   }else{
     slab([[s*.094,.185],[s*.204,.151],[s*.204,-.086],[s*.091,-.176],
       [s*.154,-.067],[s*.154,.123]],.065,.039,steel,metal,.004)
   }
 }
 if(!exit)disc(0,.012,.173,.069,.031,body,metal,24)
 block(0,-.207,.389,.05,.055,.031,gasket,matte,.008)
 const frame=finish()
 root.add(frame.root)
 const map=graphics(type,tint)
 function label(name,w,h,x,y,z,u,v,du,dv){
   const geo=new T.PlaneGeometry(w,h)
   const uv=geo.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,u+du*uv.getX(i),v+dv*uv.getY(i))
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map}))
   mesh.position.set(x,y,z);mesh.name=name
   root.add(mesh)
   return mesh
 }
 const title=label('Leyenda',.754,.22,0,.419,.057,0,368/512,1,144/512)
 const button=label('Pulsador',exit?.37:.325,.321,0,.012,.086,.174,16/512,.652,332/512)
 const leds=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),16)
 leds.frustumCulled=false
 leds.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(leds)
 const pose=new T.Object3D(),tone=new T.Color(tint),color=new T.Color()
 function segment(x,y,z,w,h,d,angle,light){
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.z=angle
   pose.updateMatrix()
   leds.setMatrixAt(leds.count,pose.matrix)
   leds.setColorAt(leds.count++,color.copy(tone).multiplyScalar(light))
 }
 let focus=0
 function update(g,dt){
   const reduced=g.reduced,t=reduced?0:g.t,used=a.used
   let aimed=false
   if(!used&&g.phase==='fight'&&g.cover<.29){
     const at=g.beacon
     if(Math.abs(at.x-g.aim.x)<.079&&Math.abs(at.y-g.aim.y)<.139)
       aimed=g.trace(g.aim)?.aux===a
   }
   focus+=(Number(aimed)-focus)*(reduced?1:1-Math.exp(-dt*17))
   const age=used?reduced||a.usedAt==null?6:Math.max(0,g.t-a.usedAt):0
   const click=smooth(age,0,.085)-.64*smooth(age,.09,.276)
   const power=used?1-smooth(age,.05,.41):1
   const glow=.95+.146*Math.cos(4.77*t)+.713*focus
   const charge=power*glow
   button.material.color.setScalar(.047+1.28*charge)
   title.material.color.setScalar(.31+.99*power+.21*focus)
   // El disparo hunde el contacto. El corte abate la lengüeta y el
   // escudo retrae la placa hacia su núcleo. Sin mover el blanco activo.
   button.position.z=.086+(shock?.021:-.014)*click
   button.rotation.x=shock?-.21*click:0
   button.position.y=.012-(shock?.024*click:0)
   button.scale.setScalar(1-(type==='pulse'?.17:.047)*click)
   leds.count=0
   const hold=exit?.69:shock?3.25:4
   for(let i=-2;i<=2;i++){
     const lit=used?1-smooth(age,hold*(i+2)/5,hold*(i+3)/5):.75+.25*Math.cos(t*4.77-.64*i)
     segment(i*.07,-.232,.065,.054,.021,.01,0,.04+lit*1.63)
   }
   for(const s of stops){
     for(const k of stops){
       const x=s*(.198-focus*.033),y=.012+k*(.162-focus*.029)
       const c=.038+charge*(.43+1.27*focus)
       segment(x,y,.101,.048,.012,.01,0,c)
       segment(x+s*.018,y-k*.018,.101,.012,.048,.01,0,c)
     }
     // Pestillos, cuchilla del relé o testigos laterales del campo.
     if(exit)segment(s*(.131+.073*smooth(age,0,.25)),.012,.083,.019,.241,.012,0,.08+.91*charge)
     else if(shock)segment(s*.191,.113-.196*smooth(age,0,.17),.096,.048,.029,.014,0,.06+.78*charge)
     else segment(s*.19,.007,.084,.021,.062+.106*charge,.012,0,.09+1.37*charge)
   }
   leds.instanceMatrix.needsUpdate=leds.instanceColor.needsUpdate=true
 }
 update(g,0)
 return {update,dispose(){
   root.removeFromParent()
   frame.dispose();map.dispose()
   for(const m of [button,title,leds]){m.geometry.dispose();m.material.dispose()}
   leds.dispose()
 }}
}
