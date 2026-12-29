// node tools/test-pulso-apoyo.mjs [docs/Pulso.html] [--optimize]
// The page supplies the packed hand only. Skinning and poses use the
// current source. No browser, images, network, or temporary files.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bareHand} from '../src/puerto/manos.js'
import {handScale,fitPalm,palmSettings,palmMarks,rollFit,palmContact} from '../src/puerto/vendas.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const page=readFileSync(process.argv.slice(2).find(s=>!s.startsWith('--'))||'docs/Pulso.html','utf8')
const at=page.indexOf('PULSO_HAND=')
assert(at>0,'Falta el atlas de manos')
globalThis.PULSO_HAND=JSON.parse(page.slice(at+11,page.indexOf('}',page.indexOf('"normal":',at))+1))
T.TextureLoader.prototype.load=()=>new T.Texture()

function mesh(vega,role) {
 const side=(vega?-1:1)*(role==='giver'?-1:1)
 const root=new T.Group(),h=bareHand(root,side,vega?1.05*handScale:.89)
 root.scale.setScalar(vega?.94:1)
 h.aim(v(),v(0,1,0),v(0,0,1),role==='giver'?rollFit.curl:role==='support'?.31:.073,.05,0)
 fitPalm(h.actor,role)
 root.updateMatrixWorld(true)
 const skin=h.actor.children[0].children.find(o=>o.isSkinnedMesh)
 const idx=skin.geometry.index.array,vertices=[]
 for(let i=0;i<skin.geometry.attributes.position.count;i++)
   vertices.push(skin.getVertexPosition(i,v()).applyMatrix4(skin.matrixWorld).multiplyScalar(1000))
 return {vertices,idx,actor:h.actor,skin}
}

