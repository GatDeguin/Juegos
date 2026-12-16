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
for(const [stop,color] of [[0,'#0a0908'],[.16,'#15110e'],[.17,'#ac7943'],[.3,'#573d29'],[.39,'#281814'],[.42,'#cbbdbc'],[.62,'#ece0ce'],[1,'#956d65']])pigment.addColorStop(stop,color)
ctx.fillStyle=pigment;ctx.fillRect(0,0,256,256)
for(let i=0;i<136;i++){
 const a=i*PI/68,r=22+5*sin(i*19.2)
 ctx.strokeStyle=i%3?'#2a171349':'#c49d6736'
 ctx.beginPath();ctx.moveTo(128+r*cos(a),128+r*sin(a));ctx.lineTo(128+49*cos(a),128+49*sin(a));ctx.stroke()
}
const eyeTexture=new T.CanvasTexture(lens)
eyeTexture.colorSpace=T.SRGBColorSpace
export const iris=new T.MeshPhysicalMaterial({map:eyeTexture,color:0xbcafa3,roughness:.26,clearcoat:.72,clearcoatRoughness:.15})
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
 const faceUV=[],digits=[]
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
  const face=name==='eyes'||name==='hair'||name==='lash',jersey=name==='shirt'
  if(name==='shorts')continue
  const rec=[],ids=new Map()
  for(let i=0;i<p.length/3;i++){
   const src=V(-p[3*i],p[3*i+1],-p[3*i+2]),x=abs(src.x),y=src.y,z=src.z,dominant=si[i*4]
   let cut=false
   if(name==='skin'){
    if(y<.745||x<.24&&y<1.09)cut=true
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
     const morph=(variant%5)-2
     v.x*=1+.052*morph*jaw+.041*sin(variant*2.23)*smooth(y,1.625,1.66)
     v.z+=.0065*sin(variant+1)*jaw-.0019*mouth+.0018*eye;v.x+=.00095*sin(variant+37*y)*jaw
     v.x*=1-.044*smooth(y,1.735,1.785)
     if(y>1.716)v.y-=.00067*eye
     if(y>1.75)v.y-=.004*smooth(y,1.75,1.79)
     const lip=mouth*exp(-(((y-1.637)/.006)**2))
     tone=tint(rgb,1-.11*jaw*(variant%4));tone[1]*=1-.134*lip;tone[2]*=1-.11*lip;v.z+=lip*.0012+.0039*mouth;v.y+=lip*.0015*Math.sin(src.x*143)
     const cheek=exp(-(((x-.054)/.029)**2+((y-1.679)/.028)**2))*smooth(-z,.058,.128)
     const beard=jaw*(.05+.018*(variant%4))*(.6+.4*sin(1720*x+1231*z))
     v.x*=1+cheek*((variant%3)-1)*.048
     v.y-=.002*cheek*src.x/.065
     tone=tone.map((n,i)=>n*(1-.073*brow-.13*eye-beard*.43+(i===0?.055:-.062)*cheek))
    }
    if(name==='hair'){
     mat=6;const crest=smooth(y,1.70,1.81)
     v.y+=crest*(.001+.009*(variant%4))+.003*sin(130*x+variant)*crest;v.x*=1.017+.031*crest+.025*Math.sin(variant*3.84);v.z-=.001*crest
     const temple=smooth(abs(src.x),.042,.081)
     v.y+=.004*sin(77*src.x+variant)*smooth(-src.z,.031,.105)+.006*temple*smooth(y,1.7,1.76)
     const shade=.39+.42*rgb[0]/58+.27*sin(x*1080+z*370)
     tone=[shade,shade,shade];u=src.x*2+src.z*1.25;vt=y*.4+src.z
    }
    if(name==='eyes'){mat=8;u=.5+(src.x-Math.sign(src.x)*.0304)/.0315;vt=.5+(y-1.718)/.031}
    if(name==='lash'){mat=9;v.z+=.0005}
    const eyelid=name==='eyes'?0:(y>1.716?-.0118:.005)*eye
    m=[[0,eyelid,-eye*.003],[Math.sign(src.x)*mouth*.006,-jaw*.009+(y>1.639?.0015:-.004)*mouth+mouth*src.x*.072,-.002*jaw],[0,-.006*brow+.002*eye,-.001*brow]]
   }else if(name==='skin'){
    tone=tint(rgb,.99)
    if(y<.822){
     const side=Math.sign(v.x),k=smooth(y,.577,.811),shrink=1-.16*k
     v.x=side*.1+(v.x-side*.1)*shrink;v.z*=shrink
    }
    if(x>.255&&opt.long){mat=1;tone=[1,1,1]}
   }else if(jersey){
    mat=x>.213&&y<1.502?1:0
    const tensionLine=abs(src.x)*(.4+.31*sin(variant))-.06*sin(17*src.x+variant)
    const wave=.0048*sin(62*(y+tensionLine)+variant)*sin(33*src.x-8*y)+.0019*cos(117*y+50*z+tensionLine*35)+.0012*cos(71*y-35*src.x+variant)
    const sleeve=dominant===9||dominant===13,edge=smooth(1.3-y,.04,.25)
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
    if(x>.135&&y>1.35)v.y-=(.068+.005*(variant%3))*smooth(x,.135,.285)*smooth(y,1.35,1.51)
    if(x>.21&&y>1.21&&y<1.45){const b=smooth(x,.21,.275);v.x-=Math.sign(src.x)*.028*b;v.z*=1-.27*b}
    if(y>1.483&&x<.137){
     const d=Math.hypot(v.x/.102,(v.z+.015)/.079)
     const tuck=1-smooth(d,.8,1.18)
     v.y-=.004+.024*tuck
     tone=[.9,.9,.9]
    }
    u=.5+Math.atan2(src.x,z+.02)/(2*PI);vt=(v.y-.85)/.7
    const shade=(1+wave*19+.093*tension*sin(y*56+25*src.x+sin(31*src.x+variant)))*(y<1.015?.8:1)*tone[0]
    tone=[shade,shade,shade]
   }
   const front=smooth(-z,.058,.118)*(1-smooth(x,.056,.075))*smooth(y,1.58,1.616)*(1-smooth(y,1.781,1.81))
   const eyeZone=exp(-(((x-.032)/.018)**4+((y-1.717)/.009)**4))
   const projection=[.5+src.x*5.12,.38+(1.717-y)*(y>1.718?4.93:4.38),front*(1-eyeZone)]
   rec.push({v,bi,pw,u,vt,tone,m,h,mat,cut,projection})
  }
  if(name==='skin'){
   // Relajar la transición antebrazo-codo siguiendo la malla y no el eje del hueso.
   const edge=new Map()
   for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const id=ix[i+j],q=rec[id]
    if(q.h||q.cut||abs(q.v.x)<.206||q.v.y<1.04||q.v.y>1.34)continue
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
    const amount=Math.min(18,Math.round(area*(variant<2?83000:46500)))
    for(let j=0;j<amount;j++){
     const p=a.clone().lerp(b,dice()).lerp(c,1-Math.sqrt(dice()))
     const n=p.clone().sub(center).normalize(),dir=V(.18*(variant%3-1)+.36*(dice()-.5),-.29+variant%2*.49,.76)
     dir.addScaledVector(n,-dir.dot(n)).normalize()
     const high=smooth(p.y,1.67,1.78),side=V().crossVectors(n,dir).setLength(.00045+.0011*dice())
     const tip=p.clone().addScaledVector(n,.0013+high*(.008+.007*cos(variant))*dice()).addScaledVector(dir,.002+high*(.003+.009*dice()))
     const shade=.28+1.95*dice(),col=[shade,shade,shade]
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
   const k=o.vertex(it.v,it.bi,it.pw,it.u+(seam?1:0),it.vt,it.tone,it.m);if(isHead&&it.mat===3)faceUV[k]=it.projection
   ids.set(key,k);return k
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
 // Cada pernera se une a su media cintura. Las dos comparten la costura central
 // por encima de la entrepierna y reciben pesos independientes en el ruedo.
 for(const s of [-1,1]){
  const arc=32,n=48,thigh=s===1?6:3
  const rows=[
   [.641,.081,.082],[.622,.087,.089],[.622,.09,.093],[.626,.091,.094],[.631,.09,.094],
   [.651,.09,.093],[.677,.091,.095],[.708,.092,.099],[.734,.094,.104],[.756,.095,.108],
   [.779,.098,.113],[.803,.099,.118],[.833,.099,.122],[.864,.097,.122],[.891,.095,.119],
   [.919,.092,.116],[.939,.09,.112],[.944,.089,.111],[.959,.087,.109],[.964,.084,.104],[.957,.065,.071]]
  let prev
  rows.forEach(([y,w,d],j)=>{
   const join=smooth(y,.754,.844),power=1-smooth(y,.71,.851)
   const ring=[]
   for(let i=0;i<(join===1?arc+1:n);i++){
    const t=i*PI*2/n-PI/6,theta=PI*Math.min(1,i/arc)
    const fold=.003*sin((5+variant%3)*t+variant+12*y)+.0031*cos(47*y+5*t+variant)+.0021*cos((10+variant%4)*t+23*y+variant*1.9)+.0033*sin(62*y+4*t+s*variant)
    const bottom=1-smooth(y,.65,.83),lip=(1-join)*(.004*cos(t*2-.6+variant)+.003*sin(4*t+variant))
    const qx=(.102+(w*.963+fold)*sin(t))*(1-join)+2*w*sin(theta)*join
    const qz=-(d+fold*(1-join*.6))*(cos(t)*(1-join)+cos(theta)*join)
    const pt=V(s*qx,y+lip+.017*bottom*(variant%3-1)+.006*bottom*cos(2*t+variant),qz-.018*bottom+.007*join)
    if(join===1&&(i===0||i===arc))pt.z=(i===0?-d:d)+.012
    const grain=1+.036*cos(9*t-variant)*bottom+fold*6
    const tone=(i>arc?.62:1)*(j<2?.31:j===3?.76:j===17?.63:1)*grain
    const trim=i===15||i===17
    const a=body.vertex(pt,[thigh,0,0,0],[power,1-power,0,0],i/n,y*3,trim?[tone*.79,tone,1.43*tone]:[tone,tone,tone])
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
  const n=40
  const profile=leg.slice()
  for(let i=leg.length-3;i>1;i--){
   const [a,b,c,d]=profile.slice(i-2,i+2)
   leg.splice(i,0,b.map((v,j)=>(9*v+9*c[j]-a[j]-d[j])/16))
  }
  leg.forEach(([y,w,d,z],j)=>{
   const t=smooth(y,.407,.571)
   for(let i=0;i<n;i++){
    const a=i*2*PI/n,knee=exp(-(((y-.485)/.032)**2)),wide=1+.029*((variant%4)-1)
    const enter=smooth(y,.569,.677)
    const q=V(x+.009*s*enter+sin(a)*w*wide*(1-.34*enter)+.004*s*knee,y,z-.011*enter+cos(a)*d*(1-.42*enter)-.005*knee*Math.max(-cos(a),0)**5)
    q.x+=s*(.004*exp(-(((y-.514)/.019)**2))-.004*knee*cos(a)**2)
    q.z+=.004*sin(2*a+.72*s)*knee-.006*knee*(1.-smooth(cos(a),-.82,-.27))
    const shade=(.77+.09*cos(a*2+y*28)+.057*sin(a*4+y*58+variant))*(1-.42*smooth(y,.584,.679))
    const k=body.vertex(q,[shin-1,shin,0,0],[t,1-t,0,0],i/n,y*3,[shade,shade*(1-.102*knee),shade*(1-.096*knee)])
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
  const columns=36,phase=variant*1.87+s
  for(let j=0;j<sock.length;j++){
   const [y,w,d,z=0]=sock[j],band=smooth(y,.401,.411)
   for(let i=0;i<columns;i++){
    const a=i*2*PI/columns,shinPad=smooth(y,.15,.24)*(1-smooth(y,.351,.405))*Math.max(0,-cos(a))**5
    const tension=exp(-(((y-.152)/.055)**2)),rib=(i%2?-.00032:.00032)*(1+band)
    const fold=sin(3*a+y*68+phase)+.48*cos(a*5-y*76+phase)
    const height=y+.0038*tension*fold+.0017*sin(2*a+phase)+.0021*band*sin(a+phase)
    const r=rib+.0017*tension*fold
    const q=V(x+(w+r)*sin(a),height,z+(d+r)*cos(a)-.005*shinPad)
    const value=(.94+.06*cos(5*a+y*38+phase)+.061*fold*tension)*(j===21?.48:j===24?.77:j===28?.52:1)
    const ink=(j===24||j===25)?[.26,.34,.46]:[1,1,1]
    const k=body.vertex(q,[shin,0,0,0],[1,0,0,0],i/columns,y*3,ink.map(c=>c*value))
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
  body.section(curved.map(([z,x,r],i)=>[z*.98,x,r*.95,i===0||i===20?.002:.0074,.018+(i>=16?.003*(i-16):0)]),foot,10,24,true,(j,i)=>Array(3).fill((variant%2?.21:.59)*(.65+.26*sin(j*4+i*.83))))
  for(const z of [.038,-.012,-.112,-.159,-.185])for(const a of [-1,1]){
   const b=x+(z<-.18?-.009*s:0)+a*(z<-.18?.02:.025)
   body.section([[.001,b,.001,.001,z],[.002,b,.006,.007,z],[.015,b,.009,.011,z],[.021,b,.01,.011,z]],foot,10,9,false,()=>[.125,.19,.19])
  }
  const pad=opt.glove?1.24:1,h=s*.35,mt=opt.glove?7:3
  body.section([[.831,h,.009,.024],[.841,h,.019*pad,.042*pad],[.866,h,.023*pad,.043*pad],[.9,h,.022*pad,.036*pad],[.925,h,.025*pad,.033*pad],[.96,h-.007*s,.022,.027]],hand,mt,18)
  // Almohadilla tenar, eminencia del meñique y base de los nudillos.
  for(const dir of [-1,1]){
   const rad=(dir<0?.015:.011)*pad,d=h-.014*s*pad,z=dir*.022*pad
   body.section([[.848,d,.002,.009,z],[.86,d,rad*.84,.016*pad,z],[.878,d,rad,.018*pad,z],[.895,d,rad*.72,.016*pad,z],[.909,d,.003,.008,z]],hand,mt,14,false,()=>opt.glove?[.77,.79,.75]:[1.02,.91,.87])
  }
  for(let j=0;j<5;j++){
   const thumb=j===4,k=20+(s>0?5:0)+j,L=[.078,.086,.081,.066,.067][j]*pad
   const z=(thumb?-.034:(j-1.5)*.0197)*pad,y=thumb?.887:.853
   // Tres falanges sobre el mismo eje de referencia que las cápsulas de colisión.
   const point=f=>V(h-s*(thumb?.01+.034*f:.001+.004*f+.004*f*f),y-f*L,z+f*(thumb?-.024:(j-1.6)*(.0026+.0017*sin(variant+j))))
   digits[k-20]=[0,.46,.76,1].map(point)
   const rings=[1,.988,.961,.916,.845,.76,.7,.596,.51,.46,.39,.22,.09,0]
   const rows=rings.map((f,i)=>{
    const d=[.001,.0046,.0067,.0078,.0076,.0079,.0072,.008,.0085,.009,.0083,.0094,.0105,.011][i]
     *pad*(thumb?1.32:1)*(j===3?.89:1.025)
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
   body.section(rows,k,mt,12,false,(r,i)=>opt.glove?(r<3||i<5?white:[.17,.31,.4]):r>=2&&r<6&&(s<0?i>=7&&i<=11:i>=1&&i<=5)?[1.21,1.11,1.07]:Array(3).fill(r===5||r===9?.75:.94))
   // Las yemas son más planas por dentro. La cresta del nudillo sigue
   // el dorso al flexionar, sin marcar un anillo en la palma.
   for(let i=start;i<body.v.length/3;i++){
    const ring=Math.floor((i-start)/12),[,center,d]=rows[ring],offset=s*(body.v[i*3]-center)/d
    const pad=1-smooth(ring,4,7),knuckle=ring===5||ring===9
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
    body.section(rows.slice(2).map(([y,h,r,d,z])=>[y,h+s*r*.77,r*.45,d*.85,z]),k,10,8,false,(i)=>i===3||i===7?white:blue)
    attach(start,2,8)
   }
  }
  if(opt.glove){
   for(const dir of [-1,1])for(let j=0;j<3;j++){
    const y=.854+j*.018,d=h+dir*.023*pad
    body.section([[y,d,.004,.035],[y+.007,d,.006,.042],[y+.014,d,.003,.04]],hand,10,14,false,()=>dir*s>0?(j===2?blue:[.43,.57,.74]):[.7,.68,.61])
   }
  }
  if(opt.glove||s<0&&variant%3===0||s>0&&variant===4)body.section([[.902,h,.026*pad,.033*pad],[.905,h,.03*pad,.037*pad],[.931,h-.002*s,.03*pad,.037*pad],[.936,h-.003*s,.027*pad,.034*pad]],hand,10,20,false,()=>opt.glove?blue:white)
 }
 // Manga con dobladillo en el eje de cada húmero. El brazo arrastra la bocamanga
 // y el hombro conserva la transición con la clavícula cuando se eleva el codo.
 for(const s of [-1,1]){
  const key=s<0?'l':'r',idx=s<0?9:12,base=B[key+'s'],along=B[key+'e'].clone().sub(base).normalize()
  const across=V().crossVectors(V(0,0,1),along).normalize(),back=V().crossVectors(along,across)
  const length=.202+.009*(variant%3),n=36
  const rows=[[length-.009,.054,.24],[length,.067,.52],[length-.003,.071,1],[length-.012,.072,.58],[length-.018,.073,.89],[length-.021,.073,.48],[.156,.073,.96],[.117,.074,1],[.084,.077,.91],[.045,.079,1],[.016,.079,1],[-.008,.074,1],[-.031,.059,1],[-.046,.034,1],[-.051,.012,1]]
  for(const [j,[u,w,sat]] of rows.entries())for(let i=0;i<n;i++){
   const a=i*2*PI/n,wrinkle=.003*sin(7*a+32*u+variant)+.0018*cos(14*a-13*u)
   const radius=(w+wrinkle)*(.54+.39*g)*(.89+.11*smooth(u,.01,.137)),amount=.16+.84*smooth(u,-.035,.155)
   const p=base.clone().addScaledVector(along,u+.0024*cos(4*a)).addScaledVector(across,sin(a)*radius).addScaledVector(back,cos(a)*radius*1.075)
   p.x-=s*.027*(1-smooth(u,.014,.14));p.y-=.005*(1-smooth(u,.018,.122))
   const c=sat*(.89+19*wrinkle+.129*sin(a)*s)
   const k=chest.vertex(p,[idx,1,0,0],[amount,1-amount,0,0],i/n,j*.063,[c,c,c])
   if(j){const e=k+(i===n-1?1-n:1);chest.groups[1].push(k-n,e-n,k,e-n,e,k)}
  }
 }
 // Cuello acanalado cerrado. Sus vértices acompañan el giro de los hombros.
 const collarStart=chest.v.length/3,N=56
 const rows=[[.101,.08,1.491],[.091,.072,1.51],[.083,.069,1.516],[.077,.063,1.518],[.056,.051,1.508]]
 for(const [k,[rx,rz,y]] of rows.entries()){
  for(let i=0;i<N;i++){
   const a=i*2*PI/N,frontal=.5-.5*cos(a)
   const pt=V(rx*sin(a),y+.006+.019*cos(a)-frontal**7*.016+.0017*sin(6*a+variant),rz*cos(a)-.015)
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
  breath.push(.013*x*air,.003*air,.005*Math.sign(z)*air)
  fold.push(.002*sin(42*y)*t,.0015*t*cos(41*x),.008*t*sin(65*y+23*x+variant+cos(14*x))+.005*sin(38*y+42*abs(x))*smooth(y,1.15,1.36)*smooth(abs(x),.08,.213))
 }
 mesh.morphAttributes.position=[new T.Float32BufferAttribute(fold,3),new T.Float32BufferAttribute(breath,3)]
 const cranial=head.done(true),uvFace=new Float32Array(3*cranial.attributes.position.count)
 faceUV.forEach((p,i)=>uvFace.set(p,i*3))
 cranial.setAttribute('ink',new T.BufferAttribute(uvFace,3))
 return {body:body.done(),head:cranial,upper:mesh,variant,digits}
}
