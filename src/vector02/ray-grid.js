import * as T from 'three'

// La geometría fija del sector se registra una vez, en metros de mundo.
// La cara superior de la primera capa corresponde a la cota 0 del piso.
const width=64,height=32,depth=104,layer=width*height,step=.25
const x0=-8,y0=-step,z0=-22
const noop=()=>{}

export function rayGrid(quality){
 if(quality!==2)return {scan:noop,texture:null,dispose:noop}
 const pixels=new Uint8Array(layer*depth*4)
 const texture=new T.Data3DTexture(pixels,width,height,depth)
 texture.name='Línea 07 · radiancia de superficies'
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 const inverse=new T.Matrix4()
 for(let i=0;i<depth;i++)for(let x=0;x<width;x++){
  const a=4*(i*layer+x)
  pixels[a]=9;pixels[a+1]=12;pixels[a+2]=16;pixels[a+3]=254
 }
 function scan(key,matrix,color){
  const light=key.endsWith('Glow'),pipe=key.startsWith('pipe'),loop=key.startsWith('loop')
  const m=matrix.elements
  const sx=Math.hypot(m[0],m[1],m[2]),sy=Math.hypot(m[4],m[5],m[6]),sz=Math.hypot(m[8],m[9],m[10])
  if(!(sx>0&&sy>0&&sz>0))return
  // Preservar los tubos largos, descartar fijaciones y pilotos subpíxel.
  if(light?Math.max(sx,sy,sz)<.073:sx*sy*sz<(pipe?.001:.002))return
  const px=m[12]-x0,py=m[13]-y0,pz=m[14]-z0
  const extent=j=>loop?1.05*(Math.abs(m[j])+Math.abs(m[j+4]))+.05*Math.abs(m[j+8]):
   (pipe?1:.5)*(Math.abs(m[j])+Math.abs(m[j+8]))+.5*Math.abs(m[j+4])
  const ex=extent(0),ey=extent(1),ez=extent(2)
  const loX=Math.max(0,Math.floor((px-ex)/step)),hiX=Math.min(width-1,Math.floor((px+ex)/step))
  const loY=Math.max(1,Math.floor((py-ey)/step)),hiY=Math.min(height-1,Math.floor((py+ey)/step))
  const loZ=Math.max(0,Math.floor((pz-ez)/step)),hiZ=Math.min(depth-1,Math.floor((pz+ez)/step))
  if(loX>hiX||loY>hiY||loZ>hiZ)return
  // Comprobar en el marco local evita que una riostra oblicua rellene
  // su caja envolvente o un aro ocluya el paso por el centro.
  const k=inverse.copy(matrix).invert().elements
  const margin=.508*step
  const rx=Math.max(.5,margin/sx),ry=Math.max(.5,margin/sy),rz=Math.max(.5,margin/sz)
  const radius=Math.max(1,Math.SQRT2*margin/sx),tube=Math.max(.043,Math.sqrt(3)*margin/sx)
  const encode=v=>Math.min(255,Math.round(light?255*(v/(v+1.1)):3+29*v))
  const r=encode(color.r),g=encode(color.g),b=encode(color.b)
  for(let z=loZ;z<=hiZ;z++)for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const a=4*(x+y*width+z*layer)
    if(pixels[a+3]===255&&(!light||r+g+b<=pixels[a]+pixels[a+1]+pixels[a+2]))continue
    const dx=(x+.5)*step-px,dy=(y+.5)*step-py,dz=(z+.5)*step-pz
    const u=dx*k[0]+dy*k[4]+dz*k[8],v=dx*k[1]+dy*k[5]+dz*k[9],w=dx*k[2]+dy*k[6]+dz*k[10]
    if(loop){
      if(Math.hypot(Math.hypot(u,v)-1,w)>tube)continue
    }else if(Math.abs(v)>ry||(pipe?u*u+w*w>radius*radius:Math.abs(u)>rx||Math.abs(w)>rz))continue
    pixels[a]=r;pixels[a+1]=g;pixels[a+2]=b;pixels[a+3]=light?255:254
  }
 }
 return {scan,texture,dispose(){texture.dispose()}}
}

// Un rayo especular secundario por fragmento reflectante. DDA 3D en
// unidades de celda. La ocupación se lee siempre a nivel cero y sólo
// se ensancha la huella de radiancia al encontrar la primera superficie.
export const reflectedRay=`
uniform highp sampler3D vzGrid;
vec3 vzReflect(vec3 positionWorld,vec3 normalWorld,vec3 toEyeWorld,float roughness){
 const vec3 sizeV=vec3(${width}.,${height}.,${depth}.);
 const vec3 originV=vec3(${x0}.,${y0},${z0}.);
 vec3 n=normalize(normalWorld);
 vec3 dir=reflect(-normalize(toEyeWorld),n);
 vec3 start=(positionWorld-originV)*${1/step}.+.58*n+.09*dir;
 if(any(lessThan(start,vec3(0.)))||any(greaterThanEqual(start,sizeV)))return vec3(0.);
 vec3 cell=floor(start);
 vec3 forward=step(vec3(0.),dir);
 vec3 delta=1./max(abs(dir),vec3(.000001));
 vec3 edge=(forward*(1.-fract(start))+(1.-forward)*fract(start))*delta;
 vec3 stride=2.*forward-1.;
 for(int j=0;j<40;j++){
   float travel=min(edge.x,min(edge.y,edge.z));
   vec3 crossed=step(edge,vec3(travel));
   cell+=crossed*stride;
   edge+=crossed*delta;
   if(any(lessThan(cell,vec3(0.)))||any(greaterThanEqual(cell,sizeV)))break;
   vec4 hit=texelFetch(vzGrid,ivec3(cell),0);
   if(hit.a<.5)continue;
   // Al cruzar una arista, limitar la consulta a la cara de impacto.
   // El filtro trilineal estabiliza reflejos en superficies satinadas.
   vec3 p=mix(start+travel*dir,cell+.5,crossed);
   float cone=roughness*roughness*travel;
   float lod=clamp(log2(1.+cone*.64),0.,2.7);
   vec4 flux=textureLod(vzGrid,p/sizeV,lod);
   vec3 incoming=flux.rgb/max(.32,flux.a);
   // Los emisores tienen alfa 255 y los demás obstáculos, 254. Un nivel
   // grueso puede incluir una lámpara detrás de una pared muy delgada.
   if(hit.a<.998)incoming=min(incoming,hit.rgb*1.45+.004);
   return incoming*(1.93/(1.+.017*travel+.16*cone));
 }
 return vec3(0.);
}
`
