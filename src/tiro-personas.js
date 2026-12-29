import {gnmHead} from './gnm/cabeza.js'
import {shirtPanels} from './tiro-tela.js'

// Adaptación de la malla anatómica a las articulaciones del tiro libre.
// Los pesos de cada prenda se interpolan en la pose de referencia, nunca en pantalla.
import * as T from 'three'
import data from './tiro-atletas.js'
const V=(...xyz)=>new T.Vector3(...xyz),clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
const {sin,cos,abs,exp,PI}=Math
const decode=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const raw=data.parts.map(d=>({name:d.name,p:decode(d.pos,Float32Array),c:decode(d.col,Uint8Array),ix:decode(d.idx,Uint16Array),si:decode(d.si,Uint8Array),sw:decode(d.sw,Uint8Array),uv:d.uv&&decode(d.uv,Float32Array)}))
const bones=data.bones.map(b=>V(-b.h[0],b.h[1],-b.h[2]))
function makeIris(){
const lens=document.createElement('canvas')
lens.width=lens.height=256
const ctx=lens.getContext('2d'),pigment=ctx.createRadialGradient(128,128,0,128,128,128)
for(const [stop,color] of [[0,'#0a0908'],[.16,'#15110e'],[.17,'#ac7943'],[.3,'#573d29'],[.39,'#281814'],[.42,'#cbbdbc'],[.62,'#ece0ce'],[1,'#956d65']])pigment.addColorStop(stop,color)
ctx.fillStyle=pigment;ctx.fillRect(0,0,256,256)
for(let i=0;i<136;i++){
 const a=i*PI/68,r=22+5*sin(i*19.2)
 ctx.strokeStyle=i%3?'#2a171349':'#c49d6736'
 ctx.beginPath();ctx.moveTo(128+r*cos(a),128+r*sin(a));ctx.lineTo(128+49*cos(a),128+49*sin(a));ctx.stroke()
}
// Dos reflejos pequeños en la córnea con el patrón de los reflectores.
ctx.fillStyle='rgba(251,251,255,.88)'
ctx.beginPath();ctx.ellipse(109,108,7,4.4,-.36,0,2*PI);ctx.fill()
ctx.fillStyle='rgba(191,225,255,.66)'
ctx.beginPath();ctx.arc(145,110,3.2,0,2*PI);ctx.fill()
const eyeTexture=new T.CanvasTexture(lens)
eyeTexture.colorSpace=T.SRGBColorSpace
return new T.MeshPhysicalMaterial({map:eyeTexture,color:0xe6dcda,roughness:.175,clearcoat:.87,clearcoatRoughness:.15})
}
export const iris=typeof document==='undefined'?null:makeIris()
export const dentition=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,side:T.DoubleSide})
export const studs=new T.MeshStandardMaterial({color:0xe6edf3,metalness:.18,roughness:.44,vertexColors:true})

class Surface {
 constructor(){
  this.v=[];this.w=[];this.b=[];this.u=[];this.c=[];this.groups=Array.from({length:12},()=>[])
  this.close=[];this.open=[]
 }
 vertex(p,b,w,u,v,col=[1,1,1],m=null){
  const id=this.v.length/3
  this.v.push(...p.toArray());this.b.push(...b);this.w.push(...w);this.u.push(u,v);this.c.push(...col)
  this.close.push(...(m?.[0]||[0,0,0]));this.open.push(...(m?.[1]||[0,0,0]))
  return id
 }
 section(rows,idx,mat,n=20,zAxis=false,texture=()=>[1,1,1]){
  const a=this.v.length/3
  for(let j=0;j<rows.length;j++){
   const [y,x,r,d,z=0]=rows[j]
   for(let i=0;i<n;i++){
    const t=i*PI*2/n,pt=zAxis?V(x+r*sin(t),z+d*cos(t),y):V(x+r*sin(t),y,z+d*cos(t))
    this.vertex(pt,[idx,0,0,0],[1,0,0,0],i/n,j/rows.length,texture(j,i,t))
    if(!j)continue
    const s=a+(j-1)*n+i,e=a+(j-1)*n+(i+1)%n
    // Section in XZ advancing up, or XY advancing toward the toe.
    this.groups[mat].push(s,e,s+n,e,e+n,s+n)
   }
  }
 }
 done(){
  const geo=new T.BufferGeometry(),attr=(k,a,n)=>geo.setAttribute(k,new T.Float32BufferAttribute(a,n))
  attr('position',this.v,3);attr('color',this.c,3);attr('uv',this.u,2)
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.b,4));attr('skinWeight',this.w,4)
  const ix=[]
  this.groups.forEach((ids,i)=>{if(ids.length){geo.addGroup(ix.length,ids.length,i);for(const k of ids)ix.push(k)}})
  geo.setIndex(ix);geo.computeVertexNormals()
  return geo
 }
}

function limbMap(B){
 const remap=[0,0,0,15,15,1,1,2,16,9,10,11,17,12,13,14,3,4,5,6,7,8]
 const axis=new Map()
 for(const [base,s] of [[9,'l'],[13,'r'],[16,'l'],[19,'r']]){
  const names=base<16?['s','e','w']:['h','k','a']
  for(let j=0;j<2;j++){
   const from=bones[base+j],to=bones[base+j+1],origin=B[s+names[j]]
   const d=to.clone().sub(from),dest=B[s+names[j+1]].clone().sub(origin)
   const f=dest.length()/d.length(),q=new T.Quaternion().setFromUnitVectors(d.normalize(),dest.normalize())
   axis.set(base+j,{from,origin,q,d,f})
  }
 }
 return {remap,axis}
}
const tint=(a,t)=>a.map((v,i)=>clamp((v/[214,159,129][i])**2.05*t,.11,1.6))
// El flequillo y la nuca no arrancan a la misma altura. Recuperar el
// nacimiento en torno a esta cabeza, sin cambiar la topología de los LOD.
function groom(head,variant){
 const {position:p,uv,color,ink}=head.attributes
 const first=head.userData.gnm.skinVertices
 const wedges=72,low=new Float32Array(wedges).fill(2),sector=new Uint8Array(p.count-first)
 for(let i=first;i<p.count;i++){
  const a=Math.atan2(p.getX(i),p.getZ(i)+.012)
  const k=sector[i-first]=Math.floor((1+a/(2*PI))*wedges)%wedges
  if(!uv.getY(i))low[k]=Math.min(low[k],p.getY(i))
 }
 const rim=low.map((y,k)=>.5*y+.25*(low[(k+wedges-1)%wedges]+low[(k+1)%wedges]))
 const crop=[.027,.041,.022,.016,.032,.024,.018,.044,.035][variant]
 const part=variant%2?-1:1
 for(let i=first;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),tip=uv.getY(i)
  const top=smooth(y,1.685,1.75)
  const ripple=sin(151*x+53*z+variant+1.8*sin(69*z+17*y))
  const lift=tip*(.0011+.0021*top)*(.62+.38*ripple)
  p.setXYZ(i,x+part*lift*top,y+lift*(.9*top-.45),z+lift*.55)
  const gap=y-rim[sector[i-first]]+.0018*ripple
  const band=crop*(1-.76*smooth(-z,.03,.098))
  const fade=(1-smooth(gap,0,band))*(1-.68*tip)
  // En el grupo de pelo, ink está libre. Lleva el degradado y la
  // dirección del mechón hasta el sombreador sin duplicar la geometría.
  ink.setXYZ(i,fade,.5+.5*ripple,tip)
  const tint=1+.132*ripple+.063*sin(87*y-25*z+variant)
  color.setXYZ(i,color.getX(i)*tint,color.getY(i)*tint,color.getZ(i)*tint)
 }
 head.computeVertexNormals()
}