function base(mark){
 const y=mark.axis.clone().normalize(),x=v().crossVectors(y,mark.palm).normalize(),z=v().crossVectors(x,y)
 return new T.Matrix4().makeBasis(x,y,z).setPosition(mark.wrist.clone().multiplyScalar(1000))
}
function relative(opening,settings){
 const axis=v(opening?-1:1,.082,.041).normalize(),palm=v(.01,-1,.023)
 const {receiving,support}=palmMarks(v(),axis,palm,opening,settings)
 return base(receiving).invert().multiply(base(support))
}
function move(src,out,mat){
 const {vertices}=src
 for(let i=0;i<vertices.length;i++)out.vertices[i].copy(vertices[i]).applyMatrix4(mat)
 return out
}
// Orthographic depth in mm in the upper wrist's own frame. Search for
// a distributed contact patch, not just the first point on one finger.
const step=1.65,width=123,height=156,N=width*height
function raster({idx,vertices},out,sign){
 out.fill(-1e4)
 for(let j=0;j<idx.length;j+=3){
   const a=vertices[idx[j]],b=vertices[idx[j+1]],c=vertices[idx[j+2]]
   const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)/step+60)),right=Math.min(width-1,Math.floor(Math.max(a.x,b.x,c.x)/step+60))
   const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)/step+20)),bottom=Math.min(height-1,Math.floor(Math.max(a.y,b.y,c.y)/step+20))
   if(left>right||top>bottom)continue
   const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z,bx=c.x-a.x,by=c.y-a.y,bz=c.z-a.z
   const det=ax*by-bx*ay
   if(Math.abs(det)<1e-9)continue
   for(let y=top;y<=bottom;y++){
     const dy=(y-20)*step-a.y
     for(let x=left;x<=right;x++){
       const dx=(x-60)*step-a.x
       const u=(dx*by-dy*bx)/det,v=(dy*ax-dx*ay)/det
       if(u<0||v<0||u+v>1)continue
       const k=x+y*width
       out[k]=Math.max(out[k],sign*(a.z+u*az+v*bz))
     }
   }
 }
}
function search(opening,receiver,support,posed) {
 const r=new Float64Array(N),s=new Float64Array(N),d=new Float64Array(N)
 raster(receiver,r,1)
 const score=settings=>{
   const q=settings.slice()
   q[1]=0
   move(support,posed,relative(opening,q))
   raster(posed,s,-1)
   let peak=-Infinity
   for(let i=0;i<N;i++)peak=Math.max(peak,d[i]=r[i]+s[i])
   let sum=0,xx=0,yy=0,x=0,y=0,n=0
   for(let i=0;i<N;i++)if(peak-d[i]<10){
     const a=Math.exp((d[i]-peak)/2.3)
     const u=(i%width-60)*step,w=(Math.floor(i/width)-20)*step
     sum+=a;x+=a*u;y+=a*w;xx+=a*u*u;yy+=a*w*w
     if(peak-d[i]<1.5)n++
   }
   x/=sum;y/=sum
   const sx=Math.sqrt(Math.abs(xx/sum-x*x)),sy=Math.sqrt(Math.abs(yy/sum-y*y))
   q[1]=peak/1000
   let closest=1e9
   for(const pt of posed.vertices)if(pt.y<62)closest=Math.min(closest,Math.max(pt.y,Math.abs(pt.x)-18))
   const rim=Math.max(0,50-closest)
   const spread=.4*Math.log(1+sx)+.35*Math.log(1+sy)
   const center=Math.abs(x)*.009+Math.abs(y-112)*.003
   // Keep the supporting wrist bent towards its actual sleeve.
   const alignment=Math.abs(q[5])*.7+(opening?5*Math.max(0,1.05-q[4]):2*Math.max(0,.28+q[4]))
   return {q,score:Math.log(sum)+.9*Math.log(1+n)+spread-.22*rim-center-alignment,sx,sy,area:n*step*step}
 }
 let seed=482451
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const lower=opening?[.164,0,-.142,-.45,.85,-.44]:[.192,0,.04,-.50,-1.42,-.46]
 const upper=opening?[.301,0,-.055,.36,1.54,.48]:[.326,0,.191,.39,-.45,.42]
 const draw=()=>lower.map((n,i)=>n+(upper[i]-n)*rand())
 const initial=process.argv.includes('--optimize')?[opening?.226:.232,.048,.006,.015,-.08,.03]:palmSettings[opening?0:1]
 const candidates=[score(initial)]
 if(process.argv.includes('--optimize'))candidates.push(score(palmSettings[opening?0:1]))
 if(process.argv.includes('--optimize')){
   for(let round=0;round<100;round++){
     const idx=[0,2,3,4,5][round%5],scale=.27*Math.pow(.004,round/100)
     const parent=candidates[Math.floor(rand()*Math.min(3,candidates.length))].q
     for(let i=0;i<6;i++){
       const source=i<2?candidates[0].q:parent
       const proposal=i===5&&round<35?draw():source.map((x,j)=>{
         const shift=i<2?(j===idx?i===0?-1:1:0):(2*rand()-1)
         return Math.max(lower[j],Math.min(upper[j],x+shift*(upper[j]-lower[j])*scale))
       })
       candidates.push(score(proposal))
     }
     candidates.sort((a,b)=>b.score-a.score)
     candidates.length=Math.min(8,candidates.length)
   }
 }
 return candidates[0]
}

