import * as T from 'three'
import {rnd,clamp} from './mountain.js'
export function powder(scene){
 const max=3350, p=new Float32Array(3*max),scale=new Float32Array(max),opacity=new Float32Array(max)
 const g=new T.BufferGeometry()
 for(let [attr,v,k] of [['position',p,3],['r',scale,1],['a',opacity,1]])g.setAttribute(attr,new T.BufferAttribute(v,k).setUsage(T.DynamicDrawUsage))
 const uniforms={height:{value:720},tint:{value:new T.Color()}}
 const snow=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`attribute float r,a;uniform float height;varying float alpha;
   void main(){vec4 pos=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*pos;gl_PointSize=clamp(height*r/(-pos.z),1.,84.);alpha=a;}`,
  fragmentShader:`uniform vec3 tint;varying float alpha;
  void main(){vec2 q=gl_PointCoord-.5;
    float f=dot(q,q)*4.;
    gl_FragColor=vec4(tint,alpha*pow(max(0.,1.-f),2.));
  #include <colorspace_fragment>
  }`}))
 snow.frustumCulled=false;scene.add(snow)
 const ribbon=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*4*160),3),colors=[],indices=[]
 for(let i=0;i<160;i++){
  colors.push(.9,.95,1,0, .18,.24,.35,.82, .67,.76,.93,.36, 1,.98,.94,0)
 }
 ribbon.setAttribute('position',v);ribbon.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 ribbon.setIndex(new T.BufferAttribute(new Uint16Array(160*18),1))
 const contact=Array.from({length:160},()=>({}))
 const trail=new T.Mesh(ribbon,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.71,depthWrite:false}))
 trail.frustumCulled=false;scene.add(trail)
 const random=Array.from({length:max},(_,i)=>[rnd(i),rnd(i+177),rnd(i*11+17),rnd(i*37+7)])
 function update(c,s,history,at,weather,height,low){
  let count=0
  const x=c.center(s.d)+s.x,y=c.y(s.d,s.x),z=-s.d,pressure=clamp(s.edge+s.land*.67)
  function emit(x,y,z,r,a){
   p[count*3]=x;p[count*3+1]=y;p[count*3+2]=z
   scale[count]=r;opacity[count]=a;count++
  }
  // Reconstruct contact per recorded sample, including disjoint strokes after a jump.
  const amount=low?880:1740
  const tail=at<0?[s]:history,end=at<0?0:at
  let n=0,ix=0
  const idx=ribbon.index.array
  for(let i=end+1;i>=0&&n<160;i--){
   const f=i>end?s:tail[i]
   if(!f||n&&f.t>=contact[n-1].t-.0001)continue
   const a=contact[n],edge=.107*f.lean
   a.t=f.t;a.d=f.d;a.x=c.center(f.d)+f.x+edge;a.y=c.y(f.d,f.x+edge)
   a.v=f.v;a.lean=f.lean;a.vx=f.vx;a.load=clamp(f.edge+.83*f.land+.33*f.brake)
   a.ground=!f.airTime&&!f.rail&&f.v>3
   if(a.ground){
    const width=.085+.105*(1-Math.abs(f.lean))+.19*f.brake+.014*Math.sin(f.d*10)
    for(let j=0;j<4;j++){
     const u=f.x+edge+[-1,-.28,.27,1][j]*width
     v.setXYZ(4*n+j,c.center(f.d)+u,c.y(f.d,u)+[.012,.014,.038,.018][j],-f.d)
    }
    if(n&&contact[n-1].ground)for(let j=0;j<3;j++){
     const b=n*4+j
     idx[ix++]=b-4;idx[ix++]=b;idx[ix++]=b+1;idx[ix++]=b+1;idx[ix++]=b-3;idx[ix++]=b-4
    }
   }
   n++
  }
  const ice=weather.ice
  for(let i=0;i<amount&&n>1;i++){
   const [a,b,k,r]=random[i],age=(s.t*2.15+a)%1
   const t=age*.465,when=s.t-t
   let j=Math.min(n-2,Math.floor(t*30))
   while(j>0&&contact[j].t<when)j--
   while(j<n-2&&contact[j+1].t>when)j++
   const f=contact[j],next=contact[j+1]
   if(!f.ground||!next.ground||next.t>when)continue
   const u=(f.t-when)/(f.t-next.t)
   const strength=clamp((.105+f.load*1.25)*Math.min(1,f.v*.068))*(1-.36*ice)
   const side=Math.abs(f.lean)>.08?-Math.sign(f.lean):b>.5?1:-1
   const py=f.y+(next.y-f.y)*u+.035+t*(strength*(1.9+8.6*k)-10.9*t)
   const px=f.x+(next.x-f.x)*u+t*(side*(2.5+b*9.2)*strength+.16*f.vx)
   const pz=-f.d+(f.d-next.d)*u+.19+r*.26-t*f.v*(.05+.26*r)
   const cloud=i%4===0
   const alpha=cloud?.203*strength*(1-.44*ice):.74
   emit(px,py,pz,cloud?.17+(.55+.78*r)*age:.004+k*k*.039,alpha*(1-age)*(.32+strength))
  }
  const flakes=Math.floor((110+weather.storm*1130+weather.forest*310)*(low?.55:1))
  for(let i=0;i<flakes;i++){
   const [a,b,k,r]=random[i+32]
   emit(x+((a+s.t*weather.storm*.5)%1-.5)*20,y+((b+20-s.t*.19%1)%1-.4)*11,z+4-k*25,.005+r*.025,.4+.51*b)
  }
  if(c.length-s.d<24)for(let i=0;i<155;i++){
   const [a,b,k,r]=random[i]
   const t=(a+s.t*1.9)%1
   emit(c.center(c.length)+(i%2?1:-1)*(7.72+t*(b-.5)*2),c.y(c.length)+t*(4+k*4)-t*t*4,-c.length+r-.5,.034,.94)
  }
  uniforms.height.value=height
  uniforms.tint.value.setRGB(1,.925,.827).lerp(new T.Color(.52,.83,1),weather.ice).lerp(new T.Color(.41,.59,.86),weather.night)
  for(let a of Object.values(g.attributes))a.needsUpdate=true
  g.setDrawRange(0,count)
  v.needsUpdate=true;ribbon.index.needsUpdate=true;ribbon.setDrawRange(0,ix)
  trail.material.opacity=(.67+pressure*.19)*(1-weather.night*.75)
 }
 return {update,snow,trail}
}