// Los pliegues desplazan vértices y cambian la orientación de la tela.
// Calcular una vez la variación de la normal junto a cada forma, también
// para la flexión de las rodillas y el despegue de la puntera.
function foldNormals(mesh){
 const base=mesh.attributes.position,neutral=mesh.attributes.normal
 const sample=new T.BufferGeometry().setIndex(mesh.index)
 const work=base.clone()
 sample.setAttribute('position',work)
 mesh.morphAttributes.normal=mesh.morphAttributes.position.map(offset=>{
  for(let k=0;k<work.array.length;k++)work.array[k]=base.array[k]+offset.array[k]
  sample.computeVertexNormals()
  const result=new Int16Array(work.array.length),n=sample.attributes.normal.array
  // Media corrección por forma evita invertir el relieve al combinar
  // respiración, inercia y tensión. Al normalizar Int16, 32767 equivale a 1.
  for(let k=0;k<n.length;k++)result[k]=Math.round(16383*(n[k]-neutral.array[k]))
  return new T.Int16BufferAttribute(result,3,true)
 })
}
export function athlete(B,opt){
 const {remap,axis}=limbMap(B),body=new Surface(),chest=new Surface()
 const variant=opt.variant||0,g=opt.g||1,thin=variant%3*.012
 const arms=['l','r'].map(key=>({
  root:B[key+'s'],axis:B[key+'e'].clone().sub(B[key+'s']).normalize()
 }))
 // Volumen de tórax, talla de camiseta y desarrollo de la pierna
 // se controlan por separado. Se conservan los centros de giro del esqueleto.
 const thorax=[1.04,1.08,.961,1.09,1.016,.99,1.058,.975,1][variant]
 const build=[1.08,.98,1.02,1.13,.93,1.05,1.1,.99,.96][variant]
 const digits=[]
 const blue=[.06,.38,.65],white=[.87,.92,.96]
 function mapped(p,b){
  const seg=axis.get(b)
  if(seg){
   const q=p.clone().sub(seg.from)
   const t=q.dot(seg.d);q.addScaledVector(seg.d,-t).multiplyScalar(g).addScaledVector(seg.d,t*seg.f)
   return q.applyQuaternion(seg.q).add(seg.origin)
  }
  if(b===11||b===15||b===18||b===21)return mapped(p,b-1)
  const upper=smooth(p.y,1.45,1.64)
  const sy=p.y>=1.47?1.45+(p.y-1.47)*.89:.93+(p.y-.994)*1.091
  return V(p.x*((.936+thin)*g*(1-upper)+(.94+.025*(variant%4))*upper),sy,(p.z+.023+.027*upper)*(.92+.05*g))
 }
 for(const {name,p,c,ix,si,sw,uv} of raw){
  const jersey=name==='shirt'
  if(['eyes','lash','hair','shorts'].includes(name))continue
  const rec=[],ids=new Map()
  for(let i=0;i<p.length/3;i++){
   const src=V(-p[3*i],p[3*i+1],-p[3*i+2]),x=abs(src.x),y=src.y,z=src.z,dominant=si[i*4]
   let cut=false
   if(name==='skin'){
    if(y<.745||x<.24&&y<1.09||x<.129&&y>1.49)cut=true
    if(x>.34&&y>.82){
     const a=axis.get(src.x<0?10:14)
     if(src.clone().sub(a.from).dot(a.d)>bones[src.x<0?11:15].distanceTo(a.from)-.012)cut=true
    }
   }
   const pw=[],bi=[],v=V()
   for(let j=0;j<4;j++){
    const w=sw[4*i+j]/255,b=si[4*i+j];let k=remap[b]
    if(y<.87&&x<.34&&name==='skin'&&y<.545)k=src.x<0?4:7
    if(name==='skin'&&(b===10||b===14)&&y<1.23)k=b===10?18:19
    pw.push(w);bi.push(k)
    if(w)v.addScaledVector(mapped(src,b),w)
   }
   const sum=pw.reduce((a,b)=>a+b,0)||1
   v.divideScalar(sum);for(let j=0;j<4;j++)pw[j]/=sum
   let u=x*3+z*.5,vt=y*3,mat=3,tone=[1,1,1],m=null
   const rgb=[c[3*i],c[3*i+1],c[3*i+2]]
   if(name==='skin'){
    tone=tint(rgb,.99)
    if(y<.822){
     const side=Math.sign(v.x),k=smooth(y,.577,.811),shrink=1-.16*k
     v.x=side*.1+(v.x-side*.1)*shrink;v.z*=shrink
    }
    // El brazo elevado expone la cara inferior de la axila y la clavícula.
    // Contener el deltoide bajo la costura durante el braceo y el salto.
    const arm=arms[Number(src.x>0)],offset=v.clone().sub(arm.root)
    const axial=offset.dot(arm.axis),hem=.193+.012*(variant%3)
    const under=abs(v.x)>.137&&axial>-.061&&axial<hem-.009
    if(under){
     const radial=offset.addScaledVector(arm.axis,-axial),len=radial.length()
     if(len>.046)v.addScaledVector(radial,-(1-.046/len)*.74*smooth(hem-axial,.01,.057))
    }
    // Relieve del antebrazo según el eje codo–muñeca. Mantener fijas
    // las articulaciones y no abultar la manga larga.
    if(!opt.long&&abs(v.x)>.247&&v.y>.933&&v.y<1.192){
     const side=v.x<0?'l':'r',elbow=B[side+'e'],wrist=B[side+'w']
     const t=clamp((elbow.y-v.y)/(elbow.y-wrist.y),0,1)
     const center=elbow.clone().lerp(wrist,t)
     const radial=v.clone().sub(center)
     const back=radial.z/.04,outer=Math.sign(v.x)*radial.x/.04
     const belly=exp(-(((t-.36)/.23)**2))
     const tendon=smooth(t,.49,.82)*(1-smooth(t,.84,.99))
     v.addScaledVector(radial,.072*belly*(1+.36*outer-.29*back)-.047*tendon)
     v.z+=.0018*tendon*sin(47*radial.x+4*t)
     const flush=exp(-(((t-.075)/.151)**2))*smooth(back,-.2,.95)
     tone[0]*=1+.081*flush;tone[1]*=1-.068*flush;tone[2]*=1-.086*flush
    }
    // La malla del brazo tiene triángulos más largos que el ribete.
    // Acabar el color de la manga dentro del dobladillo, sin dientes azules.
    if((under&&axial<hem-.046)||(opt.long&&x>.108)||(y>1.274&&x>.087&&x<.219)){
     mat=1;tone=[.89,.91,.9]
    }
   }else if(jersey){
    mat=x>.213&&y<1.502?1:0
    const tensionLine=abs(src.x)*(.4+.31*sin(variant))-.06*sin(17*src.x+variant)
    const wave=.0061*sin(62*(y+tensionLine)+variant)*sin(33*src.x-8*y)+.0019*cos(117*y+50*z+tensionLine*35)+.0012*cos(71*y-35*src.x+variant)
    const sleeve=dominant===9||dominant===13,edge=smooth(1.3-y,.04,.25)
    const chestLoad=exp(-(((y-1.354)/.139)**2))*(1-smooth(x,.154,.228))
    const waist=exp(-(((y-1.142)/.114)**2))
    const rib=sin(66*y+17*x+sin(28*z+variant))*smooth(x,.093,.152)
    v.x*=1+chestLoad*(thorax-1)-.049*waist
    v.z+=chestLoad*(Math.sign(v.z)*(.003+.057*(thorax-1))+.0016*rib)
    v.z*=1.055+.071*edge;v.x*=sleeve?.991:1.023;v.z+=wave*.74;v.y+=wave*.43
    const tension=smooth(y,1.012,1.082)*(1-smooth(y,1.31,1.47))
    v.z+=.003*sin(y*68+17*src.x+sin(31*src.x+variant))*tension
    v.x+=.0024*cos(y*48+36*v.z+variant)*tension
    if(y<1.095){
     const tuck=1-smooth(y,1.012,1.092)
     v.x*=1-.071*tuck;v.z*=1-.093*tuck
     const lock=1-smooth(y,1.04,1.111)
     v.y+=(.943+.002*sin(43*src.x)-v.y)*lock
     if(lock>.15){
      const a=Math.atan2(v.x,v.z-.012),t=smooth(lock,.15,.96)
      v.x+=(.156*sin(a)-v.x)*t
      v.z+=(.012+.09*cos(a)-v.z)*t
     }
     if(lock>.65){bi.splice(0,4,0,15,0,0);pw.splice(0,4,.97,.03,0,0)}
    }
    if(x>.078&&y>1.34)v.y-=(.077+.006*(variant%3))*smooth(x,.078,.255)*smooth(y,1.34,1.52)
    if(x>.21&&y>1.21&&y<1.45){const b=smooth(x,.21,.275);v.x-=Math.sign(src.x)*.028*b;v.z*=1-.27*b}
    if(v.y>1.39){
     // Una sola envolvente del escote al deltoides evita los picos en la
     // unión entre el canesú y las costuras cuando el brazo baja.
     const side=abs(v.x),yoke=smooth(side,.092,.16)
     const cap=1.451+.016*yoke-.029*smooth(side,.14,.253)-.012*smooth(abs(v.z),.016,.11)
     const fit=1-smooth(side,.192,.265)
     if(v.y>cap)v.y=cap+.005*Math.tanh((v.y-cap)*4)
     const pin=fit*smooth(v.y,1.397,1.45)
     for(let k=0;k<4;k++)pw[k]*=1-pin
     let slot=bi.indexOf(1)
     if(slot<0){slot=pw.indexOf(Math.min(...pw));bi[slot]=1}
     pw[slot]+=1-pw.reduce((s,w)=>s+w,0)
     tone=[.96,.96,.96]
    }
    u=.5+Math.atan2(src.x,z+.02)/(2*PI);vt=(v.y-.85)/.7
    const shade=(1+wave*19+.093*tension*sin(y*56+25*src.x+sin(31*src.x+variant)))*(y<1.015?.8:1)*tone[0]
    tone=[shade,shade,shade]
   }
   rec.push({v,bi,pw,u,vt,tone,m,mat,cut})
  }
  if(name==='skin'){
   // Relajar la transición antebrazo-codo siguiendo la malla y no el eje del hueso.
   const edge=new Map()
   for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const id=ix[i+j],q=rec[id]
    if(q.cut||abs(q.v.x)<.206||q.v.y<1.04||q.v.y>1.34)continue
    const neighbor=ix[i+(j+1)%3]
    if(rec[neighbor].cut)continue
    if(!edge.has(id))edge.set(id,new Set())
    edge.get(id).add(neighbor)
   }
   const updates=[]
   for(const [id,neighbors] of edge){
    if(neighbors.size<4)continue
    const q=rec[id],avg=V()
    for(const k of neighbors)avg.add(rec[k].v)
    avg.divideScalar(neighbors.size)
    const weight=.28*exp(-(((q.v.y-1.181)/.119)**2))
    updates.push([q.v,avg.sub(q.v).clampLength(0,.009).multiplyScalar(weight)])
   }
   for(const [p,relax] of updates)p.add(relax)
  }
  const id=(i,seam,torso)=>{
   const key=i*4+Number(seam)+2*Number(torso);if(ids.has(key))return ids.get(key)
   const it=rec[i],o=torso?chest:body
   const k=o.vertex(it.v,it.bi,it.pw,it.u+(seam?1:0),it.vt,it.tone,it.m)
   ids.set(key,k);return k
  }
  for(let i=0;i<ix.length;i+=3){
   const t=[ix[i],ix[i+1],ix[i+2]],a=rec[t[0]],b=rec[t[1]],c=rec[t[2]]
   if(a.cut||b.cut||c.cut)continue
   const torso=jersey||name==='skin'&&a.v.y>1.28&&abs(a.v.x)<.2
   const o=torso?chest:body,mat=a.mat===b.mat||a.mat===c.mat?a.mat:b.mat
   const seam=mat===0&&Math.max(a.u,b.u,c.u)-Math.min(a.u,b.u,c.u)>.5
   o.groups[mat].push(...t.map(j=>id(j,seam&&rec[j].u<.5,torso)))
  }
 }
 // Cada pernera se une a su media cintura. Las dos comparten la costura central
 // por encima de la entrepierna y reciben pesos independientes en el ruedo.
 for(const s of [-1,1]){
  const arc=32,n=48,thigh=s===1?6:3
  const cut=sin(variant*2.19+s*.57),fit=cos(variant*3.8+s*.78),bias=variant*2.731+s*1.71
  const rows=[
   [.641,.081,.082],[.622,.087,.089],[.622,.09,.093],[.626,.091,.094],[.631,.09,.094],
   [.651,.09,.093],[.677,.091,.095],[.708,.092,.099],[.734,.094,.104],[.756,.095,.108],
   [.779,.098,.113],[.803,.099,.118],[.833,.099,.122],[.864,.097,.122],[.891,.095,.119],
   [.919,.092,.116],[.939,.09,.112],[.944,.089,.111],[.959,.087,.109],[.964,.084,.104],[.957,.065,.071]]
  let prev
  rows.forEach(([y,w,d],j)=>{
   const join=smooth(y,.728+.015*cos(variant*2.37),.844),power=1-smooth(y,.696+.019*cut,.864)
   const ring=[]
   for(let i=0;i<(join===1?arc+1:n);i++){
    const t=i*PI*2/n-PI/6,theta=PI*Math.min(1,i/arc)
    const fold=.003*sin((5+variant%3)*t+variant+12*y)+.0031*cos(47*y+5*t+variant)+.0021*cos((10+variant%4)*t+23*y+variant*1.9)+.0033*sin(62*y+4*t+s*variant)
    const bottom=1-smooth(y,.65,.83),lip=(1-join)*(.004*cos(t*2-.6+variant)+.003*sin(4*t+variant))
    const pleat=(.0063*sin((3+variant%3)*t+y*(12+fit*8)+bias)+.0048*cos(6*t-y*41+bias))*(1-join)
     const room=(.008*fit+.0034*cut+.003*sin(3*t+bias))*bottom
     const qx=(.102+(w*.97+room+pleat+.74*fold)*sin(t))*(1-join)+2*w*sin(theta)*join
    const qz=-(d+room+pleat+fold*(1-join*.6))*(cos(t)*(1-join)+cos(theta)*join)
    const drape=bottom*(.021*cut+.008*cos(2*t+bias)+.012*fit*sin(t))
     const pt=V(s*qx,y+lip+drape,qz-.012*bottom+.007*join)
     // Distinta presión en la entrepierna, en la cara externa y el bolsillo.
     pt.z+=.009*bottom*cos(t)*sin(variant*2.72+s*.44+11*y)*cos(2*t+27*y)
     pt.x+=s*(1-join)*.0066*cut*sin(t)*sin(24*y+2*t+bias)
     pt.y+=smooth(y,.88,.936)*(.008*sin(11*pt.x+variant)+.004*cos(41*pt.z+variant))
    if(join===1&&(i===0||i===arc))pt.z=(i===0?-d:d)+.012
    const grain=1+.036*cos(9*t-variant)*bottom+fold*6+pleat*8
    const shadow=smooth(-sin(t),.32,.94)*(1-join)*(.14+.12*cos(bias+31*y));
     const tone=(1-shadow)*(j<2?.37:j===3?.84:j===17?.67:1)*grain
    const trim=i===15||i===17
    const gather=bottom*(.5+.5*sin(3*t+bias+35*y))
     // Al flexionar se tensa el frente y el ruedo se recoge por detrás.
     const posterior=(1-cos(t))*.5
     const raised=bottom*(.01+.021*gather+.009*posterior)
     const pull=[s*.004*gather*sin(t),raised,-.009*gather*cos(t)+.003*posterior*bottom*sin(3*t+variant)]
     // Cada corte de tela tiene su propio hilo y desgaste. El rebote verde se atenúa en el interior.
     const inside=smooth(-sin(t),.07,.92)*(1-join)
     const friction=bottom*smooth(sin(9*t+17*y+bias),.51,.96)*smooth(cut,-.34,.7)
     const thread=[tone*(1+.09*inside-.15*friction),tone*(1-.06*inside-.13*friction),tone*(1+.12*inside-.23*friction)]
     const a=body.vertex(pt,[thigh,0,0,0],[power,1-power,0,0],i/n+.217*fit,y*(2.83+.24*cut)+.24*sin(bias),trim?[tone*.79,tone,1.43*tone]:thread,s<0?[pull]:[null,pull])
    ring.push(a)
   }
   if(prev)for(let i=0;i<(join===1?arc:n);i++){
    const k=(i+1)%n,a=prev[i],b=prev[k],c=ring[i],d=ring[k]
    if(s>0)body.groups[2].push(a,c,b,b,c,d)
    else body.groups[2].push(a,b,c,b,d,c)
   }
   prev=ring
  })
 }
 for(const s of [-1,1]){
  const x=s*.1,shin=s<0?4:7,foot=shin+1,hand=s<0?11:14
  // Rótula sobre el eje de flexión. Dos pesos continuos desde la caña hasta el muslo.
  const leg=[[.384,.034,.034,-.014],[.415,.045,.05,-.016],[.438,.047,.051,-.016],[.46,.052,.055,-.017],[.484,.055,.061,-.017],[.506,.054,.058,-.015],[.534,.056,.061,-.013],[.568,.062,.067,-.011],[.61,.069,.076,-.009],[.655,.075,.081,-.006],[.677,.047,.051,.003],[.69,.012,.019,.008]]
  const n=48
  const profile=leg.slice()
  for(let i=leg.length-3;i>1;i--){
   const [a,b,c,d]=profile.slice(i-2,i+2)
   leg.splice(i,0,b.map((v,j)=>(9*v+9*c[j]-a[j]-d[j])/16))
  }
  leg.forEach(([y,w,d,z],j)=>{
   const t=smooth(y,.399,.585)
   for(let i=0;i<n;i++){
    const a=i*2*PI/n,knee=exp(-(((y-.485)/.038)**2)),wide=1+.029*((variant%4)-1)
    const enter=smooth(y,.569,.677)
    const q=V(x+.009*s*enter+sin(a)*w*wide*(1-.34*enter)+.004*s*knee,y,z-.011*enter+cos(a)*d*(1-.42*enter)-.005*knee*Math.max(-cos(a),0)**5)
    // Vasto interno, vasto externo y tendón sobre la rótula.
    const medial=exp(-(((y-.546)/.042)**2))*smooth(-s*sin(a),.14,.93)
    const quad=exp(-(((y-.596)/.067)**2))*smooth(-cos(a),.07,.89)
    const outer=exp(-(((y-.593)/.076)**2))*smooth(s*sin(a),.05,.86)
    const fiber=(.006*medial+.007*outer+.005*quad)*build
    q.x+=fiber*sin(a);q.z+=fiber*cos(a)
    q.x+=s*(.004*exp(-(((y-.514)/.019)**2))-.004*knee*cos(a)**2)
    const cap=exp(-(((y-.483)/.031)**2))*smooth(-cos(a),.38,.97)
    q.z-=.009*cap+.0026*knee*sin(2*a+.72*s)
    q.x+=.0035*sin(a)*knee+.0019*s*cap
    q.z+=.0045*exp(-(((y-.486)/.023)**2))*smooth(cos(a),.23,.92)
    const shade=(.74+.088*knee+.103*cos(a*2+y*28)+.064*sin(a*4+y*58+variant))*(1-.42*smooth(y,.584,.679))
    const k=body.vertex(q,[shin-1,shin,0,0],[t,1-t,0,0],i/n,y*3,[shade,shade*(1-.102*knee),shade*(1-.096*knee)])
    const flex=s<0?body.close:body.open
    flex[3*k]=.59*fiber*sin(a)
    flex[3*k+2]=.68*fiber*cos(a)-.0019*cap
    if(j){const e=k+(i===n-1?1-n:1);body.groups[3].push(k-n,e-n,k,e-n,e,k)}
   }
  })
  // El puño dobla hacia dentro. El exceso de punto se acumula en el
  // tobillo, con la tensión más alta sobre la espinillera.
  const sock=[
   [.044,.039,.043],[.09,.04,.044],[.116,.037,.041],[.125,.04,.044],
   [.13,.039,.042],[.134,.036,.04],[.142,.039,.043],[.15,.041,.044],
   [.157,.038,.041],[.169,.041,.043],[.176,.039,.042],[.185,.042,.045],
   [.197,.043,.046],[.207,.045,.049],[.226,.049,.054],[.256,.055,.061],
   [.286,.06,.067,-.001],[.321,.062,.069,-.003],[.352,.06,.068,-.008],
   [.385,.057,.064,-.012],[.401,.056,.062,-.014],[.404,.054,.061,-.014],
   [.406,.057,.062,-.014],[.411,.057,.062,-.014],[.415,.056,.061,-.014],
   [.419,.057,.062,-.014],[.43,.057,.061,-.014],[.433,.056,.06,-.014],
   [.434,.048,.054,-.014],[.428,.043,.045,-.014]]
  const columns=52,phase=variant*1.87+s*1.51
  const loose=.42+.34*sin(phase+.17),roll=.01*sin(phase*2.1)+.008*s
  for(let j=0;j<sock.length;j++){
   const [y,w,d,z=0]=sock[j],band=smooth(y,.401,.411)
   for(let i=0;i<columns;i++){
    const a=i*2*PI/columns,shinPad=smooth(y,.15,.24)*(1-smooth(y,.351,.405))*Math.max(0,-cos(a))**5
    const tension=exp(-(((y-.152)/.055)**2)),rib=(i%2?-.00032:.00032)*(1+band)
    const fold=sin(3*a+y*(63+11*loose)+phase+sin(2*a+phase))+.46*cos(a*5-y*76+phase)
    const ripple=sin(2*a+14*y+phase)*.004+sin(5*a-29*y+phase)*.0018
    const height=y+tension*(.57*ripple+.013*(loose-.5))+.0026*sin(2*a+phase)+smooth(y,.28,.405)*(.003*sin(a+phase)+roll)
    // Un tobillo puede llevar la media tensa, el otro acumula tejido en diagonal.
    const ridge=cos((117+34*loose)*y+phase+2.6*sin(a+phase)+a)
    const pressure=.34+.57*smooth(sin(a*2.1+phase+29*y),-.74,.61)
    const r=rib+pressure*tension*(.00098*fold+.00081*ridge)*(.32+loose)+.00049*sin(2*a+phase+64*y)*smooth(y,.19,.28)*(1-band)
    const slack=(1-loose*.36)*tension*.986
    const q=V(x+(w+r+(.037+.062*(y-.11)-w)*slack)*sin(a),height,z+(d+r+(.041+.07*(y-.11)-d)*slack)*cos(a)-.008*shinPad)
    const calf=exp(-(((y-.319-.016*s*sin(a))/.064)**2))*smooth(cos(a),-.27,.78)
    const shape=calf*(.008+.062*(build-1)+.0014*cos(3*a))+.0021*shinPad
    q.x+=shape*sin(a)
    q.z+=shape*cos(a)
    const value=(.94+.06*cos(5*a+y*38+phase)+.032*fold*tension*pressure)*(j===21?.48:j===24?.77:j===28?.52:1)
    const ink=(j===24||j===25)?[.26,.34,.46]:[1,1,1]
    const k=body.vertex(q,[shin,0,0,0],[1,0,0,0],i/columns,y*3,ink.map(c=>c*value),s<0?
      [[.00098*ridge*sin(a)*tension,-.004*tension,.00098*ridge*cos(a)*tension]]:
      [null,[.00098*ridge*sin(a)*tension,-.004*tension,.00098*ridge*cos(a)*tension]])
    const flex=s<0?body.close:body.open
    flex[k*3+2]+=.0039*calf
    if(j){const e=k+(i===columns-1?1-columns:1);body.groups[4].push(k-columns,e-columns,k,e-columns,e,k)}
   }
  }
  const boot=[[.066,x,.002,.002,.052],[.061,x,.026,.036,.054],[.043,x,.038,.045,.06],[.008,x,.044,.052,.067],[-.034,x,.045,.049,.064],[-.077,x,.045,.039,.053],[-.121,x,.051,.029,.044],[-.155,x-.003*s,.05,.026,.041],[-.188,x-.009*s,.044,.023,.04],[-.21,x-.015*s,.028,.017,.04],[-.22,x-.018*s,.003,.003,.04]]
  // Suavizar talón y puntera y variar el ancho de la horma con el jugador.
  const last=boot.map(([z,c,w,h,y],j)=>[z,c,w*(1+.052*sin(variant*4+j*.38)),h*(1+.048*cos(variant+j*.33)),y])
  const curved=[last[0]]
  for(let j=1;j<last.length;j++){
   const a=last[Math.max(0,j-2)],b=last[j-1],c=last[j],d=last[Math.min(last.length-1,j+1)]
   curved.push(b.map((v,k)=>(9*v+9*c[k]-a[k]-d[k])/16),c)
  }
  body.section(curved,foot,5,32,true,(j,i,t)=>Array(3).fill((j===4?1.31:.93)*(.91+.11*cos((8+variant%3)*t)+.066*cos(21*t+j*1.4+variant))))
  // Costuras en relieve sobre los paneles de puntera y bandas del talón.
  for(const [j,rise] of [[3,.001],[6,.002],[7,.001],[8,.001]]){
   const [z,c,wx,wy,cy]=last[j]
   body.section([.0014,0,-.0014].map((dz,f)=>[z+dz,c,wx+(f===1?rise:-.0006),wy+(f===1?rise:-.0006),cy]),foot,10,26,true,()=>[.12,.17,.19])
  }
  // Cordones cruzados apoyados sobre la curva del empeine.
  for(let i=0;i<5;i++){
   const z=-.039-.015*i,cy=.112-.0068*i
   for(const dir of [-1,1]){
    for(let j=0;j<=8;j++){
     const u=j/8
     for(let m=0;m<5;m++){
      const a=m*2*PI/5
      const pt=V(x+dir*(u-.5)*.058,cy-.008*(2*u-1)**2+.00165*sin(a),z-u*.014+.00175*cos(a))
      const k=body.vertex(pt,[foot,0,0,0],[1,0,0,0],u,m/5,[.44,.45,.43])
      if(j){const n=k+(m===4?-4:1);body.groups[10].push(k-5,n-5,k,n-5,n,k)}
     }
    }
   }
  }
  body.section(curved.map(([z,x,r],i)=>[z*.98,x,r*.95,i===0||i===20?.002:.0074,.0174+.0045*exp(-(((i-8)/2.8)**2))+(i>=15?.00074*(i-15)**2:0)]),foot,10,24,true,(j,i)=>Array(3).fill((variant%2?.21:.59)*(.65+.26*sin(j*4+i*.83))))
  for(const z of [.038,-.012,-.112,-.159,-.185])for(const a of [-1,1]){
   const b=x+(z<-.18?-.009*s:0)+a*(z<-.18?.02:.025)
   const toe=z<-.11,sz=.91+.13*sin(z*39+s*variant+a)
   body.section([[.001,b,.001,.001,z],[.002,b,(toe?.005:.007)*sz,.007*sz,z],[.005,b,.007*sz,.008,z],[.006,b,.0077*sz,.009,z],[.014,b,.009*sz,.011,z],[.017,b,.011*sz,.012,z],[.021,b,.013,.014,z]],foot,10,14,false,(row,i,t)=>{const grit=.52+.37*sin(z*321+variant+t*.87);return row<3?[.28*grit,.202*grit,.081*grit]:row===3?[.55,.54,.47]:[.103,.14,.17]})
  }
  const pad=opt.glove?1.32:1,h=s*.35,mt=opt.glove?7:3
  const handStart=body.v.length/3
  body.section([[.831,h,.009,.024],[.841,h,.019*pad,.042*pad],[.866,h,.023*pad,.043*pad],[.9,h,.022*pad,.036*pad],[.925,h,.025*pad,.033*pad],[.946,h-.004*s,.021,.029]],hand,mt,18)
  if(!opt.glove){
   // Los tendones del dorso convergen en la muñeca. Los nudillos
   // descienden hacia el meñique en vez de terminar en una línea.
   for(let i=handStart;i<body.v.length/3;i++){
    const a=3*i,z=body.v[a+2],y=body.v[a+1],side=s*(body.v[a]-h)
    const back=smooth(side,.001,.018),palm=smooth(-side,.002,.013)
    const width=1-smooth(y,.862,.924),knuckle=exp(-(((y-.85)/.023)**2))
    const tendon=cos(z*318/(.74+.26*width))
    body.v[a]+=s*(.0018*back*width*tendon+.0021*palm*(1-z*z/.002))
    body.v[a+1]+=(.0021*tendon+.004*z/.04)*knuckle
    const blend=smooth(y,.896,.946)
    body.v[a]-=s*blend*.004
    body.v[a+2]*=1-.127*blend
    body.c[a]*=1+.043*knuckle
    body.c[a+1]*=1-.101*knuckle+.052*palm
    body.c[a+2]*=1-.124*knuckle+.039*palm
   }
  }
  // Almohadilla tenar, eminencia del meñique y base de los nudillos.
  for(const dir of [-1,1]){
   const rad=(dir<0?.014:.01)*pad,d=h-(opt.glove?.014:.011)*s*pad,z=dir*.022*pad
   body.section([[.848,d,.002,.009,z],[.86,d,rad*.84,.016*pad,z],[.878,d,rad,.018*pad,z],[.895,d,rad*.72,.016*pad,z],[.909,d,.003,.008,z]],hand,mt,14,false,()=>opt.glove?[.77,.79,.75]:[1.02,.91,.87])
  }
  for(let j=0;j<5;j++){
   const thumb=j===4,k=20+(s>0?5:0)+j,L=[.078,.086,.081,.066,.067][j]*pad
   const z=(thumb?-.034:(j-1.5)*.0197)*pad,y=thumb?.887:.853-.006*sin(j*1.17)
   // Tres falanges sobre el mismo eje de referencia que las cápsulas de colisión.
   const point=f=>V(h-s*(thumb?.01+.034*f:.001+.004*f+.004*f*f),y-f*L,z+f*(thumb?-.024:(j-1.6)*(.0026+.0017*sin(variant+j))))
   digits[k-20]=[0,.46,.76,1].map(point)
   const rings=[1,.988,.961,.916,.845,.76,.7,.596,.51,.46,.39,.22,.09,0]
   const rows=rings.map((f,i)=>{
    const d=[.001,.0037,.0064,.0074,.0073,.0078,.0071,.0079,.0083,.009,.0082,.0095,.0106,.0116][i]
     *pad*(thumb?1.32:1)*(j===3?.89:1.025)*(opt.glove?1.09+.067*smooth(f,.67,.9):1)
    const v=point(f)
    const joint=exp(-(((f-.46)/.061)**2))+.84*exp(-(((f-.76)/.048)**2))
    const padEnd=exp(-(((f-.89)/.084)**2))
    const lift=d*(.065*joint-.118*padEnd)*(opt.glove?.65:1)
    return [v.y,v.x+s*lift,d*(1+.084*joint+.079*padEnd),d*(1.049+.055*padEnd+.027*joint),v.z]
   })
   const attach=(first,skip,segments)=>{
    for(let i=first;i<body.v.length/3;i++){
     const f=rings[skip+Math.floor((i-first)/segments)],a=smooth(f,.36,.56),b=smooth(f,.68,.84)
     body.b[i*4+1]=k+10;body.b[i*4+2]=k+20
     body.w[i*4]=1-a;body.w[i*4+1]=a-b;body.w[i*4+2]=b
    }
   }
   const start=body.v.length/3
   body.section(rows,k,mt,12,false,(r,i)=>opt.glove?(r<3||s*sin(i*PI/6)<.22?white:[.17,.31,.4]):r>=2&&r<6&&(s<0?i>=7&&i<=11:i>=1&&i<=5)?[1.21,1.11,1.07]:Array(3).fill(r===5||r===9?.75:.94))
   // Las yemas son más planas por dentro. La cresta del nudillo sigue
   // el dorso al flexionar, sin marcar un anillo en la palma.
   for(let i=start;i<body.v.length/3;i++){
    const ring=Math.floor((i-start)/12),[,center,d]=rows[ring],offset=s*(body.v[i*3]-center)/d
    const pad=1-smooth(ring,4,7),knuckle=ring===5||ring===9
    if(!opt.glove){
     const crease=knuckle?smooth(-offset,.05,.93):0
     body.c[3*i]*=1+.043*pad-.131*crease
     body.c[3*i+1]*=1-.09*pad-.185*crease
     body.c[3*i+2]*=1-.078*pad-.204*crease
    }
    if(offset<-.51)body.v[i*3]+=s*d*(offset+.51)**2*(opt.glove?.66:.52)*pad
    if(knuckle&&offset>.15)body.v[i*3]+=s*d*.115*offset*offset
    if(knuckle)for(let ch=0;ch<3;ch++)body.c[i*3+ch]*=1+.132*offset
   }
   attach(start,0,12)
   if(!opt.glove){
    const start=body.v.length/3
    body.section(rows.slice(2,7).map(([y,h,r,d,z],i)=>[y,h+s*r*.922,r*.145,d*[.29,.54,.6,.59,.37][i],z]),k,mt,10,false,i=>i===0?[1.28,1.21,1.18]:[1.16,.97,.96])
    attach(start,2,10)
   }
   if(opt.glove&&!thumb){
    const start=body.v.length/3
    body.section(rows.slice(2).map(([y,h,r,d,z],i)=>[y,h+s*r*.77,r*(i===3||i===7?.26:.44),d*.85,z]),k,10,16,false,(i)=>i===3||i===7?white:blue)
    attach(start,2,16)
   }
  }
  if(opt.glove){
   for(const dir of [s])for(let j=0;j<3;j++){
    const y=.854+j*.018,d=h+dir*.023*pad
    body.section([[y,d,.004,.035],[y+.007,d,.006,.042],[y+.014,d,.003,.04]],hand,10,14,false,()=>dir*s>0?(j===2?blue:[.43,.57,.74]):[.7,.68,.61])
   }
  }
  if(opt.glove||s<0&&variant%3===0||s>0&&variant===4)body.section([[.902,h,.026*pad,.033*pad],[.905,h,.03*pad,.037*pad],[.908,h,.03*pad,.037*pad],[.916,h-.001*s,.029*pad,.036*pad],[.929,h-.002*s,.03*pad,.037*pad],[.931,h-.002*s,.03*pad,.037*pad],[.936,h-.003*s,.027*pad,.034*pad]],hand,10,32,false,(j,i,t)=>opt.glove?j===1||j===5?[.047,.15,.19]:j===3&&s*sin(t)>.4?white:blue:white)
 }
 // Manga con dobladillo en el eje de cada húmero. El brazo arrastra la bocamanga
 // y el hombro conserva la transición con la clavícula cuando se eleva el codo.
 for(const s of [-1,1]){
  const key=s<0?'l':'r',idx=s<0?9:12,base=B[key+'s'],along=B[key+'e'].clone().sub(base).normalize()
  const across=V().crossVectors(V(0,0,1),along).normalize(),back=V().crossVectors(along,across)
  const length=.193+.012*(variant%3),n=42
  const rows=[[length-.009,.054,.24],[length,.067,.52],[length-.003,.071,1],[length-.012,.072,.58],[length-.018,.073,.89],[length-.021,.073,.48],[.156,.073,.96],[.117,.074,1],[.084,.077,.91],[.045,.079,1],[.016,.079,1],[-.008,.074,1],[-.031,.059,1],[-.044,.035,1],[-.049,.001,1]]
  for(const [j,[u,w,sat]] of rows.entries())for(let i=0;i<n;i++){
   const a=i*2*PI/n,wrinkle=.003*sin(7*a+32*u+variant)+.0018*cos(14*a-13*u)
   const radius=(w+wrinkle)*(.49+.36*g)*(.91+.09*smooth(u,.01,.137)),amount=.16+.84*smooth(u,-.035,.155)
   const p=base.clone().addScaledVector(along,u+.0024*cos(4*a)).addScaledVector(across,sin(a)*radius).addScaledVector(back,cos(a)*radius*1.075)
   p.x-=s*.031*(1-smooth(u,.014,.14));p.y-=.023*(1-smooth(u,.018,.122))+.004*smooth(u,.12,.193)
   const c=sat*(.89+19*wrinkle+.129*sin(a)*s)
   const stripe=j===3||j===5
   const color=stripe?[c*1.21,c*1.22,c*1.23]:[c,c,c]
   const k=chest.vertex(p,[idx,1,0,0],[amount,1-amount,0,0],i/n,j*.063,color)
   if(j){const e=k+(i===n-1?1-n:1);chest.groups[1].push(k-n,e-n,k,e-n,e,k)}
  }
  // La banda de la manga comparte curvas y pesos con la tela de debajo.
  if(s===-1){
   const start=chest.v.length/3-rows.length*n
   for(let j=0;j<5;j++)for(let i=0;i<=n;i++){
    const a=i*2*PI/n,k0=start+(3+j)*n+i%n,amount=chest.w[4*k0]
    const p=V().fromArray(chest.v,3*k0),edge=j===0||j===4
    const offset=edge?.0019:.0031
    p.addScaledVector(across,sin(a)*offset).addScaledVector(back,cos(a)*offset)
    const ink=edge?.58:.98+.077*sin(12*a+4*j)
    const k=chest.vertex(p,[idx,1,0,0],[amount,1-amount,0,0],i/n,j/4,[ink,ink,ink])
    if(j&&i)chest.groups[11].push(k-n-2,k-n-1,k-1,k-n-1,k,k-1)
   }
  }
 }
 // Hombro de raglán. La franja sigue la curva desde el ribete hasta la manga.
 for(const sign of [-1,1]){
  const idx=sign<0?9:12,n=32,start=chest.v.length/3
  for(let j=0;j<=14;j++){
   const t=j/14,x=.066+t*.146
   const radius=.057+.012*sin(t*PI)
   const height=1.475+.022*cos(t*PI*.69)-.009*smooth(t,.56,1)
   const weight=.18*smooth(t,.32,1)
   for(let i=0;i<=n;i++){
    const a=(i-n/2)/n*PI*1.22,z=sin(a)*radius+.005
    const stripe=i===10||i===21,stitch=i===11||i===22
    const h=height-(1-cos(a))*(radius+.004)-.0027*sin(t*9+variant)*sin(a*2)
    const p=V(sign*(x+.004*cos(2*a)),h+(stripe?.0016:0),z)
    const light=stripe?.32:stitch?1.35:i>=12&&i<=20?.88:.98
    chest.vertex(p,[idx,1,0,0],[weight,1-weight,0,0],t*.37,i/n,[light,light,light])
    if(i&&j){
     const k=start+j*(n+1)+i
     const tri=[k-n-2,k-n-1,k-1,k-1,k-n-1,k]
     chest.groups[1].push(...(sign>0?tri:tri.reverse()))
    }
   }
  }
 }
 // Cuello acanalado cerrado. Sus vértices acompañan el giro de los hombros.
 // La nuca de GNM entra bajo el ribete y gira entre el pecho y la cabeza.
 const collarStart=chest.v.length/3,N=72
 const rows=[
  [.193,.107,1.382,.83],[.183,.089,1.433,.86],[.151,.078,1.462,.91],[.114,.076,1.474,.94],
  [.099,.075,1.474,.96],[.091,.075,1.47,.92],[.089,.074,1.471,.49],[.087,.073,1.474,.98],
  [.084,.072,1.478,.81],[.081,.071,1.481,.55],[.079,.069,1.483,.41],[.077,.068,1.485,.45],
  [.073,.065,1.487,.52],[.071,.064,1.488,.94],[.069,.062,1.489,.95],[.065,.059,1.49,.32],
  [.061,.057,1.488,.29],[.055,.051,1.467,.18]]
 for(const [k,[rx,rz,y,light]] of rows.entries()){
  for(let i=0;i<N;i++){
   const a=i*2*PI/N,frontal=.5-.5*cos(a)
   const pt=V(rx*sin(a),y+.012+.009*cos(a)-frontal**(variant%2?4:9)*.012+.0016*sin(5*a+variant)-.013*(1-smooth(k,1,5))*cos(a)**2,rz*cos(a)-.004)
   const rib=k>6?.028*cos(i*2.7+.04*k):.014*sin(a*8)
   const col=[light+rib,light+rib,light+rib]
   chest.vertex(pt,[1,15,0,0],[.92,.08,0,0],i/N,k*.05,col)
   if(k){
    const u=collarStart+N*(k-1)+i,v=collarStart+N*(k-1)+(i+1)%N
    chest.groups[1].push(u,v,u+N,v,v+N,u+N)
   }
  }
 }
 const mesh=chest.done()
 mesh.morphTargetsRelative=true
 const fold=[],breath=[],settle=[],diagonal=[]
 for(let i=0;i<chest.v.length;i+=3){
  const [x,y,z]=chest.v.slice(i,i+3),t=exp(-((y-1.07)**2)/.019)+.67*exp(-((y-1.35)**2)/.009)*smooth(abs(x),.14,.22)
  const air=exp(-((y-1.31)**2)/.027-((x/.187)**4))
  const side=smooth(abs(x),.081,.155)*(1-smooth(abs(x),.191,.251))
  const loose=side*exp(-(((y-1.235)/.216)**2))
  const diagonalTension=sin(73*y+49*x+variant+sin(20*x))*loose
  const backTension=smooth(z,.012,.062)*exp(-(((y-1.346)/.1)**2))*smooth(abs(x),.04,.177)
  const blade=backTension*sin(53*y+37*abs(x)+variant)*Math.sign(x)
  diagonal.push(.0041*diagonalTension,.006*loose*Math.sign(x),.0057*diagonalTension*Math.sign(z)+.0035*blade)
  settle.push(.046*loose,.002*loose*sin(54*y),.005*loose*cos(32*y))
  breath.push(.013*x*air,.003*air,.005*Math.sign(z)*air)
  fold.push(.002*sin(42*y)*t,.0015*t*cos(41*x),.010*t*sin(65*y+23*x+variant+cos(14*x))+.005*sin(38*y+42*abs(x))*smooth(y,1.15,1.36)*smooth(abs(x),.08,.213))
 }
 mesh.morphAttributes.position=[new T.Float32BufferAttribute(fold,3),new T.Float32BufferAttribute(breath,3)]
 if(opt.glove)mesh.morphAttributes.position.push(new T.Float32BufferAttribute(settle,3))
 mesh.morphAttributes.position.push(new T.Float32BufferAttribute(diagonal,3),...shirtPanels(mesh,variant))
 const cranial=gnmHead(T,{
  id:variant,origin:[0,1.657,-.082],scale:[.965,.92,.924],forward:-1,
  materials:[3,6,8,9],neckLength:42,neckWidth:1.03+.13*(g-1)
 })
 const toeL=new Float32Array(body.v.length),toeR=new Float32Array(body.v.length)
 // Los tacos, la placa y el cuero se flexionan juntos, a partir del metatarso.
 for(let i=0;i<body.v.length;i+=3){
  const bone=body.b[i/3*4]
  if(bone!==5&&bone!==8)continue
  const z=body.v[i+2],a=smooth(-z,.114,.211)*.168
  const d=bone===5?toeL:toeR
  d[i+1]=(-z-.114)*sin(a)
  d[i+2]=(body.v[i+1]-.02)*sin(a)-(z+.114)*(1-cos(a))
 }
 const lower=body.done()
 lower.morphTargetsRelative=true
 lower.morphAttributes.position=[body.close,body.open,toeL,toeR].map(a=>new T.Float32BufferAttribute(a,3))
 groom(cranial,variant)
 foldNormals(mesh);foldNormals(lower)
 return {body:lower,head:cranial,upper:mesh,variant,digits}
}

// La herramienta que prepara los índices para planos lejanos usa la misma pose.
export function athleteBind(){return {pel:V(0,.93,0),chest:V(0,1.45,0),head:V(0,1.65,0),lh:V(-.095,.93,0),rh:V(.095,.93,0),lk:V(-.1,.49,-.02),rk:V(.1,.49,-.02),la:V(-.1,.07,0),ra:V(.1,.07,0),lt:V(-.1,.03,-.2),rt:V(.1,.03,-.2),ls:V(-.2,1.45,0),rs:V(.2,1.45,0),le:V(-.305,1.17,.03),re:V(.305,1.17,.03),lw:V(-.35,.915,0),rw:V(.35,.915,0)}}
export function makeSquad(BIND){return Object.fromEntries(['av','gk','a','b','c','d','e','L','L2'].map((name,variant)=>[name,athlete(BIND,{variant,g:[1,1.048,.94,1.08,.97,1.025,1.065,1.04,1][variant],long:variant===1||variant>6,glove:variant===1})]))}