// Certify final clearance independently from sampling. Height difference
// is affine over a projected triangle pair; its maximum lies on a vertex
// of the overlap polygon (an enclosed vertex or two intersecting edges).
function triangles({idx,vertices}){
 const list=[]
 for(let i=0;i<idx.length;i+=3){
   const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]]
   const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=c.x-a.x,w=c.y-a.y,h=c.z-a.z
   const area=x*w-y*u
   if(Math.abs(area)<1e-10)continue
   const px=(z*w-h*y)/area,py=(h*x-z*u)/area
   list.push({p:area>0?[a,b,c]:[a,c,b],px,py,o:a.z-px*a.x-py*a.y,
     l:Math.min(a.x,b.x,c.x),r:Math.max(a.x,b.x,c.x),
     b:Math.min(a.y,b.y,c.y),t:Math.max(a.y,b.y,c.y)})
 }
 return list
}
const cell=6
function bins(t,visit){
 for(let y=Math.floor(t.b/cell);y<=Math.floor(t.t/cell);y++){
   const last=Math.floor(t.r/cell)
   for(let x=Math.floor(t.l/cell);x<=last;x++)visit(y*1024+x)
 }
}
function exact(receiver,support){
 const R=triangles(receiver),S=triangles(support)
 const cells=new Map(),seen=new Int32Array(R.length).fill(-1)
 for(let i=0;i<R.length;i++)bins(R[i],k=>{
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(i)
 })
 let gap=Infinity,spot=null,pairs=0
 for(let i=0;i<S.length;i++){
   const a=S[i]
   bins(a,key=>{
     const pool=cells.get(key)
     if(!pool)return
     for(const j of pool){
       if(seen[j]===i)continue
       seen[j]=i
       const b=R[j]
       if(a.l>b.r||b.l>a.r||a.b>b.t||b.b>a.t)continue
       pairs++
       let q=a.p
       for(let k=0;k<3&&q.length;k++){
         const m=b.p[k],n=b.p[(k+1)%3],dx=n.x-m.x,dy=n.y-m.y
         let u=q[q.length-1],s=dx*(u.y-m.y)-dy*(u.x-m.x)
         const out=[]
         for(const w of q){
           const t=dx*(w.y-m.y)-dy*(w.x-m.x)
           if((s>0)!==(t>0)){
             const f=s/(s-t)
             out.push({x:u.x+(w.x-u.x)*f,y:u.y+(w.y-u.y)*f})
           }
           if(t>=0)out.push(w)
           u=w;s=t
         }
         q=out
       }
       for(const p of q){
         const d=(a.px-b.px)*p.x+(a.py-b.py)*p.y+a.o-b.o
         if(gap>d){gap=d;spot=[p.x,p.y]}
       }
     }
   })
 }
 return {gap,spot,pairs}
}

// Clip triangles to the two cut faces. The nearest point on the radial
// projection can lie between skin vertices, especially on the thumb.
function rollClearance(vega){
 const {vertices,idx}=mesh(vega,'giver'),size=1000*(vega?.94*handScale:.89/1.05)
 const {x,y,z,width,r}=rollFit
 const center=v(vega?-x:x,y,z).multiplyScalar(size)
 for(const p of vertices)p.sub(center)
 const R=r*size,half=.5*width*size,gaps=[Infinity,Infinity,Infinity]
 const closest=v(),delta=v()
 for(let k=0;k<idx.length;k+=3){
   let face=[vertices[idx[k]],vertices[idx[k+1]],vertices[idx[k+2]]]
   for(const s of [-1,1]){
     const clipped=[]
     let p=face[face.length-1]
     for(const q of face){
       const a=p.y*s-half,b=q.y*s-half
       if((a>0)!==(b>0))clipped.push(p.clone().lerp(q,a/(a-b)))
       if(b<=0)clipped.push(q)
       p=q
     }
     face=clipped
   }
   let p=face[face.length-1],w=0
   for(const q of face){
     delta.subVectors(q,p);delta.y=0
     const f=T.MathUtils.clamp(-delta.dot(p)/(delta.lengthSq()||1),0,1)
     closest.copy(p).addScaledVector(delta,f)
     const x=vega?-closest.x:closest.x
     const which=x< -16?0:x>16?2:1
     gaps[which]=Math.min(gaps[which],Math.hypot(x,closest.z)-R)
     if((p.z>0)!==(q.z>0)&&p.x+(q.x-p.x)*p.z/(p.z-q.z)>0)w++
     p=q
   }
   assert.equal(w%2,0,'El eje del rollo perfora la mano')
 }
 // The outer layer has 0.22 mm of eccentricity in the larger grip.
 assert.ok(gaps.every(g=>g>.22&&g<1.7),'Rollo fuera de las tres zonas de apoyo '+gaps.join(', '))
 return gaps.map(g=>+g.toFixed(3))
}

