// Cross sections after skinning. Numerical targets are proportions of this
// club's athlete mesh, not population or medical measurements. Every pose
// and weight comes from the release renderer. Only the fit runs in Node.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import * as T from 'three'
import {sculptBody,shoulderMotion,liftShape} from '../src/boxing-muscles.js'

const optimize=process.argv.includes('--optimize')
const url=pathToFileURL(process.argv.slice(2).find(s=>!s.startsWith('--'))||'docs/Pulso.html').href+'#qa'
const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
let shots
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))})
 await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>1
   window.PERFIL='alto'
 })
 await p.goto(url)
 await p.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready,null,{polling:70})
 shots=await p.evaluate(()=>{
   const w=pulso.view,s=storyTest.story
   pulso.profile.quality=2;pulso.profile.reduced=false
   w.draw(0,null,0)
   s.end(()=>{},true)
   w.draw(.016,null,0)
   const c=s.cut,a=s.stage.fighters.vega
   const {skinIndex,skinWeight,position}=a.body.geometry.attributes
   const poses=[]
   const hold=()=>{
     const matrices=a.body.skeleton.bones.map(b=>b.matrix.toArray())
     poses.push({matrices,p:Array.from(position.array)})
   }
   for(const t of [2.1,2.77,3.05,3.4,3.8,4.57,6.63,7.1,7.84]){
     c.t=t;c.progress=t/c.duration
     s.stage.block(w,c,false)
     s.stage.fighters(w,null,false,0,false,'anchors')
     hold()
   }
   for(const [action,side,t] of [['guard',1,0],['punch',-1,.28],['punch',1,.24],['win',1,.98],
     ['talk',1,.45],['wind',-1,.7],['punch',1,.12],['idle',1,0],['win',-1,.3],['punch',-1,.66]]){
     w.hero.acting={action,side,time:.48,t}
     s.stage.fighters(w,null,false,0,false,'anchors')
     hold()
   }
   return {poses,index:[...skinIndex.array],weight:[...skinWeight.array]}
 })
 assert.deepEqual(errors,[])
}finally{await b.close()}

const bytes=readFileSync('src/props/ring.bin'),start=4+bytes.readUInt32LE(0)
const {parts,joints}=JSON.parse(bytes.subarray(4,start))
const rest=Object.fromEntries(Object.entries(joints).map(([k,v])=>[k,new T.Vector3(...v).multiplyScalar(.159)]))
const g=new T.BufferGeometry(),pos=[],norm=[]
for(let i=0;i<parts.body[1];i++){
  const j=start+parts.body[0]+i*22
  for(let k=0;k<3;k++){
    pos.push(.159*bytes.readInt16LE(j+2*k)/3000)
    norm.push(bytes.readInt8(j+6+k)/127)
  }
}
g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
g.setAttribute('skinIndex',new T.Uint16BufferAttribute(shots.index,4))
g.setAttribute('skinWeight',new T.Float32BufferAttribute(shots.weight,4))
const active=sculptBody(g,rest),{position,normal}=g.attributes
// Reproduce the small static sculpt around the collar and shoulder blade.
const bell=(x,r)=>Math.exp(-((x/r)**2))
for(let i=0;i<position.count;i++){
 const x=Math.abs(position.getX(i)/.159),y=position.getY(i)/.159,z=position.getZ(i)/.159
 const spine=z<0?bell(x,.137)*bell(y-4.82,1.56):0
 const blade=z<0?bell(x-.89,.49)*bell(y-5.16,.64):0
 const collar=z>.47?bell(y-5.69+.08*x,.084)*bell(x-.77,.62):0
 position.setZ(i,position.getZ(i)+.011*spine-.011*blade+.006*collar)
}
const apply=shoulderMotion(g,active)
const vec=()=>new T.Vector3()
const point=vec(),a=vec()
const cut=(ring,i)=>{
  const {index,weight}=shots
  point.fromBufferAttribute(position,i)
  const sum=vec()
  for(let k=i*4;k<i*4+4;k++)if(weight[k])sum.addScaledVector(a.copy(point).applyMatrix4(ring[index[k]]),weight[k])
  return sum
}

