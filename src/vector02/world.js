import {floorRays,bindShadow} from './ray-shadow.js'
import {rayGrid} from './ray-grid.js'
import {gangway} from './gangway.js'
import {boulevard} from './boulevard.js'
import {wharf} from './estuary.js'
import {irradiance} from './irradiance.js'
import {traces} from './traces.js'
import {emergency} from './plates.js'
import {lettering,concourse,serviceBoard} from './terminal.js'
import {architecture} from './architecture.js'
import {clerestory,trainShed,upperDeck,viaduct,cityCourt} from './upper-levels.js'
import {opening,portal,destinationName} from './portal.js'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

// Línea 07. Una unidad es un metro. Las paredes y la maquinaria nunca
// invaden el corredor de juego de 9,20 m, aun en los dos ramales del asalto.
const pi=Math.PI,tau=pi*2
const V=(...v)=>new T.Vector3(...v)
const color=n=>new T.Color(n)
const metal=0x667881,lightSteel=0xc5c9c8,carbon=0x182532,seal=0x0b121a
const orange=0xcb5b2c,yellow=0xf8b640,cream=0xc7c2ab,cold=0x8bdfff
const ice=0xe1f5ff,honey=0xffbb67,alarm=0xff4028,teal=0x69ffce

function noiseMap(){
  // RG normal portátil, B aspereza, A altura multiescala. Es periódico
  // para que los reflejos no salten en los límites entre baldosas.
  const n=256,d=new Uint8Array(n*n*4),h=new Float32Array(n*n)
  const hash=(x,y,r)=>{
    const i=(x&(r-1))+Math.imul(y&(r-1),1459)+r*3323
    const z=Math.imul(i^(i>>>7),0x25def155)
    return (Math.imul(z^(z>>>11),0x7feb352d)>>>0)/4294967296
  }
  const curve=x=>x*x*(3-2*x)
  const id=(x,y)=>(x&255)+256*(y&255)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let g=0,w=.44
    for(let r=4;r<=256;r*=2,w*=.595){
      let a=x*r/n,b=y*r/n,i=a|0,j=b|0,u=curve(a-i),v=curve(b-j)
      g+=w*((hash(i,j,r)*(1-u)+hash(i+1,j,r)*u)*(1-v)+(hash(i,j+1,r)*(1-u)+hash(i+1,j+1,r)*u)*v)
    }
    h[id(x,y)]=g
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let k=id(x,y),u=k*4
    d[u]=T.MathUtils.clamp(128+(h[id(x-1,y)]-h[id(x+1,y)])*1010,0,255)
    d[u+1]=T.MathUtils.clamp(128+(h[id(x,y-1)]-h[id(x,y+1)])*1010,0,255)
    d[u+2]=255*hash(x,y,256);d[u+3]=Math.min(255,255*h[k])
  }
  const map=new T.DataTexture(d,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// Mantener una bahía de refrigeración, otra de cálculo y una de
// diagnóstico. La alimentación se apaga junto con el núcleo de Ícaro.
function rack(env,side,index,x,z,tint){
  const {mission:m,sector:s,k,quality:q}=env
  const {box,pipe,lamp}=k
  const u=x-side*.678,lot=(3*index+s+side+7)%5
  const service=index===(side<0?3:2)&&m===9&&(index+s)%2
  const cooling=lot===2||lot===4
  for(const a of [-1,1]){
    box(u,2.01,z+a*1.148,.139,3.866,.082,metal)
    box(u-side*.078,2.011,z+a*1.147,.028,3.727,.037,seal)
    box(u,2.32+a*1.461,z,.152,.045,2.306,carbon)
  }
  for(let row=0;row<18;row++){
    const y=.193+row*.21
    if(service&&row>=9&&row<=14)continue
    if(cooling&&row>=4&&row<9)continue
    const odd=(row+lot)%5
    box(u,y,z,.089,.164,2.267,odd?0x36495b:0x1e2a34)
    const v=u-side*.056
    lamp(v,y,z+.87,.028,.036,.064,odd?tint:alarm,odd?.93:1.3)
    if((row+index)%3)lamp(v,y,z+.742,.028,.036,.108,odd?tint:honey,.91)
    if(odd===1)lamp(v,y,z-.74,.034,.031,.33,honey,.73)
    if(q&&index>1){
      for(const a of [-1,1])box(v,y,z+.526*a,.03,.113,.044,metal)
      if(odd<3)box(v,y,z,.029,.051,.836,seal)
    }
  }
  if(cooling){
    box(u,1.45,z,.126,1.051,2.244,carbon)
    for(let j=0;j<11;j++)box(u-side*.086,1.036+.083*j,z,.135,.044,2.04,metal,[0,0,.38*side])
    for(const a of [-1,1]){
      box(u-side*.13,1.463,z+a*.907,.082,1.08,.066,carbon)
      lamp(u-side*.177,1.469,z+a*.907,.032,.792,.025,tint,.66)
    }
  }
  if(service){
    box(u,2.608,z,.121,1.252,2.217,carbon)
    serviceBoard(env,u-side*.06,2.609,z,-side*pi/2,.762,
      {kind:'network',title:['ENLACE','ARCHIVO','NÚCLEO'][s],code:side<0?'A3':'B2',color:s===2?'#fa9571':'#b6a6e5',seed:s})
  }
  // Mangueras individuales con caída por gravedad entre bandejas.
  if(q&&index>0&&index<5){
    const feed=side*.063
    for(let h=0;h<(cooling?3:2);h++){
      let from
      for(let i=0;i<=7;i++){
        const t=i/7,slack=Math.sin(t*pi),v=1.024-h*.058
        const point=[u-feed-side*.087*slack,3.862+.29*t-(.49+.129*h)*slack,z-v-.408*t]
        if(from)pipe(from,point,.023,h===0?0xa26035:h===1?0x294456:seal)
        from=point
      }
      box(u-feed,3.848,z-1.024+h*.058,.072,.135,.057,metal)
      box(u-feed,4.143,z-1.432+h*.058,.09,.112,.072,carbon)
    }
    box(u,4.195,z-1.317,.181,.113,.557,metal)
  }
}
let detail

function cladding(noise,ground=false,paved=ground){
  const mat=new T.MeshStandardMaterial({roughness:.53,metalness:.31})
  mat.customProgramCacheKey=()=>ground?'line07-pavement':paved?'line07-pavement-matte':'line07-zinc'
  mat.onBeforeCompile=s=>{
    const mirror=mat.userData.mirror
    s.uniforms.flakes={value:noise}
    if(paved){
      s.uniforms.wet=mat.userData.wet
      s.uniforms.deck=mat.userData.deck
    }
    if(ground){
      s.uniforms.pool=mirror.tDiffuse
      s.uniforms.projected=mirror.textureMatrix
      s.uniforms.seconds=mat.userData.clock
    }
    s.vertexShader='varying vec3 ws; varying vec3 localN; varying vec3 partUv;\n'+
      (ground?'varying vec4 mirrorUV; uniform mat4 projected;\n':'')+
      s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 pointW=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pointW=instanceMatrix*pointW;
        #endif
        ws=(modelMatrix*pointW).xyz;
        localN=inverseTransformDirection(transformedNormal,viewMatrix);
        partUv=position;
      `+(ground?'mirrorUV=projected*vec4(transformed,1.);':''))
    s.fragmentShader='varying vec3 ws; varying vec3 localN; varying vec3 partUv; uniform sampler2D flakes;\n'+
      (paved?'#define PAVED_LINE07\nuniform float wet; uniform float deck;\n':'')+
      (ground?'varying vec4 mirrorUV; uniform sampler2D pool; uniform float seconds;\n':'')+
      s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 faceN=abs(localN);
        vec2 faceUv=faceN.y>.67?ws.xz:(faceN.x>.67?ws.zy:ws.xy);
        #ifdef PAVED_LINE07
          // Desfasar la textura respecto de las juntas y de las vistas
          // largas que siguen el eje del andén.
          mat2 lay=mat2(.917,.399,-.399,.917);
          vec4 patina=texture2D(flakes,lay*faceUv*.231+vec2(.71,.47)*wet);
          patina.rg=clamp((patina.rg-.5)*lay+.5,0.,1.);
        #else
          vec4 patina=texture2D(flakes,faceUv*.235);
        #endif
        vec4 dust=texture2D(flakes,faceUv*1.408);
        vec4 stain=texture2D(flakes,vec2(faceUv.x*.53,faceUv.y*.042));
        float wear=smoothstep(.57,.84,patina.a+stain.a*.28);
        float edge=0.;
      `+(paved?`
        // Losas en metros. Los labios se desgastan antes que el centro.
        // Una junta de goma recorre el coche. El adoquín alterna
        // hiladas y el suelo técnico desacopla cada baldosa de registro.
        vec2 sizeSlab=vec2(1.22,1.92);
        vec2 course=faceUv;
        float grip=0.,profile=0.,finishBias=0.,racking=0.;
        if(deck==1.)sizeSlab=vec2(2.88,1.125);
        if(deck==2.){
          sizeSlab=vec2(2.42,4.68);
          course.x+=1.21;
          float mask=1.-smoothstep(1.17,1.25,abs(faceUv.x));
          float fade=1.-smoothstep(.008,.036,fwidth(faceUv.x));
          grip=mask*fade*cos(112.*faceUv.x);
          float brass=1.-smoothstep(.014,.027,abs(abs(faceUv.x)-1.21));
          diffuseColor.rgb*=mix(vec3(.65,.69,.73),vec3(.54,.67,.66),mask)*(1.+.13*grip);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.53,.21),brass*.85);
          finishBias=.22-.32*brass;
        }else if(deck==4.){
          sizeSlab=vec2(.526,.28);
          course.x+=.263*mod(floor(course.y/.28),2.);
          diffuseColor.rgb*=vec3(1.13,.922,.815);
        }else if(deck==5.){
          sizeSlab=vec2(.82);
          course=mat2(.7071,.7071,-.7071,.7071)*course;
          finishBias=-.18;
        }else if(deck==7.){
          sizeSlab=vec2(5.44,5.758);
          course.x+=2.72;
          float border=1.-smoothstep(.016,.033,abs(abs(faceUv.x)-2.72));
          float margin=smoothstep(2.71,2.76,abs(faceUv.x));
          diffuseColor.rgb*=mix(vec3(1.43,1.55,1.46),vec3(.52,.83,.76),margin);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.99,.86),border);
          finishBias=-.23;
        }else if(deck==8.||deck==9.||deck==3.||deck==6.){
          sizeSlab=deck==8.?vec2(.672):deck==9.?vec2(1.44,.72):vec2(1.62,.955);
          course.x+=sizeSlab.x*.5;
          profile=1.;
          if(deck==3.||deck==6.){
            vec2 ss=vec2(faceUv.x+faceUv.y,faceUv.x-faceUv.y);
            vec2 fade=1.-smoothstep(vec2(.008),vec2(.063),fwidth(ss));
            grip=dot(fade,cos(ss*85.))*.5;
            diffuseColor.rgb*=vec3(.76,.78,.81)*(1.+.27*grip);
          }else{
            racking=1.-smoothstep(.045,.069,abs(abs(faceUv.x)-2.142));
            diffuseColor.rgb*=mix(vec3(.61,.66,.75),vec3(1.1),racking);
          }
          finishBias=-.087;
        }
        vec2 cell=course/sizeSlab;
        vec2 offsetSlab=(fract(cell)-.5)*sizeSlab;
        vec2 gaps=.5*sizeSlab-abs(offsetSlab);
        float slab=fract(dot(floor(cell),vec2(.4321,.7325)))-.5;
        float seam=min(gaps.x,gaps.y);
        float footprint=max(.001,min(fwidth(seam),max(fwidth(faceUv.x),fwidth(faceUv.y))));
        float chip=smoothstep(.63,.79,dust.a+.11*(dust.b-.5));
        float gap=deck==4.?.006+.004*chip:.0045+.011*chip;
        float fixing=0.;
        if(profile>.5){
          float d=length(gaps-.043);
          fixing=(1.-smoothstep(.011,.017+footprint,d))*min(1.,.018/footprint);
        }
        float joint=(1.-smoothstep(gap-.52*footprint,gap+.52*footprint,seam))*min(1.,.012/footprint);
        float bevel=1.-smoothstep(gap,gap+.013+.018*chip+footprint,seam);
        float stripe=abs(abs(ws.x)-3.97);
        float paint=(1.-smoothstep(.046,.058,stripe))*smoothstep(.24,.62,dust.b+patina.a*.44);
        if(deck>=2.&&deck!=6.)paint=0.;
        // Pavimento podotáctil de borde. Filtrar los botones antes de
        // que su tamaño caiga por debajo de la huella de un píxel.
        vec2 studN=vec2(0.);
        if(deck==0.){
          float strip=abs(ws.x+4.137);
          vec2 localStud=mod(ws.xz+vec2(4.137,.033),.066)-.033;
          float f=max(fwidth(ws.z),fwidth(ws.x));
          float dots=1.-smoothstep(.011,.020+min(.014,f),length(localStud));
          float stud=(1.-smoothstep(.004,.047,f))*dots;
          float pad=(1.-smoothstep(.139,.153,strip))*smoothstep(-19.,-17.7,ws.z);
          float tile=1.-smoothstep(.002,.005+min(.019,f),abs(mod(ws.z+.33,.66)-.33));
          float intact=smoothstep(.11,.49,dust.b+.23*stain.a);
          paint=max(paint,pad*intact*(1.-tile*.61));
          diffuseColor.rgb+=vec3(.26,.113,.021)*paint*(.69+.64*stud);
          studN=localStud*stud*pad*26.;
        }
        float tires=deck==2.||deck>=7.?0.:1.-smoothstep(.11,.24,abs(abs(ws.x)-1.19+.07*sin(ws.z*.43)));
        // Una sola cota de agua. Los surcos, juntas y rodadas se llenan
        // primero. La transición porosa oscurece también el borde seco.
        float runnel=smoothstep(.65,.76,stain.a+.16*(dust.a-.5));
        float relief=dot(vec3(patina.a,stain.a,dust.a),vec3(.69,.16,.15))+.058*slab
          -.073*runnel-.044*tires-.036*bevel-.043*joint+.025*paint;
        float wetness=wet*mix(.35,1.,smoothstep(-20.05,-18.75,ws.z));
        // Bandas alisadas por tránsito. La chapa estriada se pule en
        // relieve, la resina del laboratorio en toda la zona de paso.
        float traffic=1.-smoothstep(1.52,3.87,abs(ws.x+.13*stain.a));
        float resin=deck==7.||deck==5.?1.:deck>7.?.86:deck==3.||deck==6.?.56:deck==2.?.06:.19;
        vec4 drag=texture2D(flakes,vec2(faceUv.x*1.46+faceUv.y*.089,faceUv.y*.114));
        float wheel=smoothstep(.64,.76,drag.a-.12*patina.a+.10*dust.b)*traffic;
        float buff=clamp(resin*(.47+.48*traffic+.38*slab-.29*wear+.41*grip)+.17*tires+.21*wheel,0.,1.);
        buff*=(1.-.88*joint)*(1.-.73*fixing)*(1.-smoothstep(.71,.97,wet));
        float depthWater=.526-.61*(.98-wetness)-relief;
        float aaWater=.008+min(.032,.45*fwidth(depthWater));
        float puddle=smoothstep(-aaWater,aaWater,depthWater)*smoothstep(.43,.67,wet);
        float soaked=smoothstep(-.105,.0,depthWater)*smoothstep(.39,.68,wet);
        float fillWater=puddle*smoothstep(.0,.079,depthWater);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.408,.097),paint*.69);
        diffuseColor.rgb*=.97+(deck==4.?.37:.18)*slab-.72*fixing+.42*(dust.b-.5)+.34*(dust.a-.5)-.13*tires+.27*(stain.a-.4);
        diffuseColor.rgb*=(1.-.57*joint-.08*bevel)*(1.-.29*soaked-.13*puddle);
      `:`
        vec3 box=abs(partUv);
        float second=min(max(box.x,box.y),min(max(box.y,box.z),max(box.x,box.z)));
        edge=smoothstep(.483,.5,second)*smoothstep(.28,.7,dust.b)*.61;
        // Chorreados bajo los vierteaguas y polvo que queda en la base.
        float drip=smoothstep(.56,.786,stain.a+.18*(dust.a-.5));
        float heel=1.-smoothstep(.0,.93,ws.y+.47*(dust.a-.46));
        diffuseColor.rgb*=1.-(.235*drip+.29*heel)*smoothstep(.27,.44,1.-faceN.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.395,.44,.458),edge);
      `)+`
        diffuseColor.rgb*=mix(.67,1.,smoothstep(.016,.47,ws.y)+.0)*(.81+.34*patina.a+.12*(dust.b-.5)-.17*wear);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.36+.31*wear+.25*(stain.a-.46)+.27*(dust.b-.5)-.21*edge,.22,.8);
      `+(paved?`
        roughnessFactor=mix(clamp(roughnessFactor+.14+finishBias+.13*joint-.10*tires-.08*paint-.17*soaked,.35,.92),
          .225-.087*fillWater,puddle);
        roughnessFactor=mix(roughnessFactor,clamp(.23+.185*stain.a-.1*wheel+.035*slab,.18,.39),buff*(1.-puddle));
        diffuseColor.rgb*=1.-.076*wheel-.07*buff+.087*buff*(drag.a-.5);`:''))
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 slope=(patina.rg-.5)*.111+(dust.rg-.5)*.052;
      `+(paved?`
        vec2 rimAxis=gaps.x<gaps.y?vec2(sign(offsetSlab.x),0.):vec2(0.,sign(offsetSlab.y));
        slope=slope*1.28+rimAxis*(bevel-joint)*.27*min(1.,.01/footprint);
        slope+=vec2(.085*grip,.01*grip)+studN;
        slope*=1.-.62*puddle-.33*fillWater-.27*buff*(1.-puddle);
        #ifdef FLOOR_GLOSS
          // Gotas desfasadas. Cada frente desaparece antes de cruzar su
          // celda y por debajo de un píxel. El tren cubierto queda seco.
          vec2 rainUV=faceUv*2.72;
          float pixelM=max(fwidth(faceUv.x),fwidth(faceUv.y));
          if(wet>.9&&puddle>.01&&pixelM<.041){
            vec3 seed=fract(floor(rainUV).xyx*vec3(.1031,.1030,.0973));
            seed+=dot(seed,seed.yzx+33.33);
            seed=fract((seed.xxy+seed.yzz)*seed.zyx);
            float age=fract(seconds*(.67+.32*seed.z)+seed.y);
            vec2 radial=fract(rainUV)-.5-.34*(seed.xy-.5);
            float r=length(radial);
            float phase=(r-.017-age*.57)/(.021+pixelM*1.8);
            float crest=phase*max(0.,1.-abs(phase)*.55);
            slope+=radial/max(.01,r)*crest*.16*puddle*(1.-smoothstep(.08,.51,age))*(1.-smoothstep(.009,.041,pixelM));
          }
        #endif
      `:'')+`
        normal=normalize(normal+mat3(viewMatrix)*(faceN.y>.67?vec3(slope.x,0.,slope.y):faceN.x>.67?vec3(0.,slope.y,slope.x):vec3(slope,0.)));
      `)
    if(ground)s.fragmentShader='#define FLOOR_GLOSS\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 pixel=mirrorUV.xy/mirrorUV.w;
      float fres=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
      // La película fina conserva el relieve. Sólo el agua profunda
      // mantiene el reflejo nítido. El mismo frente de onda mueve ambos.
      pixel+=vec2(.078,.257)*slope*mix(.19,1.,max(soaked,.59*buff));
      float blur=roughnessFactor*roughnessFactor;
      // Reducir la huella del filtro junto a objetos en contacto.
      // El muestreo a ambos lados conserva el centro de la imagen.
      vec2 spread=vec2(.00053,.00095)+vec2(.0078,.034)*blur;
      vec2 wing=vec2(-spread.x,spread.y)*1.94;
      vec3 mirrorLight=texture2D(pool,pixel).rgb*.28;
      mirrorLight+=.203*(texture2D(pool,pixel-spread).rgb+texture2D(pool,pixel+spread).rgb);
      mirrorLight+=.108*(texture2D(pool,pixel-wing).rgb+texture2D(pool,pixel+wing).rgb);
      mirrorLight+=.049*(texture2D(pool,pixel-3.07*spread).rgb+texture2D(pool,pixel+3.07*spread).rgb);
      float clearCoat=(.045+.49*fres)*buff*(1.-.69*roughnessFactor);
      float gloss=mix((.029+.32*fres)*(.53+.46*soaked)*mix(.32,1.,smoothstep(.4,.85,wetness))+clearCoat,
                      (.036+.77*fres)*mix(.32,1.,smoothstep(.4,.85,wetness)),puddle);
      gloss*=(1.-.73*joint*(1.-fillWater));
      // El reflejo se calcula en HDR. Proteger las luces muy próximas
      // a la óptica secundaria cuando el driver usa RGBA16F.
      if(any(isnan(mirrorLight))||any(isinf(mirrorLight)))mirrorLight=vec3(0.);
      outgoingLight=mix(min(outgoingLight,vec3(2.1)),clamp(mirrorLight,0.,3.),gloss);
      #include <opaque_fragment>`)
    if(ground&&mat.userData.rayMask)bindShadow(s,mat.userData.rayMask)
  }
  return mat
}

