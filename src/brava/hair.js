import * as T from 'three'

// Each tapered lock follows a curve running back from the crown. The last
// vertices droop at the nape. A single indexed surface replaces the separate curls.
export function hair(parent){
 const xyz=[],indices=[],colors=[],gust=[],sway=[]
 let seed=1732
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rings=13,sides=5
 const axis=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3()
 for(let strand=0;strand<410;strand++){
   const guide=strand%82,az=2.399963*guide
   const angle=az+rand()*.19
   const phase=guide*5.28,lift=.82+.23*rand()
   const width=(strand<82?.023:.0047)*(.59+.64*rand())
   const length=1.48+.36*Math.cos(az)+.16*Math.sin(phase)+.13*rand()
   const tone=.56+.77*rand()
   const points=[]
   for(let k=0;k<=rings;k++){
     const f=k/rings,u=.06+f*length
     const w=phase+f*10.4
     const a=angle-.29*Math.sin(u)+.12*Math.sin(w)
     const r=.119+(.009+.011*Math.sin(phase)+.008*Math.cos(1.3*w))*Math.sin(f*2.2)
     points.push(new T.Vector3(
       Math.sin(u)*Math.sin(a)*r+.005*Math.sin(w+1.6),
       .047+Math.cos(u)*.146*lift-.04*f*f+.006*Math.cos(w),
       .006+Math.sin(u)*Math.cos(a)*r+.063*f*f+.01*Math.cos(.7*w)))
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
       colors.push(tone,tone*.91,tone*.78)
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
 const m=new T.MeshPhongMaterial({color:0x301d19,vertexColors:true,specular:0x635447,shininess:56})
 const locks=new T.Mesh(g,m)
 parent.add(locks)
 return locks
}
