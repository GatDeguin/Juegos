import * as T from 'three'

// Paño de 50 × 35 cm. La primera columna queda cosida al mástil.
// La brisa viaja hasta el borde libre, con dos diagonales por celda para
// que una ráfaga no pliegue el paño sobre sí mismo como un acordeón.
export function pennant(f){
 const {cw:n,ch:m,W,Hh,topY,p,pp,clothGeo}=f,links=[]
 const dx=W/(n-1),dy=Hh/(m-1),step=1/90
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const a=j*n+i
  const link=(u,v,k)=>{
   const b=a+u+v*n
   if(i+u>=0&&i+u<n&&j+v<m&&(i||i+u)){
    const w=i===0?0:i+u===0?1:.5
    links.push(3*a,3*b,Math.hypot(u*dx,v*dy),w*k,(1-w)*k)
   }
  }
  link(1,0,1);link(0,1,1);link(1,1,.72);link(-1,1,.72)
  link(2,0,.39);link(0,2,.22)
 }
 const constraints=new Float32Array(links)
 let budget=0,first=true
 f.reset=()=>{budget=0;first=true}
 f.update=(dt,wind)=>{
  const speed=Math.hypot(wind.x,wind.z),ux=speed>.01?wind.x/speed:1,uz=speed>.01?wind.z/speed:0
  if(first){
   for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=3*(j*n+i),x=dx*i
    p[a]=ux*(x+.007);p[a+1]=topY-j*dy;p[a+2]=uz*(x+.007)
   }
   pp.set(p);first=false
  }
  budget+=Math.min(.067,dt)
  while(budget+1e-9>=step){
   f.time+=step;budget-=step
   const gust=Math.min(48,speed*5.8)*(.9+.19*Math.sin(f.time*2.8)+.12*Math.sin(f.time*4.3))
   for(let i=1;i<n;i++){
    const u=i/(n-1),phase=f.time*(9+speed*1.8)-u*7.4
    for(let j=0;j<m;j++){
     const a=3*(j*n+i),v=j/(m-1)
     const wave=Math.sin(phase+v*1.6)+.36*Math.sin(phase*1.73-v*3.2)
     const side=gust*(.46+.92*u)*wave
     const x=p[a],y=p[a+1],z=p[a+2]
     p[a]+=(x-pp[a])*.972+(ux*gust-uz*side)*step*step
     p[a+1]+=(y-pp[a+1])*.972+(-9.81+gust*(.16+.15*wave))*step*step
     p[a+2]+=(z-pp[a+2])*.972+(uz*gust+ux*side)*step*step
     pp[a]=x;pp[a+1]=y;pp[a+2]=z
    }
   }
   for(let it=0;it<5;it++)for(let k=0;k<constraints.length;k+=5){
    const a=constraints[k],b=constraints[k+1],x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const d=1-constraints[k+2]/Math.sqrt(x*x+y*y+z*z+1e-12),ca=d*constraints[k+3],cb=d*constraints[k+4]
    p[a]+=x*ca;p[a+1]+=y*ca;p[a+2]+=z*ca
    p[b]-=x*cb;p[b+1]-=y*cb;p[b+2]-=z*cb
   }
   // Las diagonales también tiran del borde fijo. Cerrar cada fila desde
   // la vaina hacia afuera para acotar la elongación aun con poco viento.
   for(let j=0;j<m;j++)for(let i=1;i<n;i++){
    const a=3*(j*n+i),x=p[a]-p[a-3],y=p[a+1]-p[a-2],z=p[a+2]-p[a-1]
    const length=Math.sqrt(x*x+y*y+z*z+1e-12),scale=Math.min(dx*1.04,Math.max(dx*.96,length))/length
    p[a]=p[a-3]+scale*x;p[a+1]=p[a-2]+scale*y;p[a+2]=p[a-1]+scale*z
   }
  }
  const pos=clothGeo.attributes.position
  pos.array.set(p);pos.needsUpdate=true;clothGeo.computeVertexNormals()
 }
}

export function finishFlag(f,light){
 pennant(f)
 const mat=f.flag.material
 mat.roughness=.89
 mat.onBeforeCompile=s=>{
  s.uniforms.uSunDir={value:light.sunDir}
  s.uniforms.uSunTint={value:light.sunColor.clone().multiplyScalar(light.sunIntensity)}
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   uniform vec3 uSunDir,uSunTint;`)
   .replace('#include <map_fragment>',`
    vec2 printUV=vMapUv;
    if(!gl_FrontFacing)printUV.x=1.-printUV.x;
    diffuseColor*=texture2D(map,printUV);
    vec2 edge=min(vMapUv,1.-vMapUv)*vec2(.5,.35);
    float seam=min(edge.x,edge.y);
    float hem=1.-smoothstep(.006,.008,seam);
    float thread=(1.-smoothstep(.0003,.00085,abs(seam-.005)))*(1.-smoothstep(.0007,.002,fwidth(seam)));
    float band=1.-smoothstep(.004,.006,abs(vMapUv.x-.935));
    diffuseColor.rgb*=1.-.23*hem-.31*thread;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.048,.032),band*.82);`)
   .replace('#include <opaque_fragment>',`
    vec3 nw=inverseTransformDirection(normal,viewMatrix);
    float through=max(0.,dot(-nw,uSunDir));
    float glow=pow(max(0.,dot(-normalize(vViewPosition),mat3(viewMatrix)*uSunDir)),4.);
    outgoingLight+=diffuseColor.rgb*uSunTint*through*(.078+.065*glow)*(1.-.68*hem);
    #include <opaque_fragment>`)
 }
 mat.customProgramCacheKey=()=>'gp-pano'
 const g=f.group
 const metal=new T.MeshStandardMaterial({color:0xe2d4b3,metalness:.78,roughness:.29})
 for(const y of [f.topY+.008,f.topY-f.Hh-.008]){
  const ring=new T.Mesh(new T.CylinderGeometry(.011,.011,.014,12),metal)
  ring.position.y=y;g.add(ring)
 }
 const finial=new T.Mesh(new T.SphereGeometry(.016,14,10),metal)
 finial.position.y=f.topY+.024;g.add(finial)
}