function floor(root,wet,clock,quality,quay,deck){
  const g=new T.PlaneGeometry(quay?27.6:45,49)
  if(quay)g.translate(-8.7,0,0)
  const m=cladding(detail,quality>0,true)
  m.userData.wet={value:wet}
  m.userData.deck={value:deck}
  m.metalness=.055
  m.color.set(wet>.76?0x657584:0x77818a)
  const mesh=quality?new Reflector(g,{textureWidth:quality===2?592:384,textureHeight:quality===2?334:216,multisample:0,clipBias:.001}):new T.Mesh(g,m)
  if(quality){
    m.userData.mirror=mesh.material.uniforms
    m.userData.clock=clock
    mesh.material.dispose();mesh.material=m
    // Sólo arquitectura y ocupantes. Evitar renderizar de nuevo el HUD y
    // el arma, que cuelgan de la cámara principal.
    const render=mesh.onBeforeRender
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      const was=camera.visible,bay=mesh.userData.bay,water=bay?.visible
      // La marea comparte la captura plana, nunca lee el destino activo.
      try{camera.visible=false;if(bay)bay.visible=false;render.call(mesh,renderer,scene,camera)}
      finally{camera.visible=was;if(bay)bay.visible=water}
    }
  }
  mesh.rotation.x=-pi/2;mesh.position.set(0,0,-15);mesh.receiveShadow=true
  root.add(mesh)
  return mesh
}

