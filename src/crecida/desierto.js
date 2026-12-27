import * as T from 'three'
import {seed,DESIERTO,dryObstacles,clamp,smooth} from './trayecto.js'
import {Batch} from './monte.js'
import sandMap from '../polvareda/assets/suelo.webp'
import cliffMap from '../polvareda/assets/roca.webp'
const {abs,sin,cos,PI}=Math
const V=(...a)=>new T.Vector3(...a)
const soft=s=>smooth(Math.min(s,DESIERTO-s)/36)
export const road=s=>soft(s)*(7*sin(s*.046)+2.6*sin(s*.099))
export const dune=s=>3.85+soft(s)*(2.6*sin(s*.042)+1.13*cos(s*.083))
function floor(s,x){
  return dune(s)+smooth((abs(x)-2.75)/12)*(1.51+sin(s*.16+x*.5)+.63*cos(x*.73)+.33*cos(.38*s-.21*x))
}
function mesa(rnd){
  const g=new T.CylinderGeometry(.68,1,1,13,15)
  const pos=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)+.5,z=pos.getZ(i)
    const a=Math.atan2(z,x),r=(1+.13*cos(4*a)+.066*sin(9*a))*(1+.038*sin(y*31)+.007*rnd())
    pos.setXYZ(i,x*r,y*(.964+.026*sin(3*a)+rnd()*.015),z*r)
    uv.setXY(i,uv.getX(i)*4,uv.getY(i)*2.5)
  }
  g.computeVertexNormals();return g
}
export async function desert(root,U,glow){
  const rnd=seed(2782),loader=new T.TextureLoader()
  const [sand,cliff]=await Promise.all([sandMap,cliffMap].map(url=>loader.loadAsync(url)))
  for(const t of [sand,cliff]){t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4}
  // Sombras proyectadas en el mapa de suelo. Siguen la pendiente también en el borde del cañadón.
  const field=document.createElement('canvas');field.width=512;field.height=4096
  const shade=field.getContext('2d')
  shade.fillStyle='#fff';shade.fillRect(0,0,512,4096)
  const map=new T.CanvasTexture(field);map.flipY=false
  function occlude(x,s,rx,ry,strength){
    shade.save()
    shade.translate((x+48)*512/96,(s+64)*4096/768)
    shade.scale(rx*512/96,ry*4096/768)
    const grad=shade.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,'rgba(0,0,0,'+strength+')');grad.addColorStop(.56,'rgba(0,0,0,'+strength*.8+')')
    grad.addColorStop(1,'#0000')
    shade.fillStyle=grad;shade.fillRect(-1,-1,2,2);shade.restore()
  }
  const uniforms={...U,sand:{value:sand},occlusion:{value:map},dusk:{value:0}}
  const sky=new T.Mesh(new T.SphereGeometry(246,48,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,vertexShader:`
     varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
     varying vec3 dir;uniform float dusk,time;
     void main(){
       vec3 d=normalize(dir);
       vec3 high=mix(vec3(.11,.36,.58),vec3(.045,.051,.18),dusk);
       vec3 low=mix(vec3(1.,.61,.31),vec3(.84,.20,.05),dusk);
       float x=d.x*5.+sin(d.z*8.)+time*.015;
       float streak=sin(67.*d.y+2.1*sin(x))+.75*sin(d.y*119.+x*4.);
       vec3 c=mix(low,high,smoothstep(-.1,.48,d.y));
       c+=.13*smoothstep(.66,1.75,streak)*smoothstep(.1,.39,d.y);
       float u=distance(d,normalize(vec3(.38,.25-dusk*.28,-1.)));
       c+=vec3(1.,.62,.27)*(.078/max(u,.005)+.6*exp(-11.*u))+vec3(2.)*(1.-smoothstep(.035,.038,u));
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`}))
  root.add(sky)
  const pos=[],ix=[],uv=[]
  for(let s=-120;s<DESIERTO+146;s+=.92)for(let j=-30;j<=30;j++){
    const x=j*.58+Math.sign(j)*95*(abs(j)/30)**5,n=pos.length/3
    pos.push(road(s)+x,floor(s,x),-s);uv.push(x,s)
    if(j> -30&&n>=61)ix.push(n-62,n-61,n-1,n-1,n-61,n)
  }
  const land=new T.BufferGeometry()
  land.setAttribute('position',new T.Float32BufferAttribute(pos,3));land.setAttribute('uv',new T.Float32BufferAttribute(uv,2));land.setIndex(ix)
  const terrain=new T.ShaderMaterial({uniforms,vertexShader:`
    varying vec2 st;varying vec3 p;
    void main(){st=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
     varying vec2 st; varying vec3 p;uniform sampler2D sand,occlusion; uniform vec3 mist; uniform float dusk;
     void main(){
       vec3 tex=texture2D(sand,p.xz*.152).rgb;
       float a=abs(st.x),h=texture2D(sand,p.xz*.05).r;
       h=tex.r*.47+tex.g*.37+h*.16;
       tex=vec3(1.,.625,.316)*(.24+.61*h);
       float edge=smoothstep(2.,3.3,a+h*1.5);
       float rut=smoothstep(.16,.49,abs(a-1.+.12*sin(st.y*.63)));
       float light=clamp(.82+.35*sin(p.z*.1+p.x*.24)+.19*cos(p.z*.47)*edge,.46,1.);
       float soft=max(smoothstep(234.,237.,st.y)*(1.-smoothstep(274.,276.,st.y)),smoothstep(357.,359.,st.y)*(1.-smoothstep(396.,399.,st.y)));
       vec3 dust=mix(vec3(.78,.42,.17),vec3(.46,.186,.082),edge);
       vec3 col=(dust*(.41+.2*rut)+tex*.71)*(.75+.59*h);
       float distortion=texture2D(sand,p.zx*.27).g;
       float ridges=sin(p.x*5.8+st.y*13.+2.6*sin(p.x+st.y*.38)+h*3.7+distortion*4.);
       col*=.94+.14*distortion+(.026+.042*edge)*ridges;
       col=mix(col,vec3(.94,.6,.24)*(.58+.12*ridges+.22*h),.65*soft);
       float cover=texture2D(occlusion,(st+vec2(48.,64.))/vec2(96.,768.)).r;
       col*=light*(1.-.71*dusk)*mix(vec3(.36,.4,.51),vec3(1.),cover);
       float d=distance(cameraPosition,p);
       gl_FragColor=vec4(mix(col,mist,1.-exp(-.000115*d*d)),1.);
       #include <colorspace_fragment>
     }`})
  root.add(new T.Mesh(land,terrain))
  const stone=new T.MeshStandardMaterial({map:cliff,roughness:1})
  stone.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n site=(instanceMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 site;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 n=normalize(cross(dFdx(site),dFdy(site)));
      vec2 uvRock=site.xz*.061+vec2(.013,.115)*site.y;
      vec3 a=texture2D(map,uvRock).rgb;
      vec3 b=mix(texture2D(map,site.xy*.53).rgb,texture2D(map,site.zy*.53).rgb,abs(n.x));
      float ledge=sin(4.*site.y+site.x*.25+site.z*.053+a.r*1.51)+sin(13.*site.y+.36*site.x+b.r*1.8);
      float crack=smoothstep(.76,.98,abs(sin(7.3*site.y+.21*site.z+b.g*2.7)));
      diffuseColor.rgb*=mix(vec3(.91,.55,.34),vec3(1.,.81,.59),a.r)*(.19+.84*a.r+.58*b.r+.088*ledge-.1*crack);
    `)
  }
  const rough=new T.DodecahedronGeometry(1,1),verts=rough.attributes.position
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i)
    const q=1+.103*sin(x*6+z*4.1)+.091*cos(y*7.7-z*3)+.05*sin(y*17+x*4.1)
    verts.setXYZ(i,x*q+y*.09,(y-.13*y**3)*q,z*q+.09*x)
  }
  rough.computeVertexNormals()
  const giant=new Batch(mesa(rnd),stone),rocks=new Batch(rough,stone)
  const pebbles=new Batch(new T.IcosahedronGeometry(1),stone)
  const green=new T.MeshLambertMaterial({color:0x728346})
  green.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 skin;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n skin=(instanceMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 skin;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float rib=sin(61.*skin.x+47.*skin.z+1.4*sin(skin.y*3.));
      float spot=sin(76.*skin.y+rib);
      diffuseColor.rgb*=.89+.13*rib+.06*spot+.11*sin(skin.x*7.+skin.y*4.);
      diffuseColor.rgb+=vec3(.15,.103,.032)*smoothstep(.9,1.,rib*spot);`)
  }
  const stalk=new T.CylinderGeometry(.85,1,1,30)
  const sp=stalk.attributes.position
  for(let i=0;i<sp.count;i++){
    const x=sp.getX(i),z=sp.getZ(i),r=.94+.062*Math.cos(15*Math.atan2(x,z))
    sp.setXYZ(i,x*r,sp.getY(i),z*r)
  }
  stalk.computeVertexNormals()
  const ribs=new Batch(stalk,green)
  const caps=new Batch(new T.SphereGeometry(1,10,6),green)
  const needles=new Batch(new T.ConeGeometry(1,1,4),new T.MeshLambertMaterial({color:0xbc9d55}))
  function cactus(x,y,z,h){
    const at=x-road(-z)
    occlude(at,-z,.75,.63,.86)
    for(let i=0;i<12;i++)occlude(at-i*h*.052,-z-i*h*.103,.24,.39,.51)
    const angle=x*3.74,thick=.122+.018*h,shade=sin(z*9)>0?0xbad3c2:0xffe5b0
    ribs.add(x,y+h*.49,z,thick,h,thick,0,x,0,shade)
    caps.add(x,y+h,z,thick*.88,.19,thick*.88,0,0,0,shade)
    for(const a of [-1,1]){
      const base=y+h*(.31+.19*rnd()),w=(.38+rnd()*.22)*a,rise=h*(.17+.21*rnd())
      if(sin(z*7+a)>.58)continue
      const dx=cos(angle+a*.19)*w,dz=sin(angle+a*.19)*w
      const arm=(u,v)=>V(x+dx*u,base+v,z+dz*u)
      ribs.between(arm(0,0),arm(.69,.06),.122,shade)
      ribs.between(arm(.57,.04),arm(.94,.18),.12,shade)
      ribs.between(arm(.92,.14),arm(1,.32+rise),.11,shade)
      caps.add(x+dx,base+.32+rise,z+dz,.102,.14,.102,0,0,0,shade)
    }
    if(sin(x*3)>.15){
      const trunk=V(x+.21,y+.46,z+.14)
      ribs.between(V(x+.18,y,z+.11),trunk,.106,shade)
      caps.add(trunk.x,trunk.y,trunk.z,.1,.12,.1,0,0,0,shade)
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<84;i++){
      const s=rnd()*(DESIERTO+190)-85,dist=24+rnd()*65,x=road(s)+dist*side
      const r=5+rnd()*13,h=11+rnd()*34
      for(let j=0;j<3;j++){
        const k=1-j*.19
        giant.add(x+j*1.88,-4+h*(1-k),-s+j*3,r*k,h*(.72+.25*rnd()),r*k,0,i*.17,0,j?0xd98455:0xffae74)
        if(!j)occlude(dist*side-r*.35,s-r*.63,r*1.95,r*2.2,.68)
      }
    }
    for(let i=0;i<991;i++){
      const s=rnd()*(DESIERTO+60)-28,d=side*(3.4+19*rnd()**2),x=road(s)+d,y=floor(s,d)
      if(abs(d)<6&&(s>DESIERTO-6||dryObstacles.some(o=>abs(o.s-s)<4)))continue
      const r=Math.min((abs(d)-2.38)*.65,.18+4.6*rnd()**4)
      if(i%13===0)cactus(x,y-.085,-s,1.63+2.24*rnd())
      else if(i%3===0)for(let j=0;j<10;j++){
        const a=2.4*j,h=.27+rnd()*.55
        needles.add(x+.18*cos(a),y+.11,-s+.18*sin(a),.084,h,.1,.62+rnd()*.66,PI/2-a,0)
      }else{
        rocks.add(x,y,-s,r,r*(.38+rnd()),r*(.78+.26*sin(s)),.2*cos(s),i,.21*sin(i),i%3?0xd69765:0xb98363)
        occlude(d-.39*r,s-.52*r,1.57*r,1.92*r,.76)
      }
    }
    for(let i=0;i<1950;i++){
      const s=rnd()*DESIERTO,d=side*(1.6+rnd()*3.6),r=.035+.14*rnd()**2
      pebbles.add(road(s)+d,floor(s,d),-s,r,r*.57,r*1.2,.4,i,.4,0xce845a)
      occlude(d-.31*r,s-.22*r,r*1.74,r*1.8,.7)
    }
  }
  for(const {s,side} of dryObstacles){
    for(let j=0;j<5;j++){
      const x=road(s)+side*(.74+j*.71),r=.87+j*.12,y=dune(s)
      rocks.add(x,y+.34,-s+.2*cos(j),r,r*1.26,r*.87,.35,j,.22,0x98533b)
      occlude(x-road(s)-.35*r,s-.46*r,1.6*r,1.81*r,.85)
    }
  }
  for(const b of [giant,rocks,caps,ribs,pebbles,needles])b.finish(root)
  const dust=new T.BufferGeometry(),points=[]
  for(let i=0;i<1030;i++)points.push(rnd()*78-39,rnd()**2*4,rnd()*48-24)
  dust.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const wind=new T.Points(dust,new T.PointsMaterial({map:glow,color:0xffd894,transparent:true,opacity:.37,depthWrite:false,size:.13}))
  root.add(wind)
  return (s,time,clock,cam)=>{
    uniforms.dusk.value=clamp(clock)
    sky.position.copy(cam.position)
    wind.position.set(road(s)-3.7*sin(time*.47),dune(s),-s-8)
  }
}
