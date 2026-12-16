// Adaptación de la malla anatómica a las articulaciones del tiro libre.
// Los pesos de cada prenda se interpolan en la pose de referencia, nunca en pantalla.
import * as T from 'three'
import data from './tiro-atletas.js'
const V=(...xyz)=>new T.Vector3(...xyz),clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
const {sin,cos,abs,exp,PI}=Math
const decode=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const raw=data.parts.map(d=>({name:d.name,p:decode(d.pos,Float32Array),c:decode(d.col,Uint8Array),ix:decode(d.idx,Uint16Array),si:decode(d.si,Uint8Array),sw:decode(d.sw,Uint8Array),uv:d.uv&&decode(d.uv,Float32Array)}))
const bones=data.bones.map(b=>V(-b.h[0],b.h[1],-b.h[2]))
const lens=document.createElement('canvas')
lens.width=lens.height=256
const ctx=lens.getContext('2d'),pigment=ctx.createRadialGradient(128,128,0,128,128,128)
for(const [stop,color] of [[0,'#0a0908'],[.14,'#15110e'],[.17,'#ac7943'],[.3,'#573d29'],[.39,'#281814'],[.42,'#cbbdbc'],[.62,'#ece0ce'],[1,'#956d65']])pigment.addColorStop(stop,color)
ctx.fillStyle=pigment;ctx.fillRect(0,0,256,256)
const eyeTexture=new T.CanvasTexture(lens)
eyeTexture.colorSpace=T.SRGBColorSpace
export const iris=new T.MeshPhysicalMaterial({map:eyeTexture,color:0xefe4de,roughness:.32,clearcoat:.38,clearcoatRoughness:.18})
export const lashes=new T.MeshStandardMaterial({color:0x493427,roughness:.77,transparent:true,opacity:.54,depthWrite:false,side:T.DoubleSide})
export const studs=new T.MeshStandardMaterial({color:0xe6edf3,metalness:.18,roughness:.44,vertexColors:true})

