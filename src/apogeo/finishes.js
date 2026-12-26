import * as T from 'three'

const tiles=new Map()
function tile(woven){
 if(tiles.has(woven))return tiles.get(woven)
 const size=256,count=size*size
 const height=new Float32Array(count),normal=new Uint8Array(count*4),orm=new Uint8Array(count*4)
 let seed=13607
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const id=(x,y)=>(x&255)+(y&255)*size
 for(let y=0;y<size;y++){
  const grain=rand()
  for(let x=0;x<size;x++){
   const u=x*Math.PI/4,v=y*Math.PI/4
   const thread=Math.cos(u)*Math.sin(v)
   height[id(x,y)]=woven?.42*thread+.18*Math.cos(2*u)+.09*Math.cos(2*v)+.09*rand():
    .56*grain+.24*rand()+.11*Math.sin(u*.25+v*2.)+.09*Math.sin(v)
  }
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const h=height[id(x,y)],i=id(x,y)*4
  const a=height[id(x-1,y)]-height[id(x+1,y)]
  const b=height[id(x,y-1)]-height[id(x,y+1)]
  const s=127/Math.hypot(a,b,1)
  normal.set([128+s*a,128+s*b,128+s,255],i)
  orm.set([woven?224+h*37:249, woven?206-h*46:242-h*94,255,255],i)
 }
 const map=bytes=>{
  const t=new T.DataTexture(bytes,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
 }
 const result={normal:map(normal),orm:map(orm)}
 tiles.set(woven,result)
 return result
}
export function finishSurface(m,kind='metal'){
 const woven=kind==='fabric'
 if(kind!=='station'&&kind!=='leaf'){
  const maps=tile(woven)
  m.normalMap=maps.normal;m.normalScale.setScalar(woven?.55:kind==='panel'?.14:.35)
  m.roughnessMap=m.aoMap=maps.orm
 }
 const transmission=kind==='leaf'?'vec3(.38,.27,.042)':woven?'vec3(.022,.017,.015)':'vec3(0.)'
 m.customProgramCacheKey=()=>kind
 m.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float grazing=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),4.);
   outgoingLight+=vec3(.045,.094,.17)*grazing;
   #if NUM_DIR_LIGHTS > 0
    vec3 keyDir=directionalLights[0].direction;
    float wrap=max(0.,(.35-dot(normal,keyDir))/1.35);
    float forward=pow(max(0.,dot(-keyDir,normalize(vViewPosition))),3.);
    outgoingLight+=${transmission}*diffuseColor.rgb*directionalLights[0].color*wrap*(.6+forward);
   #endif
   #include <opaque_fragment>`)
 }
 return m
}
