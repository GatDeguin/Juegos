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
  const g=new T.CylinderGeometry(.68,1,1,23,23)
  // Las tapas duplican vértices. Un mismo punto debe recibir el mismo desplazamiento.
  const pos=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)+.5,z=pos.getZ(i)
    const a=Math.atan2(z,x),rib=cos(4*a)+.59*sin(9*a+1.7*y)
    const r=1+.14*rib+.038*sin(29*y+rib)+.026*cos(11*a+13*y)+.082*Math.max(0,.43-y)+.015*sin(x*51+z*66+y*32)
    pos.setXYZ(i,x*r,y*(.947+.043*sin(3*a)+.032*cos(7*a)+.009*sin(x*51+z*66+y*32)),z*r)
    uv.setXY(i,uv.getX(i)*4,uv.getY(i)*2.5)
  }
  for(let i=0;i<2*(14*16+2*(13+14));i++)rnd() // conservar la distribución de la ruta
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
       vec3 n=normalize(cross(dFdx(p),dFdy(p)));
       vec3 sun=normalize(vec3(.38,.25-dusk*.28,-1.));
       float light=.57+.74*max(dot(n,sun),0.)+.09*n.y;
       float soft=max(smoothstep(234.,237.,st.y)*(1.-smoothstep(274.,276.,st.y)),smoothstep(357.,359.,st.y)*(1.-smoothstep(396.,399.,st.y)));
       vec3 dust=mix(vec3(.78,.42,.17),vec3(.46,.186,.082),edge);
       vec3 col=(dust*(.41+.2*rut)+tex*.71)*(.75+.59*h);
       float distortion=texture2D(sand,p.zx*.27).g;
       // Arena barrida y parches de grano expuesto. Desvanecer crestas subpíxel.
       float wash=texture2D(sand,p.xz*.081+distortion*.043).r;
       float grit=texture2D(sand,p.xz*1.08+.08*wash).r;
       float phase=p.x*7.3+st.y*14.+4.*sin(.83*p.x+st.y*.48)+wash*18.+h*7.+distortion*9.;
       float ridges=(sin(phase)+.23*sin(phase*2.))*(1.-smoothstep(.7,3.8,fwidth(phase)));
       float exposed=smoothstep(.15,.5,wash+.45*h);
       col*=.90+.33*distortion+(.026+.092*edge)*ridges*exposed;
       col=mix(col,vec3(.94,.6,.24)*(.53+.081*ridges*exposed+.41*h),.65*soft);
       col*=clamp(.76+.43*wash+.57*grit+.32*(h-distortion),.59,1.41);
       float cover=texture2D(occlusion,(st+vec2(48.,64.))/vec2(96.,768.)).r;
       col*=light*(1.-.71*dusk)*mix(vec3(.21,.26,.37),vec3(1.),cover);
       float d=distance(cameraPosition,p);
       gl_FragColor=vec4(mix(col,mist,1.-exp(-.000115*d*d)),1.);
       #include <colorspace_fragment>
     }`})
  root.add(new T.Mesh(land,terrain))
  const stone=new T.MeshStandardMaterial({map:cliff,roughness:1})
  stone.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n site=(instanceMatrix*vec4(transformed,1.)).xyz;')
    s.uniforms.dusk=uniforms.dusk
    s.fragmentShader='uniform float dusk; varying vec3 site;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 n=normalize(cross(dFdx(site),dFdy(site)));
      vec2 uvRock=site.xz*.061+vec2(.013,.115)*site.y;
      vec3 a=texture2D(map,uvRock).rgb;
      vec3 b=mix(texture2D(map,site.xy*.53).rgb,texture2D(map,site.zy*.53).rgb,abs(n.x));
      vec2 side=vec2(site.x*.73+site.z*.62,site.y);
      vec3 grit=texture2D(map,side*1.86+.056*b.rg).rgb;
      // Fracturas entre vetas de mineral, sin cuadrícula sobre los farallones.
      vec2 rock=vec2(side.x*.094+.025*side.y,site.y*.138+.011*side.x);
      vec2 shift=texture2D(map,rock*.31).rg;
      vec2 fault=texture2D(map,rock+.18*shift+.04*b.rg).rg;
      float sliver=fault.r+.59*fault.g+.16*b.g+.053*grit.r;
      float aa=fwidth(sliver);
      float crack=(1.-smoothstep(.004,.024+aa,abs(sliver-.43)))*.41
        *smoothstep(.14,.53,a.r+.36*b.r)*(1.-smoothstep(.075,.31,aa));
      float light=.32+.66*max(0.,dot(n,normalize(vec3(.38,.25-dusk*.28,-1.))))+.16*n.y;
      diffuseColor.rgb*=mix(vec3(.91,.62,.43),vec3(1.,.83,.63),a.r)*(.17+.71*a.r+.68*b.r+.54*grit.g);
      diffuseColor.rgb*=(1.-crack)*(.76+light*.69);
    `)
  }
  const rough=new T.DodecahedronGeometry(1,2),verts=rough.attributes.position
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i)
    const q=1+.103*sin(x*6+z*4.1)+.091*cos(y*7.7-z*3)+.05*sin(y*17+x*4.1)
    verts.setXYZ(i,x*q+y*.09,(y-.13*y**3)*q,z*q+.09*x)
  }
  rough.computeVertexNormals()
  // Compartir parte de la normal entre caras contiguas conserva aristas
  // rotas sin que cada triángulo parezca una piedra distinta.
  const groups=new Map(),norm=rough.attributes.normal
  for(let i=0;i<verts.count;i++){
    const key=[verts.getX(i),verts.getY(i),verts.getZ(i)].map(x=>Math.round(x*10000)).join()
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
  }
  for(const list of groups.values()){
    const n=V()
    for(const i of list)n.add(V().fromBufferAttribute(norm,i))
    n.normalize()
    for(const i of list){
      const local=V().fromBufferAttribute(norm,i).lerp(n,.59).normalize()
      norm.setXYZ(i,local.x,local.y,local.z)
    }
  }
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
  const spike=new T.PlaneGeometry(1,1,2,6),spikes=spike.attributes.position
  for(let i=0;i<spikes.count;i++){
    const t=spikes.getY(i)+.5,b=spikes.getX(i)
    spikes.setXYZ(i,b*(.064+1.33*(1.-t)**.73),t-.47,1.72*t*t-.16*abs(b))
  }
  spike.computeVertexNormals()
  const needles=new Batch(spike,new T.MeshLambertMaterial({color:0xa88a4d,side:T.DoubleSide}))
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
        if(!j)occlude(d,s,.68,.58,.8)
        needles.add(x+.18*cos(a),y+.11,-s+.18*sin(a),.084,h,.1,.59+rnd()*.53,PI/2-a,.12*sin(j),j%3?0xffefbb:0xaf9764)
      }else{
        rocks.add(x,y,-s,r,r*(.38+rnd()),r*(.78+.26*sin(s)),.2*cos(s),i,.21*sin(i),i%3?0xd69765:0xb98363)
        occlude(d,s,1.4*r,1.33*r,.97)
        occlude(d-.44*r,s-1.1*r,1.25*r,1.94*r,.82)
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