function checkOcclusion(a,b,mat){
 const world=b.actor.parent.scale.y
 b.actor.position.setFromMatrixPosition(mat).multiplyScalar(.001/world)
 b.actor.quaternion.setFromRotationMatrix(mat)
 const shade=palmContact(a.actor,b.actor)
 const pair=[a,b]
 const original=pair.map(h=>[h.skin.geometry,h.skin.material])
 const occluded=({skin})=>{
   const col=skin.geometry.attributes.color.array
   return Array.from(new Set(skin.geometry.index.array)).filter(i=>col[3*i]<220).length
 }
 shade(true)
 const mask=pair.map(occluded),geometry=pair.map(({skin})=>skin.geometry)
 for(let i=0;i<pair.length;i++){
   assert.ok(mask[i]>250&&mask[i]<3200,'La sombra debe concentrarse en la zona de contacto')
   assert.equal(geometry[i].attributes.position,original[i][0].attributes.position)
   assert.equal(geometry[i].index,original[i][0].index)
 }
 // Breathing moves the pair together. Reuse the texture and colour data.
 shade(false)
 for(const p of pair)p.actor.parent.position.y+=.035
 shade(true)
 for(let i=0;i<pair.length;i++)assert.equal(pair[i].skin.geometry,geometry[i])
 // Separating the hands must clear both shadows, even before leaving the shot.
 b.actor.position.z+=.09/world
 shade(true)
 assert.deepEqual(pair.map(occluded),[0,0])
 b.actor.position.z-=.09/world
 shade(true)
 assert.deepEqual(pair.map(occluded),mask)
 shade(false)
 for(let i=0;i<pair.length;i++){
   assert.equal(pair[i].skin.geometry,original[i][0])
   assert.equal(pair[i].skin.material,original[i][1])
 }
 console.log('Vértices con contacto bajo los dedos y en la palma',mask)
}

for(const opening of [true,false]){
 const receiver=mesh(opening,'receiving'),support=mesh(!opening,'support')
 const posed={idx:support.idx,vertices:support.vertices.map(q=>q.clone())}
 const scene=opening?'La bolsa':'Lunes, cuatro y media'
 console.log(scene,'holguras del rollo (mm)',rollClearance(!opening))
 const fit=search(opening,receiver,support,posed)
 const optimize=process.argv.includes('--optimize')
 const candidate=optimize?fit.q.map(x=>+x.toFixed(5)):palmSettings[opening?0:1]
 if(optimize){
   move(support,posed,relative(opening,candidate))
   const {gap}=exact(receiver,posed)
   candidate[1]=+(candidate[1]+(.09-gap)/1000).toFixed(5)
   console.log(scene,'100 rondas, 600 candidatos',candidate)
 }
 move(support,posed,relative(opening,candidate))
 const {gap,pairs}=exact(receiver,posed)
 console.log(scene,'pares',pairs,'holgura',gap.toFixed(3),'mm, área a 1.5 mm del contacto',fit.area.toFixed(1),'mm²')
 const rim=Math.min(...Array.from(new Set(posed.idx),i=>posed.vertices[i].y))
 assert.ok(rim>49,'Las yemas alcanzan la venda de la muñeca receptora')
 assert.ok(gap>0&&gap<.25,'Cruce o pérdida de contacto en '+scene)
 assert.ok(fit.area>500&&fit.sx>16&&fit.sy>25,'El apoyo debe repartirse entre varios dedos')
 checkOcclusion(receiver,support,relative(opening,candidate))
}