class Surface {
 constructor(){
  this.v=[];this.w=[];this.b=[];this.u=[];this.c=[];this.groups=Array.from({length:11},()=>[])
  this.close=[];this.open=[];this.squint=[]
 }
 vertex(p,b,w,u,v,col=[1,1,1],m=null){
  const id=this.v.length/3
  this.v.push(...p.toArray());this.b.push(...b);this.w.push(...w);this.u.push(u,v);this.c.push(...col)
  this.close.push(...(m?.[0]||[0,0,0]));this.open.push(...(m?.[1]||[0,0,0]));this.squint.push(...(m?.[2]||[0,0,0]))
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
 done(head=false){
  const geo=new T.BufferGeometry(),attr=(k,a,n)=>geo.setAttribute(k,new T.Float32BufferAttribute(a,n))
  attr('position',this.v,3);attr('color',this.c,3);attr('uv',this.u,2)
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.b,4));attr('skinWeight',this.w,4)
  const ix=[]
  this.groups.forEach((ids,i)=>{if(ids.length){geo.addGroup(ix.length,ids.length,i);for(const k of ids)ix.push(k)}})
  geo.setIndex(ix);geo.computeVertexNormals()
  if(head){
   geo.morphTargetsRelative=true
   geo.morphAttributes.position=[this.close,this.open,this.squint].map(a=>new T.Float32BufferAttribute(a,3))
  }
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
export function athlete(B,opt){
 const {remap,axis}=limbMap(B),body=new Surface(),head=new Surface(),chest=new Surface()
 const variant=opt.variant||0,g=opt.g||1,thin=variant%3*.012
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
  const face=name==='eyes'||name==='hair'||name==='lash',jersey=name==='shirt',pants=name==='shorts'
  const rec=[],ids=new Map()
  for(let i=0;i<p.length/3;i++){
   const src=V(-p[3*i],p[3*i+1],-p[3*i+2]),x=abs(src.x),y=src.y,z=src.z,dominant=si[i*4]
   let cut=false
   if(name==='skin'){
    if(y<.373||x<.238&&y>.734&&y<1.081)cut=true
    if(x>.34&&y>.82){
     const a=axis.get(src.x<0?10:14)
     if(src.clone().sub(a.from).dot(a.d)>bones[src.x<0?11:15].distanceTo(a.from)-.012)cut=true
    }
   }
   const h=face||name==='skin'&&y>1.595&&x<.16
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
   if(h){
    const jaw=smooth(1.69-y,.01,.083)*smooth(-z,.079,.144)
    const eye=exp(-((x-.033)**2/.00032+(y-1.717)**2/.00015))*smooth(-z,.11,.13)
    const mouth=exp(-(x*x/.001+(y-1.638)**2/.00028))*smooth(-z,.097,.13)
    const brow=exp(-((x-.033)**2/.00063+(y-1.744)**2/.00025))*smooth(-z,.105,.135)
    if(name==='skin'){
     v.x*=1+jaw*(.024*(variant%5)-.014);v.z+=jaw*thin*.52
     const lip=mouth*exp(-(((y-1.637)/.006)**2))
     tone=tint(rgb,1-.11*jaw*(variant%4));tone[1]*=1-.32*lip;tone[2]*=1-.2*lip
     const cheek=exp(-(((x-.054)/.029)**2+((y-1.679)/.028)**2))*smooth(-z,.058,.128)
     const beard=jaw*(.05+.018*(variant%4))*(.6+.4*sin(1720*x+1231*z))
     v.x*=1+cheek*((variant%3)-1)*.048
     v.y-=.002*cheek*src.x/.065
     tone=tone.map((n,i)=>n*(1-.125*brow-.115*eye-beard+(i===0?.055:-.062)*cheek))
    }
    if(name==='hair'){
     mat=6;const crest=smooth(y,1.70,1.81)
     v.y+=crest*(variant%4)*.007;v.x+=crest*thin*.46
     const temple=smooth(abs(src.x),.042,.081)
     v.y+=.003*sin(77*src.x+variant)*smooth(-src.z,.031,.105)+.006*temple*smooth(y,1.7,1.76)
     const shade=.76+.74*rgb[0]/58+.27*sin(x*1080+z*370)
     tone=[shade,shade,shade];u=src.x*2+src.z*1.25;vt=y*.4+src.z
    }
    if(name==='eyes'){mat=8;u=.5+(src.x-Math.sign(src.x)*.0304)/.0315;vt=.5+(y-1.718)/.031}
    if(name==='lash'){mat=9;v.z+=.0005}
    const eyelid=name==='eyes'?0:(y>1.716?-.0155:.006)*eye
    m=[[0,eyelid,-eye*.003],[Math.sign(src.x)*mouth*.008,-jaw*.012+(y>1.639?.003:-.007)*mouth+mouth*src.x*.072,-.002*jaw],[0,-.006*brow+.002*eye,-.001*brow]]
   }else if(name==='skin'){
    tone=tint(rgb,.99)
    if(y<.822){
     const side=Math.sign(v.x),k=smooth(y,.577,.811),shrink=1-.16*k
     v.x=side*.1+(v.x-side*.1)*shrink;v.z*=shrink
    }
    if(x>.255&&opt.long){mat=1;tone=[1,1,1]}
   }else if(jersey||pants){
    mat=jersey?(x>.213&&y<1.502?1:0):2
    const wave=.0041*sin(63*y+27*src.x)*sin(47*src.x-4*y)+.002*cos(118*y+50*z)
    if(jersey){
     const sleeve=dominant===9||dominant===13,edge=smooth(1.3-y,.04,.25)
     v.z*=1.07+.1*edge;v.x*=sleeve?1.012:1.045;v.z+=wave*1.3;v.y+=wave*.43
     if(y<1.051)v.y-=.009
     if(y>1.49&&x<.137){
      const d=Math.hypot(v.x/.102,(v.z+.015)/.079)
      const tuck=1-smooth(d,.8,1.18)
      v.y-=.004+.018*tuck
      tone=[.9,.9,.9]
     }
     u=.5+Math.atan2(src.x,z+.02)/(2*PI);vt=(v.y-.85)/.7
     const shade=(1+wave*12)*(y<1.015?.8:1)*tone[0]
     tone=[shade,shade,shade]
    }else{
     const width=clamp((1.02-y)*5,0,1)
     v.z*=1.12;v.x*=1.04;v.z+=wave;v.y+=.055*width
     const stripe=x>.192&&z<.045&&z>-.043
     tone=stripe?[1.4,1.55,1.65]:[1+wave*10,1+wave*10,1+wave*10]
    }
   }
   rec.push({v,bi,pw,u,vt,tone,m,h,mat,cut})
  }
  if(name==='hair'){
   const edges=new Map(),adj=rec.map(()=>[])
   for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const a=ix[i+j],b=ix[i+(j+1)%3],k=Math.min(a,b)*rec.length+Math.max(a,b)
    if(edges.has(k))edges.delete(k);else edges.set(k,[a,b])
   }
   for(const [a,b] of edges.values()){adj[a].push(b);adj[b].push(a)}
   for(let pass=0;pass<3;pass++){
    const ref=rec.map(q=>q.v.clone())
    adj.forEach((list,i)=>{for(const j of list)rec[i].v.lerp(ref[j],.24)})
   }
  }
  if(name==='hair'){
   // Mechones cortos inclinados según la tangente local. Comparten el hueso del cráneo.
   const center=V(0,1.674,.004),bone=[2,0,0,0],w=[1,0,0,0]
   let state=37431+variant
   const dice=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
   for(let i=0;i<ix.length;i+=3){
    const a=rec[ix[i]].v,b=rec[ix[i+1]].v,c=rec[ix[i+2]].v
    const area=V().subVectors(c,a).cross(V().subVectors(b,a)).length()
    const amount=Math.min(11,Math.round(area*(variant<2?40000:11000)))
    for(let j=0;j<amount;j++){
     const p=a.clone().lerp(b,dice()).lerp(c,1-Math.sqrt(dice()))
     const n=p.clone().sub(center).normalize(),dir=V(.18*(variant%3-1)+.36*(dice()-.5),-.57,.76)
     dir.addScaledVector(n,-dir.dot(n)).normalize()
     const high=smooth(p.y,1.67,1.78),side=V().crossVectors(n,dir).setLength(.00045+.0011*dice())
     const tip=p.clone().addScaledVector(n,.0013+high*.005*dice()).addScaledVector(dir,.002+high*(.003+.009*dice()))
     const shade=.5+1.8*dice(),col=[shade,shade,shade]
     const k=head.vertex(p.clone().sub(side),bone,w,0,0,col)
     head.vertex(p.clone().add(side),bone,w,.03,0,col)
     head.vertex(tip,bone,w,.015,.1,col)
     head.groups[6].push(k,k+1,k+2)
    }
   }
  }
  const id=(i,isHead,seam,torso)=>{
   const key=i*8+2*Number(isHead)+Number(seam)+4*Number(torso);if(ids.has(key))return ids.get(key)
   const it=rec[i],o=isHead?head:torso?chest:body
   const k=o.vertex(it.v,it.bi,it.pw,it.u+(seam?1:0),it.vt,it.tone,it.m);ids.set(key,k);return k
  }
  for(let i=0;i<ix.length;i+=3){
   const t=[ix[i],ix[i+1],ix[i+2]],a=rec[t[0]],b=rec[t[1]],c=rec[t[2]]
   if(a.cut||b.cut||c.cut)continue
   if(name==='eyes'&&[a,b,c].every(q=>q.u>.8&&q.vt<.2))continue
   const h=a.h||b.h||c.h,torso=!h&&(jersey||name==='skin'&&a.v.y>1.28&&abs(a.v.x)<.2)
   const o=h?head:torso?chest:body,mat=a.mat===b.mat||a.mat===c.mat?a.mat:b.mat
   const seam=mat===0&&Math.max(a.u,b.u,c.u)-Math.min(a.u,b.u,c.u)>.5
   o.groups[mat].push(...t.map(j=>id(j,h,seam&&rec[j].u<.5,torso)))
  }
 }
 for(const s of [-1,1]){
  const x=s*.1,shin=s<0?4:7,foot=shin+1,hand=s<0?11:14
  const knit=(j,i)=>Array(3).fill((j<2?.58:j===8?.77:1)*(i%2?.93:1))
  body.section([[.044,x,.039,.043],[.09,x,.039,.043],[.127,x,.036,.04],[.18,x,.039,.043],[.251,x,.053,.057],[.31,x,.061,.068],[.365,x,.058,.067,-.009],[.402,x,.056,.061,-.014],[.418,x,.056,.061,-.014],[.424,x,.057,.062,-.014],[.432,x,.056,.06,-.014],[.434,x,.042,.045,-.014]],shin,4,32,false,knit)
  const boot=[[.066,x,.002,.002,.052],[.061,x,.026,.036,.054],[.043,x,.038,.045,.06],[.008,x,.044,.052,.067],[-.034,x,.045,.049,.064],[-.077,x,.045,.039,.053],[-.121,x,.051,.029,.044],[-.155,x-.003*s,.05,.026,.041],[-.188,x-.009*s,.044,.023,.04],[-.21,x-.015*s,.028,.017,.04],[-.22,x-.018*s,.003,.003,.04]]
  body.section(boot,foot,5,26,true,(j,i,t)=>Array(3).fill((j===2?1.34:.96)*(.92+.08*cos(9*t))))
  body.section(boot.map(([z,x,r],i)=>[z*.98,x,r*.95,i===0||i===10?.002:.008,.018+(i>=8?.006*(i-8):0)]),foot,10,24,true,()=>variant%2?blue:white)
  for(const z of [.038,-.012,-.112,-.159,-.185])for(const a of [-1,1]){
   const b=x+(z<-.18?-.009*s:0)+a*(z<-.18?.02:.025)
   body.section([[.001,b,.001,.001,z],[.002,b,.006,.007,z],[.015,b,.009,.011,z],[.021,b,.01,.011,z]],foot,10,9,false,()=>[.125,.19,.19])
  }
  const pad=opt.glove?1.24:1,h=s*.35,mt=opt.glove?7:3
  body.section([[.831,h,.009,.024],[.841,h,.019*pad,.042*pad],[.866,h,.023*pad,.043*pad],[.9,h,.022*pad,.036*pad],[.925,h,.025*pad,.033*pad],[.96,h-.007*s,.022,.027]],hand,mt,18)
  for(let j=0;j<5;j++){
   const thumb=j===4,k=20+(s>0?5:0)+j,L=[.073,.081,.075,.06,.062][j]*pad
   const z=(thumb?-.036:(j-1.5)*.021)*pad,y=thumb?.887:.853
   const rows=[1,.92,.82,.67,.5,.36,.19,0].map((f,i)=>{
    const d=[.001,.007,.008,.008,.009,.009,.01,.011][i]*pad*(thumb?1.26:1)
    return [y-f*L,h-s*(thumb?.011+.023*f:.003+.012*f*f),d,d*1.06,z+f*(thumb?-.029:(j-1.6)*.004)]
   })
   body.section(rows,k,mt,10,false,(r,i)=>opt.glove?(r<2||i<4?white:[.46,.73,.72]):Array(3).fill(r===4?.79:1))
   if(opt.glove&&!thumb)body.section(rows.slice(2).map(([y,h,r,d,z])=>[y,h+s*r*.77,r*.45,d*.85,z]),k,10,8,false,()=>blue)
  }
  if(opt.glove||s<0)body.section([[.902,h,.026*pad,.033*pad],[.905,h,.03*pad,.037*pad],[.931,h-.002*s,.03*pad,.037*pad],[.936,h-.003*s,.027*pad,.034*pad]],hand,10,20,false,()=>opt.glove?blue:white)
 }
  // Cuello acanalado cerrado. Sus vértices acompañan el giro de los hombros.
 const collarStart=chest.v.length/3,N=56
 const rows=[[.113,.09,1.501],[.102,.079,1.519],[.092,.071,1.528],[.081,.064,1.533],[.064,.05,1.525]]
 for(const [k,[rx,rz,y]] of rows.entries()){
  for(let i=0;i<N;i++){
   const a=i*2*PI/N,frontal=.5-.5*cos(a)
   const pt=V(rx*sin(a),y+.016*cos(a)-frontal**7*.012,rz*cos(a)-.015)
   const col=k===2?[.92,.95,.98]:k===0?[.38,.48,.55]:[.07,.16,.24]
   chest.vertex(pt,[1,15,0,0],[.92,.08,0,0],i/N,k*.05,col)
   if(k){
    const u=collarStart+N*(k-1)+i,v=collarStart+N*(k-1)+(i+1)%N
    chest.groups[1].push(u,v,u+N,v,v+N,u+N)
   }
  }
 }
 const mesh=chest.done()
 mesh.morphTargetsRelative=true
 const fold=[],breath=[]
 for(let i=0;i<chest.v.length;i+=3){
  const [x,y,z]=chest.v.slice(i,i+3),t=exp(-((y-1.07)**2)/.019)+.67*exp(-((y-1.35)**2)/.009)*smooth(abs(x),.14,.22)
  const air=exp(-((y-1.31)**2)/.027-((x/.187)**4))
  breath.push(.012*x*air,.004*air,.006*Math.sign(z)*air)
  fold.push(.002*sin(42*y)*t,.0015*t*cos(41*x),.006*t*sin(65*y+21*x))
 }
 mesh.morphAttributes.position=[new T.Float32BufferAttribute(fold,3),new T.Float32BufferAttribute(breath,3)]
 return {body:body.done(),head:head.done(true),upper:mesh,variant}
}