// Rotation about the humerus and flexion in the arm frame for body
// gestures 24, 49 and 63 at 2965 ms. Keep the compression check independent
// of the spectator camera and the replay angle selected in later builds.
function verifyFolds(){
  const indices=new Uint16Array(bytes.buffer,bytes.byteOffset+start+parts.body[0]+22*parts.body[1],parts.body[2])
  const contract=shoulderMotion(g,active,new T.MeshStandardMaterial())
  const shade=g.attributes.foldShade.array
  const count=[]
  for(const [side,angle,pole,humerus,ulna] of [
    [0,145.977,-8.719,.443896,.330588],[0,145.67,-8.79,.443925,.330612],[1,132.626,-11.591,.444337,.330555]
  ]){
    const s=side?'l-':'r-',k=side?11:7,e=rest[s+'elbow']
    const u=e.clone().sub(rest[s+'shoulder']),v=rest[s+'hand'].clone().sub(e)
    const radians=Math.PI/180,axis=vec().crossVectors(u,v).normalize()
    const direction=u.clone().normalize()
    axis.applyAxisAngle(direction,pole*radians)
    const w=direction.clone().applyAxisAngle(axis,angle*radians)
    const link=(a,d,length,girth)=>{
      const scale=new T.Matrix4().makeScale(girth,girth,girth)
      const h=a.clone().normalize(),delta=length/a.length()-girth
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)scale.elements[4*i+j]+=delta*h.getComponent(i)*h.getComponent(j)
      const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(h,d)).multiply(scale)
      return m.setPosition(e.clone().applyMatrix4(m).negate())
    }
    const ring=[]
    ring[k]=link(u,direction,humerus,1.00858)
    ring[k+1]=link(v,w,ulna,1.00638)
    const q=new T.Quaternion()
    contract(side,.25,false,q,w)
    const plain=position.array.slice()
    const ids=[],strip=active[side].fold
    for(let i=0;i<strip.length;i+=5)ids.push(strip[i]/3)
    function inverted(){
      const pts=[],normals=[]
      for(const i of ids){
        pts[i]=cut(ring,i)
        const t=shots.index[4*i]===k?shots.weight[4*i+1]:shots.weight[4*i]
        const n=vec().fromBufferAttribute(normal,i)
        normals[i]=n.clone().transformDirection(ring[k]).lerp(n.transformDirection(ring[k+1]),t).normalize()
      }
      let bad=0
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j],b=indices[j+1],c=indices[j+2]
        if(!pts[a]||!pts[b]||!pts[c])continue
        const face=vec().subVectors(pts[b],pts[a]).cross(vec().subVectors(pts[c],pts[a]))
        if(face.dot(normals[a].clone().add(normals[b]).add(normals[c]))<0)bad++
      }
      return bad
    }
    const before=inverted()
    contract(side,.25,false,q,w,liftShape,ring[k],ring[k+1])
    const after=inverted()
    count.push([before,after])
    const allowed=new Set(ids)
    assert.ok(ids.length<=265)
    assert.ok(before>10&&after===0,JSON.stringify(count))
    assert.ok(shade.some(a=>a>155))
    for(let i=0;i<position.count;i++)if(!allowed.has(i)){
      assert.equal(shade[i],0)
      for(let j=i*3;j<i*3+3;j++)assert.equal(position.array[j],plain[j])
    }
    contract(side,.25,false,q,w)
    assert.deepEqual(position.array,plain)
    assert.ok(!shade.some(Boolean))
    // A straight arm must be identical with or without the extra matrices.
    contract(side,.25,false,q,direction)
    const straight=position.array.slice()
    contract(side,.25,false,q,direction,liftShape,ring[k],link(v,direction,ulna,1.00638))
    assert.deepEqual(position.array,straight)
    assert.ok(!shade.some(Boolean))
  }
  console.log('Codos · pliegue antes/después',count)
}
verifyFolds()

