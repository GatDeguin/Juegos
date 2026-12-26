import * as T from 'three'
import {finishSurface} from './finishes.js'

// Integrate thin conductors over the pixel footprint. At orbital distances
// the individual cells resolve into a tint rather than a flickering grid.
const lines=`
 varying vec3 vSheet;
 float trace(float x,float width){
  float d=abs(fract(x+.5)-.5);
  float span=max(fwidth(x),.0001);
  float coverage=clamp((.5*(width+span)-d)/span,0.,min(1.,width/span));
  return mix(coverage,width,smoothstep(.42,.95,span));
 }`

function photovoltaics(source){
 const mat=finishSurface(source.clone(),'station')
 mat.side=T.FrontSide
 const base=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'photovoltaic'
 mat.onBeforeCompile=s=>{
  base(s)
  s.vertexShader='attribute vec3 sheet; varying vec3 vSheet;\n'+s.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vSheet=sheet;')
  s.fragmentShader=lines+'\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    float x=vSheet.x, y=vSheet.y;
    float segment=floor(y)+vSheet.z;
    float flex=sin(segment*1.73)+.52*sin(segment*.57);
    float cell=sin(floor(x*5.)*7.41+segment*13.57);
    float bus=max(trace(x*5.,.019),trace(y*.5,.026));
    float rim=trace(x,.037);
    float leads=max(trace(x*40.,.043),trace(y*6.,.048));
    float copper=max(rim,bus*.79);
    vec3 glass=vec3(.035,.042,.076)*(.95+.097*flex+.075*cell);
    vec3 cells=mix(glass,diffuseColor.rgb,.42)+leads*vec3(.043,.048,.061);
    diffuseColor.rgb=mix(cells,vec3(.59,.325,.109),copper);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.261+.042*flex+.036*cell,.515,copper);
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    // The flexible blankets change slope slightly at each folding seam.
    vec3 along=normalize(cross(normal,mat3(viewMatrix)*vec3(1.,0.,0.)));
    float tilt=.012*flex+.006*sin(y*3.14159265)+.026*sin(y*.35+vSheet.z);
    vec3 across=normalize(cross(along,normal));
    normal=normalize(normal+along*tilt+across*(.012*sin(6.28*x+y*.27)+.01*cos(segment)+.003*cell));
   `)
   .replace('#include <opaque_fragment>',`
    // Warm transmission through the copper buses on the unlit side.
    #if NUM_DIR_LIGHTS > 0
     vec3 key=directionalLights[0].direction;
     float back=max(0.,-dot(normal,key));
     float separation=length(normalize(vViewPosition)+key);
     float glint=exp(-separation*3.44);
     float warm=(.085+back)*(.232+1.83*glint);
     outgoingLight+=vec3(.173,.072,.018)*(.015+.43*copper+.026*leads+.18*rim)*warm*directionalLights[0].color*(.84+.16*flex);
    #endif
    outgoingLight+=copper*vec3(.037,.024,.019);
    #include <opaque_fragment>
   `)
 }
 return mat
}

// The large arrays have two skins less than a millimetre apart in the
// station model. Cull their hidden sides independently of the truss.
export function fitArrays(iss){
 const wings=[]
 iss.traverse(mesh=>{
  if(mesh.material?.name!=='shiny_panel')return
  const box=mesh.geometry.boundingBox
  if(box && box.max.z-box.min.z>30)wings.push(mesh)
 })
 let front,back
 // Set the two rotary joints before batching. The full wings, booms
 // and secondary mirrors must all see the same deployed attitude.
 const pivots=new Set()
 for(const wing of wings){
  let p=wing.parent
  while(p&&Math.abs(p.rotation.x-Math.PI/3)>.001)p=p.parent
  if(p)pivots.add(p)
 }
 for(const p of pivots)p.rotation.x=Math.PI*.5+(p.position.x<0?.30:.405)
 for(const [i,wing] of wings.entries()){
  const support=wing.parent.children.find(o=>o.material?.name==='ISS_02_dull')
  if(!support)continue
  const geo=support.geometry,{uv,normal}=geo.attributes
  const sheet=[],frame=[]
  // Only the backs of the cell blankets occupy this piece of the atlas.
  for(let k=0;k<geo.index.count;k+=3){
   const a=geo.index.getX(k),b=geo.index.getX(k+1),c=geo.index.getX(k+2)
   const target=uv.getX(a)>.9&&uv.getY(a)>.96&&normal.getY(a)<-.99?sheet:frame
   target.push(a,b,c)
  }
  if(!sheet.length)continue
  back??=finishSurface(support.material.clone(),'station')
  back.side=T.FrontSide
  const lining=support.clone(false)
  lining.material=back;lining.geometry=geo.clone().setIndex(sheet)
  support.parent.add(lining)
  geo.setIndex(frame)
  front??=photovoltaics(wing.material)
  wing.material=front
  // Unwrap the 42 folding sections on each half before merging the meshes.
  const {position}=wing.geometry.attributes,coords=[]
  const box=wing.geometry.boundingBox
  const start=Math.min(Math.abs(box.min.z),Math.abs(box.max.z))
  const span=box.max.z-box.min.z
  for(let k=0;k<position.count;k++){
   const x=position.getX(k),z=Math.abs(position.getZ(k))
   const row=Math.round(42*(z-start)/span)
   coords.push((Math.abs(x)-1.1816)/4.8577,row,Math.sign(x)*13+i*31)
  }
  wing.geometry.setAttribute('sheet',new T.Float32BufferAttribute(coords,3))
 }
}
