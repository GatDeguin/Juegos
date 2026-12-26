import * as T from 'three'

// Both maps use the same periodic relief. A denser diagonal warp crosses
// the larger marks left by draining water. Keep linear data through mipmaps.
function weave(){
 const n=256,h=new Float32Array(n*n)
 const rgb=new Uint8Array(n*n*4),gloss=new Uint8Array(n*n*4)
 const {cos,sin,PI}=Math
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x*2*PI/n,v=y*2*PI/n,i=y*n+x
   const grain=cos(32*u+45*v)*sin(48*u-32*v)
   const film=sin(2*u-v+.71*sin(4*v))*cos(4*u+3*v+.76*sin(7*u))
   const bead=Math.max(0,cos(13*u+2*sin(v))*cos(19*v+4*cos(3*u)))**5
   h[i]=.24*grain+.47*film+.94*bead
   gloss[i*4+1]=Math.round(216+24*film+11*grain-73*bead)
   gloss[i*4+3]=255
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=y*n+x
   const a=h[y*n+(x+n-1)%n]-h[y*n+(x+1)%n]
   const b=h[(y+n-1)%n*n+x]-h[(y+1)%n*n+x]
   const k=127.5/Math.sqrt(1+a*a+b*b)
   rgb[4*i]=Math.round(127.5+k*a);rgb[4*i+1]=Math.round(127.5+k*b)
   rgb[4*i+2]=Math.round(127.5+k);rgb[4*i+3]=255
 }
 function map(bytes,name){
   const tex=new T.DataTexture(bytes,n,n)
   tex.name=name
   tex.repeat.set(5,3)
   tex.wrapS=tex.wrapT=T.RepeatWrapping
   tex.generateMipmaps=true
   tex.minFilter=T.LinearMipmapLinearFilter
   tex.magFilter=T.LinearFilter
   tex.anisotropy=2;tex.needsUpdate=true
   return tex
 }
 return {normalMap:map(rgb,'Neopreno · normales'),roughnessMap:map(gloss,'Neopreno · rugosidad')}
}
let clothMaps
export function wetWeave(material){
 clothMaps??=weave()
 Object.assign(material,clothMaps)
 material.roughness=.47
 material.normalScale.set(.52,.52)
}

// Quasi-static cloth on a fitted shell. Solve the longitudinal length
// constraints in the normal direction only. Adjacent warp threads share
// bending resistance. The waist and the chest are sewn to the lining.
// Starting from the body on each solve makes arbitrary replay seeks exact.
export function fittedPanel(rows,width){
 const last=rows.length-1,count=width*rows.length
 const rest=new Float32Array(count),seed=new Float32Array(count)
 const lift=new Float32Array(count),smooth=new Float32Array(count)
 const span2=new Float32Array(count),normals=new Float32Array(3*count)
 const a=new T.Vector3(),b=new T.Vector3()
 for(let i=1;i<=last;i++)for(let j=0;j<width;j++){
   const id=i*width+j,angle=j*2*Math.PI/width
   const [h,r,d]=rows[i],[h0,r0,d0]=rows[i-1]
   rest[id]=Math.hypot(.548*(h-h0),(r-r0)*Math.sin(angle),(d-d0)*Math.cos(angle))
   seed[id]=.5+.5*Math.cos(i*2.47+1.08*Math.sin(3*angle+i*.37))
 }
 const limit=x=>Math.max(0,Math.min(.009,x))
 return p=>{
   for(let i=width;i<count;i++){
     const j=i%width,k=3*i
     a.fromArray(p,k);b.fromArray(p,k-3*width)
     span2[i]=a.distanceToSquared(b)
     if(i>=count-width)continue
     const l=j===0?i+width-1:i-1,r=j===width-1?i-width+1:i+1
     a.set(p[3*r]-p[3*l],p[3*r+1]-p[3*l+1],p[3*r+2]-p[3*l+2])
     const m=k+3*width
     b.set(p[m]-b.x,p[m+1]-b.y,p[m+2]-b.z)
     a.cross(b).normalize().toArray(normals,k)
     // Compressed fibres must buckle out, never through the body.
     lift[i]=seed[i]*limit(.44*Math.sqrt(Math.max(0,rest[i]**2-span2[i])))
   }
   for(let pass=0;pass<4;pass++){
     for(let i=width;i<count;i++){
       const v=i-width,dh=lift[i]-lift[v],len=Math.sqrt(span2[i]+dh*dh)
       const corr=.42*dh*(1-rest[i]/Math.max(.001,len))
       if(i<count-width)lift[i]=limit(lift[i]-corr)
       if(v>=width)lift[v]=limit(lift[v]+corr)
     }
     for(let i=width;i<count-width;i++){
       const j=i%width,l=j===0?i+width-1:i-1,r=j===width-1?i-width+1:i+1
       smooth[i]=.62*lift[i]+.16*(lift[l]+lift[r])+.03*(lift[i-width]+lift[i+width])
     }
     lift.set(smooth)
   }
   for(let i=width;i<count-width;i++){
     for(let k=3*i;k<3*i+3;k++)p[k]+=lift[i]*normals[k]
   }
 }
}
