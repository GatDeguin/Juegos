import * as T from 'three'

// A pinned selvedge, warp, weft and diagonal shear constraints. Meshes are
// unique per pole, but the link topology and material are shared.
const nx=8,ny=5,dx=.54/nx,dy=.36/ny,links=[],stride=nx+1
for(let j=0;j<=ny;j++)for(let i=1;i<=nx;i++){
 const a=j*stride+i
 links.push([3*a,3*(a-1),dx,i>1?.5:1])
 if(j){
  links.push([3*a,3*(a-stride),dy,.5],[3*a,3*(a-stride-1),Math.hypot(dx,dy),i>1?.5:1])
 }
}
export function pennant(pole,mat,seed){
 const geo=new T.PlaneGeometry(.54,.36,nx,ny).translate(.27,0,0)
 const cloth=new T.Mesh(geo,mat)
 cloth.position.y=1.965
 pole.add(cloth)
 const attr=geo.attributes.position,p=attr.array,old=p.slice(),rest=p.slice()
 const step=1/90
 let at=-Infinity
 function tick(t){
  for(let k=3;k<p.length;k+=3){
   if(k%(3*stride)===0)continue
   const wind=34*Math.sin(seed+14*t-12*p[k]) + 21*Math.sin(21*t+p[k+1]*6+seed)
   for(let j=k;j<k+3;j++){
    const f=j===k?38:j===k+1?-8:wind-7
    const current=p[j]
    p[j]+=(current-old[j])*.948+f*step*step
    old[j]=current
   }
  }
  for(let pass=0;pass<4;pass++)for(const [a,b,restLen,w] of links){
   const x=p[a]-p[b],y=p[a+1]-p[b+1],z=p[a+2]-p[b+2]
   const error=1-restLen/Math.sqrt(x*x+y*y+z*z+1e-10)
   p[a]-=w*x*error;p[a+1]-=w*y*error;p[a+2]-=w*z*error
   if(w<1){p[b]+=w*x*error;p[b+1]+=w*y*error;p[b+2]+=w*z*error}
  }
 }
 return time=>{
  if(time-at>.16||time<at){
   old.set(rest);p.set(rest);at=time-6*step
  }
  if(time-at<step)return
  while(time-at>=step){at+=step;tick(at)}
  attr.needsUpdate=true;geo.computeVertexNormals()
 }
}

export function checkers(){
 const data=new Uint8Array(6*4*4)
 for(let j=0;j<4;j++)for(let i=0;i<6;i++){
  const c=(i+j)%2?255:3
  data.set([c,c,c,255],4*(j*6+i))
 }
 const map=new T.DataTexture(data,6,4)
 map.needsUpdate=true
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x777777,side:T.DoubleSide})
}
