import * as T from 'three'

// Each tapered lock follows a curve running back from the crown. The last
// vertices droop at the nape. A single indexed surface replaces the separate curls.
export function hair(parent){
 const xyz=[],indices=[],colors=[],gust=[],sway=[]
 let seed=1732
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // A close cut on the temples and a longer, uneven line down the nape.
 // This surface follows the skull while clumps above it can separate.
 const cap=64
 for(let k=0;k<=14;k++)for(let j=0;j<cap;j++){
   const a=Math.PI*2*j/cap,c=Math.cos(a),s=Math.sin(a)
   const limit=1.54+.59*c+.16*Math.max(0,c)+.14*Math.sin(3*a)**2
   const u=k/14*limit,w=Math.sin(u)
   xyz.push(.085*w*s,.009+.121*Math.cos(u),.004+.107*w*c)
   colors.push(.29,.23,.19)
   gust.push(0,0,0);sway.push(0,0,0)
   if(k){
     const i=k*cap+j,b=k*cap+(j+1)%cap
     if(k>1)indices.push(i-cap,i,b-cap)
     indices.push(b-cap,i,b)
   }
 }
 const rings=15,sides=5
 const axis=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3()
 for(let strand=0;strand<340;strand++){
   const guide=strand%85,az=2.399963*guide
   const angle=az+(rand()-.5)*.18
   const phase=guide*5.28,lift=.011+.012*rand()
   const width=(strand<85?.0108:.0028)*(.57+.68*rand())
   const aft=Math.cos(az),long=(aft+1)*.5
   const length=1.36+.61*aft+.26*Math.sin(phase)+.285*rand()
   const tone=.48+.72*rand()
   const points=[]
   for(let k=0;k<=rings;k++){
     const f=k/rings,u=.025+f*length
     const w=phase+f*(8.6+1.9*Math.sin(phase))
     const a=angle-.67*Math.sin(u)+.17*Math.sin(w)
     const r=(lift+.006*Math.sin(w*1.43))*Math.sin(f*2.72)
     const sweep=f*f
     points.push(new T.Vector3(
       Math.sin(u)*Math.sin(a)*(.085+r)+.007*Math.sin(w+1.6)-.019*Math.sin(3*u),
       .006+Math.cos(u)*(.124+lift*.61)+.008*Math.sin(u*3)-.018*sweep+.008*Math.cos(w),
       .005+Math.sin(u)*Math.cos(a)*(.109+r)+(.018+.015*long)*sweep+.012*Math.cos(.7*w)))
   }
   for(let k=0;k<=rings;k++){
     const f=k/rings,p=points[k]
     axis.subVectors(points[Math.min(rings,k+1)],points[Math.max(0,k-1)]).normalize()
     normal.set(p.x,p.y-.05,p.z-.02).normalize()
     side.crossVectors(axis,normal).normalize()
     normal.crossVectors(side,axis)
     const radius=width*(1-.96*f**3)
     for(let j=0;j<sides;j++){
       const t=j*Math.PI*2/sides,s=Math.sin(t)*radius*.68,c=Math.cos(t)*radius
       const i=xyz.length/3
       xyz.push(p.x+c*side.x+s*normal.x,p.y+c*side.y+s*normal.y,p.z+c*side.z+s*normal.z)
       colors.push(tone*(.67+.53*f),tone*(.64+.31*f),tone*(.56+.21*f))
       // Relative targets keep roots planted and move the tips by lock.
       const tip=f**3*(.79+.2*Math.cos(phase))
       gust.push(.006*tip*Math.sin(phase),.028*tip,.052*tip)
       sway.push(.054*tip,.007*tip*Math.cos(phase),-.004*tip)
       if(k){
         const b=j===sides-1?i-j:i+1
         indices.push(i-sides,i,b-sides,b-sides,i,b)
       }
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.morphTargetsRelative=true
 g.morphAttributes.position=[gust,sway].map(data=>new T.Float32BufferAttribute(data,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 const m=new T.MeshStandardMaterial({color:0x31221e,roughness:.47,vertexColors:true})
 m.customProgramCacheKey=()=>'brava-hair'
 m.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     // Broken highlights on the crests of wet locks.
     vec3 norm=normalize(normal)*mat3(viewMatrix);
     vec3 R=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
     float sheen=pow(max(0.,dot(R,normalize(vec3(.49,.54,.73)))),8.);
     float edge=pow(max(0.,dot(norm,normalize(vec3(-.97,.25,-.32)))),4.);
     outgoingLight+=vec3(.04,.078,.09)*sheen*vColor.r;
     outgoingLight+=vec3(.086,.031,.009)*edge;
     #include <opaque_fragment>
   `)
 }
 const locks=new T.Mesh(g,m)
 locks.name='wet-hair'
 parent.add(locks)
 return locks
}