// Compare the second moments of the cross sections. Subtract their mean
// before measuring so translating an elbow never counts as added volume.
const none=liftShape.map(()=>0)
const basis=[none,...none.map((_,k)=>none.map((_,i)=>i===k?.02:0))]
const sections=[]
const seen=new Set()
for(const [idx,pose] of shots.poses.entries()){
  const ring=pose.matrices.map(m=>new T.Matrix4().fromArray(m))
  for(let side=0;side<2;side++){
    const s=side?'l-':'r-',k=side?11:7
    const {u,samples:v}=active[side]
    const elbow=rest[s+'elbow'].clone().applyMatrix4(ring[k])
    const w=rest[s+'hand'].clone().applyMatrix4(ring[k+1]).sub(elbow).normalize()
    const long=u.clone().transformDirection(ring[k])
    const q=new T.Quaternion().setFromUnitVectors(u,long)
    const flex=T.MathUtils.smoothstep(1-w.dot(long),.041,1.15)
    const y=vec().crossVectors(long,w).normalize(),x=vec()
    if(y.lengthSq()<.9)continue
    seen.add(q.toArray().map(c=>c.toFixed(2)).join())
    const bands=[[-.29,.112,.008],[-.213,.098,.009],[-.154,.097,.012],[-.104,.088,.009],
      [-.044,.078,.005],[.013,.076,.003],[.059,.085,.004],[.114,.089,.004],[.171,.08,.003]]
    // Recover the scapular drive from the same posed shoulder vertices,
    // including the subject's exact cover and shoulder rotation.
    const con=(drive,fit)=>apply(side,drive,false,q,w,fit,ring[k],ring[k+1])
    con(0,liftShape)
    const before=position.array.slice()
    con(1,liftShape)
    let weighted=0,total=0
    for(let j=0;j<v.length;j+=20){
      for(let i=v[j];i<v[j]+3;i++){
        const delta=position.array[i]-before[i]
        weighted+=delta*(pose.p[i]-before[i])
        total+=delta*delta
      }
    }
    const drive=T.MathUtils.clamp(weighted/total,0,1)
    con(drive,liftShape)
    for(let j=0;j<v.length;j+=20)for(let i=v[j];i<v[j]+3;i++)
      assert.ok(Math.abs(position.array[i]-pose.p[i])<.0003,'build and source differ at vertex '+v[j]/3+' '+[idx,side,drive,i,position.array[i],pose.p[i]])
    const base=position.array.slice(),n=normal.array.slice()
    for(const [d,r,load] of bands){
      const ids=[]
      const l=long.clone().lerp(w,T.MathUtils.smoothstep(d,-.069,.069)).normalize()
      x.crossVectors(y,l).normalize()
      for(let j=0;j<v.length;j+=20){
        const i=v[j]/3
        if(Math.abs(point.fromBufferAttribute(position,i).sub(rest[s+'elbow']).dot(vec().fromArray(v,j+4))-d)<.032)ids.push(i)
      }
      if(ids.length<7)continue
      const coords=basis.map(fit=>{
        con(drive,fit)
        const row=ids.map(i=>{
          const z=cut(ring,i).sub(elbow)
          return [x.dot(z),y.dot(z)]
        })
        const avg=[0,1].map(s=>row.reduce((a,b)=>a+b[s],0)/row.length)
        return row.flatMap(p=>p.map((x,i)=>x-avg[i]))
      })
      for(let j=1;j<coords.length;j++)coords[j]=coords[j].map((x,i)=>(x-coords[0][i])/.02)
      const size=coords.length
      const gram=new Float64Array(size*size)
      for(let i=0;i<size;i++)for(let j=0;j<size;j++)
        gram[i*size+j]=coords[i].reduce((a,b,k)=>a+b*coords[j][k],0)/ids.length
      sections.push({gram,r:r+load*flex,d,control:idx%3===1||idx===18})
    }
    con(drive,liftShape)
    assert.deepEqual(position.array,base)
    assert.deepEqual(normal.array,n)
  }
}
const loss=(fit,hold=false,detail=false)=>{
  const z=[1,...fit],size=z.length
  let loss=0,count=0
  const stat={}
  for(const {gram,r,d,control} of sections){
    if(hold!==control)continue
    let v=0
    for(let i=0;i<size;i++)for(let j=0;j<size;j++)v+=z[i]*z[j]*gram[i*size+j]
    const dist=Math.sqrt(v)
    if(detail){
      const row=stat[d]??=[0,0,0]
      row[0]+=1000*dist;row[1]+=1000*r;row[2]++
    }
    loss+=(r-dist)**2
    count++
  }
  if(detail)console.log('Radii and targets in ring units',Object.fromEntries(Object.entries(stat).map(([d,[m,g,n]])=>[d,[m/n,g/n].map(Math.round)])))
  return +Math.sqrt(1e6*loss/count).toFixed(5)
}
assert.ok(seen.size>19)
console.log('Brazos ·',shots.poses.length,'poses',seen.size,'giros',sections.length,'secciones antes/después',loss(none,true),loss(liftShape,true))
if(optimize){
 const ranges=[[.004,.026],[.004,.024],[.01,.034],[.006,.017],[.002,.024],[.002,.014],[.001,.014],[.001,.018]]
 let fit=[.013,.017,.023,.011,.014,.009,.012,.006],n=0
 for(let iter=0;iter<100;iter++){
   const k=iter%ranges.length,[lo,hi]=ranges[k],origin=fit
   for(const s of [-1,1]){
     const t=(hi-lo)*.39*.74**Math.floor(iter/ranges.length)
     const next=origin.map((x,i)=>i===k?+T.MathUtils.clamp(x+s*t,lo,hi).toFixed(5):x)
     if(loss(next)<loss(fit)){fit=next;n++}
   }
 }
 console.log('100 rondas',n,'aceptadas',fit,loss(fit),loss(fit,true,true))
}
assert.ok(loss(liftShape,true)<loss(none,true))
