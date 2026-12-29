// Desvíos de la pose objetivo. Los motores restauran la postura antes de resolver
// los codos, muñecas y rodillas. Se graban los ángulos, incluso para cámara lenta.
const limit=(x,m)=>Math.min(m,Math.max(-m,x))
// Dos anillos de tela bajo el pecho. La fila superior cuelga del canesú
// fijo y la inferior tiene un borde libre. Cada masa sólo se mueve sobre
// su normal para limitar la penetración. Desplazamientos en metros.
const sectors=12
const channels=Array.from({length:2*sectors},(_,i)=>'hem'+i)
const radial=channels.map((_,i)=>{
  const a=i*2*Math.PI/sectors
  return [Math.sin(a),Math.cos(a)]
})
function settleCloth(p,dt,wind,ax,az,spin,reduced){
  const v=p.v,vel=p.clothVelocity??=new Float32Array(channels.length)
  const steps=Math.ceil(dt*120),h=dt/(steps||1)
  const side=p.side,dragX=(p.vx-wind.x)*side,dragZ=(p.vz-wind.z)*side
  for(const k of channels)if(reduced||v[k]===undefined)v[k]=0
  if(reduced){vel.fill(0);return}
  for(let n=0;n<steps;n++){
    for(let i=0;i<channels.length;i++){
      const j=i%sectors,row=i-j,k=channels[i],offset=v[k],x=radial[i][0],z=radial[i][1]
      const around=v[channels[row+(j+1)%sectors]]+v[channels[row+(j+sectors-1)%sectors]]-2*offset
      const seam=v[channels[row?j:j+sectors]]-(row?1:2)*offset
      const pressure=(ax*x+az*z)*.086+(dragX*x+dragZ*z)*.48
      const shear=x*z*spin*.63+x*(v.bank||0)*6+z*(v.lean||0)*1.9
      const force=(pressure+shear)*(row?1.11:.55)+.84*v.amp*Math.sin(v.run+2.3*x+z)
      vel[i]+=h*(force+128*around+94*seam-105*offset-10.8*vel[i])
    }
    for(let i=0;i<channels.length;i++){
      const k=channels[i],next=v[k]+vel[i]*h
      v[k]=Math.max(-.004,Math.min(.024,next))
      if(v[k]!==next)vel[i]*=-.16
    }
  }
}

export function balance(p,dt,wind,reduced){
  const v=p.v
  const dyn=p.balance??={x:p.vx,z:p.vz,torque:0,dx:0,dz:0,dy:0,dh:0,dtip:0,df:0,dl:0,dr:0}
  const ax=limit((p.vx-dyn.x)/Math.max(dt,.008),32)*p.side
  const az=limit((p.vz-dyn.z)/Math.max(dt,.008),32)*p.side
  dyn.x=p.vx;dyn.z=p.vz
  const gust=wind.x*p.side,turn=(v.turn||0)
  const spin=limit((turn-dyn.torque)/Math.max(dt,.008),7)
  dyn.torque=turn
  const n=Math.ceil(dt*120),h=dt/(n||1)
  function drive(k,d,goal,stiff,damping,bound){
    const a=v[k]||0
    dyn[d]+=h*((goal-a)*stiff-damping*dyn[d])
    v[k]=reduced?0:limit(a+h*dyn[d],bound)
  }
  if(dyn.strike!==p.strike){
    dyn.strike=p.strike
    if(p.strike){
      const strength=.41+(p.strike.load??p.strike.pw)
      dyn.dy-=p.strike.side*p.side*strength*1.85
      dyn.dz-=strength*.82
      dyn.dh+=strength*3.4
      // El tirón del hombro se transmite a la costura de ese lado. El
      // borde libre responde después por las fuerzas entre los dos anillos.
      if(!reduced){
        const vel=p.clothVelocity??=new Float32Array(channels.length)
        for(let i=0;i<sectors;i++){
          const [x,z]=radial[i]
          vel[i]+=strength*(.078*x*p.strike.side*p.side-.034*z)
        }
      }
    }
  }
  settleCloth(p,dt,wind,ax,az,spin,reduced)
  for(let i=0;i<n;i++){
    drive('roll','dx',-.0023*ax,176,17,.095)
    drive('recoil','dz',.0024*az,172,15,.105)
    drive('twist','dy',-.019*spin,148,14,.14)
    drive('swingHair','dh',.12+v.amp*.46+.17*Math.sin(v.run*2)*v.amp-.009*az+wind.mag*.026,96,9,.95)
    drive('swingTip','dtip',.82*v.swingHair+.015*dyn.dh,72,8,.9)
    drive('flutter','df',.018*ax-.05*spin-.057*gust,124,10,.85)
    // Dos mitades de la falda unidas por tensión en los pliegues centrales.
    const stride=Math.sin(v.run)*v.amp,air=(p.vz-.48*wind.z)*p.side
    const left=v.pleatL||0,right=v.pleatR||0
    drive('pleatL','dl',.095*air+stride*.34+.31*(right-left),116,10,.88)
    drive('pleatR','dr',.095*air-stride*.34+.31*(left-right),116,10,.88)
  }
}

