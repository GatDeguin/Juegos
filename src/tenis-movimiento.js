// Desvíos de la pose objetivo. Los motores restauran la postura antes de resolver
// los codos, muñecas y rodillas. Se graban los ángulos, incluso para cámara lenta.
const limit=(x,m)=>Math.min(m,Math.max(-m,x))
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
      const strength=.46+p.strike.pw
      dyn.dy-=p.strike.side*p.side*strength*1.85
      dyn.dz-=strength*.82
      dyn.dh+=strength*3.4
    }
  }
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

// El cuello queda fijo. La fase del borde libre sigue el reloj de la repetición.
export function sportsFabric(T,mat,rig){
  const before=mat.onBeforeCompile,baseKey=mat.customProgramCacheKey()
  const u=rig.fabric={uDrape:{value:new T.Vector3()},uBand:{value:new T.Color(rig.opts.trim??0x192e44)},
    uDesign:{value:rig.opts.pattern||0}}
  mat.customProgramCacheKey=()=>baseKey+'.tejido'
  mat.onBeforeCompile=sh=>{
    before(sh)
    Object.assign(sh.uniforms,u)
    sh.vertexShader='uniform vec3 uDrape; varying vec2 vKit;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vKit=vec2(position.x,uv.y*.5);
      float hem=1.-smoothstep(.045,.63,vKit.y);
      float ripple=sin(uv.x*16.66667+uv.y*9.-uDrape.x*7.);
      transformed+=hem*(vec3(.011*uDrape.y,.004*ripple*uDrape.z,.005*abs(uDrape.y))+
        objectNormal*(.0025+.004*ripple*(.25+abs(uDrape.y)+uDrape.z*.44)));
    `)
    sh.fragmentShader='uniform vec3 uBand;uniform float uDesign;varying vec2 vKit;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      float stripe=abs(vKit.y-.64+vKit.x*.59);
      float band=1.-smoothstep(.062,.068,stripe)+.86*(1.-smoothstep(.006,.011,abs(stripe-.092)));
      float fade=smoothstep(.23,.97,vKit.y);
      float pin=1.-smoothstep(.011,.016,abs(vKit.y-.072));
      float crest=1.-smoothstep(.012,.016,abs(vKit.x-.092)+abs(vKit.y-.774)*.34);
      float dye=uDesign<.5?0.:uDesign<1.5?band:.83*(1.-fade);
      diffuseColor.rgb=mix(diffuseColor.rgb,uBand,max(crest,max(pin,dye)));
      #include <color_fragment>
    `)
  }
}
