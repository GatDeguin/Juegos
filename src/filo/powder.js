import * as T from 'three'
import {rnd,clamp} from './mountain.js'
export function powder(scene){
 const max=2950, p=new Float32Array(3*max),scale=new Float32Array(max),opacity=new Float32Array(max)
 const g=new T.BufferGeometry()
 for(let [attr,v,k] of [['position',p,3],['r',scale,1],['a',opacity,1]])g.setAttribute(attr,new T.BufferAttribute(v,k).setUsage(T.DynamicDrawUsage))
 const uniforms={height:{value:720},tint:{value:new T.Color()}}
 const snow=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`attribute float r,a;uniform float height;varying float alpha;
   void main(){vec4 pos=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*pos;gl_PointSize=clamp(height*r/(-pos.z),1.,84.);alpha=a;}`,
  fragmentShader:`uniform vec3 tint;varying float alpha;
  void main(){float f=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,alpha*smoothstep(0.,.39,.5-f));
  #include <colorspace_fragment>
  }`}))
 snow.frustumCulled=false;scene.add(snow)
 const ribbon=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*4*160),3),colors=[],indices=[]
 for(let i=0;i<160;i++){
  colors.push(.94,.96,1,.26,.32,.47,.58,.62,.71,.99,.99,1)
  for(let j=0;j<3&&i;j++){
   const a=i*4+j;indices.push(a-4,a,a+1,a+1,a-3,a-4)
  }
 }
 ribbon.setAttribute('position',v);ribbon.setAttribute('color',new T.Float32BufferAttribute(colors,3));ribbon.setIndex(indices)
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
  const amount=low?900:1740
  const tail=at<0?[s]:history
  const end=at<0?0:at
  if(s.v>3)for(let i=0;i<amount;i++){
   const [a,b,k,r]=random[i],age=(s.t*2.13+a)%1
   const f=tail[Math.max(0,end-Math.floor(age*7))]||s
   if(f.airTime||f.rail)continue
   const strength=clamp(.17+f.edge+.55*f.land)
   const side=Math.abs(f.lean)>.08?-Math.sign(f.lean):b>.5?1:-1
   const height=age*(1-age)*(1.73+3.78*k)*strength
   const px=c.center(f.d)+f.x+side*(.09+age*(b*2.56+.22)*strength)
   const pz=-f.d+.2+age*(r-.5)*1.7
   const py=c.y(f.d,f.x)+.08+height-.27*age
   const cloud=i%5===0
   emit(px,py,pz,cloud?.32+.71*r:.004+k*k*.031,(cloud?.102:.88)*(1-age)*(.36+strength))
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
  let n=0
  for(let i=end;i>=0&&n<160;i--){
   const f=tail[i];if(!f||f.air>.09||f.rail)break
   for(let j=0;j<4;j++){
    const u=f.x+[-.162,-.108,.079,.145][j]*(1+.18*Math.sin(f.d*8)+.17*f.edge)
    v.setXYZ(4*n+j,c.center(f.d)+u,c.y(f.d,u)+[.061,.023,.022,.05][j],-f.d)
   }
   n++
  }
  v.needsUpdate=true;ribbon.setDrawRange(0,Math.max(0,(n-1)*18))
  trail.material.opacity=(.39+pressure*.18)*(1-weather.night*.75)
 }
 return {update,snow,trail}
}
