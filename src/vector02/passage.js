import * as T from 'three'
import {passageFor,clearance} from './departure.js'

// La cara de la esclusa lleva su iluminación de servicio incorporada.
// Debe verse igual en ambos sectores, aunque cambien el sol y las sondas.
function finish({type,title,id}){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=1280
 const c=canvas.getContext('2d')
 const passenger=/coach|tram|platform|couple|station/.test(type)
 const restricted=/core|lab|vault/.test(type)
 const street=/arcade|precinct|police/.test(type)
 const shutter=/pier|arcade|dock|viaduct/.test(type)
 const core=type==='core'
 const accent=core?'#b6a4ff':type==='skywalk'?'#64f6f9':restricted?'#ffa24d':street?'#98c5ff':passenger?'#67fff5':'#ffd16b'
 const base=passenger?'#74878d':restricted?'#3b4551':street?'#596e87':'#586367'
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const bevel=(x,y,w,h,col)=>{
   rect(x-2,y-2,w+4,h+5,'#101720');rect(x-1,y,w+2,h+2,'#a2abb2')
   rect(x,y+1,w,h,col)
 }
 rect(0,0,1024,1280,'#0b1119')
 const gradient=c.createLinearGradient(0,30,0,1260)
 for(const [y,col] of [[0,'#adbcc3'],[.16,base],[.35,'#243544'],[.52,base],[.74,'#1d2c38'],[1,'#091020']])gradient.addColorStop(y,col)
 let seed=id*73871
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<2;i++){
  const x=i*512
  bevel(x+3,4,506,1270,gradient)
  const reverse=i?-1:1
  c.save()
  if(i){c.translate(1024,0);c.scale(-1,1)}
  bevel(20,23,412,1218,'#1a2630')
  bevel(28,31,397,1204,gradient)
  bevel(44,66,360,364,'#111c25')
  bevel(59,82,329,331,passenger?'#162e3c':'#24323e')
  if(!passenger)for(let k=0;k<13;k++)bevel(73,104+k*22,301,12,'#111d26')
  else for(let k=0;k<9;k++)rect(69+k*36,87,3,319,'#244959')
  bevel(44,758,360,449,base)
  for(let j=0;j<4;j++)bevel(67,806+j*93,317,62,'#25313b')
  for(const px of [52,400,457])for(let h=34;h<1280;h+=180){
   c.beginPath();c.arc(px,h,6,0,Math.PI*2);c.fillStyle='#131c24';c.fill()
   c.strokeStyle='#82949a';c.stroke();rect(px-3,h-1,6,2,'#4e5e64')
  }
  bevel(471,28,18,1219,'#06101a')
  rect(476,207,8,869,accent)
  rect(476,495,8,185,'#ffffff')
  for(let j=0;j<12;j++)rect(444,514+j*13,14,3,'#9fb3be')
  if(shutter){
    // Persianas de la playa de cargas y del viaducto.
    for(let h=0;h<1280;h+=64){
      rect(0,h,512,62,base)
      rect(0,h,512,4,'#b4bdba')
      rect(0,h+46,512,14,'#3a4347')
      rect(0,h+49,512,6,'#272d32')
    }
    for(const y of [394,719]){
      rect(0,y,512,66,'#1a252a')
      for(let j=0;j<5;j++){
        c.save();c.translate(68+j*108,y)
        c.transform(1,0,-.68,1,0,0)
        rect(0,0,48,66,accent)
        c.restore()
      }
    }
  }else if(restricted){
    // Placa anular en bloques independientes para el acceso al núcleo.
    c.save();c.translate(512,640)
    for(let j=0;j<4;j++){
      c.lineWidth=[92,6,32,9][j]
      c.strokeStyle=['#141c21','#9ca9bb','#424d60',accent][j]
      c.beginPath();c.arc(0,0,[340,381,338,301][j],Math.PI/2,Math.PI*1.5);c.stroke()
    }
    for(let k=-7;k<=7;k++){
      c.save();c.rotate(k*Math.PI/15)
      rect(-366,-9,47,18,'#141e28');rect(-362,-8,16,16,accent)
      c.restore()
    }
    c.restore()
  }else if(street){
    c.save();c.translate(220,262);c.rotate(Math.PI*.25)
    rect(-97,-97,194,194,'#859db7');rect(-89,-89,178,178,'#224468')
    rect(-51,-51,102,102,accent)
    c.restore()
  }
  c.restore()
  bevel(x+(i?80:27),493,405,165,'#111a21')
  rect(x+(i?92:39),505,380,4,accent)
  c.font='800 34px Arial';c.textAlign='center';c.fillStyle='#eef3f7'
  const center=x+(i?262:248)
  c.fillText(i?title:(passenger||id<7?'LÍNEA  07':street?'DISTRITO 04':id<13?'CARGA':'ARGOS')+'    /    '+String(id).padStart(2,'0'),center,580,319)
  c.font='bold 18px Arial';c.fillStyle=accent
  c.fillText(i?'PASO AUTORIZADO':restricted?'CONTROL DE ACCESO':street?'DISTRITO CENTRAL':passenger?'TREN DE EVACUACIÓN':'VÍA DE SERVICIO',center,623)
  for(let j=0;j<7;j++)rect(center+reverse*(j-3)*45,696,32,5,accent)
 }
 // Satinado, arañazos y huellas de arrastre. Misma semilla en los dos lados.
 for(let j=0;j<6800;j++){
   c.globalAlpha=.02+.098*rnd()
   rect(rnd()*1024,rnd()*1280,2+rnd()**6*213,.5+rnd(),rnd()<.4?'#fff':'#000')
 }
 c.globalAlpha=1
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