export function lowerFabric(T,mat,rig){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  const cloth=rig.hem={value:new T.Vector3()}
  const strength={value:rig.sex==='f'?1:.29}
  mat.customProgramCacheKey=()=>key+'.pliegues'
  mat.onBeforeCompile=sh=>{
    before(sh)
    Object.assign(sh.uniforms,{uPleat:cloth,uLoose:strength,uContrast:rig.fabric.uBand})
    sh.vertexShader='uniform vec3 uPleat;uniform float uLoose;varying vec2 vBottom;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float weight=smoothstep(.06,.82,-uv.y);
      float lift=mix(uPleat.x,uPleat.y,smoothstep(-.09,.09,position.x));
      // Cada pliegue responde con su propia fase al cambio de apoyo.
      float angle=uv.x*2.;
      float bend=.61*lift+.39*uPleat.z;
      float fold=sin(18.*angle+uv.y*.84+bend*1.32);
      float ripple=weight*weight*uLoose*(.009*fold*bend+.006*sin(4.*angle+3.*bend)*lift);
      transformed.x+=sin(angle)*ripple;
      transformed.z+=cos(angle)*ripple;
      transformed.z+=.039*lift*weight*uLoose;
      transformed.y+=(.034*abs(lift)+.012*abs(uPleat.z))*weight*uLoose+.67*ripple;
      transformed.x+=.027*uPleat.z*weight*uLoose;
      vBottom=vec2(abs(position.x),-uv.y);
    `)
    sh.fragmentShader='uniform vec3 uContrast;varying vec2 vBottom;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      float sidePanel=smoothstep(.201,.229,vBottom.x)*smoothstep(.03,.41,vBottom.y);
      float piping=1.-smoothstep(.005,.012,abs(vBottom.y-.765));
      diffuseColor.rgb=mix(diffuseColor.rgb,uContrast,.63*piping+.14*sidePanel);
      #include <color_fragment>
    `)
  }
}