function horizon(root,clock,night,atmosphere,mission,quality){
  const sky=new T.Mesh(new T.SphereGeometry(98,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    defines:{STEPS:quality===2?8:quality===1?4:2},
    uniforms:{clock,weather:{value:detail},zenith:{value:color(night?0x080f20:0x304262)},
      horizon:{value:color(atmosphere)},key:{value:color(night?0x72cbff:0xffb77b)},
      sun:{value:V(mission===4?.4:-.42,night?.23:.12,-1).normalize()}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      uniform vec3 horizon,zenith,key,sun;
      uniform sampler2D weather;uniform float clock;
      void main(){
        vec3 d=normalize(dir);
        // Integrar una capa de nubes entre dos alturas. Cada rayo
        // conserva la transmitancia de los pasos que ya atravesó.
        float trans=1.,lit=0.;
        vec2 delta=.107*d.xz/max(.087,d.y+.09);
        for(int j=0;j<STEPS;j++){
          float u=(float(j)+.5)/float(STEPS);
          vec2 p=delta*(1.+.36*u)+vec2(.0021*clock,0.);
          float mass=texture2D(weather,p).a*.76+.4*texture2D(weather,p*2.31+vec2(.26,.0027*clock)).a;
          float density=smoothstep(.48,.79,mass-.51*abs(u-.53));
          float alpha=1.-exp(-density*4.3/float(STEPS));
          lit+=trans*alpha*(.21+u);
          trans*=1.-alpha;
        }
        float a=length(d-sun),h=smoothstep(.0,.58,d.y);
        vec3 col=mix(1.6*horizon,zenith,h);
        col+=key*(.21*exp(-a*3.8)+.95*exp(-a*15.)+6.*(1.-smoothstep(.034,.037,a)));
        col=col*(.23+.77*trans)+lit*key*(.069+.73*exp(-a*8.));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-3
  root.add(sky)
}

// Se agrupan las piezas por material y geometría, con un lote por sistema
// móvil. Las luces de tarea y los indicadores no reciben el tinte del metal.
function kit(parent,scan){
  const bins=new Map(),o=new T.Object3D(),Y=V(0,1,0)
  const motions=[],temp=new T.Matrix4()
  let track=null
  // Un único lote por forma tanto para piezas fijas como móviles. Cada
  // grupo conserva el pivote de montaje para no acumular error al girar.
  function motion(x,y,z,pose,parts){
    const pivot=new T.Object3D()
    pivot.position.set(x,y,z)
    const prev=track
    track={pivot,pose,origin:new T.Matrix4().makeTranslation(-x,-y,-z),items:[]}
    motions.push(track);parts();track=prev
  }
  function step(t,dt,p,cut,g,events){
    for(const {pivot,pose,items} of motions){
      pose(pivot,t,dt,p,cut,g,events)
      pivot.updateMatrix()
      for(const [mesh,i,local] of items){
        mesh.setMatrixAt(i,temp.multiplyMatrices(pivot.matrix,local))
        mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
  function put(shape,p,w,h,d,c,q,lit=0){
    if(!Number.isFinite(lit))throw new TypeError(`Intensidad inválida en ${shape}`)
    const key=shape+(lit>0?'Glow':'')
    if(!bins.has(key))bins.set(key,[])
    o.position.copy(p);o.scale.set(w,h,d)
    if(q?.isQuaternion)o.quaternion.copy(q)
    else o.rotation.set(...(q||[0,0,0]))
    o.updateMatrix()
    bins.get(key).push([o.matrix.clone(),color(c).multiplyScalar(lit||1),track])
  }
  const box=(x,y,z,w,h,d,c,q)=>put('box',V(x,y,z),w,h,d,c,q)
  const lamp=(x,y,z,w,h,d,c,exposure=2.8,q)=>put('box',V(x,y,z),w,h,d,c,q,exposure)
  const pipe=(a,b,r,c,lit=0,flat=false)=>{
    const u=V(...a),v=V(...b),axis=v.clone().sub(u)
    put(flat?'box':'pipe',u.lerp(v,.5),r,axis.length(),r,c,new T.Quaternion().setFromUnitVectors(Y,axis.normalize()),lit)
  }
  const loop=(x,y,z,r,c,lit=0,q)=>put('loop',V(x,y,z),r,r,r,c,q,lit)
  function finish(){
    for(const [key,list] of bins){
      const lit=key.endsWith('Glow')
      const geometry=key.startsWith('pipe')?new T.CylinderGeometry(1,1,1,14):
        key.startsWith('loop')?new T.TorusGeometry(1,.043,6,56):new T.BoxGeometry()
      const m=lit?new T.MeshBasicMaterial():cladding(detail)
      const mesh=new T.InstancedMesh(geometry,m,list.length)
      list.forEach(([mx,tint,motion],i)=>{
        mesh.setMatrixAt(i,mx);mesh.setColorAt(i,tint)
        if(scan&&!motion)scan(key,mx,tint)
        if(motion){
          motion.items.push([mesh,i,mx.premultiply(motion.origin)])
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          mesh.frustumCulled=false
        }
      })
      mesh.receiveShadow=!lit
      parent.add(mesh)
    }
    bins.clear()
  }
  return {box,lamp,pipe,loop,finish,motion,step}
}

const release=g=>g?.phase==='clear'?g.reduced?1:T.MathUtils.smoothstep(g.transition,0,.74):0

function skyline(parent,random,night,k,quality){
  const mat=new T.ShaderMaterial({
    uniforms:{dusk:{value:night?1:.57},weather:{value:detail},...T.UniformsUtils.clone(T.UniformsLib.fog)},fog:true,
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 ws;varying vec3 wall;varying float seed;
      void main(){
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        ws=world.xyz;wall=normal;seed=instanceMatrix[3].x;
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 ws,wall;varying float seed;
      uniform sampler2D weather;uniform float dusk;
      float rnd(vec2 a){return fract(sin(dot(a,vec2(13.167,7.173)))*823.62);}
      void main(){
        float id=fract(abs(seed)*17.42);
        vec2 s=vec2(abs(wall.x)>.5?ws.z:ws.x,ws.y)*vec2(.64+.48*id,.45-.17*id);
        vec2 sector=floor(s),uv=fract(s);
        vec2 size=abs(uv-.5);
        float shade=texture2D(weather,.005*ws.xy).a;
        // Planta de coronación, parasoles y cortinas. Un exterior de
        // oficina y una planta de servicios no repiten la misma ventana.
        float frame=smoothstep(.41,.454,size.x);
        float mullion=1.-smoothstep(.014,.038,size.x);
        float glass=(1.-frame)*(1.-smoothstep(.302,.35,size.y));
        float pattern=rnd(sector+seed);
        float strip=rnd(vec2(seed,sector.y));
        float glow=step(.75,pattern*.6+.53*strip)*glass;
        vec3 paint=mix(vec3(.008,.018,.033),vec3(.098,.134,.202),id)*(.34+shade*.62);
        paint*=1.-glass*.63+.06*step(.43,size.x);
        vec3 lamp=mix(vec3(.51,.78,1.),vec3(1.,.61,.27),step(.46,strip));
        float room=step(mix(.31,.04,pattern),uv.y);
        float blinds=1.-.35*step(.68,pattern)*step(.51,fract(uv.y*4.));
        paint+=glow*dusk*(.064+.41*pattern)*lamp*(.53+1.09*step(.68,uv.y))
               *(.45+.55*room)*blinds*(1.-.52*mullion);
        paint*=1.-.31*step(.7,id)*step(.69,uv.x);
        paint+=vec3(.037,.056,.078)*smoothstep(.88,.969,uv.y)*strip;
        gl_FragColor=vec4(paint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),mat,96),o=new T.Object3D()
  let count=0
  for(let r=0;r<3;r++)for(let x=-59;x<59;){
    const width=3.6+random()*7,height=(5+random()**1.39*24)*(r===0?.56:1)
    o.position.set(x+width*.5,height*.5-4,-32-r*11-random()*6)
    o.scale.set(width,height,3+random()*7);o.updateMatrix()
    blocks.setMatrixAt(count++,o.matrix)
    // No consumir el generador de la misión para estos remates. Así el
    // clima, el vidrio y el resto del reparto conservan sus semillas.
    if(quality&&r<2&&height>5){
      const {x:u,z:v}=o.position,top=height-4,d=o.scale.z,hand=count%2?1:-1
      const edge=u+.187*width*hand,rise=.72+.437*(count%5)
      k.box(u,top+.076,v,width+.22,.152,d+.28,carbon)
      k.box(edge,top+.154+rise*.5,v,width*.58,rise,d*.69,0x293945)
      k.box(edge,top+.162+rise,v,.61*width,.127,d*.722,metal)
      const front=v+d*.351
      for(let i=0;i<3;i++)k.box(edge,top+.34+rise*.22*i,front,.49*width,.08,.08,seal)
      if(count%3===1){
        const a=edge+.19*width*hand,lower=top+rise+.22
        k.pipe([a,lower,v],[a,lower+2.12,v],.046,carbon)
        k.lamp(a,lower+2.155,v,.132,.138,.132,alarm,2.48)
        k.lamp(u-.263*width*hand,top-.156,v+d*.51,width*.36,.058,.109,ice,.88)
      }
    }
    x+=width+.3+random()*2
  }
  blocks.count=count
  parent.add(blocks)
}

// Cartelería integrada en soportes reales. Un atlas por sector mantiene
// señalética, pictogramas e indicadores en una sola llamada de dibujo.
function signage(parent,kit){
  const cv=document.createElement('canvas')
  cv.width=768;cv.height=1024
  const c=cv.getContext('2d'),tags=[],uv=[],verts=[],idx=[]
  const add=(x,y,z,w,text,code,tone=0x87efff,rot=0)=>{
    const key=text+code+tone
    let k=tags.indexOf(key)
    if(k===-1){
      if(tags.length>=8)return
      const col='#'+tone.toString(16).padStart(6,'0')
      k=tags.push(key)-1
      c.save();c.translate(0,128*k)
      const grad=c.createLinearGradient(0,0,0,128)
      grad.addColorStop(0,'#243444');grad.addColorStop(1,'#071018')
      c.fillStyle=grad;c.fillRect(0,0,768,128)
      c.fillStyle=col;c.fillRect(0,0,9,128)
      c.fillStyle='#f3f5ef';c.font='bold 67px Arial';c.textBaseline='middle'
      c.fillText(text,35,68,535)
      c.fillStyle=col;c.fillRect(588,18,3,92)
      c.textAlign='center';c.font='bold 64px monospace'
      c.fillText(code,681,66,132)
      for(let i=0;i<128;i+=4){c.fillStyle='#00000029';c.fillRect(0,i,768,1)}
      c.restore()
    }
    const dx=Math.cos(rot),dz=Math.sin(rot),base=verts.length/3
    for(let a of [-1,1])for(let b of [-1,1]){
      verts.push(x+.5*w*a*dx,y+b*w/12,z-.5*w*a*dz)
      uv.push(.5+.499*a,1-(k+.5-.49*b)/8)
    }
    idx.push(base,base+2,base+1,base+1,base+2,base+3)
    kit.box(x-.078*dz,y,z-.078*dx,w+.112,w/6+.104,.139,seal,[0,rot,0])
    kit.lamp(x,y+w/12+.033,z,w,.018,.03,tone,1.54,[0,rot,0])
  }
  function finish(){
    if(!tags.length)return
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    parent.add(new T.Mesh(g,new T.MeshBasicMaterial({map})))
  }
  return {add,finish}
}

function drift(parent,clock,rain,random,quality,sheltered){
  const coords=[],count=rain?[360,1150,1980][quality]:[58,157,275][quality]
  for(let i=0;i<count;i++){
    let x=random()*36-18,height=random()*13,z=-23+random()*27
    if(sheltered&&Math.abs(x)<6.9)x+=(x<0?-1:1)*7.9
    for(let j=0;j<2;j++)coords.push(x,height,z,j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*6),3))
  g.setAttribute('seed',new T.Float32BufferAttribute(coords,4))
  const particles=new T.LineSegments(g,new T.ShaderMaterial({
    uniforms:{clock,rain:{value:rain?1:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec4 seed;uniform float clock,rain;varying float fade;
    void main(){
      vec3 pt=seed.xyz;
      float a=fract(abs(pt.z)*5.2);
      float v=mix(.12+.09*a,8.+3.*a,rain);
      pt.y=mod(pt.y-v*clock,13.);
      pt.x+=mix(.4*sin(clock+pt.y),.15*pt.y,rain);
      pt+=vec3(.14,1.,0.)*(.008+.108*rain)*seed.w;
      vec4 view=modelViewMatrix*vec4(pt,1.);
      fade=smoothstep(-19.77,-19.13,pt.z)*smoothstep(.88,4.8,-view.z)*(1.-smoothstep(9.,24.,-view.z))*mix(.27,.134,rain)*(.37+a*.62);
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`varying float fade;
      void main(){ gl_FragColor=vec4(.69,.87,1.,fade); }`
  }))
  particles.frustumCulled=false
  parent.add(particles)
}

// Los conos y las aureolas parten de las mismas ópticas. El vértice
// ensancha el volumen en XZ. La densidad varía en coordenadas del mundo.
function shafts(parent,sources,clock){
  if(!sources.length)return
  const g=new T.BufferGeometry(),p=[],ton=[],uv=[],indices=[]
  for(const [x,y,z,w,h,col,alpha] of sources){
    const base=p.length/3,c=color(col)
    for(let j=0;j<=1;j++)for(let i=0;i<=1;i++){
      p.push(x+(2*i-1)*(w+h*j*.36),y-h*j,z+.45*j)
      ton.push(c.r,c.g,c.b,alpha);uv.push(i,j)
    }
    indices.push(base,base+2,base+1,base+1,base+2,base+3)
  }
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('tint',new T.Float32BufferAttribute(ton,4))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  parent.add(new T.Mesh(g,new T.ShaderMaterial({uniforms:{clock,weather:{value:detail}},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 coord; varying vec4 c; varying vec3 ws;attribute vec4 tint;
    void main(){coord=uv;c=tint;ws=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;varying vec4 c;varying vec3 ws;uniform sampler2D weather;uniform float clock;
    void main(){
      float density=texture2D(weather,.21*ws.xy+vec2(clock*.031,-.024*clock)).a;
      float shoulder=1.-smoothstep(.09,.51,abs(coord.x-.5));
      float scatter=shoulder*pow(clamp(1.-coord.y,0.,1.),1.81)*(.42+1.32*density);
      gl_FragColor=vec4(c.rgb,scatter*c.a);
    }`
  })))
}

// La película de agua viaja con el cristal. La luz del andén se calcula
// en coordenadas de mundo, incluso en la vista reflejada por el piso.
function panesMaterial(moving){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),weather:{value:detail},fast:{value:moving?1:0}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 ws;
      varying vec2 localPane;
      varying float seed;
      void main(){
        vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
        ws=w.xyz;localPane=uv;seed=instanceMatrix[3].z;
        vec4 mvPosition=viewMatrix*w;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D weather;
      uniform float fast;
      varying vec3 ws;
      varying vec2 localPane;
      varying float seed;
      void main(){
        vec2 p=localPane;
        vec4 beads=texture2D(weather,p*vec2(2.18,1.72)+seed*.19);
        float trace=texture2D(weather,p*vec2(2.87,.308)+seed*.77).a;
        vec3 eye=normalize(cameraPosition-ws);
        vec3 ray=reflect(-eye,normalize(vec3(1.,(beads.xy-.5)*.017)));
        vec2 bay=ws.yz+ray.yz*10.47/max(.15,ray.x);
        float frost=smoothstep(.39,.505,max(abs(p.x-.5),abs(p.y-.5))+.068*(trace-.5));
        // Los montantes interrumpen el reflejo de los paños opuestos.
        float jamb=abs(fract((bay.y-.54)/2.36+.5)-.5);
        float window=(1.-smoothstep(.82,1.24,abs(bay.x-2.65)))*(1.-smoothstep(.405,.481,jamb));
        float trim=exp(-7.*abs(bay.x-3.72));
        float streak=exp(-5.*abs(bay.x-4.45))*(.21+.79*window);
        vec3 light=mix(vec3(.56,.82,1.),vec3(1.,.59,.28),step(.57,fract(bay.y*.128)));
        float rim=pow(1.-clamp(eye.x,.0,1.),3.);
        float smear=smoothstep(.59,.75,trace+.086*beads.b);
        vec3 patina=vec3(.039,.112,.168)+vec3(.14,.196,.232)*frost;
        vec3 pane=patina+light*(.24*window+.44*trim+.60*streak)*(.94-.4*fast);
        pane+=vec3(.108,.14,.174)*smear+.14*rim;
        gl_FragColor=vec4(pane,.18+.182*rim+.064*smear+.089*frost);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
}

// Coche estanco con marcos mecánicos, bogies, pasos de cable y ventilación.
function convoy(parent,steps,moving,sector){
  const root=new T.Group(),k=kit(root)
  const visitors=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({roughness:.74}),430)
  const panes=new T.InstancedMesh(new T.PlaneGeometry(1.034,.701),
    panesMaterial(moving),42)
  const temp=new T.Object3D()
  visitors.count=0
  panes.count=0
  root.add(visitors,panes)
  const head=(y,z,a,b,d,tint)=>{
    temp.position.set(1.601,y,z)
    temp.scale.set(a,b,d);temp.updateMatrix()
    visitors.setMatrixAt(visitors.count,temp.matrix)
    visitors.setColorAt(visitors.count++,color(tint))
  }
  for(let car=-1;car<=2;car++){
    const z=-13.4*car
    k.box(0,1.84,z,2.98,2.83,13.12,0x7c919b)
    k.box(0,3.19,z,2.65,.42,13.01,0x536978)
    k.box(0,.38,z,2.63,.53,12.7,carbon)
    k.box(1.501,2.12,z,.066,.99,13.04,seal)
    k.box(1.528,.96,z,.044,.19,13,orange)
    k.box(1.524,1.116,z,.046,.052,13,yellow)
    k.box(1.496,3.136,z,.039,.043,13,lightSteel)
    for(let j=0;j<4;j++)k.box(1.509,2.681+j*.064,z,.047,.021,13.06,j===3?metal:carbon)
    for(let side of [-1,1]){
      const link=z+side*6.398
      k.box(1.511,1.282,link,.067,1.844,.149,carbon)
      for(let y=0;y<6;y++)k.box(1.557,.456+.253*y,link,.057,.067,.081,lightSteel)
      k.lamp(1.55,2.68,link,.043,.21,.097,alarm,3.33)
      k.box(1.536,1.404,z+side*5.711,.038,.316,.63,seal)
      for(let j=0;j<7;j++)k.box(1.558,1.283+.039*j,z+side*5.711,.064,.014,.598,metal,[0,0,.51])
    }
    k.box(0,1.66,z-6.7,2.61,2.62,.34,seal)
    for(let i=-5;i<=5;i++){
      const b=z+i*1.143
      if(Math.abs(i)===4){
        k.box(1.569,1.68,b,.124,2.55,1.31,carbon)
        for(let s of [-1,1]){
          const leaf=()=>{
            k.box(1.641,1.77,b+s*.29,.037,2.24,.552,cream)
            k.box(1.67,2.13,b+s*.29,.032,.675,.398,0x182e38)
            k.box(1.681,1.254,b+s*.29,.012,.081,.537,orange)
          }
          if(!moving&&sector===1&&car===0&&i===-4){
            k.motion(0,0,0,(o,t,dt,p,c,g)=>{
              const lift=release(g)
              o.position.x=.118*T.MathUtils.smoothstep(lift,0,.23)
              o.position.z=s*.537*T.MathUtils.smoothstep(lift,.23,1)
            },leaf)
          }else leaf()
        }
        k.lamp(1.647,2.92,b,.086,.065,.46,sector===0?teal:orange)
        continue
      }
      k.box(1.55,2.12,b,.049,.78,1.02,0x394654)
      k.lamp(1.58,2.123,b,.018,.674,.936,i%3?0xffd79a:0x93dee6,.58)
      if((i+car+4)%3!==0){
        const shift=Math.cos(i*1.153+car)*.092+.107
        const height=2.122+.059*Math.sin(i*1.853+car)
        const coat=[0x384553,0x644939,0x344144,0x53676a,0x553c36][(i+12+car)%5]
        head(1.836,b+shift,.079,.184,.209,coat)
        head(1.931,b+shift,.069,.084,.214,coat)
        for(const side of [-1,1])head(1.852,b+shift+side*.177,.056,.122,.067,coat)
        head(1.985,b+shift,.082,.039,.117,i%2?0x45403c:0x232a2b)
        head(height-.089,b+shift,.05,.101,.064,0x825942)
        head(height,b+shift,.088,.119,.09,i%2?0x976954:0x653d2d)
        head(height+.066,b+shift+.012,.093,.077,.094,0x1b1514)
        head(height-.018,b+shift-.091,.065,.027,.019,0x915e41)
        head(height+.002,b+shift+.033,.095,.083,.064,0x221d1d)
        head(height+.008,b+shift-.056,.083,.011,.019,0x211e22)
      }
      const pane=new T.Matrix4().makeRotationY(pi/2).setPosition(1.702,2.119,b)
      panes.setMatrixAt(panes.count++,pane)
      // El antepecho queda por delante del torso, incluso mirando
      // la fila en escorzo desde el extremo del andén.
      k.box(1.631,1.671,b,.157,.19,1.143,0x7c919b)
      k.box(1.699,1.773,b,.055,.044,1.143,carbon)
      k.box(1.717,1.743,b,.019,.013,1.118,lightSteel)
      for(const side of [-1,1])k.box(1.655,2.11,b+side*.54,.124,.716,.049,0x3b4850)
      k.box(1.712,2.383,b,.014,.038,.954,0x637987)
      if(i%2)k.box(1.706,2.121,b-.162,.021,.68,.023,0x4c5860)
      k.box(1.512,.681,b,.039,.15,.81,0x495967)
      for(let j=-1;j<=1;j++)k.box(1.544,.67+.032*j,b,.01,.016,.73,seal)
    }
    for(let s of [-1,1]){
      k.box(1.23,.47,z+s*4.1,.4,.4,2.78,carbon)
      for(let h of [-1,1]){
        const b=z+s*4.1+h
        k.pipe([.85,.319,b],[1.44,.319,b],.312,seal)
        k.pipe([1.434,.319,b],[1.453,.319,b],.186,metal)
      }
    }
    for(let i=0;i<4;i++)k.box(0,3.47,z-4+i*2.57,1.8,.21,2.14,metal)
  }
  k.finish();root.position.set(-6.43,0,-5);parent.add(root)
  for(const x of [-7.49,-5.37])steps.box(x,.043,-12,.122,.09,41,metal)
  return (t,dt,p,cut,g,events)=>{
    k.step(t,dt,p,cut,g,events)
    const departing=sector===2&&g?.phase==='clear'&&!g.reduced
    root.position.z=-5-(moving?(sector===2?6.4:3.1)*t%13.4:departing?g.transition*g.transition*1.8:0)
  }
}

function cabinet(k,x,y,z,w,h,length,skin,fittings){
  const {box}=k
  box(x,y+h*.5,z,w,h,length,skin)
  const front=z+.5*length
  for(let sign of [-1,1]){
    box(x+sign*(w*.5-.061),y+h*.5,front+.055,.107,h,.14,carbon)
    box(x,y+(sign===1?h:0),front+.073,w,.112,.163,metal)
    for(let b=0;b<8;b++)box(x+sign*(w*.5+.024),y+.5*h,z+length*((b+.5)/8-.5),.068,h*.94,length*.047,skin)
    if(fittings){
      const cx=x+sign*w*.228
      box(cx,y+h*.5,front+.045,w*.437,h*.919,.094,skin)
      // El pivote del cerrojo es el dorso de las abrazaderas.
      fittings.push(['camlock',cx,y+h*.5,front+.092])
    }else for(let f=0;f<2;f++){
      const x0=x+sign*w*(.084+.248*f)
      box(x0,y+.5*h,front+.077,.044,h*.89,.158,lightSteel)
      for(let j of [-1,1])box(x0,y+h*(.5+.244*j),front+.164,.126,.076,.074,carbon)
    }
  }
  if(fittings)return
  for(let j=-5;j<=5;j++)box(x+j*w/12,y+h*.5,front+.025,w/19,h*.884,.061,skin)
  box(x-.297*w,y+.71*h,front+.109,w*.207,.134,.037,cream)
}

// Los flancos y el dintel dejan libre la misma sección en todas las
// capas de fachada. Sin puerta se conserva el muro completo.
function facade(k,x,y,z,w,h,d,skin,wide=4.2){
  if(!wide)return k.box(x,y,z,w,h,d,skin)
  const half=wide*.36,flank=w*.5-half,top=y+h*.5
  for(const side of [-1,1])k.box(x+side*(half+flank*.5),y,z,flank,h,d,skin)
  k.box(x,(top+3.28)*.5,z,2*half,top-3.28,d,skin)
}

function gate(env,x,z,hue,wide=4.2){
  const {k,sign,mission:m,sector:s,roof}=env
  const {box,lamp,pipe}=k
  const index=3*m+s
  const access=portal(m,s,roof)
  if(Math.abs(access.x-x)>.001||Math.abs(access.z-z)>.001||Math.abs(access.w-wide*.72)>.001)
    throw Error('Umbral desalineado en sector '+index)
  const train=m>=1&&m<=3,lab=m>=6
  const rail=train?yellow:lab?0x738896:orange
  const skin=train?0x95a29a:lab?0x354957:0x5a6672
  // Los destinos pertenecen al trayecto que se acaba de desbloquear.
  const direction=index===17?'DESPLIEGUE':destinationName(index,roof)
  const r=wide*.36,leaf=r*.5,pocket=leaf+.14
  // Hojas telescópicas. La delantera recorre el doble y ambas quedan
  // guardadas en la jamba, sin invadir los paneles laterales.
  for(const side of [-1,1]){
    const jamb=x+side*(r+pocket*.5)
    box(jamb,1.64,z-.24,pocket,3.28,.72,carbon)
    box(jamb,1.64,z+.483,pocket,3.28,.11,metal)
    box(jamb,1.69,z+.55,pocket-.14,2.92,.056,carbon)
    lamp(x+side*(r+.14),1.71,z+.583,.055,2.63,.026,hue,2.35)
    for(let j=0;j<2;j++){
      const a=x+side*(j+.5)*leaf,b=z+.333-j*.133
      k.motion(0,0,0,(o,t,dt,p,c,g)=>{
        const open=opening(index,g,release(g))
        o.position.x=side*((2-j)*leaf+.032)*open
      },()=>{
        const face=lab?0x2a3b49:train?0x62727d:0x445b67
        const strip=lab?(roof?teal:s===1?yellow:lightSteel):train?0xd38b2c:orange
        box(a+side*.014,1.64,b,leaf+.026,3.26,.083,face)
        box(a,1.64,b+.046,leaf-.091,2.97,.026,carbon)
        box(a,2.233,b+.065,leaf-.145,.92,.023,lab?0x38404b:0x102c37)
        box(a,.883,b+.065,leaf-.145,1.246,.023,train?0x97a8aa:0x596f78)
        if(lab){
          const uplink=s===2||m===7&&s===0
          const n=uplink?4:s===1?3:2
          for(let k=0;k<n;k++){
            const y=2.193+(k-(n-1)/2)*.168
            if(uplink)box(a,y,b+.084,leaf*.63,.084,.041,metal,[0,0,side*.12])
            else box(a,y,b+.084,leaf*.51,.073,.028,strip,[0,0,-side*.52])
          }
          if(!j)lamp(a-side*leaf*.31,2.227,b+.118,.038,s===2?.966:.571,.021,hue,1.13)
        }else if(train){
          for(const h of [1.741,2.731])box(a,h,b+.077,leaf-.171,.047,.023,lightSteel)
          lamp(a,2.594,b+.079,leaf*.47,.049,.017,s===1?ice:honey,.58)
        }
        box(a,1.618,b+.066,leaf-.094,.122,.032,strip)
        for(let i=0;i<4;i++)box(a,.53+i*.076,b+.08,leaf-.24,.028,.021,seal)
        if(!j)box(a-side*(leaf*.5-.017),1.645,b+.041,.034,3.25,.059,seal)
      })
    }
  }
  box(x,3.442,z-.142,2*(r+pocket),.324,.815,metal)
  box(x,3.352,z+.36,2*(r+pocket),.144,.361,carbon)
  lamp(x,3.354,z+.548,wide*.57,.058,.029,hue,2.83)
  box(x,.018,z+.172,2*r,.037,.648,metal)
  for(const b of [.2,.333])box(x,.038,z+b,2*r,.012,.052,seal)

  // Antesala de siete metros. El suelo reflectante del sector continúa
  // dentro del pasaje. Las juntas y guías marcan la profundidad al avanzar.
  const bridge=index===2||index===3||index===4||m===6&&s!==2
  if(bridge){
    // El andén sale al puente ferroviario. Los tramos abiertos de
    // ARGOS conservan a la vista el cielo y las luces del puerto.
    const speed=m===1,railTone=roof?ice:speed?orange:yellow
    for(const a of [-1,1]){
      const side=x+a*(r-.095)
      box(side,.12,z-3.49,.133,.196,6.73,carbon)
      for(const h of [.638,1.073])pipe([side,h,z-.15],[side,h,z-6.93],h>1?.042:.023,railTone)
      for(let j=0;j<5;j++){
        const b=z-.23-j*1.615
        box(side,.59,b,.114,1.15,.143,metal)
        lamp(side,.873,b+.078,.048,.16,.017,hue,1.81)
        if(j!==2||!roof){
          box(side,2.131,b,.118,2.136,.168,carbon)
          pipe([side,2.25,b],[x+a*(r-.55),3.098,b],.054,metal)
          if(a===1)box(x,3.168,b,2*r,.15,.192,metal)
        }
        if(j===4)continue
        lamp(side-a*.117,.021,b-.81,.052,.027,1.273,hue,1.39)
        if(speed){
          box(side+a*.54,1.087,b-.811,.089,2.174,1.593,seal)
          lamp(side+a*.481,1.854,b-.811,.031,.08,1.41,j%2?hue:honey,1.63)
        }else pipe([side,.213,b],[side,1.013,b-1.615],.032,metal)
        if(a===1)for(let rib=0;rib<5;rib++)box(x,.009,b-.17-rib*.316,2*r-.37,.018,.291,0x3c4952)
      }
    }
    // Testero fijo al final del puente, sin mamparos falsos a los lados.
    box(x,1.754,z-7.207,r*2+.53,3.508,.14,carbon)
    if(!speed){
      sign.add(x,2.762,z-6.301,1.69,direction,'↑',hue)
      for(const a of [-1,1])box(x+.647*a,3.006,z-6.37,.059,.255,.064,metal)
    }
    return
  }
  box(x,3.332,z-3.55,2*r+.12,.23,7.14,seal)
  for(const side of [-1,1]){
    const edge=x+side*r
    box(edge,1.62,z-3.55,.14,3.24,7.12,skin)
    box(edge-side*.081,.258,z-3.54,.099,.504,7.04,carbon)
    box(edge-side*.078,1.122,z-3.52,.085,.122,7.03,rail)
    if(train){
      pipe([edge-side*.24,2.774,z-.32],[edge-side*.24,2.774,z-6.82],.036,rail)
    }else if(lab){
      for(let i=0;i<3;i++)pipe([edge-side*(.26+i*.133),2.961,z-.12],[edge-side*(.26+i*.133),2.961,z-6.82],.047,i===s?orange:metal)
    }
  }
  for(let i=0;i<4;i++){
    const b=z-.24-1.743*i
    box(x,3.135,b,2*r-.168,.169,.184,metal)
    box(x,3.143,b-.871,1.52,.176,.414,carbon)
    lamp(x,3.044,b-.871,1.348,.043,.284,i%2?hue:ice,2.32)
    for(const side of [-1,1]){
      const edge=x+side*r
      box(edge-side*.097,1.61,b,.181,3.22,.148,metal)
      box(edge-side*.087,2.135,b-.861,.089,1.424,1.481,lab?seal:carbon)
      if(train){
        lamp(edge-side*.136,2.152,b-.86,.019,.954,1.327,(i+s)%3?0x789fa8:honey,.49)
        box(edge-side*.163,2.298,b-.86,.034,.038,1.36,metal)
        pipe([edge-side*.24,.14,b],[edge-side*.24,2.774,b],.033,metal)
      }else if(lab){
        for(let j=0;j<7;j++){
          const p=1.555+.178*j
          box(edge-side*.145,p,b-.86,.031,.153,1.38,0x273443)
          lamp(edge-side*.164,p,b-.48,.021,.022,.254,(j+i+s)%4?hue:honey,1.15)
        }
      }else{
        box(edge-side*.146,2.135,b-.86,.037,1.283,1.316,(s+i)%3?0x526473:0x315768)
        for(let j=0;j<4;j++){
          box(edge-side*.179,2.473-j*.18,b-.81,.02,.037,.84-(j%3)*.135,lightSteel)
        }
        box(edge-side*.179,1.68,b-.86,.02,.1,1.246,orange)
      }
      lamp(edge-side*.143,.313,b-.864,.028,.047,1.453,hue,1.71)
      lamp(edge-side*.324,.016,b-.856,.055,.02,1.27,ice,1.24)
    }
  }
  if(index!==16&&index!==11){
    const panelWidth=Math.min(2.21,2*r-(train?.79:lab?.94:.49))
    sign.add(x,2.767,z-1.87,panelWidth,direction,'↑',hue)
    for(const a of [-1,1])box(x+a*panelWidth*.36,3.045,z-1.942,.049,.216,.055,metal)
  }
  box(x,1.626,z-7.09,2*r,3.252,.152,seal)
  for(const side of [-1,1]){
    const a=x+side*.546
    box(a,1.404,z-6.949,1.071,2.808,.171,metal)
    box(a,1.968,z-6.866,.908,.949,.034,carbon)
    lamp(a,1.968,z-6.853,.821,.877,.035,0x76a7bb,.89)
    for(let i=0;i<3;i++)box(a,2.34-i*.096,z-6.826,.859,.045,.035,carbon)
    box(a,1.41,z-6.848,1.071,.102,.047,orange)
    box(a-side*.432,1.098,z-6.831,.046,.35,.084,lightSteel)
    lamp(x+side*1.131,1.43,z-6.942,.033,2.854,.055,hue,2)
  }
}

function spine(k,x,z,width,height,hue){
  const {box,pipe,lamp}=k
  for(const side of [-1,1]){
    const a=x+side*width
    box(a,height*.5,z,.341,height,.315,carbon)
    for(let j of [-1,1])box(a,height*.5,z+.152*j,.497,height,.057,metal)
    box(a,.449,z,.58,.89,.49,seal)
    for(let j=0;j<3;j++)box(a,.224+j*.178,z+.252,.398,.053,.044,orange,[0,0,.22*side])
    pipe([a,height-1.4,z],[a-side*1.65,height-.062,z],.183,metal,0,true)
    lamp(a,height-.87,z+.209,.082,1.274,.056,hue)
  }
  box(x,height,z,2*width+.53,.22,.5,carbon)
  for(let i of [-1,1])box(x,height+.122*i,z,2*width+.59,.061,.581,metal)
}

function overpass(k,x,z,w,y){
  const {box,pipe}=k
  box(x,y,z,w,.19,.946,carbon)
  for(let s of [-1,1]){
    box(x,y+s*.089,z+.475,w,.054,.078,metal)
    pipe([x-w*.5,y+.716+.206*s,z+.398],[x+w*.5,y+.716+.206*s,z+.398],.029,s>0?yellow:metal)
  }
  const count=Math.ceil(w/1.3)
  for(let i=0;i<=count;i++)box(x+w*(i/count-.5),y+.54,z+.398,.046,.93,.047,metal)
}

// Largueros y cantoneras se apoyan entre contenedores. La rotulación se
// sujeta sobre los pliegues, mirando al corredor por la cara larga.
function cargoFace({k,ink,sector:s,quality:q},x,y,z,j,b,skin,port){
  const {box}=k,side=-Math.sign(x),u=x+side*1.156
  for(const a of [-1,1]){
    box(u-side*.009,y+(a>0?2.21:0),z,.122,.11,4.264,skin)
    box(u,y+1.105,z+a*2.093,.107,2.16,.094,metal)
    for(const h of [.046,2.161]){
      box(u,y+h,z+a*2.086,.123,.19,.223,metal)
      box(u+side*.063,y+h,z+a*2.09,.013,.058,.105,seal)
    }
    if(q)for(let i=0;i<4;i++)box(u+.054*side,y+(a>0?2.196:.023),z+(i-1.5)*1.053,.021,.051,.281,(i+j)%2?cream:orange)
  }
  const seed=199*s+27*j+11*b+(port?615:74)
  if((j===0&&b===0)||j===2&&b===0||j===1&&b===1){
    const t=z+(j===0?-.98:.79),h=y+(b?.964:1.497)
    box(u,h,t,.046,.842,1.662,carbon)
    ink(u+side*.026,h,t,1.596,.783,side*pi/2,{kind:'freight',title:port?'ARGOS':'LÍNEA 07',code:301812+seed,seed})
  }
  const p=z+(j===0?.97:-1.395),v=y+1.822
  box(u,v,p,.064,.393,.665,carbon)
  for(let i=-2;i<=2;i++)box(u+side*.058,v+.067*i,p,.088,.024,.579,metal,[0,0,.31*side])
}

function hangars(env){
  const {root,k,sign,random,mission:m,sector:s,quality:q,emit,animate}=env
  const {box,lamp,pipe}=k
  const port=m===6
  if(!port)animate.push(convoy(root,k,m===1,s))
  if(m===0){
    // Pasillo de embarque de emergencia. Las balizas resbalan por la
    // carrocería y el piso, cada una con una visera real y vidrio hundido.
    for(let j=0;j<5;j++){
      const z=-4.13-j*3.39
      box(-4.49,.071,z,.166,.142,.939,seal)
      lamp(-4.416,.119,z,.071,.056,.844,j===1?teal:alarm,2.97)
      box(-4.49,.148,z,.178,.031,.931,metal)
    }
    for(const side of [-1,1]){
      const x=side*3.082,z=side<0?-7.14:-13.11
      box(x,4.272,z,.719,.302,.287,seal)
      lamp(x,4.201,z+.123,.626,.129,.081,alarm,4.16)
      for(let j=-2;j<=2;j++)box(x+.132*j,4.226,z+.176,.016,.198,.024,carbon)
      emit(x,4.193,z+.18,.45,3.73,alarm,.357)
    }
  }
  if(m===0)concourse(env)
  const x=port?-5.73:5.91
  const support=port?6.02:7.41
  const height=port?5.9:4.94
  const deep=m===1
  if(!deep&&!port){
    for(let j=0;j<5;j++){
      const z=1.8-j*5.03
      spine(k,0,z,support,height,ice)
      for(let a of [-1,1]){
        box(5.45*a,height+.18,z-2.42,3.37,.139,4.91,0x3e535e)
        box(3.05*a,height-.144,z-2.42,.158,.228,4.97,metal)
        box(3.05*a,height-.31,z-2.42,.229,.162,3.76,seal)
        lamp(3.05*a,height-.392,z-2.42,.129,.042,3.52,ice)
        emit(3.05*a,height-.393,z-2.42,.22,3.43,ice,.159)
      }
    }
    trainShed(env,height)
    for(let a of [-1,1]){
      pipe([2.73*a,height,2],[2.73*a,height,-22],.053,metal)
      pipe([2.91*a,height,2],[2.91*a,height,-22],.041,orange)
    }
  }
  if(!port){
    const location=m===0?['ANDÉN SUR','LÍNEA 07','EMBARQUE'][s]:['CARGA','DESVÍO','VAGÓN 07'][s]
    const sx=m===0&&s===2?-2.38:-3.12,sy=m===0&&s===2?3.607:4.04
    sign.add(sx,sy,-9.64,3.39,location,m===0?'07':'↑',honey)
    for(let a of [-1,1])box(sx+a,(sy+5.27)/2,-9.64,.048,4.72-sy,.043,seal)
    box(0,5.033,-9.64,15,.14,.285,metal)
    for(let j=-1;j<15;j++){
      const z=-1.57*j
      box(-4.542,.009,z,.173,.023,1.483,cream)
      for(let h=0;h<4;h++)box(-4.38,.014,z+h*.36,.091,.027,.197,yellow)
    }
  }
  if(m!==0)for(let j=0;j<4;j++){
    const z=-4.55-4.73*j
    const side=Math.sign(x),slot=(j+s)%4
    const nr=port?[1,2,2,1][slot]:[2,1,1,2][slot]
    const offset=port?[1.68,.18,.21,.53][slot]:[.12,.41,1.63,.06][slot]
    const a=x+side*offset
    for(let b=0;b<nr;b++){
      const y=2.32*b,tone=[0x813b2c,0x235970,0x916848,0x405659][(slot+b)%4]
      const near=j>0&&
        (slot===(port?1:3)||b>0&&slot===(port?2:0))
      cabinet(k,a,y,z,2.18,2.21,4.26,tone,near&&q>0?env.mount:null)
      cargoFace(env,a,y,z,j,b,tone,port)
    }
    if(!port&&j%2===0){
      const foot=Math.max(7.52,a+1.33)
      box(foot,3.51,z,.132,7,.139,metal)
      box((foot+5.16)/2,6.97,z,foot-5.02,.142,.17,metal)
      lamp(5.35,6.89,z,.679,.104,.35,honey)
      emit(5.35,6.88,z,.467,6.88,honey,.238)
    }
  }
  const craneX=port?8.5:s===2?-12.3:12.3
  if(m!==0)viaduct(env)
  for(let a of [-1,1]){
    const start=craneX+3.4*a
    pipe([start,0,-26],[craneX+a*1.04,10,-26],.773,orange,0,true)
    box(start,.57,-26,1.69,1.14,2.67,carbon)
    pipe([craneX+a*1.04,10,-26],[craneX,14,-26],.29,metal,0,true)
    pipe([craneX,14,-26],[craneX+11*a,10,-26],.069,seal)
  }
  box(craneX,9.87,-26,24,.58,1.36,orange)
  lamp(craneX,14.11,-26,.19,.16,.17,alarm)
  const grab=craneX-Math.sign(craneX)*7.42
  const low=4.08+s*.91
  k.motion(grab,9.89,-26,(o,t)=>{
    o.position.x=grab+Math.sin(t*.513)*1.87
    o.rotation.z=.045*Math.sin(t*1.14)
  },()=>{
    for(let a of [-1,1])pipe([grab+.46*a,9.89,-26],[grab+1.46*a,low+1.78,-26],.048,seal)
    box(grab,low+1.75,-26,4.07,.19,.863,metal)
    cabinet(k,grab,low,-26,4,1.67,1.79,orange)
  })
  if(!deep){
    const b=port?0:1.59-1.53*s
    facade(k,b,3.665,-21.53,7.69,7.33,3.5,0x4f626d)
    overpass(k,b,-19.28,8.93,4.37)
    for(let j=-3;j<=3;j++){
      box(b+j*.967,5.99,-19.74,.93,1.17,.13,seal)
      lamp(b+j*.967,6.09,-19.668,.83,.763,.031,j%3?honey:0x51819e,j%3?.61:.4)
      box(b+j*.967,6.31,-19.63,.84,.046,.05,metal)
      if(j%2!==0)box(b+j*.967,5.91,-19.594,.069,.92,.06,metal)
    }
    box(b,7.21,-21,8.94,.31,3.76,carbon)
    gate(env,b,-19.71,port?alarm:ice)
    sign.add(b,3.88,port?-19.34:-19.19,3.87,port?['MUELLE 02','REPETIDOR','LABORATORIO'][s]:destinationName(s,false),port?'D'+(6+s):'↑',port?alarm:ice)
    for(let j=0;j<3;j++){
      const h=1.31+random()*2.19
      box(b-2.3+j*.481,7.36+h*.5,-20,.071,h,.071,carbon)
      lamp(b-2.3+j*.481,7.36+h,-20,.137,.146,.118,alarm,3.4)
    }
    for(let a of [-1,1]){
      overpass(k,b+9.12*a,-20.32,9.86,2.42)
      for(let h=0;h<3;h++){
        const x=b+(4.38+3.8*h)*a
        box(x,1.187,-20.294,.367,2.38,.397,metal)
        lamp(x,2.193,-19.91,.634,.068,.197,honey)
        emit(x,2.186,-19.72,.356,2.1,honey,.18)
      }
    }
  }else{
    if(s===2){
      // Fuelle del coche al frente de la vagoneta. La vía paralela
      // sigue en movimiento mientras las hojas dan paso a pasajeros.
      const z=-16.66
      facade(k,0,2.05,z-.41,6.312,4.09,.69,0x728082,3.46)
      gate(env,0,z,teal,3.46)
      for(const a of [-1,1]){
        const x=2.609*a
        box(x,2.286,z,.822,1.259,.18,seal)
        lamp(x,2.286,z+.095,.741,1.143,.052,0x94b6c2,.61)
        for(let j=0;j<6;j++)box(x,2.8-j*.068,z+.141,.76,.031,.053,metal)
        box(x,1.211,z+.082,1.04,.211,.176,orange)
        pipe([x,.72,z],[x,.72,z+.126],.149,seal)
        pipe([x,.72,z+.129],[x,.72,z+.17],.118,alarm,2.41)
      }
    }
    // Pórticos de catenaria, retornos de alta tensión y puente sobre el ramal.
    for(let j=0;j<4;j++)spine(k,0,-5-j*8,7.22,6.93,orange)
    for(let a of [-1,1])for(let j=0;j<23;j++){
      const sag=u=>6.65-.373*Math.sin(pi*u/8)**2
      pipe([a*3.172,sag(j),-j],[a*3.172,sag(j+1),-j-1],.026,carbon)
    }
    overpass(k,0,-18,25,4.48)
    if(s!==2){
      // Túnel de inspección del ramal bajo el pórtico de catenaria.
      facade(k,0,2.19,-18.42,6.24,4.38,.68,0x46535a,4.6)
      gate(env,0,-18,s?teal:honey,4.6)
      sign.add(0,3.954,-17.811,3.21,s?'TÚNEL NORTE':'VIADUCTO',s?'02':'01',s?teal:honey)
      for(const side of [-1,1]){
        box(2.9*side,2.196,-17.97,.33,4.39,.27,carbon)
        lamp(2.89*side,3.898,-17.82,.16,.29,.04,honey,2.2)
      }
    }
    for(let a of [-1,1]){
      box(a*8.26,2.22,-18,.54,4.42,.961,metal)
      lamp(a*3.4,4.251,-18,1.35,.059,.193,honey,3.72)
      emit(a*3.4,4.231,-18,.748,4.2,honey,.235)
    }
  }
  if(port){
    const title=['ACCESO DÁRSENA','MANTENIMIENTO','REPETIDOR'][s]
    const site=s===1?-2.89:-2.44
    sign.add(site,4.06,-12.491,s===1?3.08:3.51,title,'→',ice)
    for(let side of [-1,1])box(site+side*1.27,5.07,-12.577,.047,1.76,.049,metal)
  }
}

function carriage(env){
  const {root,k,sign,sector:s,mission:m,emit,animate}=env
  const {box,lamp,loop,pipe}=k
  const cargo=m===3,tint=cargo?honey:teal,ceiling=cargo?5.36:4.31
  const wall=cargo?0x414f58:0x919d9d
  const speed=new T.Group(),travel=kit(speed)
  root.add(speed)
  for(let side of [-1,1]){
    const X=side*5.2
    box(X,ceiling-.49,-5,.62,.94,23,wall)
    box(X,.58,-5,.62,1.15,23,carbon)
    box(X+side*6.89,3.6,-10,.38,8,38,seal)
    box(X-side*.28,1.073,-5,.124,.096,23,yellow)
    pipe([side*3.99,ceiling-.52,5],[side*3.99,ceiling-.52,-16],.048,cargo?metal:yellow)
    for(let j=0;j<9;j++){
      const z=4.4-2.34*j
      // El decorado exterior comparte período con las juntas del túnel.
      travel.box(X+side*1.19,2.7,z,.28,5,.34,metal)
      travel.lamp(X+side*1.33,2.49,z-.9,.136,.142,1.37,j%3?ice:honey,1.82)
      box(X,2.28,z,.803,2.41,.33,wall)
      box(X,1.454,z-.933,.57,.658,2.19,wall)
      box(X,3.418,z-.931,.568,.38,2.2,wall)
      box(X-side*.289,1.808,z-.979,.063,.068,2.26,metal)
      if(cargo){
        // El pestillo del mamparo siempre apoya sobre una hoja. Las
        // claraboyas altas dejan pasar la luz de la galería de servicio.
        const air=(j+s)%3===0
        box(X-side*.171,air?2.014:2.28,z-.99,.448,air?1.814:2.35,2.07,carbon)
        for(let h=0;h<(air?5:7);h++)box(X-side*.422,2.09+h*.168,z-.94,.076,.094,1.68,metal)
        lamp(X-side*.47,air?2.872:2.96,z-.95,.07,.049,1.49,j%2?tint:ice)
        box(X-side*.47,1.55,z-.975,.063,.32,1.43,orange)
      }else{
        for(let row=0;row<3;row++){
          const col=s===1?0x30516d:0x22606c
          const b=z-.52-.664*row
          box(X-side*.335,.867,b,.232,.821,.591,col,[0,0,-side*.197])
          box(X-side*.43,.457,b,.43,.17,.582,col)
          box(X-side*.49,.21,b,.17,.427,.142,metal)
          if(row!==1){
            k.motion(side*3.99,ceiling-.516,b,(o,t,dt,p,c,g)=>{
              o.rotation.x=t?-.174*Math.sin(3.7*t+.13*b)-.47*release(g):0
              o.rotation.z=t?.11*Math.sin(2.4*t+.18*b):0
            },()=>{
              loop(side*3.99,ceiling-.771,b,.119,orange,0,[0,pi/2,0])
              pipe([side*3.99,ceiling-.516,b],[side*3.99,ceiling-.664,b],.025,carbon)
            })
          }
        }
      }
      box(side*2.66,ceiling-.11,z-1.04,.436,.163,1.984,seal)
      lamp(side*2.66,ceiling-.2,z-1.04,.287,.039,1.87,cargo&&j%3===0?tint:ice)
      box(0,ceiling-.073,z,9.87,.164,.103,metal)
      pipe([side*4.01,ceiling-.52,z],[side*4.84,ceiling-.071,z],.044,metal)
      if(j%2===0)emit(side*2.66,ceiling-.215,z-1,.267,3.32,ice,.104)
    }
  }
  clerestory(env,travel,ceiling,wall,tint)
  travel.finish()
  animate.push(t=>{speed.position.z=(t*(s===2?10:16))%2.34})
  facade(k,0,2.41,-16,10.83,5.6,.42,wall,3.93)
  // El último cartel del coche va montado en el pórtico del acople.
  // El conducto termina antes de la señal, también a la vista desde atrás.
  const conduit=cargo?22:s===2?18.2:19.92
  box(0,ceiling-.11,6-conduit*.5,2.45,.211,conduit,carbon)
  for(let i=-3;i<4;i++)box(i*.322,ceiling-.22,6-conduit*.5,.079,.093,conduit,metal)
  gate(env,0,-15.62,tint,3.93)
  for(let side of [-1,1]){
    const x=side*3.81
    box(x,1.88,-15.659,2.48,3.782,.373,carbon)
    for(let j=0;j<14;j++){
      box(x,.49+j*.204,-15.447,2.22,.158,.125,metal)
      if(j%4===0)lamp(x,.41+j*.204,-15.371,1.865,.035,.033,tint)
    }
    emit(x,3.61,-15.312,.667,2.89,tint,.24)
  }
  sign.add(0,cargo?4.348:3.866,!cargo&&s===2?-13.634:-15.349,3.71,
    cargo?['CARGA SELLADA','CUSTODIA','DESACOPLE'][s]:['EVACUACIÓN','FRENO','ACOPLE'][s],cargo?'Q17':'07',tint)
  if(cargo){
    const x=3.56
    box(x,.836,-14.13,2.18,1.679,1.26,seal)
    for(let i=0;i<6;i++)box(x,.412+.143*i,-13.49,1.976,.064,.057,metal)
    for(let a of [-1,1]){
      box(x+a*.882,2.19,-14.14,.18,1.012,1.16,cream)
      lamp(x+a*.878,2.22,-13.514,.07,.721,.07,teal)
    }
    lamp(x,1.719,-14.12,1.418,.058,.97,tint)
    box(x,2.71,-14.13,2.1,.186,1.3,carbon)
    sign.add(x,1.452,-13.451,1.77,s===2?'VACÍA':'CÁMARA','Q17',ice)
  }
}

function plaza(env){
  const {k,sign,sector:s,mission:m,emit,animate}=env
  const {box,lamp,pipe}=k
  if(m===6){
    viaduct(env)
    for(let a of [-1,1]){
      overpass(k,a*11,-16.78,15,.31)
      for(let h=0;h<2;h++){
        pipe([a*5.39,.55+h*.39,4],[a*5.39,.55+h*.39,-16],.043,metal)
        for(let j=0;j<15;j++)box(a*5.39,.53,4-j*1.41,.072,1.065,.08,carbon)
      }
      for(let j=0;j<5;j++)cabinet(k,a*8.51,0,1-j*4.68,3.81,2.51+(j%2)*1.29,3.648,0x4f6a72)
      for(let j=0;j<3;j++){
        const x=a*(4.89+j*.53)
        box(x,4.61,-16,.12,9.241+j*2,.118,carbon)
        lamp(x,9.26+j*2,-16,.117,.162,.117,alarm)
      }
    }
    facade(k,0,2.317,-18,9.638,4.62,4,0x687c87)
    gate(env,0,-15.849,teal)
    sign.add(0,4.194,-15.573,3.68,'ARGOS','R6',teal)
    for(let j=-2;j<=2;j++){
      pipe([1.19*j,.018,3],[1.19*j,.018,-12],.028,cream)
    }
    return
  }
  // Durante el cerco, la salida al edificio que acabamos de recorrer.
  const interior=m===5&&s!==1
  if(!interior){
    const hall=m===4&&s===0,yard=m===4&&s===1,precinct=!hall&&!yard
    const x=portal(m,s).x,brass=0xc28a49,granite=0x536573
    // La planta baja se retira 75 cm. Cada abertura tiene un fondo
    // iluminado, mobiliario y dos planos de carpintería con paralaje.
    function arcade(a){
      const shutter=yard&&a<0
      const mullion=hall?0x47322a:precinct?granite:metal
      const accent=hall?(a<0?honey:0xbddfcc):precinct?cold:0xff9c55
      const base=a*6.766
      box(base+3.54*a,1.54,-4.77,7.08,3.08,24,carbon)
      if(shutter){
        // Los portones enrollables se montan en stationEquipment.
        box(a*6.143,1.523,-5,.276,3.046,24,0x5d5047)
        for(let j=0;j<3;j++){
          const z=-4.5-j*4.169
          for(const b of [-1,1])box(a*5.778,1.466,z+b*1.742,.351,2.67,.128,carbon)
          box(a*5.658,.683,z,.089,1.098,3.394,seal)
          lamp(a*5.606,.27,z,.021,.054,3.11,accent,.82)
        }
        return
      }
      for(let i=0;i<3;i++){
        const z=-5.29-i*4.092,sill=precinct?1.09:.64
        const lit=hall?a<0||i!==1:yard?i!==2:(i+(a>0?1:0))%3!==1
        const trim=hall?brass:precinct?0x94bccb:orange
        const post=(d,y,dz,w,h,l,c)=>box(a*d,y,z+dz,w,h,l,c)
        post(6.306,1.583,-1.926,.996,2.93,.276,mullion)
        post(6.297,sill*.5,0,.95,sill,3.866,mullion)
        post(6.272,sill,0,1.08,.096,3.826,trim)
        if(precinct&&i===1)post(6.395,2.853,0,.637,.458,3.898,mullion)
        else post(6.318,2.853,0,.91,.458,3.898,mullion)
        if(lit){
          lamp(a*6.732,(2.66+sill)*.5,z,.027,2.66-sill,3.74,accent,precinct?.24:.47)
          lamp(a*6.117,2.591,z,.386,.042,3.53,accent,1.05)
        }
        for(const b of [-1,1]){
          post(5.813,1.637,b*1.838,.18,2.718,.14,mullion)
          post(5.829,1.574,b*.646,.088,1.998,.049,trim)
        }
        post(5.837,2.242,0,.105,.088,3.677,mullion)
        if(!lit||precinct){
          // Persianas venecianas, recogidas a distinta altura en guardia.
          const count=lit?3+i:10
          for(let j=0;j<count;j++)post(6.064,2.168-j*.107,0,.127,.082,3.577,lit?granite:carbon)
          if(precinct)for(const side of [-1,1]){
            post(6.136,1.394,side*.803,.235,.34,.638,seal)
            post(6.115,1.183,side*.803,.167,.136,.081,mullion)
          }
        }else if(yard){
          for(let j=0;j<3;j++){
            const p=[a*6.27,1.174,z-.98+j*.991]
            k.loop(...p,.421,seal,0,[0,pi/2,0])
            k.loop(...p,.325,metal,0,[0,pi/2,0])
            pipe([p[0],2.284,p[2]],[p[0],1.585,p[2]],.021,carbon)
          }
        }else{
          const coffee=a<0
          for(let j=0;j<(coffee?2:3);j++){
            const y=.957+.401*j
            post(6.233,y,0,.53,.064,3.547,0x724e36)
            for(let h=0;h<9;h++){
              if((h+3*j+i)%7===3)continue
              const dz=1.416-.351*h,hgt=.188+.039*((h+2*j+i)%4)
              const tint=[0xb39c75,0x285461,0x833b33,0xdfaf63,0x3c392d,0x899dae][(5*h+2*j+i)%6]
              if(coffee){
                const v=a*6.274
                pipe([v,y+.032,z+dz],[v,y+hgt,z+dz],.088,tint)
                post(6.274,y+hgt,dz,.188,.03,.188,brass)
              }else post(6.201,y+.032+hgt*.5,dz,.18,hgt,.299,tint)
            }
          }
          if(coffee)for(const b of [-1,1]){
            const v=a*6.321,t=z+b*.849
            pipe([v,2.629,t],[v,2.029,t],.012,seal)
            pipe([v,2.046,t],[v,1.929,t],.167,brass)
            lamp(v,1.898,t,.226,.061,.226,honey,1.32)
          }
        }
      }
      // Debajo del segundo toldo, colgados de dos varillas. La primera
      // lámpara y el pulsador quedan delante, fuera del texto.
      if(hall){
        const cafe=a<0,z=-9.86,y=2.326,p=a*5.304
        box(p,y,z,1.213,.374,.118,mullion)
        box(p,y+.189,z,1.265,.031,.146,brass)
        for(const d of [-1,1])box(p+d*.411,2.635,z,.034,.24,.034,brass)
        box(a*5.358,2.749,z,1.262,.041,.048,mullion)
        env.ink(p,y,z+.062,1.142,.311,0,{kind:'shop',title:cafe?'CAFÉ':'KIOSCO',code:cafe?'31':'24',color:cafe?'#ffbf70':'#b0eedf',seed:cafe?2:3})
      }
    }
    for(const a of [-1,1]){
      const h=a===1?9.12:15.348,wall=hall?0x66595b:precinct?granite:0x825847
      box(9.94*a,(h+3.08)*.5,-4.77,7.85,h-3.08,24,wall)
      if(precinct){
        // Recortar la cornisa y los alféizares alrededor de las dos
        // placas esmaltadas montadas en architecture.
        box(6.092*a,3.8,-8.797,.147,2.083,1.72,carbon)
        for(const [p,q] of [[-16.79,-9.617],[-7.977,7.25]])
          box(5.947*a,3.113,(p+q)*.5,.342,.193,q-p,carbon)
      }else box(5.947*a,3.113,-4.77,.342,.193,24.047,carbon)
      arcade(a)
      box(5.62*a,.064,-4.97,1.88,.134,24.56,metal)
      for(let j=0;j<14;j++){
        const z=4-j*1.364
        for(let b=1;2.645+b*2.682<h;b++){
          if(precinct&&b===1&&(j===9||j===10))continue
          const y=1.71+b*2.682
          box(6.02*a,y,z,.186,1.805,.98,carbon)
          if((j+3*b+s)%5<2)lamp(5.927*a,y-.064,z,.063,1.37,.821,(j*b+1)%3?honey:ice,.314)
          box(5.884*a,y-.228,z,.106,.048,.857,carbon)
          box(5.934*a,y-.915,z,.289,.091,1.081,metal)
          if(precinct&&j%3===0)box(5.746*a,y,z+.643,.611,2.666,.129,lightSteel)
        }
        if(j%4===1){
          pipe([a*5.12,.13,z],[a*5.12,4.647,z],.075,carbon)
          box(a*4.711,4.658,z,.938,.118,.27,carbon)
          lamp(a*4.54,4.583,z,.46,.043,.226,honey)
          emit(a*4.57,4.57,z,.367,4.5,honey,.121)
        }
        box(a*3.11,.011,z,.072,.019,.738,cream)
      }
      if(a<0)for(let j=0;j<(m===4&&s<2?s:2);j++){
        const z=-5.63-j*6.57
        const blue=0x1a324d
        box(-5.701,.742,z,1.893,.767,4.61,blue)
        box(-5.701,1.466,z-.51,1.727,.791,3.293,0x0c2531)
        box(-5.701,1.88,z-.503,1.829,.161,3.31,lightSteel)
        box(-5.701,1.476,z+1.34,1.736,.824,.067,0x274354,[-.578,0,0])
        box(-5.701,1.15,z+1.808,1.802,.133,.963,blue)
        box(-4.752,.837,z,.044,.213,4.54,cream)
        box(-4.802,.48,z,.134,.091,4.51,carbon)
        box(-4.779,1.104,z-.389,.099,.057,3.749,metal)
        for(let i=-1;i<=2;i++){
          box(-4.836,1.46,z+.058-i*1.066,.136,.844,.121,blue)
          if(i!==-1)box(-4.714,.949,z+.238-i*1.066,.067,.042,.141,carbon)
        }
        box(-5.701,.48,z+2.33,1.965,.211,.109,carbon)
        box(-5.701,.928,z+2.32,.923,.369,.069,seal)
        for(let h=0;h<4;h++)box(-5.701,.814+h*.076,z+2.361,.917,.018,.015,metal)
        for(let b of [-1,1]){
          pipe([-6.758,.403,z+1.49*b],[-4.707,.403,z+1.49*b],.404,seal)
          pipe([-4.704,.403,z+1.49*b],[-4.695,.403,z+1.49*b],.248,metal)
          pipe([-4.694,.403,z+1.49*b],[-4.68,.403,z+1.49*b],.121,carbon)
          box(-5.701+b*.864,1.476,z+1.34,.098,.848,.085,metal,[-.578,0,0])
          lamp(-5.701+b*.688,1.014,z+2.327,.353,.151,.075,ice)
          lamp(-5.728+.44*b,2.012,z,.71,.123,.319,b===1?0x2899ff:alarm,4)
        }
      }
    }
    facade(k,x,2.64,-19.52,24,5.28,6.89,hall?0x6e5447:yard?0x694236:0x7e8586,4.318)
    cityCourt(env,x,hall,yard)
    box(x,4.946,-15.112,15,.274,2.04,carbon)
    for(const a of [-1,1]){
      const point=x+a*(hall?2.902:3.26),tone=precinct?ice:honey
      box(point,2.41,-15.082,.447,4.82,.493,hall?0x473633:granite)
      box(point,.366,-15.082,.539,.732,.579,carbon)
      lamp(point,4.65,-14.821,.461,.039,.332,tone)
      emit(point,4.6,-14.74,.29,4.452,tone,.196)
    }
    if(hall){
      // Pórtico de hierro. La moldura sigue la luz real del arco, por
      // delante de la boletería y sin cruzar las guías de la puerta.
      const curve=(i,z)=>[x+2.902*Math.cos(pi*i/22),2.228+2.436*Math.sin(pi*i/22),z]
      for(let j=0;j<22;j++){
        pipe(curve(j,-15.01),curve(j+1,-15.01),.189,carbon)
        pipe(curve(j,-14.821),curve(j+1,-14.821),.042,brass)
        if(j%2===0)pipe(curve(j,-14.814),curve(j,-14.751),.07,brass)
      }
      box(-2.894,1.975,-15.701,3.99,3.946,.705,0x52362e)
      for(let i=0;i<3;i++){
        const b=-4.152+1.248*i
        lamp(b,1.844,-15.329,1.147,1.724,.047,honey,i===2?.14:.511)
        for(let j=0;j<(i===2?13:4);j++)box(b,2.623-j*.12,-15.216,1.16,.092,.06,carbon)
        for(let j=-1;j<=1;j++)box(b+.336*j,1.864,-15.147,.028,1.788,.049,brass)
      }
      box(-2.894,1.021,-15.122,4.067,.117,.544,brass)
      box(-2.894,4.126,-15.23,2.973,.575,.296,seal)
      env.ink(-2.894,4.126,-15.077,2.877,.496,0,{kind:'shop',title:'BOLETERÍA',code:'07',color:'#ffbc70',seed:4})
      for(const a of [-1,1]){
        box(x+a*2.902,1.13,-14.812,.114,2.26,.074,brass)
        box(x+a*1.146,4.292,-15.039,.05,.959,.059,metal)
      }
    }else if(yard){
      // Taller de la esquina. La oficina sobresale del muro del fondo,
      // apoyada sobre ménsulas y una cortina metálica cerrada.
      box(-3.021,1.475,-15.734,3.787,2.95,.606,carbon)
      for(let j=0;j<15;j++)box(-3.021,.19+j*.179,-15.398,3.407,.146,.071,metal)
      box(-3.021,3.791,-15.062,4.107,1.89,2.008,0x61382d)
      for(let j=0;j<5;j++){
        const q=-4.603+.791*j
        box(q,3.814,-14.016,.755,1.267,.128,carbon)
        lamp(q,3.819,-13.944,.644,1.123,.042,j===1?cold:honey,j===0?.16:.62)
        box(q,4.081,-13.912,.72,.063,.036,metal)
      }
      for(const b of [-4.645,-1.409])pipe([b,1.714,-15.425],[b,2.902,-14.231],.169,orange,0,true)
      for(const y of [4.618,4.779])pipe([-5.949,y,-13.91],[5.949,y,-13.91],.062,y>4.7?metal:orange)
    }else{
      box(0,4.738,-14.463,11.98,.176,1.531,granite)
      for(const a of [-1,1]){
        const b=a*4.472
        box(b,2.148,-15.642,1.967,4.283,.808,granite)
        box(b,2.316,-15.193,1.716,1.849,.298,carbon)
        lamp(b,2.373,-15.021,1.642,1.576,.048,m===5?alarm:ice,m===5?.32:.425)
        for(let j=0;j<6;j++)box(b,3.091-.172*j,-14.941,1.667,.121,.233,granite,[.37,0,0])
        box(b,1.442,-14.893,1.831,.111,.507,metal)
        lamp(a*3.269,2.566,-14.813,.068,3.428,.053,cold,.92)
        lamp(a*3.913,4.681,-13.692,3.968,.039,.037,m===5?alarm:cold,1.61)
      }
    }
    gate(env,x,-15.94,cold,4.318)
    if(!hall)for(const d of [-1,1]){
      const u=x+d*(yard?1.55:2.349)
      box(u,4.59,-14.486,.074,.498,.088,carbon)
      box(u,4.783,-14.486,.228,.062,.19,metal)
    }
    sign.add(x,hall?3.863:4.127,hall?-14.953:-14.395,hall?3.674:yard?4.29:5.762,
      hall?'SALIDA NORTE':yard?'TALLERES':'COMISARÍA',precinct?'04':'→',hall?ice:cold)
    if(m!==4||s>0){
      const beacon=new T.PointLight(0x225eff,9,9.1,2)
      env.beacon=beacon
      env.root.add(beacon);beacon.position.set(-5.123,2.36,-5.67)
      animate.push(t=>{
        const f=Math.sin(5.33*t)
        beacon.color.set(f>.0?0x196aff:0xff3112)
        beacon.intensity=5+14*f*f
      })
    }
  }else{
    room(env,0x728c96,ice,5.24)
    sign.add(0,4.264,-15.275,4.141,s?'COORDINACIÓN':'GUARDIA','04',ice)
    gate(env,0,-15.621,cold)
    for(const a of [-1,1]){
      const x=4.011*a
      box(x,.633,-14.029,2.881,1.226,1.29,0x645143)
      box(x,1.293,-14.019,3.1,.128,1.368,lightSteel)
      panel(k,x,2.948,-15.351,2.64,1.468,cold,s)
      box(x,1.47,-14.032,.182,.394,.16,metal)
      panel(k,x,1.791,-13.891,1.139,.597,cold,1)
    }
  }
}

function panel(k,x,y,z,w,h,tint,variant){
  k.box(x,y,z,w+.088,h+.096,.132,seal)
  k.lamp(x,y,z+.073,w,h,.014,0x102738,.83)
  k.lamp(x,y+.407*h,z+.098,w*.96,h*.038,.019,tint,1.33)
  for(let j=0;j<13;j++){
    const p=x+w*(j-6.5)*.069,m=(.38+.22*Math.sin(j*2.137+variant))*h
    k.lamp(p,y-.354*h+m*.5,z+.094,.047*w,m,.016,j%3?tint:honey,.31+.43*(j%2))
    k.lamp(p,y-.406*h,z+.094,.048*w,.017*h,.014,tint,.86)
  }
}

function room(env,skin,tint,height,wide){
  const {k,sector:s,emit}=env
  const {box,pipe,lamp}=k
  const core=env.mission===9
  if(core){
    // Cajeado vertical de la puerta del núcleo. El blindaje entra
    // en un hueco real tras el último tramo de las luces de techo.
    for(const a of [-1,1]){
      box(a*5.235,3.73,-16.42,5.53,7.47,.826,skin)
      box(a*5.79,height+.14,-14.94,3.42,.28,3.12,metal)
      box(a*4.15,9.1,-14.94,.16,4.46,3.12,skin)
    }
    box(0,5.962,-16.42,4.94,3.006,.826,skin)
    box(0,9.286,-16.31,8.32,3.896,.318,skin)
    box(0,9.118,-13.36,8.32,4.27,.258,skin)
    box(0,11.29,-14.94,8.32,.147,3.12,metal)
  }else{
    const wallTop=env.mission===8?6.52:4.86
    facade(k,0,wallTop*.5,-16.42,16,wallTop,.826,skin,wide)
  }
  for(let sign of [-1,1]){
    const sill=env.mission===5?2.84:4.12
    box(sign*6.55,sill*.5,-4.783,.68,sill,23,skin)
    for(let j=0;j<(core?5:7);j++){
      const z=2.67-2.94*j
      box(sign*3.73,height-.093,z,6.104,.179,.13,carbon)
      box(sign*2.497,height-.137,z-1.41,.468,.244,2.823,seal)
      lamp(sign*2.497,height-.269,z-1.41,.294,.052,2.587,j%3?tint:ice,3.45)
      box(sign*5.876,height*.5,z,.328,height,.458,carbon)
      lamp(sign*5.709,2.446,z,.087,2.883,.156,tint,2.3)
      if(j%2===0)emit(sign*2.49,height-.28,z-1.41,.29,4.4,tint,.168)
    }
    for(let i=0;i<5;i++)pipe([sign*(4.57+i*.214),height-.398,4],[sign*(4.57+i*.214),height-.398,-16],.079,i%3?metal:orange)
    box(sign*4.481,.031,-5,.152,.057,22,seal)
    lamp(sign*4.481,.069,-5,.044,.017,22,tint)
  }
  upperDeck(env,skin,tint,height,core)
}

function computer(env){
  const {root,k,sign,sector:s,mission:m,emit,animate}=env
  const {box,pipe,lamp,loop}=k
  const tint=m===7?teal:m===8?cold:s===2?alarm:0xb47fff
  const lab=m===7
  const span=s===0?5.43:5.85
  room(env,lab?0x91a4ae:0x242e3c,tint,lab?5.41:6.964,lab?4.2:span)
  for(let side of [-1,1]){
    for(let j=0;j<6;j++){
      const x=side*5.477,z=1-j*2.879
      if(lab){
        pipe([x,.091,z],[x,4.668,z],.737,0x315563)
        for(let h=0;h<6;h++){
          const y=.189+.805*h
          pipe([x,y,z],[x,y+.147,z],.814,lightSteel)
          pipe([x,y+.134,z],[x,y+.181,z],.803,h%3?tint:honey,1.791)
        }
        pipe([x,4.67,z],[x,5.4,z],.295,metal)
        pipe([x-side*.668,.746,z-.36],[x-side*.668,4.393,z-.36],.08,cream)
      }else{
        box(x,1.977,z,1.27,3.9,2.41,seal)
        box(x,4.07,z,1.416,.245,2.48,carbon)
        rack(env,side,j,x,z,tint)
      }
    }
  }
  if(lab){
    gate(env,0,-15.449,teal)
    for(let a of [-1,1]){
      panel(k,a*4.026,2.972,-15.419,2.672,1.627,tint,s)
      box(a*4.026,1.2,-15.46,2.719,1.816,.476,carbon)
      for(let h=0;h<6;h++)box(a*4.026,.642+.198*h,-15.177,2.431,.142,.083,metal)
    }
    sign.add(0,4.201,-15.041,4.59,['ROBÓTICA','PRUEBA DE CARGA','DESVÍO MANUAL'][s],'A7',tint)
  }else if(m===8){
    facade(k,0,3.34,-15.623,11.923,6.183,.515,seal,span)
    for(let j=-2;j<=2;j++)for(let h=0;h<3;h++){
      if(Math.abs(j)<2&&(s!==0||h<2))continue
      panel(k,j*2.29,1.239+1.754*h,-15.187,2.092,1.554,(j+h+s)%4?tint:orange,s*h+j)
    }
    gate(env,0,-15.17,s===1?cold:alarm,span)
    if(s===1)panel(k,0,4.72,-15.12,6.49,1.824,cold,s)
    if(s===2){
      for(let j=-1;j<=1;j++){
        const y=4.724+j*.718
        box(0,y,-15.17,6.412,.684,.157,carbon)
        lamp(0,y+.221,-15.051,5.72,.049,.068,alarm,1.25)
        for(let i=-8;i<=8;i++)box(i*.34,y-.076,-15.062,.172,.409,.122,metal,[0,0,-.362])
      }
    }
    sign.add(0,6.246,-15.143,4.27,['OPERACIONES','EVIDENCIA','CORTAFUEGOS'][s],'08',tint)
    for(let i=-3;i<=3;i++){
      if(Math.abs(i)<2)continue
      const offset=s===0?.52:0
      box(i*1.62,.582,-14.281+offset,1.6,1.142,1.439,carbon)
      box(i*1.62,1.153,-14.197+offset,1.592,.126,1.61,metal)
      panel(k,i*1.62,1.666,-14.121+offset,1.218,.699,i%4?tint:honey,s*i)
    }
  }else{
    // La rueda es el cierre del túnel de transporte de Centinelas.
    // Dejar 4,4 m de luz entre guías y más de 4 m hasta la primera viga.
    box(0,4.587,-19.92,5.03,.269,8.11,carbon)
    box(0,2.227,-23.96,4.992,4.454,.18,seal)
    for(const a of [-1,1]){
      box(a*2.49,2.227,-19.92,.208,4.454,8.11,0x242e3c)
      box(a*3.701,5.475,-15.614,.247,10.95,.572,carbon)
      box(a*3.648,5.475,-15.305,.118,10.95,.096,metal)
      for(let j=0;j<5;j++){
        const z=-16.108-j*1.686
        box(a*2.335,2.181,z,.228,4.362,.185,metal)
        lamp(a*2.204,1.933,z,.033,2.93,.108,j%2?ice:tint,1.68)
        box(a*1.242,4.311,z,2.484,.247,.284,metal)
        lamp(a*1.382,4.163,z,1.046,.065,.149,honey,1.77)
      }
      for(let j=0;j<8;j++){
        box(a*1.68,.011,-15.48-j*1.077,.088,.024,.921,metal)
        lamp(a*1.68,.026,-15.48-j*1.077,.041,.013,.752,honey,1.44)
      }
    }
    const rotor=new T.Group(),blades=kit(rotor),badge=new T.Group(),label=signage(badge,k)
    rotor.position.set(0,3.138,-14.53)
    root.add(rotor,badge)
    k.motion(0,0,0,(o,t,dt,p,c,g)=>{o.position.y=4.36*(g?.access?.open||0)},()=>{
      box(0,2.273,-15.768,5.194,4.493,.264,carbon)
      for(const a of [-1,1]){
        box(a*3.008,2.682,-15.665,1.149,4.992,.265,seal)
        for(let j=0;j<3;j++){
          box(a*3.522,.486+2.115*j,-15.473,.568,.377,.49,metal)
          lamp(a*3.522,.486+2.115*j,-15.213,.27,.053,.04,tint,1.93)
        }
      }
      for(let i=0;i<4;i++)loop(0,3.14,-15.44+.144*i,2.994-i*.153,i%2?metal:tint,i%2?0:.49)
      for(let i=0;i<24;i++){
        const a=i*tau/24,dx=Math.cos(a),dy=Math.sin(a)
        blades.box(1.795*dx,1.795*dy,0,1.206,.259,.245,metal,[0,0,a+.24])
        if(s===2||i%2===0)blades.lamp(2.129*dx,2.129*dy,.126,.434,.074,.028,i%3?tint:honey,1.12,[0,0,a+.24])
        if(dy>-.81)pipe([3.06*dx,3.138+3.06*dy,-14.57],[3.556*dx,3.138+3.556*dy,-15.733],.112,metal)
      }
      pipe([0,3.138,-15.759],[0,3.138,-14.114],1.223,carbon)
      loop(0,3.138,-14.044,1.119,tint,1.44)
      loop(0,3.138,-14.034,.903,metal)
      loop(0,3.138,-14.031,.65,s===2?alarm:metal,s===2?1.791:0)
      label.add(0,3.138,-13.942,1.77,['RED LOCAL','ARCHIVO','ÍCARO'][s],s===2?'IA':'12',tint)
    })
    label.finish()
    blades.finish()
    animate.push((t,dt,p,cut,g)=>{
      badge.position.y=4.36*(g?.access?.open||0)
      rotor.position.y=3.138+badge.position.y
      rotor.rotation.z=(t-Math.max(0,cut-.25))*(.12+.075*s)
    })
    for(let a of [-1,1]){
      emit(a*3.998,5.951,-15,.426,5.482,tint,.318)
      lamp(a*3.998,6.012,-15,.875,.132,.58,tint)
    }
  }
}

// Huella del objetivo actual. Cada estación recibe su equipo y sus
// marcas físicas de acceso, incluso con las ayudas de pantalla apagadas.
function stationEquipment({k,root,sign,mission:m,sector:s,emit,animate,roof}){
  const {box,lamp,pipe,loop}=k
  const both=[-1,1]
  const cabinetWall=(a,z,tint,tag)=>{
    box(a*5.236,1.312,z,.986,2.613,1.751,carbon)
    box(a*5.181,1.322,z+.941,.813,2.352,.187,metal)
    box(a*5.181,1.942,z+1.054,.632,.476,.061,seal)
    for(let j=0;j<7;j++)box(a*5.18,.427+.117*j,z+1.074,.545,.065,.055,carbon)
    lamp(a*5.181,2.426,z+1.061,.39,.074,.062,tint)
    sign.add(a*5.181,1.458,z+1.082,.782,tag,'→',tint)
  }
  if(m===0){
    if(s===0){
      for(let i=0;i<3;i++){
        const z=-5.972-i*1.74
        box(-4.796,.637,z,.179,1.261,.19,carbon)
        lamp(-4.796,1.217,z,.192,.078,.202,teal)
      }
    }else if(s===1){
      for(const z of [-5.87,-9.94]){
        box(-4.504,1.747,z,.15,3.489,.21,orange)
        lamp(-4.496,2.273,z+.111,.131,1.99,.035,alarm)
      }
      box(-4.504,3.411,-7.903,.161,.19,4.23,carbon)
      for(const z of [-6.57,-9.24])box(-4.504,3.174,z,.072,.47,.059,metal)
      sign.add(-4.406,2.666,-7.903,3.33,'ACCESO AL COCHE','07',honey,pi/2)
    }else{
      for(let a of both){
        box(3.377*a,1.761,-14.645,.129,3.48,.16,carbon)
        box(3.377*a,3.169,-14.54,.466,1.437,.22,seal)
        for(let j=-1;j<2;j++)pipe([3.377*a,3.164+.437*j,-14.42],[3.377*a,3.164+.437*j,-14.37],.156,0x122324)
        for(let j of [-1,1])k.motion(3.377*a,3.164+.437*j,-14.35,(o,t,dt,p,c,g)=>{
          o.scale.setScalar((g?.phase==='clear')===(j<0)?1:.001)
        },()=>pipe([3.377*a,3.164+.437*j,-14.37],[3.377*a,3.164+.437*j,-14.34],.15,j<0?teal:alarm,3.64))
      }
    }
  }
  if(m===1){
    const poles=new T.Group(),set=kit(poles)
    root.add(poles)
    const interval=7.48
    for(let i=-1;i<5;i++){
      const z=-i*interval
      set.box(4.798,2.54,z,.183,5.074,.174,carbon)
      set.lamp(4.688,3.27,z,.062,2.923,.182,ice,1.67)
      set.box(.18,5.081,z,9.379,.127,.223,carbon)
      set.lamp(0,4.987,z,3.89,.059,.139,honey,1.342)
    }
    set.finish()
    animate.push(t=>{poles.position.z=t*(s===2?5.2:9.31)%interval})
    if(s<2)for(const a of both){
      box(a*1.452,.031,-10.15,.094,.059,29.3,metal)
      for(let j=0;j<23;j++)box(a*1.452,.028,-j*1.11,.361,.047,.147,carbon)
    }
    if(s>0){
      const depth=s===1?-24:-14.89
      for(let n=0;n<4;n++){
        const z=depth-2.182*n
        spine(k,0,z,5.1,5.493,ice)
        for(const a of both)box(a*5.461,2.667,z-1.13,.521,5.34,2.26,carbon)
        box(0,5.679,z-1,11.25,.388,2.283,seal)
        lamp(0,5.334,z,2.47,.064,.177,honey)
      }
      sign.add(0,4.742,depth+.287,4.26,s===1?'TÚNEL NORTE':'ACOPLE','07',honey)
    }
  }
  if(m===2&&s===1){
    const x=-3.52
    box(x,1.65,-14.952,1.62,3.3,.62,0x863128)
    for(const a of both){
      pipe([x+a*.504,.184,-14.44],[x+a*.504,3.77,-14.44],.113,metal)
      loop(x+a*.504,1.761,-14.12,.37,alarm)
      pipe([x+a*.504,1.761,-14.61],[x+a*.504,1.761,-14.126],.106,seal)
      k.motion(x+a*.504,1.761,-14.12,(o,t,dt,p,c,g)=>{
        o.rotation.z=a*(release(g)*2.87+(g?.signed ? .81 : 0))
      },()=>{
        for(let j=0;j<4;j++){
          const b=j*pi/2
          pipe([x+a*.504,1.761,-14.12],[x+a*.504+Math.cos(b)*.37,1.761+Math.sin(b)*.37,-14.12],.031,orange)
        }
        pipe([x+a*.849,1.761,-14.12],[x+a*.849,1.761,-13.96],.044,cream)
      })
    }
    sign.add(x,2.787,-14.273,1.95,'PRESIÓN','!',alarm)
  }
  if((m===2||m===3)&&s===2){
    for(let j=0;j<3;j++){
      const z=-14.871+j*.496
      for(const a of both)box(a*2.549,1.65,z,.183,3.316,.24,metal)
      box(0,3.437,z,5.285,.167,.233,seal)
      lamp(0,3.347,z,3.889,.033,.148,j%2?alarm:honey)
    }
  }
  if(m===3&&s===0)for(const a of both){
    pipe([3.46*a,4.83,-14.643],[3.46*a,2.962,-14.643],.122,orange)
    lamp(3.46*a,3.669,-14.514,.08,.52,.059,alarm)
    sign.add(3.46*a,3.93,-14.384,1.77,'SEGURO',a<0?'A':'B',honey)
  }
  if(m===4&&s===0){
    for(let j=0;j<6;j++)spine(k,0,3-j*2.313,5.319,4.329,ice)
    box(0,4.583,-2.72,10.66,.225,13.9,carbon)
    for(const a of both)lamp(a*2.646,4.152,-2.76,.111,.048,12.86,ice,2.55)
    sign.add(0,3.667,-8.572,3.592,'ESTACIÓN CENTRAL','07',ice)
  }
  if(m===4&&s===1){
    for(let j=0;j<3;j++){
      const z=-4.5-j*4.169
      for(let i=0;i<8;i++)box(-5.786,1.293+i*.183,z,.257,.157,3.398,metal)
      box(-5.467,2.853,z,1.037,.214,3.66,orange)
      lamp(-5.116,2.703,z,.178,.053,3.147,honey)
    }
    sign.add(4.71,2.887,-8.48,2.74,'TALLER','54',honey,-.61)
    box(5.937,2.883,-7.616,.32,.139,.211,carbon)
  }
  if(m===5){
    if(s===1){
      for(let a of both)for(let j=0;j<3;j++){
        const x=a*(2.061+.832*j)
        box(x,.371,-13.494,.512,.742,.421,carbon)
        lamp(x,.638,-13.268,.483,.083,.047,alarm)
      }
    }else{
      for(const side of both)for(let j=0;j<4;j++)cabinetWall(side,-5.721-j*2.324,s?cold:honey,s?'RADIO':'ARCHIVO')
      if(s===2)for(const a of both){
        sign.add(3.267*a,3.814,-13.162,2.921,a<0?'DÁRSENA':'AZOTEAS',a<0?'01':'02',a<0?honey:cold)
        for(const i of both)box(3.267*a+i,4.636,-13.19,.051,1.359,.05,metal)
      }
    }
  }
  if(m===6){
    if(s===1){
      overpass(k,0,-13.774,13.277,3.787)
      for(let a of both)box(4.95*a,1.853,-13.782,.372,3.776,.473,carbon)
      sign.add(3.536,3.724,-13.221,2.446,'PASARELA','06',honey)
    }else if(s===2){
      const x=roof?-3.189:3.221
      box(x,3.91,-13.68,.247,7.872,.256,metal)
      for(let a of both)for(let b=0;b<2;b++){
        box(x+a*.523,5.012+b*1.144,-13.692,.73,.977,.142,cream)
        lamp(x+a*.532,5.011+b*1.144,-13.612,.552,.038,.028,teal)
      }
      cabinet(k,x,0,-14.42,1.756,2.04,1.043,metal)
      sign.add(x,2.255,-13.493,1.918,'REPETIDOR','!',honey)
    }
  }
  if(m===7&&s!==1){
    for(const a of both){
      const z=s===0?-14.45:-13.891,x=a*4.332
      box(x,.746,z,1.097,1.486,.839,metal)
      const p=[x,1.592,z],q=[x+a*.471,3.292,z],r=[x-a*1.286,s===0?2.611:3.873,z]
      pipe(p,q,.273,orange,0,true)
      for(const [i,j,b] of [p,q])pipe([i,j,b-.259],[i,j,b+.249],.249,carbon)
      k.motion(...q,(o,t,dt,p,c,g)=>{
        o.rotation.z=a*(.27*Math.sin(t*1.92+a*.44)+.11)*(1-release(g))
      },()=>{
        pipe(q,r,.245,orange,0,true)
        pipe([r[0],r[1],z-.259],[r[0],r[1],z+.249],.249,carbon)
        for(const b of both)box(r[0]+b*.132,r[1]-.317,z,.087,.477,.149,metal)
        lamp(r[0],r[1]-.276,z,.077,.181,.091,cold)
      })
      lamp(x,1.336,z+.455,.81,.073,.071,teal)
    }
  }
  if(m===9&&s!==2){
    for(const a of both){
      panel(k,a*3.792,2.381,-13.767,1.541,3.441,s?teal:cold,a)
      sign.add(a*3.792,4.337,-13.568,1.699,s?'ARCHIVO':'NODOS',a<0?'A':'B')
    }
  }
}

// La acción del sector sucede en el espacio del escenario incluso cuando
// el jugador usa un mando alternativo para completar el objetivo.
function machinery({k,mission:m,sector:s,roof}){
  const {box,pipe,lamp,loop,motion}=k
  if(m===0&&s===0){
    const x=3.41,y=3.74,z=-9.146
    box(x,4.421,z,.093,1.175,.124,metal)
    pipe([x,y,z-.126],[x,y,z+.064],.64,carbon)
    pipe([x,y,z+.064],[x,y,z+.085],.569,cream,.58)
    loop(x,y,z+.09,.584,metal)
    for(let i=0;i<12;i++){
      const a=i*pi/6
      box(x+.499*Math.cos(a),y+.499*Math.sin(a),z+.097,.082,.029,.014,seal,[0,0,a])
    }
    for(const [a,length] of [[1.676,.278],[2.827,.415]])box(x+length*.5*Math.cos(a),y+length*.5*Math.sin(a),z+.113,length,.048,.023,carbon,[0,0,a])
    motion(x,y,z,(o,t)=>{o.rotation.z=-t*pi/30},()=>box(x,y+.159,z+.131,.018,.614,.019,alarm))
  }
  if(m===1&&s<2){
    // Servicio que cruza por la línea alta. No se repite durante la lucha.
    motion(0,0,0,(o,t)=>{o.position.x=(s?-1:1)*(26-Math.min(79,11*t))},()=>{
      for(let v=0;v<3;v++){
        const x=(s?-1:1)*v*9.8
        box(x,6.12,-18,9.58,2.437,2.278,metal)
        box(x,6.34,-16.849,9.5,.913,.06,carbon)
        box(x,5.52,-16.822,9.52,.128,.074,orange)
        // Unidades suburbanas con fuelles, puertas dobles y ventanas
        // ahuecadas. El intercambio de trenes se lee incluso de costado.
        box(x,7.31,-18,9.49,.15,2.41,lightSteel)
        box(x,6.979,-16.841,9.419,.067,.088,carbon)
        box(x,5.214,-16.848,9.492,.204,.115,metal)
        box(x+4.9,6.043,-18,.253,2.08,1.93,seal)
        for(let i=-3;i<=3;i++){
          const u=x+i*1.299,n=Math.abs(i)+v
          if(Math.abs(i)===2){
            box(u,6.021,-16.782,1.191,2.166,.104,carbon)
            for(const a of [-1,1]){
              box(u+a*.284,6.03,-16.704,.518,2.055,.077,0x99836c)
              box(u+a*.284,6.338,-16.653,.408,.772,.048,seal)
              lamp(u+a*.284,6.374,-16.627,.315,.635,.022,honey,.31)
            }
            lamp(u,7.182,-16.771,.366,.06,.049,teal,1.21)
          }else{
            box(u,6.318,-16.822,1.179,.837,.077,seal)
            lamp(u,6.36,-16.771,1.064,.691,.036,n%3?honey:ice,.31+.095*(n%4))
            box(u,6.518,-16.742,1.094,.044,.045,metal)
            if(n%2)box(u+.248,6.336,-16.752,.037,.735,.058,carbon)
            if((n+i)%3){
              const shift=.227*Math.sin(n+i)
              const level=6.21+.062*Math.cos(7*i+v)
              pipe([u+shift,level,-16.78],[u+shift,level,-16.725],.117,carbon)
              box(u+shift,6.086,-16.752,.14,.124,.063,carbon)
              for(const a of [-1,1])box(u+shift+.091*a,6.026,-16.742,.222,.157,.06,carbon,[0,0,-a*.29])
            }
          }
        }
        for(const a of [-1,1])box(x+a*3.27,4.821,-18,1.82,.526,1.991,seal)
      }
    })
  }
  if((m===1||m===3)&&s===2){
    for(const a of [-1,1]){
      const x=a*2.318,y=1.022,z=-13.359
      box(x,.568,z,.589,1.13,.519,carbon)
      motion(x,y,z,(o,t,dt,p,c,g)=>{
        o.rotation.z=-a*1.29*(m===1?release(g):1-release(g))
      },()=>{
        box(x-a*.688,y,z+.27,1.537,.226,.137,yellow)
        for(let i=0;i<4;i++)box(x-a*(.334+i*.294),y,z+.35,.117,.228,.021,seal,[0,0,-.19])
        lamp(x-a*1.399,y,z+.347,.069,.161,.036,alarm)
      })
    }
  }
  if(m===3&&s<2){
    const x=3.56
    for(const a of [-1,1]){
      const z=-13.427
      motion(x+a*.933,2.614,z,(o,t,dt,p,c,g)=>{
        o.rotation.z=a*(s?1.14:(g?.signed>=(a<0?1:2)?1.14:0))
      },()=>{
        box(x+a*.69,2.253,z,.192,.936,.09,orange,[0,0,a*-.574])
        lamp(x+a*.696,2.245,z+.054,.054,.567,.015,honey,2.5,[0,0,a*-.574])
      })
    }
    // La toma en primer plano sustituye el maletín de su cuna.
    motion(x,2.141,-13.99,(o,t,dt,p,c,g)=>{
      o.scale.setScalar(g?.phase==='task'||s&&g?.phase==='clear' ? .001 : 1)
    },()=>{
      box(x,2.141,-13.99,1.19,.699,.393,carbon)
      for(const a of [-1,1])box(x+.413*a,2.141,-13.99,.139,.75,.419,metal)
      lamp(x,2.141,-13.779,.202,.202,.02,cold)
    })
  }
  if(m===4&&s===0){
    // La explanada sigue al nivel de la calle. Banco de espera bajo
    // el café, frente a las jardineras que ocupan la acera opuesta.
    const z=-9.64
    for(const b of [-1,1]){
      const t=z+b*.89
      box(-5.393,.292,t,.136,.317,.094,carbon)
      box(-5.393,.144,t,.524,.048,.117,metal)
      box(-5.394,.473,t,.58,.083,.093,carbon)
      pipe([-5.613,.444,t],[-5.667,.998,t],.035,metal)
      pipe([-5.193,.486,t],[-5.193,.744,t],.026,metal)
      pipe([-5.193,.744,t],[-5.641,.744,t],.026,metal)
    }
    for(let j=0;j<4;j++){
      box(-5.194-.117*j,.536,z,.103,.057,2.12,0x956340)
      box(-5.591-.012*j,.639+.111*j,z,.051,.092,2.12,0x956340)
    }
    lamp(-5.385,.491,z,.083,.023,1.692,honey,.79)
  }
  if(m===4&&s===1){
    for(const a of [-1,1]){
      const x=a*3.227,z=-13.917
      box(x,1.32,z,.168,2.64,.174,metal)
      box(x,2.94,z,.43,1.143,.333,seal)
      for(let j=0;j<3;j++){
        const y=2.59+j*.329
        pipe([x,y,z+.16],[x,y,z+.23],.13,j===2?alarm:carbon,j===2?2:0)
      }
    }
  }
  if((m===4&&s===2)||(m===5&&s===0)){
    const x=m===4?3.944:-2.237,y=1.324,z=-13.312
    box(x,y*.5,z,1.51,y,.603,metal)
    box(x,y,z,1.74,1.703,.734,carbon)
    loop(x,y,z+.39,.739,metal)
    motion(x,y,z,(o,t,dt,p,c,g)=>{o.rotation.z=-release(g)*pi*.86},()=>{
      loop(x,y,z+.559,.403,cream)
      for(let i=0;i<6;i++){
        const a=i*pi/3
        pipe([x,y,z+.553],[x+.602*Math.cos(a),y+.602*Math.sin(a),z+.553],.044,metal)
      }
      pipe([x,y,z+.383],[x,y,z+.593],.168,lightSteel)
    })
  }
  if(m===5&&s===1){
    // Las lamas se recogen dentro de la marquesina, sin atravesar
    // el techo ni tapar el emblema. El canto mantiene su recorrido.
    box(0,4.912,-14.648,4.578,.345,.613,carbon)
    for(let i=0;i<12;i++){
      const y=.147+i*.247
      motion(0,y,-14.631,(o,t,dt,p,c,g)=>{
        o.position.y=Math.min(4.925,y+2.98*(1-release(g)))
      },()=>{
        box(0,y,-14.631,4.32,.211,.093,metal)
        if(!i)lamp(0,.047,-14.553,4.29,.042,.131,alarm)
      })
    }
  }
  if(m===6){
    if(s===0&&!roof){
      // La grúa aparta la carga del muelle y abre el campo visual al entrar.
      motion(0,0,0,(o,t,dt,p)=>{
        o.position.x=-4.85*T.MathUtils.smoothstep(p,.075,.91)
        o.position.y=.42*p
      },()=>{
        for(let a of [-1,1])pipe([a*.582,5.28,-15.66],[a*1.541,3.33,-15.66],.048,seal)
        cabinet(k,0,1.058,-15.66,3.923,2.214,1.836,0x275761)
        box(0,3.364,-15.66,4.133,.189,1.121,yellow)
      })
    }
    if(roof||s===2){
      const x=roof?-3.189:3.221,y=s===2?6.207:s===1?6.65:4.35,z=roof&&s===1?-15.85:-13.73
      box(x,y*.5,z,.22,y,.287,metal)
      // La parábola del repetidor se monta sobre este mismo eje en architecture.js.
    }
  }
  if(m===7&&s===1){
    for(const a of [-1,1]){
      const x=a*3.828,z=-12.824
      box(x,2.47,z,.298,4.92,.324,yellow)
      for(let i=0;i<11;i++)box(x,i*.435+.198,z+.182,.232,.097,.048,seal)
      motion(0,0,0,(o,t,dt,p,c,g)=>{o.position.y=g?.bossShield ? .147*Math.sin(t*2.87):1.156},()=>{
        box(x-a*.71,3.741,z,1.871,.348,.676,carbon)
        lamp(x-a*.72,3.533,z,1.563,.048,.272,teal)
        for(const side of [-1,1])pipe([x-a*.786,3.473,z+side*.18],[x-a*1.28,2.946,z+side*.18],.112,metal)
      })
    }
  }
  if(m===8&&s){
    const a=s===1?-1:1,x=a*4.095,z=-6.741
    box(x,.48,z,1.105,.93,.648,carbon)
    box(x,.944,z,1.153,.056,.796,metal)
    box(x,1.071,z,.094,.361,.146,metal)
    panel(k,x,1.415,z,1.042,.598,s===1?teal:honey,1)
    for(let i=0;i<4;i++)box(x,.967,z+.179+i*.046,.56,.015,.031,seal)
  }
  if(m===9){
    for(let i=0;i<12;i++){
      const a=i*pi/6,x=Math.cos(a),y=Math.sin(a)
      motion(0,3.138,-13.882,(o,t,dt,p,c,g)=>{
        const advance=T.MathUtils.smoothstep(c||release(g),i*.046,i*.046+.41)
        o.position.y=3.138+4.36*(g?.access?.open||0)
        o.rotation.z=.067*Math.sin(t*1.166+i*.512)*(1-advance)
        o.scale.setScalar(1-advance*.42)
      },()=>{
        box(2.64*x,3.138+2.64*y,-13.882,.437,.204,.193,metal,[0,0,a])
        lamp(2.64*x,3.138+2.64*y,-13.764,.271,.105,.052,s===2?alarm:s===1?teal:cold,2.7,[0,0,a])
      })
    }
  }
}

// Luminarias industriales con lente de seguridad. El tiro que ya fue
// absorbido por una placa, un cuerpo o un proyectil no atraviesa el blanco.
function breakLights({k,mission:m,sector:s,animate,random,roof}){
  if(m===5&&s!==1)return
  const ceiling=[4.94,0,4.31,5.36,0,0,0,5.41,6.96,6.96][m]
  const tone=m<2?honey:m===2||m===7?teal:m>7?cold:ice
  const {box,pipe,lamp,motion}=k
  const units=[]
  for(const a of [-1,1]){
    const x=a*(ceiling?3.478:4.975)
    const y=ceiling?Math.min(4.071,ceiling-.44):3.217
    const z=m===0&&s===0?-6.21:-6.21-((s+1+a+m)%3)*1.298
    const zFace=z+.184,w=ceiling?.873:.413,h=ceiling?.237:.485
    const light={x,y,z:zFace,w,h,age:-1,power:true}
    units.push(light)
    if(ceiling){
      // Después de abrir las naves, cada suspensión lleva una ménsula
      // transversal hasta el carril, en lugar de colgar de una losa ausente.
      if(m===0||m>=7)box(a*(m===0?3.492:3.62),ceiling,z,m===0?1.11:2.31,.111,.138,metal)
      for(const edge of [-1,1]){
        const tx=x+edge*w*.386
        pipe([tx,y+.074,z],[tx,ceiling,z],.023,metal)
      }
    }else{
      box(x,y*.5,z-.122,.091,y,.106,metal)
      box(x,.22,z-.122,.22,.441,.242,carbon)
    }
    box(x,y,z,w+.094,h+.103,.274,carbon)
    box(x,y,z+.142,w+.02,h+.022,.025,seal)
    for(let i=-2;i<=2;i++)box(x+i*w*.17,y,z+.159,.026,h*.908,.014,metal)
    motion(x,y,zFace,(o,t,dt,p,c,g)=>{
      o.scale.setScalar(light.power&&!g?.shutdown?1:.001)
    },()=>lamp(x,y,zFace,w,h,.034,tone,2.84))
    for(let j=0;j<9;j++){
      const vx=(random()-.5)*2.59,vy=.13+random()*1.793,vz=.61+random()*1.444
      motion(x,y,zFace,(o,t,dt,p,c,g)=>{
        const age=light.age
        const live=age>0&&age<1.2&&!g?.reduced
        o.scale.setScalar(live?1:.001)
        if(!live)return
        o.position.set(x+age*vx,Math.max(.02,y+vy*age-4.905*age*age),zFace+age*vz)
        o.rotation.set(age*vx*7,age*vz*4,age*vy*3)
      },()=>{
        const tx=x+vx*.117
        if(j%3===0)box(tx,y,zFace,.084,.057,.013,lightSteel)
        else lamp(tx,y,zFace,.019,.074,.014,j%2?honey:ice,3)
      })
    }
  }
  const absorbed=new Set(['break','block','hit','kill','wrong','gate','intercept'])
  animate.unshift((t,dt,p,c,g,events)=>{
    for(const lamp of units)if(lamp.age>=0)lamp.age+=dt
    if(!g||typeof g.project!=='function'||!events.length)return
    for(let j=0;j<events.length;j++){
      const e=events[j]
      if(e.name!=='shot'||absorbed.has(events[j+1]?.name))continue
      for(const lamp of units)if(lamp.power){
        const q=g.project(lamp.x,lamp.y,lamp.z)
        if(Math.abs(e.point.x-q.x)*q.d*16/9>lamp.w*.53)continue
        if(Math.abs(e.point.y-q.y)*q.d>lamp.h*.56)continue
        lamp.power=false;lamp.age=.001
        break
      }
    }
  })
}

export function buildWorld(scene,mission,sector,route=0,quality=1,bake=null){
  const root=new T.Group(),clock={value:0},animate=[],sources=[]
  detail??=noiseMap()
  const before={fog:scene.fog,background:scene.background}
  const roof=mission===6&&route===2
  const outside=mission<=1||mission===4||mission===5&&sector===1||mission===6
  const night=true,rain=mission<=1||mission===6&&!roof
  const coldFog=[0x426581,0x415d78,0x214450,0x503024,0x6a5063,0x385974,0x3e4f68,0x366579,0x25435e,0x351c45][mission]
  scene.background=color(coldFog)
  scene.fog=new T.FogExp2(coldFog,outside?(night?.021:.0145):.016)
  root.name='Línea 07 · '+(mission+1)+' · '+(sector+1)
  scene.add(root)
  let seed=(mission+1)*7919+sector*917+route*1157
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sky=new T.HemisphereLight(night?0xb1d7ff:0xffe8c8,night?0x625469:0x897776,outside?.61:.41)
  const source=new T.DirectionalLight(outside&&!night?0xffc17e:mission===3||mission===9?0xffcda2:0xd6edff,outside?1.52:1.04)
  const side=mission%2?1:-1
  source.position.set(side*5.71,9.5,-1.53)
  source.target.position.set(0,0,-7.851)
  if(quality===2){
    source.castShadow=true;source.shadow.mapSize.set(1024,1024)
    Object.assign(source.shadow.camera,{near:.15,far:33,left:-10,right:10,bottom:-10,top:10})
    source.shadow.camera.updateProjectionMatrix()
    source.shadow.bias=-.00022;source.shadow.normalBias=.019
  }
  const back=new T.DirectionalLight(night?(mission===7?teal:mission===9?0xca7aff:0xffab67):0x88cfff,1.13)
  back.position.set(-side*7.26,2.69,-12.256)
  back.target.position.set(0,1,-7.61)
  if(mission===0){
    sky.intensity=.44;source.intensity=1.29;back.intensity=1.67
    source.color.setHex(0xb5dfff);back.color.setHex(0xff9c5c)
  }
  root.add(sky,source,source.target,back,back.target)
  const grid=rayGrid(bake?0:quality)
  const k=kit(root,bake?.part||(grid.texture?grid.scan:null)),sign=signage(root,k)
  const emit=(...entry)=>sources.push(entry)
  const print=lettering(root,quality,bake)
  const env={root,k,sign,random,mission,sector,quality,emit,animate,roof,ink:print.ink,mount:[]}
  animate.push(k.step)
  if(outside){
    horizon(root,clock,night,coldFog,mission,quality)
    skyline(root,random,night,k,quality)
  }
  const quay=mission===6&&!roof
  const ground=floor(root,rain?.98:outside?.667:mission===7?.62:.386,clock,quality,quay,mission===5&&sector===1?4:mission)
  if(quay)wharf(env,ground,clock,detail,bake)
  if(mission===4||mission===5&&sector===1)boulevard(env,clock,bake)
  if(mission<2||mission===6&&!roof)hangars(env)
  else if(mission<4)carriage(env)
  else if(mission<7)plaza(env)
  else computer(env)
  stationEquipment(env)
  emergency(root,k,mission,sector,roof)
  machinery(env)
  architecture(env,detail,bake)
  gangway(env)
  breakLights(env)
  traces(env)
  k.finish();sign.finish()
  const letteringMat=print.finish()
  if(bake)return bake.finish(sources,outside)
  if(quality){
    shafts(root,sources,clock)
    // Referir las dos luces más cercanas a lámparas reales y conservar
    // la misma cantidad de puntos en todos los sectores.
    for(const a of [-1,1]){
      // La baliza del patrullero ocupa la plaza de la luz izquierda.
      // Mantener el número de luces evita recompilar todos los materiales.
      if(env.beacon&&a<0)continue
      const entries=sources.filter(([x])=>x*a>0)
      entries.sort((i,j)=>Math.abs(i[2]+7.9)-Math.abs(j[2]+7.9))
      const [x,y,z,,,tone]=entries[0]||[a*5.47,4.23,-7.9,0,0,a<0?cold:honey]
      const spot=new T.PointLight(tone,20.6,10.45,2)
      if(mission===0){
        if(a<0){
          spot.color.setHex(0xff4821)
          animate.push(t=>{spot.intensity=32+16*Math.sin(3.14*t)})
        }else spot.color.setHex(0x8ccfff)
      }
      spot.position.set(x,y-.247,z+.31)
      root.add(spot)
    }
  }
  drift(root,clock,rain,random,quality,mission===0)
  // El corte de energía afecta a las lámparas, su reflejo y la luz
  // proyectada. Se mantiene la iluminación de emergencia de la sala.
  const lamps=new Set(),blackout=mission===9&&sector===2
  if(blackout&&letteringMat)lamps.add(letteringMat)
  if(blackout)root.traverse(o=>{
    if(o.isInstancedMesh&&o.material.isMeshBasicMaterial)lamps.add(o.material)
  })
  const probes=irradiance(mission,sector,roof,grid)
  const rays=floorRays(quality,root.children.filter(o=>o.isPointLight),grid)
  ground.material.userData.rayMask=rays.uniforms
  let closed=false
  return {
    rays,trace:probes.trace,weather:detail,rain,bind:probes.bind,setBounce:probes.setBounce,flash:probes.flash,spill:probes.spill,
    update(t,dt,progress,cut=0,g,events=[]){
      clock.value=t
      probes.fade(dt,!g||g.reduced||g.phase!=='fight')
      for(const fn of animate)fn(t,dt,progress,cut,g,events)
      if(blackout&&cut){
        const f=T.MathUtils.smoothstep(cut,.03,.74)
        for(const mat of lamps)mat.color.setRGB(1-.995*f,1-.99*f,1-.967*f)
        probes.dim(1-.95*f)
        source.intensity=1.04-.81*f;back.intensity=1.13-.73*f
        for(const lamp of root.children){
          if(lamp.isPointLight)lamp.intensity=20.6-19.6*f
          if(lamp.material?.uniforms?.weather&&lamp.material.transparent)lamp.visible=f<.51
        }
      }
    },
    dispose(){
      if(closed)return
      closed=true
      rays.dispose();grid.dispose();probes.dispose()
      root.removeFromParent()
      root.traverse(node=>{
        node.geometry?.dispose()
        if(node.material?.map)node.material.map.dispose()
        if(node.isReflector||node.isLight)node.dispose()
        else node.material?.dispose()
        if(node.isInstancedMesh)node.dispose()
      })
      scene.background=before.background
      scene.fog=before.fog
      root.clear()
    }
  }
}
