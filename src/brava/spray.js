import * as T from 'three'
import {floor,shape,section,contact,clamp} from './surf.mjs'

// Deterministic ballistic paths. All positions are relative to the board's travel.
export function spray(scene){
 const n=7400
 const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(n*3),3),info=new T.BufferAttribute(new Float32Array(n*3),3)
 geo.setAttribute('position',p);geo.setAttribute('info',info)
 let seed=18371
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rnd=Float32Array.from({length:n*5},random)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{resolution:{value:1}},
   vertexShader:`attribute vec3 info; varying vec3 drop;
   uniform float resolution;
   void main(){
    drop=info;
    vec4 v=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(resolution*info.x/max(.2,-v.z),1.,90.);
   }`,
   fragmentShader:`varying vec3 drop;void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float d=dot(q,q);
    if(d>1.)discard;
    float a=1.-smoothstep(.02,1.,d);
    vec3 col=mix(vec3(.78,.95,1.),vec3(1.,.85,.65),drop.z);
    gl_FragColor=vec4(col,drop.y*a);
   }`
 })
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;scene.add(cloud)
 const strip=Array.from({length:210},()=>[0,0])
 return (s,pov,canvas)=>{
   mat.uniforms.resolution.value=canvas.height/800
   const hit=contact(s)
   for(let i=0;i<strip.length;i++){
     const z=4-i*.134
     const [x,y]=section(shape(s.t,z),2)
     strip[i][0]=x;strip[i][1]=y+.08*Math.sin(5*s.d-z)
   }
   let count=0
   for(let j=0;j<n;j++){
     const k=j*5,a=rnd[k],b=rnd[k+1],c=rnd[k+2],d=rnd[k+3],e=rnd[k+4]
     let x,y,z,r,opacity,warm
     if(j<3600){
       if(s.air>.16)continue
       const sign=j%2?1:-1
       const age=(a+s.t*(2.4+.8*b))%1
       const strength=clamp(.22-sign*s.turn*.84+.24*s.low+.68*s.splash)
       const expansion=age*(.17+strength*1.23)*(.3+b)
       x=s.x+sign*(.21+expansion)-s.dx*age*.28
       z=-.19+1.15*d+age*2.45-.46*s.splash
       y=floor(s.x)+.037+sign*s.bank*.18+age*((.6+strength*1.92+.69*s.splash)*c-age*1.16)
       r=e<.80?1.2+d*6.:14+34*d
       opacity=(e<.8?.86:.26)*(1-age)*(.68+strength)
       warm=sign<0?.73:.19
     }else if(j<4350){
       if(!s.touch)continue
       const age=(s.t*(5.4+d)+a)%1
       z=hit.z+age*1.36
       x=hit.x-.023-age*(.043+.43*c)
       y=hit.y+.015+age*(.59*b-.25*age)
       r=e<.88?1.1+d*3:8+d*12
       opacity=(1-age)*(e<.88?.91:.32);warm=.71
     }else{
       const travel=(b+s.d/28.14)%1
       z=4-28.14*travel
       const idx=Math.floor(travel*209),q=strip[idx]
       const age=(a+s.t*(1.43+d))%1
       x=q[0]-(age+.04)*(c-.34)*1.1
       y=q[1]+(age+.06)*(e*1.54-age*1.6)
       opacity=(1-age)*.73
       r=d<.64?1+8*c:23+96*e
       if(d>=.64)opacity*=.31
       warm=.65
     }
     p.setXYZ(count,x,y,z);info.setXYZ(count,r,opacity,warm);count++
   }
   geo.setDrawRange(0,count);p.needsUpdate=info.needsUpdate=true
 }
}