// Dispersión de alcance corto aproximada por luz envolvente. Separar el
// contraluz rojizo de la piel de la respuesta acromática de las fibras.
export function dressLight(mat,lights,skin=false){
  const key=mat.customProgramCacheKey(),base=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>key+(skin?'.dermis':'.fibra')
  mat.onBeforeCompile=sh=>{
    base(sh)
    Object.assign(sh.uniforms,lights)
    sh.fragmentShader='uniform vec3 uKeyDirection,uKeyTint,uCourtBounce; uniform float uAfterDark;\n'+sh.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
        vec3 eyeDir=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        vec3 keyDir=normalize(mix(uKeyDirection,vec3(.56,.76,-.43),uAfterDark));
        vec3 keyTint=mix(uKeyTint,vec3(.74,.84,1.),uAfterDark);
        float facing=clamp(dot(nWorld,eyeDir),0.,1.);
        float keyDot=dot(keyDir,nWorld);
        float rim=pow(1.-facing,3.)*(.21+smoothstep(-.28,.74,keyDot));
        float wrap=clamp((keyDot+.43)/1.43,0.,1.)-max(0.,keyDot);
        float back=max(0.,-dot(eyeDir,keyDir));
        float thin=back*pow(1.-facing,1.7);
        // El cielo se ocluye hacia abajo. Relleno teñido por la superficie.
        outgoingLight*=.76+.23*smoothstep(-.65,.9,nWorld.y);
        outgoingLight+=diffuseColor.rgb*uCourtBounce*max(0.,-nWorld.y)*.17;
        ${skin?`
          outgoingLight+=keyTint*diffuseColor.rgb*vec3(.59,.227,.126)*(wrap+.76*thin);
          outgoingLight+=keyTint*vec3(.23,.147,.103)*rim;
        `:`
          outgoingLight+=diffuseColor.rgb*keyTint*thin*.28;
          outgoingLight+=keyTint*mix(diffuseColor.rgb,vec3(1.),.46)*rim*.31;
        `}
        #include <opaque_fragment>
      `)
  }
  return mat
}

// El cuello queda fijo. La fase del borde libre sigue el reloj de la repetición.
export function sportsFabric(T,mat,rig){
  const before=mat.onBeforeCompile,baseKey=mat.customProgramCacheKey()
  const u=rig.fabric={uDrape:{value:new T.Vector3()},uPull:{value:new T.Vector2()},uBand:{value:new T.Color(rig.opts.trim??0x192e44)},
    uDesign:{value:rig.opts.pattern||0},uHem:{value:new Float32Array(channels.length)}}
  rig.updateCloth=v=>{
    for(let i=0;i<channels.length;i++)u.uHem.value[i]=v[channels[i]]||0
    u.uDrape.value.set(v.twist||0,v.flutter||0,v.amp||0)
    // Tensión desde el hombro dominante. Sólo depende de la pose grabada.
    const side=rig.hand==='right'?-1:1
    u.uPull.value.set(side*((v.extension||0)+.74*(v.through||0)),limit(v.turn||0,1))
  }
  mat.customProgramCacheKey=()=>baseKey+'.tejido'
  mat.onBeforeCompile=sh=>{
    before(sh)
    Object.assign(sh.uniforms,u)
    sh.vertexShader='uniform vec3 uDrape;uniform vec2 uPull;uniform float uHem[24];varying vec2 vKit;varying float vFold;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vKit=vec2(position.x,uv.y*.5);
      float hem=1.-smoothstep(.16,.81,vKit.y);
      float sector=fract(uv.x/3.76991118)*12.;
      int i=int(sector),j=(i+1)%12;
      float lo=mix(uHem[i+12],uHem[j+12],fract(sector));
      float hi=mix(uHem[i],uHem[j],fract(sector));
      float pressure=mix(lo,hi,smoothstep(.08,.48,vKit.y));
      float pleat=sin(uv.x*16.66667+uv.y*6.+uDrape.x*9.+pressure*130.);
      float lift=abs(uPull.x);
      float panel=smoothstep(.08,.34,vKit.y)*(1.-smoothstep(.71,.94,vKit.y));
      float bias=vKit.x*(uPull.x*1.54+uPull.y*.85);
      float tension=panel*(.26+.62*lift+.29*abs(uPull.y));
      float pull=tension*sin((vKit.y-bias*.47)*29.+sin(uv.x*5.)+pressure*41.);
      vFold=hem*(pleat*.7+pressure*28.)+pull*.83;
      transformed.y+=panel*max(0.,.008*lift+.049*vKit.x*uPull.x);
      transformed+=hem*vec3(.007*uDrape.y,.29*abs(pressure)+.002*pleat*uDrape.z,.002*abs(uDrape.y))
        + objectNormal*(hem*(.0025+pressure)+.003*vFold);
    `)
    sh.fragmentShader='uniform vec3 uBand;uniform float uDesign;varying vec2 vKit;varying float vFold;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      float stripe=abs(vKit.y-.64+vKit.x*.59);
      float band=1.-smoothstep(.062,.068,stripe)+.86*(1.-smoothstep(.006,.011,abs(stripe-.092)));
      float dart=abs(vKit.x)-.164+.041*smoothstep(.05,.58,vKit.y);
      float flank=smoothstep(-.003,.003,dart)*(1.-smoothstep(.49,.64,vKit.y));
      float piping=1.-smoothstep(.004,.009,abs(vKit.y-.846+abs(vKit.x)*.57));
      float pin=1.-smoothstep(.011,.016,abs(vKit.y-.072));
      float crest=1.-smoothstep(.012,.016,abs(vKit.x-.092)+abs(vKit.y-.774)*.34);
      float dye=uDesign<.5?0.:uDesign<1.5?band:max(flank,.89*piping);
      diffuseColor.rgb=mix(diffuseColor.rgb,uBand,max(crest,max(pin,dye)));
      // Pliegues diagonales de compresión y doble pespunte del bajo.
      float hemLine=abs(vKit.y-.099);
      float aa=max(.002,fwidth(vKit.y));
      float thread=1.-smoothstep(.001,.002+aa,abs(hemLine-.005));
      float compression=sin(vKit.y*68.+19.*vKit.x+vFold*1.71)*exp(-abs(vKit.y-.18+vKit.x*.38)*8.);
      float detail=1.-smoothstep(.027,.084,aa);
      diffuseColor.rgb*=.94+.113*vFold+detail*(.085*compression-.24*thread);
      float clothHeight=detail*(.0014*compression+.0023*vFold-.00031*thread);
      #include <color_fragment>
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Relieve en metros sobre la superficie ya deformada por el esqueleto.
      vec3 duKit=dFdx(-vViewPosition),dvKit=dFdy(-vViewPosition);
      vec3 ruKit=cross(dvKit,normal),rvKit=cross(normal,duKit);
      float detKit=dot(duKit,ruKit);
      vec3 gradKit=dFdx(clothHeight)*ruKit+dFdy(clothHeight)*rvKit;
      normal=normalize(normal-sign(detKit)*gradKit/max(abs(detKit),1e-8));
    `)
  }
}
