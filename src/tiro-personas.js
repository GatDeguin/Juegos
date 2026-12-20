// Suavizado local sobre la cara. Los nuevos vértices heredan la piel,
// los gestos y las coordenadas de retrato de las aristas originales.
function refineFace(head,ink){
 const ids=head.groups[3],edges=new Map(),next=[],neighbors=new Map()
 function midpoint(a,b){
  const key=Math.min(a,b)*1000000+Math.max(a,b)
  if(edges.has(key))return edges.get(key)
  const mix=(data,size)=>Array.from({length:size},(_,k)=>(data[a*size+k]+data[b*size+k])*.5)
  const i=head.vertex(V(...mix(head.v,3)),[2,0,0,0],[1,0,0,0],...mix(head.u,2),mix(head.c,3),[head.close,head.open,head.squint].map(x=>mix(x,3)))
  ink[i]=ink[a].map((x,k)=>(x+ink[b][k])*.5)
  edges.set(key,i)
  for(const [j,k] of [[a,b],[b,a]]){
   if(!neighbors.has(j))neighbors.set(j,[])
   neighbors.get(j).push(k)
  }
  return i
 }
 // La transición al cuello usa pesos mixtos. Conservarla intacta.
 const original=head.v.slice()
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],c=ids[i+2]
  if([a,b,c].some(x=>head.b[4*x]!==2||head.w[4*x]<.999||!ink[x])){
   next.push(a,b,c);continue
  }
  const l=midpoint(a,b),r=midpoint(b,c),s=midpoint(c,a)
  next.push(a,l,s,l,b,r,r,c,s,l,r,s)
 }
 for(const [j,list] of neighbors){
  if(list.length<4)continue
  const y=original[3*j+1],z=original[3*j+2]
  const weight=.27*smooth(y,1.57,1.62)*(z<-.105?.42:1)
  for(let k=0;k<3;k++){
   const value=original[3*j+k],mean=list.reduce((sum,x)=>sum+original[3*x+k],0)/list.length
   head.v[3*j+k]+=clamp(mean-value,-.008,.008)*weight
  }
 }
 for(const [key,i] of edges){
  const a=Math.floor(key/1000000),b=key%1000000
  for(let k=0;k<3;k++)head.v[3*i+k]=.5*(head.v[3*a+k]+head.v[3*b+k])
 }
 head.groups[3]=next
}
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
export const iris=new T.MeshPhysicalMaterial({map:eyeTexture,color:0xcbbeb5,roughness:.17,clearcoat:.76,clearcoatRoughness:.15})
export const lashes=new T.MeshStandardMaterial({color:0x493427,roughness:.77,transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide})
export const studs=new T.MeshStandardMaterial({color:0xe6edf3,metalness:.18,roughness:.44,vertexColors:true})