// Una sola tanda estática por puerta. Las caras reciben la luz local
// del marco, idéntica al trasladar el conjunto entre los dos sectores.
function casing(root,box,type,up){
 const wagon=type==='platform'
 const bridge=type==='tram'||type==='skywalk'
 if(!wagon&&!bridge&&!up)return null
 const iron=0x394754,dark=0x131e29,rim=0x687886
 const stripe=wagon?0xaf4b2b:type==='skywalk'?0x5bbfc9:0xc28a34
 const pieces=[]
 const block=(...values)=>pieces.push(values)
 if(up){
   // Cabezal de la persiana con boca inferior, motor y tapas de registro.
   block(0,3.328,-.015,2.901,.343,.452,iron)
   block(0,3.191,.217,2.72,.053,.039,dark)
   block(0,3.473,.215,2.86,.027,.036,rim)
   for(const s of [-1,1]){
     block(s*1.34,3.328,.024,.226,.377,.46,dark)
     block(s*1.34,3.33,.263,.159,.245,.025,rim)
     block(s*1.34,3.334,.28,.116,.067,.012,stripe)
     block(s*1.348,1.58,-.021,.111,3.16,.256,iron)
     block(s*1.337,1.572,.114,.038,3.096,.017,rim)
     block(s*1.066,3.346,.218,.212,.051,.018,stripe)
     if(type==='viaduct'||type==='pier'){
       block(s*1.578,1.583,-.102,.396,3.166,.201,dark)
       block(s*1.578,1.51,.012,.267,2.884,.033,iron)
       block(s*1.578,.363,.038,.245,.123,.024,stripe)
     }
   }
 }else{
   // Cada hoja de 1,18 m termina a 2,397 m del eje. Alojarla entre
   // una cara anterior y otra posterior, también en el puente abierto.
   block(0,3.306,-.05,4.98,.211,.421,iron)
   block(0,3.371,.167,4.95,.032,.022,rim)
   for(const s of [-1,1]){
     block(s*1.856,1.612,-.172,1.319,3.224,.096,dark)
     block(s*1.861,1.612,.132,1.149,3.224,.071,iron)
     block(s*2.465,1.625,-.016,.092,3.25,.399,dark)
     block(s*1.881,1.61,.18,.959,2.986,.028,dark)
     block(s*1.881,1.63,.199,.879,2.849,.025,iron)
     block(s*1.881,1.55,.219,.884,wagon?.32:.112,.024,stripe)
     block(s*1.881,.257,.219,.91,.107,.025,rim)
     for(let j=0;j<5;j++)block(s*1.882,2.31+.108*j,.219,.72,.054,.018,dark)
     if(wagon){
       // El testero está a X=4,41 y la chapa del coche empieza en
       // X=4,80. Cerrar el retorno lateral, también por debajo del zócalo.
       block(s*2.472,1.705,-.369,.092,3.41,.439,iron)
       block(s*2.474,1.55,-.373,.103,.32,.416,stripe)
       block(s*1.875,.081,-.192,1.28,.162,.794,dark)
     }
   }
   if(wagon){
     block(0,3.443,-.22,5.028,.133,.72,dark)
     block(0,3.816,-.344,4.999,.644,.458,iron)
     block(0,3.559,-.095,5,.047,.051,rim)
     block(0,.017,.098,2.421,.034,.467,dark)
     for(let j=0;j<3;j++)block(0,.039,.068+j*.081,2.363,.012,.036,rim)
     block(0,.038,.291,2.379,.011,.041,0xc58b37)
   }
 }
 const paint=new T.MeshBasicMaterial({fog:false,vertexColors:true})
 const geo=box.clone(),normal=geo.attributes.normal,light=[]
 for(let j=0;j<normal.count;j++){
   const v=normal.getY(j)>0?1.25:normal.getZ(j)>0?1:normal.getY(j)<0?.21:.47
   light.push(v,v,v)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(light,3))
 const batch=new T.InstancedMesh(geo,paint,pieces.length),matrix=new T.Matrix4(),color=new T.Color()
 batch.name='Línea 07 · '+(up?'Tambor y guías':'Cajones laterales')
 pieces.forEach(([x,y,z,w,h,d,c],j)=>{
   batch.setMatrixAt(j,matrix.makeScale(w,h,d).setPosition(x,y,z))
   batch.setColorAt(j,color.setHex(c))
 })
 root.add(batch)
 return ()=>{batch.dispose();geo.dispose();paint.dispose()}
}
function build(scene,p,inbound){
 const root=new T.Group(),parts=[],leaves=[]
 root.name='Línea 07 · '+(inbound?'Ingreso':'Enlace')+' / '+p.type
 const yard=p.type==='core',up=['viaduct','pier','dock','arcade'].includes(p.type)
 const lift=p.type==='lift'||p.type==='lab'
 root.position.set(inbound?0:p.x,0,inbound?4-clearance:p.z)
 if(!inbound&&p.side)root.rotation.y=-Math.PI/2
 scene.add(root)
 const box=new T.BoxGeometry(),material=new T.MeshBasicMaterial({color:0x202936,fog:false})
 const edge=new T.MeshBasicMaterial({color:0x83929e,fog:false})
 const light=new T.MeshBasicMaterial({color:0x92faed,fog:false})
 const skin=new T.MeshBasicMaterial({map:finish(p),fog:false})
 function add(parent,x,y,z,w,h,d,mat){
   const mesh=new T.Mesh(box,mat)
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
   parent.add(mesh)
 }
 // Cuatro bastidores independientes en el núcleo. En la calle y en
 // el viaducto, una persiana vertical. En el tren, puertas neumáticas.
 const cols=up?1:2,rows=yard?2:1
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const panel=new T.Group(),w=2.36/cols,h=3.01/rows
   const x=(i+.5)*w-1.18,y=(j+.5)*h
   root.add(panel)
   add(panel,x,y,-.057,w+.002,h,.104,material)
   const geo=new T.PlaneGeometry(w+.001,h)
   parts.push(geo)
   const uv=geo.attributes.uv
   for(let k=0;k<uv.count;k++)uv.setXY(k,(i+uv.getX(k))/cols,(j+uv.getY(k))/rows)
   const front=new T.Mesh(geo,skin)
   front.position.set(x,y,0)
   panel.add(front)
   const sign=i?1:-1
   if(!up){
    // Carril de seguridad y tiradores embutidos en cada hoja.
    add(panel,sign*.027,y,.007,.011,h-.015,.012,edge)
    if(!j&&!yard){
     for(const height of [1.122,1.823])add(panel,sign*.148,height,.026,.047,.043,.066,edge)
     add(panel,sign*.148,1.473,.06,.032,.735,.036,material)
     add(panel,sign*.148,1.473,.079,.013,.731,.006,edge)
    }
   }
   leaves.push({panel,uv,dx:up?0:sign*(yard?.93:1.217),dy:up?h:yard?(j?.87:-.87):0})
 }
 for(const a of [-1,1]){
  add(root,a*1.242,1.54,.019,.124,3.08,.225,material)
  add(root,a*1.224,1.59,.135,.031,2.56,.011,light)
 }
 add(root,0,3.112,.01,2.615,.21,.193,material)
 add(root,0,3.092,.115,1.508,.039,.026,light)
 const disposeCasing=casing(root,box,p.type,up)
 if(yard){
   add(root,0,3.76,-.144,4.69,1.438,.2,material)
   for(const a of [-1,1])add(root,a*1.81,1.58,-.144,1.251,3.16,.2,material)
 }
 return {
  descriptor:p,
  // Transferir la misma malla y textura de la última hoja. Sólo cambia
  // la referencia del mundo. Evitar otra subida a GPU durante el corte.
  attach(next){
   scene=next;inbound=true
   root.position.set(0,0,4-clearance)
   root.rotation.y=0
   scene.add(root)
  },
  update(t){
   root.visible=t<.84
   if(!inbound||!root.visible)return
   const k=T.MathUtils.smoothstep(t,0,up?.59:lift?.48:.54)
   for(const {panel,uv,dx,dy} of leaves){
     panel.position.set(dx*k,dy*k,0)
     if(up){
       // El borde superior desaparece en el tambor. Recortar la misma
       // fracción de UV conserva la altura de cada lama y de los rótulos.
       panel.visible=k<1
       panel.scale.y=Math.max(.0001,1-k)
       uv.setY(0,1-k);uv.setY(1,1-k);uv.needsUpdate=true
     }
   }
  },
  dispose(){
    scene.remove(root)
   disposeCasing?.()
    box.dispose();material.dispose();edge.dispose();light.dispose();skin.map.dispose();skin.dispose()
    for(const geo of parts)geo.dispose()
  }
 }
}
export function vestibule(scene,g,entry){
 let exit
 const p=passageFor(g)
 if(entry)entry.attach(scene)
 else if(g.entrance)entry=build(scene,g.entrance,true)
 // Preinstalar el portón lateral. La pared original se ve desde el combate.
 if(p?.side)exit=build(scene,p,false)
 return {
  update(){
   if(entry){
    if(g.t>=.84){entry.dispose();entry=null}
    else entry.update(g.t)
   }
   if(!exit&&g.exit?.passage)exit=build(scene,g.exit.passage,false)
  },
  take(descriptor){
   if(!descriptor||exit?.descriptor.id!==descriptor.id||exit.descriptor.type!==descriptor.type)return
   const leaf=exit;exit=null
   return leaf
  },
  dispose(){entry?.dispose();exit?.dispose()}
 }
}
