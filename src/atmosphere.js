import * as T from 'three'
import {leather} from './props.js'

const {cos,sin,PI}=Math
export function plane(root,mat){
  const o=new T.Mesh(new T.PlaneGeometry(1,1),mat)
  root.add(o);return o
}
function spriteTexture(type){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [s,a] of [[0,1],[.06,.96],[.17,.52],[.4,.18],[.75,.043],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  if(type==='star'){
    for(let k=0;k<4;k++){
      ctx.translate(64,64);ctx.rotate(PI/2);ctx.translate(-64,-64)
      ctx.fillStyle='#ffffffa0';ctx.beginPath()
      ctx.moveTo(61,64);ctx.lineTo(64,3);ctx.lineTo(67,64);ctx.fill()
    }
  }
  return new T.CanvasTexture(canvas)
}
let glow,star
export function halo(parent,color,size=1,shine=false){
  const mat=new T.SpriteMaterial({map:shine?star??=spriteTexture('star'):glow??=spriteTexture(),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const s=new T.Sprite(mat)
  s.frustumCulled=false
  s.scale.set(size,size,1);parent.add(s)
  return s
}

// Softboxes, overhead strip lights and reflected floor in a compact HDR probe.
// PMREM is generated only once per renderer by Three's native environment cache.
function probe(id){
  const w=256,h=128,v=new Uint16Array(w*h*4)
  const sky=id==='vu',industrial=id==='ve',quay=id==='quay'
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h
    const strip=Math.pow(Math.max(0,cos(12*PI*x)),18)*Math.exp(-(((y-.66)*20)**2))
    const roof=Math.pow(Math.max(0,sin(PI*(y-.35))),8)
    const rim=Math.pow(Math.max(0,cos(2*PI*(x-.8))),48)*Math.exp(-(((y-.54)*6)**2))
    const ground=Math.max(0,.5-y)
    const open=quay?Math.exp(-(((x-.32)*11)**2+((y-.53)*12)**2)):0
    const rgb=quay?[.09+strip*3+open*10+ground,.13+strip*4+open*4.15+ground*.61,.23+strip*6+open*1.26]:
      sky?[.34+roof+rim*5,.42+roof*1.4+rim*4,.44+roof*2+rim*2]:
      [.07+strip*6+rim*(industrial?1:6)+roof*.44,.13+strip*8+rim*2+roof*.6,.22+strip*11+rim*(industrial?5:1)+roof*.95]
    rgb.push(1)
    for(let k=0;k<4;k++)v[4*(j*w+i)+k]=T.DataUtils.toHalfFloat(rgb[k]+(k<3?ground*.15:0))
  }
  const env=new T.DataTexture(v,w,h,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  return env
}

function dust(w,id){
  const pos=[],random=[],n=id==='vu'?155:330
  for(let i=1;i<=n;i++){
    pos.push((i*.61803399)%1,(i*.36087)%1,(i*.21511)%1)
    random.push((i*.76992)%1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('seed',new T.Float32BufferAttribute(random,1))
  const u={time:{value:0},tint:{value:new T.Color()},speed:{value:1},aspect:{value:1},size:{value:1}}
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:u,
    vertexShader:`
    attribute float seed;
    uniform float time,speed,aspect,size;
    varying float intensity;
    void main(){
      vec3 a=position;
      float t=time*(.33+seed*.42);
      a.x=fract(a.x+.026*sin(seed*77.+t*1.84)+.023*t);
      a.y=fract(a.y+t*.064*speed+.018*cos(seed*41.+t));
      intensity=(.21+.68*pow(.5+.5*sin(t*4.+seed*36.),3.))*sin(a.y*3.14159);
      gl_Position=vec4(a.xy*2.-1.,.95-.12*a.z,1.);
      gl_PointSize=size*(2.4+9.*pow(seed,6.));
    }`,
    fragmentShader:`
    varying float intensity;
    uniform vec3 tint;
    void main(){
      vec2 k=gl_PointCoord*2.-1.;
      gl_FragColor=vec4(tint,intensity*pow(max(0.,1.-dot(k,k)),3.));
    }`
  })
  const obj=new T.Points(g,mat)
  obj.frustumCulled=false
  w.scene.add(obj)
  return (time,visible)=>{
    obj.visible=visible
    u.time.value=time
    u.tint.value.set(id==='ve'?0x87dfff:id==='vu'?w.biome===6?0xcbff48:0xffef9a:0xffc98a)
    u.speed.value=id==='vu'&&w.biome===5?-1.8:1
    u.size.value=Math.min(2,(w.gl||w.renderer).domElement.height/720)
  }
}
function beams(w,id){
  const wild=id==='vu',pu=id==='pu'
  const uniforms={t:{value:0},hue:{value:new T.Color()},strength:{value:.16},origin:{value:new T.Vector2()},second:{value:pu?1:0}}
  const layer=plane(w.scene,new T.ShaderMaterial({
    // A screen-space shaft cannot intersect the boxer's shoulder at a
    // constant clip-space depth when the ringside lens moves in.
    uniforms,transparent:true,depthWrite:false,depthTest:!pu,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy*2.,.97,1.);}`,
    fragmentShader:`varying vec2 v;
    uniform float t,strength,second;
    uniform vec2 origin;
    uniform vec3 hue;
    float shaft(vec2 q){
      vec2 d=origin-q;
      float a=atan(d.x,d.y)+.09*sin(t);
      float s=pow(max(0.,cos((a-.54)*3.3)),3.);
      float bands=.53+.31*sin(a*22.+t)+.085*sin(a*71.-t)+.07*sin(a*175.);
      return (bands*s+.18)*(1.-smoothstep(.045,1.08,length(d)));
    }
    void main(){
      float fog=shaft(v)+second*shaft(vec2(1.-v.x,v.y));
      gl_FragColor=vec4(hue,strength*fog);
    }`
  }))
  layer.frustumCulled=false
  return (time,visible,cut,chapter)=>{
    const night=wild&&w.biome===6
    layer.visible=visible
    uniforms.origin.value.set(pu?.883:night?.73:wild?.985:.856,pu?1.06:night?.76:1.017)
    uniforms.t.value=time*.43
    uniforms.hue.value.set(pu?chapter>=6&&chapter<12?0xff5cb6:0x89beff:wild?night?0x7892ff:0xffe995:chapter===2?0xff9244:0x58dfff)
    uniforms.strength.value=(cut?.41:.28)*(pu?(cut||w.inGym?1:.36):wild?.85:.73)
  }
}

export class Air {
  constructor(w,id){
    this.id=id
    this.dust=dust(w,id)
    this.shafts=beams(w,id)
    this.environment=probe(id)
    this.seen=new WeakSet()
  }
  update(w,time,cut,chapter,enabled,reduced,quality){
    this.dust(time,enabled&&!reduced&&!(this.id==='pu'&&w.foe.pelvis.visible===false))
    this.shafts(time,enabled&&!w.inGym,cut,chapter)
    const scene=w.scene,id=this.id
    const port=id==='pu'&&w.inGym&&w.harbor
    scene.environment=enabled?(port?(this.portLight??=probe('quay')):this.environment):null
    scene.environmentIntensity=id==='pu'?(port?.4:w.inGym?.28:w.foe.pelvis.visible?.52:.21):id==='ve'?.58:.37
    if(!enabled)scene.environmentIntensity=0
    const objects=id==='pu'?[w.hero.root,w.foe.root]:id==='vu'?[w.dog.root,...w.birds.map(b=>b.root)]:w.units.map(a=>a.root)
    const r=w.renderer||w.gl
    if(id==='pu'){
      r.toneMapping=T.ACESFilmicToneMapping
      r.toneMappingExposure=w.inGym?1.04:1.13
    }
    const shadows=enabled&&(id==='pu'||quality===2)
    r.shadowMap.enabled=shadows
    if(shadows){
      const key=(id==='ve'?w.world.root:scene).children.find(light=>light.isDirectionalLight)
      if(key&&!key.castShadow){
        key.castShadow=true
        const s=key.shadow
        s.mapSize.set(1024,1024)
        const reach=id==='pu'?2.9:11
        Object.assign(s.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.15,far:38})
        s.camera.updateProjectionMatrix()
        s.normalBias=id==='pu'?.009:.026
        s.bias=-.00048;s.radius=2.2
        r.shadowMap.type=id==='pu'?T.PCFSoftShadowMap:T.PCFShadowMap
      }
    }
    for(const root of objects){
      if(this.seen.has(root))continue
      this.seen.add(root)
      root.traverse(m=>{
        if(!m.isMesh)return
        m.castShadow=m.receiveShadow=true
        const mat=m.material
        if(!mat.isMeshStandardMaterial)return
        if(id==='pu'){
          if(mat===w.foe.mat||mat===w.hero.mat)mat.roughness=.48
          const geo=m.geometry
          if(!geo.attributes.uv){
            const pos=geo.attributes.position,a=[]
            for(let i=0;i<pos.count;i++)a.push(6*(pos.getX(i)+.24*pos.getZ(i)),6*(pos.getY(i)-.14*pos.getZ(i)))
            geo.setAttribute('uv',new T.Float32BufferAttribute(a,2))
          }
          mat.bumpMap=leather();mat.bumpScale=.00086
        }else if(id==='ve'){
          mat.metalness=Math.max(.21,mat.metalness);mat.roughness=Math.min(mat.roughness,.39)
        }
      })
    }
  }
}
