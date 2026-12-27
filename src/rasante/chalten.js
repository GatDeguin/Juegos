import {moonlight} from './luna.js'
import * as T from 'three'
import grid from './chalten.json'
import {blend} from './flight.mjs'
import {noise} from './range.js'

// The photograph of the needles ends in cloud. Place the eastern cirques
// in front of it, in world space so the lake camera sees the same relief.
// SRTM via Mapzen, see tools/rasante-relieve.mjs for the footprint.
export function foothills(basin,level,rock){
 const {width:w,height:h,base,step}=grid
 const data=atob(grid.samples)
 const geo=new T.PlaneGeometry(1,1,w-1,h-1)
 const p=geo.attributes.position
 // One arcsecond north and two east at 49.27°S, scaled into the
 // fictional lake basin. Sink the open edges below the existing shore.
 const scale=.144,datum=865
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const x=244+(i-192)*30.9*scale
  const s=4490+(h-1-j)*40.4*scale
  const edge=blend(Math.min(i,w-1-i),0,41)*blend(h-1-j,0,10)
  // Break up the 30–40 m sample spacing at the shore and snow line.
  const grit=5*(noise(i*.72,j*.54)-.5)+8*(noise(i*.17,j*.23)-.5)
  const y=(base+step*data.charCodeAt(k)-datum)*.095+grit
  p.setXYZ(k,x,level-28+(28+y)*edge,-s)
 }
 geo.computeVertexNormals()
 // Drop fully submerged triangles in both the main and reflected passes.
 const indices=geo.index.array
 let count=0
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k],b=indices[k+1],c=indices[k+2]
  if(Math.max(p.getY(a),p.getY(b),p.getY(c))<level)continue
  indices[count++]=a;indices[count++]=b;indices[count++]=c
 }
 geo.setDrawRange(0,count)
 const mat=new T.ShaderMaterial({
  uniforms:{moonlight,stone:{value:rock},level:{value:level}},transparent:true,
  vertexShader:`
   varying vec3 point,N;
   void main(){
    N=normal;point=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform bool moonlight;
   uniform sampler2D stone;
   uniform float level;
   varying vec3 point,N;
   void main(){
    float y=point.y-level;
    if(y<0.)discard;
    float d=length(point-cameraPosition);
    vec3 n=normalize(N);
    vec2 t=vec2(dot(point.xz,vec2(.74,.38)),y+.26*point.x-.23*point.z);
    vec3 strata=texture2D(stone,t*.012).rgb;
    vec3 cracks=texture2D(stone,t*vec2(.057,.033)+strata.rg*.24).rgb;
    float grit=strata.r+.54*cracks.g;
    float snow=smoothstep(50.,84.,y+41.*(n.y-.65)+73.*(grit-.34));
    float sun=smoothstep(.055,.58,dot(n,normalize(vec3(-.88,.36,-.48)))+grit*.26);
    vec3 bed=vec3(.035,.054,.09)*(.63+strata*1.8+cracks*.72);
    bed+=vec3(.48,.226,.115)*sun*(.19+1.14*grit);
    vec3 ice=mix(vec3(.22,.36,.55),vec3(1.4,.77,.4),sun)*(.69+.84*grit);
    vec3 color=mix(bed,ice,snow);
    float depth=smoothstep(540.,1370.,d);
    float haze=.19+.52*depth;
    vec3 air=mix(vec3(.195,.26,.38),vec3(.49,.28,.23),smoothstep(.09,.6,(cameraPosition.x-point.x)/d));
    air+=vec3(.18,.067,.014)*smoothstep(65.,112.,y)*depth;
    color+=vec3(.226,.05,.007)*smoothstep(.03,.54,grit)*(1.-smoothstep(9.,35.,y));
    color=mix(color,air,haze);
    float extent=1.-smoothstep(560.,832.,abs(point.x-244.));
    if(moonlight)color*=vec3(.092,.17,.28);
    gl_FragColor=vec4(color,extent*(1.-smoothstep(1820.,2150.,d)));
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geo,mat)
 mesh.name='RS-Chalten'
 mesh.renderOrder=-27
 basin.add(mesh)
}
