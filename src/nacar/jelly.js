import * as T from 'three'
import {Sculpt,random,TAU} from './geometry.js'
import {medium} from './water.js'

const {sin,cos,PI}=Math
const lobes=16

// Thin radial canals branch inside the bell. Mipmaps keep them soft at a distance.
function canals(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d'),rand=random(137)
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,1024,512)
  ctx.lineCap='round'
  function sprout(x,y,length,dx,depth){
    const X=x+dx,Y=y+length
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.bezierCurveTo(x+8*rand()-4,y+length*.21,X+9*rand()-4,Y-length*.24,X,Y)
    ctx.lineWidth=[1.65,2.55,3.85][depth]
    ctx.strokeStyle=['#978985','#dcc4b2','#fff'][depth]
    ctx.stroke()
    if(!depth)return
    for(const s of [-1,1]){
      const f=.62+rand()*.15
      sprout(x+dx*f,y+length*f,length*.38,dx*.28+s*(9+rand()*10),depth-1)
    }
  }
  for(let i=0;i<lobes;i++){
    const x=(i+.5)*1024/lobes
    sprout(x,38,448,rand()*9-4,2)
    for(let j=0;j<32;j++){
      ctx.beginPath()
      ctx.arc(x+rand()*58-29,108+rand()*392,.7+2.25*rand()**3,0,TAU)
      ctx.fillStyle='#dadada'
      ctx.fill()
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.flipY=false
  tex.wrapS=T.RepeatWrapping
  return tex
}

function anatomy(){
  // The three vertex channels encode part, angular coordinate and distance from root.
  const g=new Sculpt(),rand=random(289)
  g.patch(128,32,(s,t)=>{
    const a=-TAU*s-PI/2,k=1.92*t,flute=cos(lobes*TAU*s)
    const r=sin(k)*(.783-.016*flute*t-.032*t**6)
    const y=.24+.625*cos(k)+t**5*(.036*flute+.022*sin(a*4))
    return [r*cos(a),y,r*sin(a),[0,s,t]]
  },false)
  const bellCount=g.idx.length
  // Marginal threads and the broader oral arms are distinct, tapered structures.
  for(let i=0;i<lobes;i++){
    const a=TAU*(i+.5)/lobes,len=.72+.75*rand(),phase=TAU*rand()
    const path=Array.from({length:33},(_,j)=>{
      const t=j/32,b=a+.19*t*sin(phase+8*t)
      const r=.72-.17*t+.062*sin(phase+9*t)*t
      return [r*cos(b)+t*t*.08,.112-t*len,r*sin(b),.017*(1-.81*t)]
    })
    g.tube(path,t=>[1,i/lobes,t],6)
  }
  for(let i=0;i<4;i++){
    const a=i*PI/2+.34,length=1.41+rand()*.36
    g.patch(10,72,(s,t)=>{
      const w=2*s-1,b=a+3.9*t+.54*sin(t*7+a)
      const r=.17+.062*sin(t*9+a)+.03*sin(34*t+w+a)
      const fold=sin(52*t+3*w+2*a)+.43*sin(86*t+2*w+a)
      const width=w*(.116+.037*fold)*(1-t**1.85)
      const x=r*cos(b)+width*cos(b+1.14)
      const z=r*sin(b)+width*sin(b+1.14)
      return [x,.32-length*t+.022*w*w*fold,z,[2,s,t]]
    },false)
    // A folded horseshoe visible through the transparent outer membrane.
    const loop=Array.from({length:61},(_,j)=>{
      const u=j/60,b=(u-.5)*5.78,r=.205+.141*cos(b),d=.118*sin(b)+.017*cos(3*b+a)
      const wave=.014*sin(13*b+2*a)
      const y=.397+.11*cos(b)+.042*sin(2*b+a)+wave
      return [r*cos(a)-d*sin(a),y,r*sin(a)+d*cos(a),.013+(.034+wave*.55)*sin(PI*u)]
    })
    g.tube(loop,(t,s)=>[3,s,t],10)
  }
  const geo=g.build()
  geo.setAttribute('tissue',geo.getAttribute('color'))
  geo.deleteAttribute('color')
  // Render the rear wall, internal structures, then the front membrane in that order.
  geo.addGroup(0,bellCount,0)
  geo.addGroup(bellCount,g.idx.length-bellCount,1)
  geo.addGroup(0,bellCount,2)
  return geo
}

const vertex=`
attribute vec3 tissue;
uniform float time,phase;
varying vec3 P,N,organ;
varying float beat;
void main(){
  organ=tissue;
  beat=time*(2.78+.218*sin(phase*3.81))+phase;
  vec3 p=position;
  float lag=max(0.,.19-p.y);
  float pulse=sin(beat-1.06*(1.-p.y)-lag*2.);
  float radius=1.+.108*pulse*(1.-smoothstep(.1,.89,p.y));
  p.xz*=radius;
  p.y=.14+(p.y-.14)*(1.-.095*sin(beat));
  p.x+=lag*(.126*sin(beat*.71-lag*3.4+position.z*2.)+.054*lag);
  p.z+=lag*.085*cos(beat*.83-lag*4.+position.x*2.);
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=mat3(modelMatrix)*vec3(normal.x/radius,normal.y*(1.+.095*sin(beat)),normal.z/radius);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragment=medium+`
uniform float phase;
varying vec3 P,N,organ;
varying float beat;
uniform sampler2D veinMap;
uniform vec3 toSun;
void main(){
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  float t=organ.z;
  float edge=pow(max(0.,1.-abs(dot(n,v))),2.25);
  float sun=max(0.,dot(n,toSun));
  float pulse=.5+.5*cos(beat-4.4*t);
  vec3 col;
  float alpha;
  if(organ.x<.5){
    float ridge=.5+.5*cos(organ.y*6.283185*${lobes}.);
    float veins=pow(texture2D(veinMap,organ.yz).r,.64)*smoothstep(.03,.22,t);
    float lace=smoothstep(.89,.99,t)*(.65+.35*ridge);
    float fleck=texture2D(wave,organ.yz*vec2(6.,1.4)).g;
    float flash=pow(max(0.,dot(n,normalize(toSun+v))),54.);
    float shine=veins*(.71+.85*pulse)+lace+.13*ridge;
    col=mix(vec3(.41,.017,.162),vec3(1.03,.105,.32),.55*sun+.3*fleck+.15*pulse);
    col+=shine*vec3(1.12,.24,.29)+edge*vec3(1.06,.39,.55);
    col+=flash*vec3(.72,.75,.85);
    alpha=clamp(.215+.16*sun+.44*edge+.48*shine+.32*flash,.16,.88);
    #ifdef FLIP_SIDED
      alpha*=.65;
      col*=.74;
    #endif
  }else if(organ.x<1.5){
    col=mix(vec3(1.38,.16,.32),vec3(.68,.063,.32),t)+.19*edge;
    alpha=.81-.27*t;
  }else if(organ.x<2.5){
    float fold=abs(dot(n,v));
    float border=smoothstep(.58,.99,abs(organ.y*2.-1.));
    col=mix(vec3(.39,.014,.123),vec3(1.16,.176,.275),fold);
    col+=border*vec3(.61,.28,.27);
    alpha=(.61+.21*border)*(1.-.49*t*t);
  }else{
    float ridges=.5+.5*sin(97.*t+2.*sin(organ.y*6.283));
    col=mix(vec3(.39,.006,.08),vec3(1.38,.28,.195),.27*pulse+.35*sun+.17*edge+.21*ridges);
    alpha=.5+.16*ridges;
  }
  col*=vec3(1.+.093*sin(phase*3.2),1.+.14*cos(phase*4.16),1.+.19*sin(phase*7.74));
  gl_FragColor=vec4(absorb(col,P),alpha);
}`

export function jellyfish(make){
  const geo=anatomy(),veins=canals()
  return ()=>{
    const phase={value:0}
    const materials=[T.BackSide,T.DoubleSide,T.FrontSide].map(side=>{
      const mat=make('JELLY',{side,transparent:true,depthWrite:false,forceSinglePass:true,
        vertexColors:false,vertexShader:vertex,fragmentShader:fragment})
      mat.uniforms.phase=phase
      mat.uniforms.veinMap={value:veins}
      return mat
    })
    const mesh=new T.Mesh(geo,materials)
    mesh.userData.phase=phase
    return mesh
  }
}
