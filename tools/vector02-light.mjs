// node tools/vector02-light.mjs [--check]
// Bake de la escenografía real. Vóxeles de 20 cm, emisores y materiales
// lineales, integración esférica y radiosidad difusa. Nada de esto se
// ejecuta al jugar. Regenerar al mover arquitectura o cambiar las lámparas.
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
const modules=path.resolve(process.env.GAMES_DEPS||'node_modules')
const {build}=createRequire(import.meta.url)(path.join(modules,'esbuild'))
const bundle=await build({stdin:{contents:"export {buildWorld} from './src/vector02/world.js'; export * as T from 'three'",resolveDir:process.cwd()},
  nodePaths:[modules],bundle:true,format:'esm',platform:'node',write:false,
  plugins:[{name:'sin-campo-previo',setup(b){
    b.onResolve({filter:/irradiance\.json$/},()=>({path:'vacio',namespace:'bake'}))
    b.onLoad({filter:/.*/,namespace:'bake'},()=>({contents:'export default {}'}))
  }}]})
const {buildWorld,T}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
// El atlas de carteles no participa del cálculo.
const ctx=new Proxy({}, {get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const X=70,Y=42,Z=160,A=X*Y,N=A*Z
const W=13,H=8,D=30,COUNT=W*H*D,RAYS=96
const dirs=Array.from({length:RAYS},(_,i)=>{
 const y=1-(2*i+1)/RAYS,h=Math.sqrt(1-y*y),a=2.399963229728653*i
 return [Math.cos(a)*h,y,Math.sin(a)*h]
})
const clamp=(x,n=1)=>Math.max(0,Math.min(n,x))
const out=()=>new Float32Array(3*N)
const coord=(x,y,z)=>x+X*y+A*z
const probe=(x,y,z)=>clamp(Math.round(x-1.1),W-1)+W*(clamp(Math.round(y-.3),H-1)+H*clamp(Math.round(z-2.1),D-1))
function bake(m,s,route){
 const solid=new Uint8Array(N),albedo=out(),lights=[],glows=[]
 function fill(i,r,g,b){
  solid[i]=1
  albedo[i*3]=r;albedo[i*3+1]=g;albedo[i*3+2]=b
 }
 for(let x=0;x<X;x++)for(let z=0;z<Z;z++)fill(coord(x,0,z),.131,.163,.187)
 // El tren se desplaza en Z. Sólo su envolvente longitudinal es estática.
 if(m<=1)for(let y=3;y<=17;y++)for(let z=0;z<Z;z++)fill(coord(10,y,z),.21,.27,.312)
 function part(key,M,c){
  const e=M.elements,px=e[12]+7,py=e[13]+.2,pz=e[14]+28
  const size=j=>Math.hypot(e[j],e[j+1],e[j+2])
  const w=size(0),h=size(4),d=size(8),pipe=key==='pipe'
  if((key==='loopGlow'||key==='pipeGlow')&&w>.34){
   // Las coronas emiten en el perímetro. Un único punto en el eje
   // quedaría encerrado en el cilindro opaco que las soporta.
   const ring=key==='loopGlow',count=w>1.5?12:6
   for(let j=0;j<count;j++){
    const a=2*Math.PI*j/count,r=1+.16/w
    const p=new T.Vector3(Math.cos(a)*r,ring?Math.sin(a)*r:0,ring?0:Math.sin(a)*r).applyMatrix4(M)
    glows.push([p.x+7,p.y+.2,p.z+28,c,Math.min(.21,w*w*.24/count)])
   }
   return
  }
  if(key==='boxGlow'){
    const area=w*h+w*d+h*d
    if(area>.045&&py>.25&&px>0&&px<14&&pz>0&&pz<32)
     glows.push([px,py,pz,c,Math.min(.56,area)])
    return
  }
  if(key!=='box'&&!pipe||w*h*d<(pipe?.006:.004)||!(w*h*d))return
  const inv=M.clone().invert().elements
  const span=j=>Math.abs(e[j])*(pipe?1:.5)+Math.abs(e[j+4])*.5+Math.abs(e[j+8])*(pipe?1:.5)
  const lo=(v,n)=>Math.max(0,Math.floor(5*(v-span(n))))
  const hi=(v,n,lim)=>Math.min(lim-1,Math.floor(5*(v+span(n))))
  const u=hi(px,0,X),v=hi(py,1,Y),l=hi(pz,2,Z)
  const x0=lo(px,0),y0=Math.max(1,lo(py,1)),z0=lo(pz,2)
  const hw=Math.max(.5,.102/w),hh=Math.max(.5,.102/h),hd=Math.max(.5,.102/d)
  for(let z=z0;z<=l;z++)for(let y=y0;y<=v;y++)for(let x=x0;x<=u;x++){
   const a=x*.2+.1-px,b=y*.2+.1-py,f=z*.2+.1-pz
   const i=a*inv[0]+b*inv[4]+f*inv[8],j=a*inv[1]+b*inv[5]+f*inv[9],k=a*inv[2]+b*inv[6]+f*inv[10]
   if(Math.abs(j)>hh||(pipe?i*i+k*k>1:Math.abs(i)>hw||Math.abs(k)>hd))continue
   fill(coord(x,y,z),c.r,c.g,c.b)
  }
 }
 // Recorrido de celdas exacto. El signo del último paso identifica la
 // normal de la superficie que devolvió la luz.
 let face,travel
 function ray(px,py,pz,a,b,c,max=30){
  let x=Math.floor(px),y=Math.floor(py),z=Math.floor(pz)
  const dx=Math.sign(a),dy=Math.sign(b),dz=Math.sign(c)
  const tx=1/Math.max(.000001,Math.abs(a)),ty=1/Math.max(.000001,Math.abs(b)),tz=1/Math.max(.000001,Math.abs(c))
  let ax=tx*(dx>0?1+x-px:px-x),ay=ty*(dy>0?1+y-py:py-y),az=tz*(dz>0?1+z-pz:pz-z)
  for(;;){
   if(ax<ay&&ax<az){x+=dx;travel=ax*.2;ax+=tx;face=-dx}
   else if(ay<az){y+=dy;travel=ay*.2;ay+=ty;face=-dy*X}
   else{z+=dz;travel=az*.2;az+=tz;face=-dz*A}
   if(x<0||y<0||z<0||x>=X||y>=Y||z>=Z||travel>=max)return -1
   const i=coord(x,y,z)
   if(solid[i])return i
  }
 }
 function direct(x,y,z,n,dst,j){
  const nx=n===1||n===-1?n:0,ny=n===X||n===-X?n/X:0,nz=n===A||n===-A?n/A:0
  for(const l of lights){
   const a=l[0]-x,b=l[1]-y,c=l[2]-z,r=a*a+b*b+c*c
   if(r>l[6])continue
   const w=1/Math.max(.001,Math.sqrt(r))
   const cos=n?(a*nx+b*ny+c*nz)*w:1
   if(cos<=0||ray(x*5,y*5,z*5,a*w,b*w,c*w,1/w-.258)>=0)continue
   const f=cos*(1-r/l[6])**2/(.62+r)
   for(let h=0;h<3;h++)dst[j+h]+=l[3+h]*f
  }
 }
 function finish(sources,outside){
  for(const [x,y,z,,,tone] of sources){
   const c=new T.Color(tone)
   lights.push([x+7,y-.06,z+28,9*c.r,9*c.g,9*c.b,88])
  }
  for(const [x,y,z,c,area] of glows){
   if(lights.some(l=>(l[0]-x)**2+(l[1]-y)**2+(l[2]-z)**2<.27))continue
   const f=area*2.4
   lights.push([x,y,z,c.r*f,c.g*f,c.b*f,21])
  }
  const sun=outside?[.173,.258,.417]:[.057,.092,.119]
  const energy=new Float32Array(3*COUNT),main=energy.slice(),occlusion=new Float32Array(COUNT)
  const transitions=new Int32Array(COUNT*RAYS).fill(-1),reflectance=new Int32Array(COUNT*RAYS)
  const cache=new Map(),open=new Uint8Array(COUNT)
  for(let i=0;i<COUNT;i++){
   const x=1+i%W,y=.3+Math.floor(i/W)%H,z=2+Math.floor(i/W/H)
   const px=x*5+.5,py=y*5,pz=z*5+.5
   if(solid[coord(px|0,py|0,pz|0)])continue
   open[i]=1
   direct(px*.2,y,pz*.2,0,main,i*3)
   for(let d=0;d<RAYS;d++){
    const [a,b,c]=dirs[d],j=ray(px,py,pz,a,b,c)
    if(j<0){
     const sky=Math.max(0,b)*.62
     for(let h=0;h<3;h++)energy[i*3+h]+=sun[h]*sky/RAYS
     continue
    }
    const f=face,near=j+f,key=j*6+(Math.abs(f)===1?0:Math.abs(f)===X?2:4)+(f>0?1:0)
    occlusion[i]+=clamp(1-travel*.65)/RAYS
    let patch=cache.get(key)
    if(!patch){
     const x=(near%X+.5)*.2,y=(Math.floor(near/X)%Y+.5)*.2,z=(Math.floor(near/A)+.5)*.2
     const q=probe(x,y,z),rgb=[0,0,0]
     direct(x,y,z,f,rgb,0)
     for(let h=0;h<3;h++){
      const sky=outside&&f===X?.57:.233
      rgb[h]=(rgb[h]+sun[h]*sky)*Math.min(.82,albedo[j*3+h])
     }
     cache.set(key,patch={q,rgb})
    }
    for(let h=0;h<3;h++)energy[i*3+h]+=patch.rgb[h]/RAYS
    transitions[i*RAYS+d]=patch.q
    reflectance[i*RAYS+d]=j
   }
  }
  // Tres rebotes en total, conservando el color de la última superficie.
  let previous=energy.slice()
  for(let pass=0;pass<2;pass++){
   const next=new Float32Array(previous.length)
   for(let j=0;j<transitions.length;j++){
    const q=transitions[j],i=Math.floor(j/RAYS)
    if(q<0||!open[q])continue
    for(let h=0;h<3;h++)next[i*3+h]+=previous[q*3+h]*Math.min(.82,albedo[reflectance[j]*3+h])/RAYS
   }
   for(let i=0;i<energy.length;i++)energy[i]+=next[i]
   previous=next
  }
  // Dilatar sólo a celdas sólidas. Evitar el halo negro de interpolar
  // contra una sonda enterrada, sin transportar luz por el otro lado.
  const bytes=Buffer.alloc(COUNT*8)
  let lit=0
  for(let i=0;i<COUNT;i++){
   const k=i*4
   if(!open[i]){
    const x=i%W,y=Math.floor(i/W)%H,z=Math.floor(i/W/H),side=x<W*.5?1:-1
    const q=[i+side,i-side,i-W,i+W,i-W*H,i+W*H].find(j=>open[j]&&
      Math.abs(j%W-x)+Math.abs(Math.floor(j/W)%H-y)+Math.abs(Math.floor(j/W/H)-z)===1)
    if(q===undefined)continue
    occlusion[i]=.61
    for(let h=0;h<3;h++){
     energy[i*3+h]=energy[q*3+h]*.83
     main[i*3+h]=main[q*3+h]*.64
    }
   }
   for(let h=0;h<3;h++){
    const b=energy[i*3+h],l=main[i*3+h]
    if(!Number.isFinite(b+l))throw Error('Sonda no finita')
    bytes[k+h]=Math.round(255*Math.sqrt(clamp(b/.65)))
    bytes[COUNT*4+k+h]=Math.round(255*Math.sqrt(clamp(l/6)))
    lit+=b
   }
   bytes[k+3]=Math.round(255*clamp(1-occlusion[i]*1.32))
   bytes[COUNT*4+k+3]=open[i]*255
  }
  if(lit<1||!lights.length)throw Error('Sin luz en sector '+m+'/'+s)
  return bytes.toString('base64')
 }
 return buildWorld(new T.Scene(),m,s,route,2,{part,finish})
}
const fields={}
for(let i=0;i<33;i++){
 const j=i<30?i:i-12
 fields[i]=bake(Math.floor(j/3),j%3,i<30?1:2)
}
const file='src/vector02/irradiance.json',json=JSON.stringify(fields)+'\n'
if(process.argv.includes('--check')){
 if(fs.readFileSync(file,'utf8')!==json)throw Error('Sondas obsoletas. Regenerar con node tools/vector02-light.mjs')
}else fs.writeFileSync(file,json)
console.log('Vector 0.2 · 33 campos · '+COUNT+' sondas/sector · '+json.length+' bytes')