class Surface {
 constructor(){
  this.v=[];this.w=[];this.b=[];this.u=[];this.c=[];this.groups=Array.from({length:12},()=>[])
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
 const arms=['l','r'].map(key=>({
  root:B[key+'s'],axis:B[key+'e'].clone().sub(B[key+'s']).normalize()
 }))
 // Volumen de tórax, talla de camiseta y desarrollo de la pierna
 // se controlan por separado. Se conservan los centros de giro del esqueleto.
 const thorax=[1.04,1.08,.961,1.09,1.016,.99,1.058,.975,1][variant]
 const build=[1.08,.98,1.02,1.13,.93,1.05,1.1,.99,.96][variant]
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
     v.x*=1+jaw*(.021*(variant%5)-.014);v.z+=jaw*thin*.52
     const morph=(variant%5)-2
     v.x*=1+.052*morph*jaw+.041*sin(variant*2.23)*smooth(y,1.625,1.66)
     v.z+=.0052*sin(variant+1)*jaw-.0019*mouth+.0003*eye;v.x+=.00095*sin(variant+37*y)*jaw
     v.x*=1-.044*smooth(y,1.735,1.785)
     v.y+=(y>1.716?-.00176:.00057)*eye
     if(y>1.75)v.y-=.004*smooth(y,1.75,1.79)
     const lip=mouth*exp(-(((y-1.637)/.006)**2))
     tone=tint(rgb,1-.11*jaw*(variant%4));tone[1]*=1-.09*lip;tone[2]*=1-.084*lip;v.z+=lip*.001+.0019*mouth;v.y+=lip*.0015*Math.sin(src.x*143)
     const cheek=exp(-(((x-.054)/.029)**2+((y-1.679)/.028)**2))*smooth(-z,.058,.128)
     const beard=jaw*(.032+.014*(variant%4))*(.6+.4*sin(1720*x+1231*z))
     // La oreja sobresale del lateral de la cabeza. Tono cálido en el hélix.
     const ear=smooth(x,.072,.083)*(1-smooth(abs(z+.038),.012,.026))*(1-smooth(abs(y-1.702),.018,.035))
     v.x+=Math.sign(src.x)*ear*(.002+.0017*cos(360*(y+z*.32)))
     tone[0]*=1+.17*ear;tone[1]*=1-.09*ear
     const temple=smooth(x,.053,.074)*smooth(y,1.697,1.746)*(1-smooth(-z,.068,.099))
     const stubble=(.48+.52*sin(568*src.x+357*y+243*z)**2)*temple
     tone=tone.map((v,c)=>v*(1-(.48+.06*c)*stubble))
     v.x*=1+cheek*((variant%3)-1)*.048
     v.y-=.002*cheek*src.x/.065
     tone=tone.map((n,i)=>n*(1-.064*brow-.068*eye-beard*.43+(i===0?.055:-.062)*cheek))
    }
    if(name==='hair'){
     mat=6;const crest=smooth(y,1.70,1.81)
     v.y+=crest*(.001+.009*(variant%4))+.003*sin(130*x+variant)*crest;v.x*=1.017+.031*crest+.025*Math.sin(variant*3.84);v.z-=.001*crest
     const temple=smooth(abs(src.x),.042,.081)
     v.y+=.004*sin(77*src.x+variant)*smooth(-src.z,.031,.105)+.006*temple*smooth(y,1.7,1.76)
     // Rebajar el casquete alrededor de la oreja. Su borde sigue la curva
     // del pabellón y se afina hacia la patilla, con longitudes desiguales.
     const ear=1-smooth(Math.hypot((z+.038)/.024,(y-1.701)/.036),.77,1.42)
     const fade=temple*(1-smooth(y,1.699,1.765))*(1-smooth(-z,.062,.107))
     v.x-=Math.sign(src.x)*(.021*ear+.0074*fade)
     v.y+=.009*ear+.0021*fade*sin(217*z+variant)+.00071*sin(532*x+187*z)
     v.z+=.004*fade*sin((y-1.69)*63+variant*.3)
     // Cresta, rulos cortos, raya al costado o barrido hacia atrás.
     const crown=smooth(y,1.739,1.802)
     const curls=(sin(281*src.x+sin(271*z))+sin(z*247-109*src.x)+.55*cos(541*src.x+437*z))
     if(variant===2||variant===5){
      const curl=(variant===2?.006:.011)*crown
      v.y+=curl*(1+.32*curls)
      v.x+=curl*.48*Math.sign(src.x)*temple
      v.z+=curl*(.41+.21*curls)
     }else if(variant===3||variant===0||variant===6){
      const sweep=(variant===3?-1:1),part=exp(-(((src.x+.037*sweep)/.008)**2))
      const pompadour=crown*smooth(-z,.016,.135)
      v.x+=sweep*(.016*crown+.005*pompadour)
      v.y+=.014*pompadour-.009*part*crown+.0021*sin(291*z+87*src.x)*crown
      v.z+=.019*crown
     }else v.y-=crown*(.002+.004*(variant%3))
     const shade=.28+.38*rgb[0]/58+.16*sin(x*1080+z*370)+.39*fade
     const cutBack=smooth(-z,.039,.07)*temple*(1-smooth(y,1.708,1.778))
     v.z+=cutBack*.007;v.y-=cutBack*.004
     const lift=(1+cutBack*1.9)*(1+.106*curls*crown)
     tone=[shade*lift,shade*lift,shade*lift];u=src.x*2+src.z*1.25;vt=y*.4+src.z
    }
    if(name==='eyes'){mat=8;v.z+=.0018;v.y-=.00049;u=.5+(src.x-Math.sign(src.x)*.0304)/.0315;vt=.5+(y-1.718)/.031}
    if(name==='lash'){mat=9;v.z+=.00136;v.y-=.0016}
    const eyelid=name==='eyes'?0:(y>1.716?-.0118:.005)*eye
    m=[[0,eyelid,-eye*.003],[Math.sign(src.x)*mouth*.004,-jaw*.011+(y>1.639?.0015:-.006)*mouth+mouth*src.x*.055,-.002*jaw],[0,-.006*brow+.002*eye,-.001*brow]]
   }else if(name==='skin'){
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
    if(under||(opt.long&&x>.108)||(y>1.274&&x>.087&&x<.219)){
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
    if(y>1.483&&x<.137){
     const d=Math.hypot(v.x/.102,(v.z+.015)/.079)
     const tuck=1-smooth(d,.8,1.18)
     v.y-=.009+.049*tuck+.018*smooth(x,.068,.14)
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
     const tip=p.clone().addScaledVector(n,.0009+high*(.005+.004*cos(variant))*dice()).addScaledVector(dir,.002+high*(.003+.009*dice()))
     const edge=smooth(abs(p.x),.047,.076)*(1-high)
      tip.y-=edge*(.002+.008*dice());tip.z-=.004*edge*dice()
      const shade=.35+.79*dice(),col=[shade,shade,shade]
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
     const pull=[s*.004*gather*sin(t),bottom*(.01+.027*gather),-.013*gather*cos(t)]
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
  body.section([[.831,h,.009,.024],[.841,h,.019*pad,.042*pad],[.866,h,.023*pad,.043*pad],[.9,h,.022*pad,.036*pad],[.925,h,.025*pad,.033*pad],[.946,h-.004*s,.021,.029]],hand,mt,18)
  // Almohadilla tenar, eminencia del meñique y base de los nudillos.
  for(const dir of [-1,1]){
   const rad=(dir<0?.015:.011)*pad,d=h-.014*s*pad,z=dir*.022*pad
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
  const rows=[[length-.009,.054,.24],[length,.067,.52],[length-.003,.071,1],[length-.012,.072,.58],[length-.018,.073,.89],[length-.021,.073,.48],[.156,.073,.96],[.117,.074,1],[.084,.077,.91],[.045,.079,1],[.016,.079,1],[-.008,.074,1],[-.031,.059,1],[-.046,.034,1],[-.051,.012,1]]
  for(const [j,[u,w,sat]] of rows.entries())for(let i=0;i<n;i++){
   const a=i*2*PI/n,wrinkle=.003*sin(7*a+32*u+variant)+.0018*cos(14*a-13*u)
   const radius=(w+wrinkle)*(.49+.36*g)*(.84+.16*smooth(u,.01,.137)),amount=.16+.84*smooth(u,-.035,.155)
   const p=base.clone().addScaledVector(along,u+.0024*cos(4*a)).addScaledVector(across,sin(a)*radius).addScaledVector(back,cos(a)*radius*1.075)
   p.x-=s*.027*(1-smooth(u,.014,.14));p.y-=.015*(1-smooth(u,.018,.122))+.006*smooth(u,.12,.193)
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
 // Cuello acanalado cerrado. Sus vértices acompañan el giro de los hombros.
 // Un cuello continuo de la clavícula a la mandíbula, bajo el ribete.
 chest.section([[1.408,0,.086,.075,-.004],[1.466,0,.069,.059,-.003],[1.514,0,.057,.052,-.003],[1.552,0,.054,.049,.001],[1.584,0,.051,.045,.002]],1,3,48,false,
  (j,i,a)=>[.93,.86,.81].map(c=>c*(.67+.086*j+.049*cos(a*4)-.14*smooth(j,2,4))))
 const collarStart=chest.v.length/3,N=56
 const rows=[[.106,.086,1.457],[.092,.078,1.478],[.081,.069,1.489],[.071,.064,1.492],[.061,.057,1.49],[.053,.05,1.468]]
 for(const [k,[rx,rz,y]] of rows.entries()){
  for(let i=0;i<N;i++){
   const a=i*2*PI/N,frontal=.5-.5*cos(a)
   const pt=V(rx*sin(a),y+.006+.009*cos(a)-frontal**(variant%2?4:9)*.012+.0028*sin(5*a+variant),rz*cos(a)-.004)
   const col=k===2?[.77,.82,.85]:k===0?[.52,.62,.65]:[.28,.38,.42]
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
  diagonal.push(.0052*diagonalTension,.008*loose*Math.sign(x),.0071*diagonalTension*Math.sign(z))
  settle.push(.046*loose,.002*loose*sin(54*y),.005*loose*cos(32*y))
  breath.push(.013*x*air,.003*air,.005*Math.sign(z)*air)
  fold.push(.002*sin(42*y)*t,.0015*t*cos(41*x),.010*t*sin(65*y+23*x+variant+cos(14*x))+.005*sin(38*y+42*abs(x))*smooth(y,1.15,1.36)*smooth(abs(x),.08,.213))
 }
 mesh.morphAttributes.position=[new T.Float32BufferAttribute(fold,3),new T.Float32BufferAttribute(breath,3)]
 if(opt.glove)mesh.morphAttributes.position.push(new T.Float32BufferAttribute(settle,3))
 mesh.morphAttributes.position.push(new T.Float32BufferAttribute(diagonal,3))
 refineFace(head,faceUV)
 const cranial=head.done(true),uvFace=new Float32Array(3*cranial.attributes.position.count)
 faceUV.forEach((p,i)=>uvFace.set(p,i*3))
 cranial.setAttribute('ink',new T.BufferAttribute(uvFace,3))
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
 return {body:lower,head:cranial,upper:mesh,variant,digits}
}
