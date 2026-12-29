// Avance frontal y lateral. Medir las suelas ya deformadas, además del
// anclaje de tobillo, para detectar una bota que flote o atraviese el suelo.
import assert from 'node:assert/strict'
import {pathToFileURL}from'node:url'
import {chromium}from'playwright'

const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({offline:true})
 await p.addInitScript(()=>{window.seed=n=>{let s=n;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)};seed(3642);window.PERFIL='alto'})
 await p.goto(pathToFileURL(process.argv[2]||'docs/Liza.html').href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:150000})
 const tribuna=await p.evaluate(()=>{
   const {all,sets}=Mundo.crowd
   let repetido=0
   for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){
     const a=all[i],b=all[j]
     if(a.sp===b.sp&&Math.hypot(a.x-b.x,a.z-b.z)<1.6)repetido++
   }
   const faldas=sets.map(({im})=>{
     const {index:I,attributes:{position:P}}=im.geometry
     let total=0,exterior=0
     const a=V(),b=V(),c=V()
     for(let i=0;i<I.count;i+=3){
       a.fromBufferAttribute(P,I.getX(i))
       b.fromBufferAttribute(P,I.getX(i+1))
       c.fromBufferAttribute(P,I.getX(i+2))
       const y=(a.y+b.y+c.y)/3
       if(y<.36||y>.87||a.z+b.z+c.z<=0)continue
       const n=b.sub(a).cross(c.sub(a)),area=n.length()
       if(n.z>0)exterior+=area
       total+=area
     }
     return exterior/total
   })
   return {repetido,frente:Math.min(...faldas),n:all.length}
 })
 console.log(tribuna)
 assert.ok(tribuna.n===170&&tribuna.repetido<=1&&tribuna.frente>.75)
 const rivales=await p.evaluate(()=>RIVALS.length)
 for(let id=0;id<rivales;id++)for(const hz of id%3===0?[30,60,120]:[60]){
  const {slip,sole,error,n,arm}=await p.evaluate(({id,hz})=>{
   let s=4747
   Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
   Game.modo='torneo';Game.run=START();Game.st='fight';Game.show(null)
   Game.lec=null;Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
   input.mode='mouse';input.keys={};input.mx=.12;input.my=.035
   Game.nuevo(RIVALS[id],{...RIVALS[0].gear},'armas',{amb:'manana'})
   const e=Game.en,boot=e.cu.parts.botas,attr=boot.geometry.attributes.position
   e.zz=-2.2;e.set('guardia');e.next=20;e.colocar()
   const probes=[],v=V(),d=V()
   for(let i=0;i<attr.count;i++)if(attr.getY(i)<.017)probes.push(i)
   let slip=0,sole=0,error=0,n=0,low=Infinity,high=-Infinity
   for(let t=0;t<3.5*hz;t++){
    Game.tick(1/hz,1000*t/hz)
    if(t<hz*.16)continue
    const foot=[Infinity,Infinity]
    for(const i of probes){
     v.fromBufferAttribute(attr,i)
     const k=v.x>0?0:1
     boot.applyBoneTransform(i,v)
     foot[k]=Math.min(foot[k],v.y)
    }
    for(let k=0;k<2;k++){
     const j=12+3*k,f=k?e.feet.R:e.feet.L
     error=Math.max(error,Math.abs(e.p[j-1].distanceTo(e.p[j-2])-e.l.g1),Math.abs(e.p[j].distanceTo(e.p[j-1])-e.l.g2))
     if(f.t!==1)continue
     n++
     slip=Math.max(slip,e.p[j].distanceTo(f.p))
     sole=Math.max(sole,Math.abs(foot[k]))
    }
    d.subVectors(e.p[6],e.p[1])
    low=Math.min(low,d.y);high=Math.max(high,d.y)
   }
   return {slip,sole,error,n,arm:high-low}
  },{id,hz})
  const mm=[slip,sole,error,arm].map(v=>+(v*1000).toFixed(2))
  console.log(id,hz,n,mm)
  assert.ok(n>2*hz&&slip<.01&&sole<.009&&error<.01)
  if(!id)assert.ok(arm>.05)
 }
 // Restricción del mango entero bajo impacto y espacio del antebrazo
 // respecto del volumen local de la calota y el ala de la capelina.
 await p.evaluate(()=>{
   window.arrancar=(id)=>{

      let s=4747
      Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
      Game.modo='torneo';Game.run=START();Game.st='fight';Game.show(null)
      Game.lec=null;Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
      input.mode='mouse';input.keys={};input.mx=.12;input.my=.035;input.th=0
      input.lmb=input.rmb=input.half=input.two=false;input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8).normalize()
      input.mvx=input.mvz=input.adv=input.lean=input.duck=0
      Game.nuevo(RIVALS[id],{...RIVALS[0].gear},'armas',{amb:'manana'})
      Opc.sangre=false;Post.grano=0;Game.fv=1
      const e=Game.en;e.zz=.57;e.set('guardia');e.next=20;e.colocar()
   }
 })
 for(const id of [2,4,6,9,11,12])for(const attack of ['alto','derecha','reves','pierna','estoque']){
 const q=await p.evaluate(({id,attack})=>{
  arrancar(id)
  for(let k=0;k<38;k++)Game.tick(1/60,k*1000/60)
  const e=Game.en,sk=e.cu,b=e.blade,data=[]
  e.attack(Game.pl,attack)
  const n=Math.ceil((e.wT+e.sT*1.3+.34)*60),scale=e.spec.scale
  const wide=e.spec.gear.head==='capelina'
  const clearance=(a,b,r)=>{
    let near=1
    for(let i=0;i<=10;i++){
     const q=V().lerpVectors(a,b,i/10)
     const R=Math.hypot(q.x,(q.z+.012*scale)/1.14)
     const h=(q.y-.022*scale)
     const crown=Math.hypot(Math.max(0,R-.108*scale),Math.max(0,Math.abs(h)-.12*scale))
     const brim=wide?Math.hypot(Math.max(0,R-.20*scale),Math.max(0,Math.abs(h-clamp(.20*scale-R,0,.09)*.56)-.006)):1
     near=Math.min(near,Math.min(brim,crown)-r)
    }
    return near
  }
  for(let t=0;t<n;t++){
    Game.tick(1/60,Game.clock*1000)
    if(!e.armed)continue
    const inv=sk.B[4].clone().invert(),loc=i=>e.p[i].clone().applyMatrix4(inv)
    const hand=e.p[9].clone().addScaledVector(b.dir(V()),b.apoyoIzquierdo())
    const elbow=loc(5),visible=loc(6),B=loc(9),L=hand.clone().applyMatrix4(inv)
    const d=e.dosManos()?hand.distanceTo(e.p[6]):0
    const lr=Math.abs(e.p[6].distanceTo(e.p[5])-e.l.a2)
    const reach=e.p[4].distanceTo(hand)-e.l.a1-e.l.a2
    const minLeft=clearance(elbow,visible,.063), minRight=clearance(loc(8),B,.063)
    const blade=clearance(L,B,.018)
    data.push({t,state:e.st,d,lr,reach,minLeft,minRight,blade})
  }
  const mm=n=>Math.round(n*1000)
  const measure=(k,asc=false)=>{const a=data.slice().sort((u,v)=>(u[k]-v[k])*(asc?1:-1));return [mm(a[0][k]),mm(a[Math.floor(.05*a.length)][k]),a[0].t]}
  return {id,attack,h:e.spec.gear.head,two:e.dosManos(),gap:measure('d'),arm:measure('lr'),reach:measure('reach'),L:measure('minLeft',true),R:measure('minRight',true),metal:measure('blade',true)}
 },{id,attack})
 console.log(q.id,q.attack,q.gap[0],q.L[0],q.R[0],q.metal[0])
 assert.ok(q.arm[0]<5&&q.gap[0]<2)
 assert.ok(Math.min(q.L[0],q.R[0],q.metal[0])>0)
 }
}finally{await b.close()}
