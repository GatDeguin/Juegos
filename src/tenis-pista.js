// Desgaste en metros de cancha, horneado antes de pintar las líneas.
// Compartir semilla entre color y rugosidad del acrílico evita que un
// cambio de sede altere el dibujo o el azar de la simulación.
export function footwork(ctx,surface,scale,baseline,rough=false){
  const clay=surface==='arcilla',grass=surface==='pasto'
  let seed=clay?761:grass?851:371
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const dark=rough?'#282828':clay?'#571d10':grass?'#634427':'#0b2134'
  const edge=rough?'#dfdfdf':clay?'#f6ba88':grass?'#d3bf77':'#96bbcd'
  ctx.save()
  ctx.translate(9*scale,18*scale);ctx.scale(scale,scale)
  ctx.lineCap='round'
  for(const side of [-1,1])for(let i=0;i<184;i++){
    const direction=next()<.5?-1:1, lateral=direction*(.16+next()**1.5*4.44)
    const depth=i%6===0?5.25+next()*2.4:i%3===0?7.2+next()*3.7:baseline+.14+(next()+next()-1)*2.66
    const drag=(.086+next()**2*.48)*(clay?1.98:grass?.52:1)
    const bend=(next()-.5)*.13,pressure=(.19+next()*.28)*(clay?.93:grass?.68:.73)
    ctx.save()
    ctx.translate(lateral,side*depth)
    ctx.rotate((direction<0?Math.PI:0)+side*direction*(next()-.42)*1.38)
    // La goma arrastra partículas a un lado. En arcilla el borde
    // se acumula al final de un barrido más largo.
    for(let j=0;j<6;j++){
      const shift=(j-2.5)*.016
      const start=next()*.22*drag, end=drag*(.76+next()*.24)
      ctx.strokeStyle=j===0||j===5?edge:dark
      ctx.globalAlpha=pressure*(.26+.62*next())*(rough?1.55:1)
      ctx.lineWidth=.012+next()*.015
      ctx.beginPath();ctx.moveTo(start,shift)
      ctx.quadraticCurveTo(.49*drag,shift+bend,end,shift+bend*.41)
      ctx.stroke()
    }
    ctx.globalAlpha=pressure*(grass?.55:.78)
    ctx.strokeStyle=clay?edge:dark
    ctx.lineWidth=.012
    ctx.beginPath();ctx.arc(drag-.037,bend*.45,.062,-1.16,.42+next());ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

// La misma altura alimenta la geometría y la oclusión por paralaje. El relieve
// no mueve las coordenadas reglamentarias de las líneas ni las del rebote.
export function dressSurface(T,court,heights){
  const mat=court.material,original=mat.onBeforeCompile,base=mat.customProgramCacheKey()
  const depth={value:0},tile={value:null},layers={value:0},finish={value:0}
  const planes=new Map([['bajo',court.geometry]])
  mat.customProgramCacheKey=()=>base+'.relieve'
  mat.onBeforeCompile=sh=>{
    original(sh)
    Object.assign(sh.uniforms,{uHeight:tile,uRelief:depth,uSteps:layers,uFinish:finish})
    sh.fragmentShader='uniform sampler2D uHeight; uniform float uRelief; uniform float uSteps; uniform float uFinish;\n'+sh.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 uvDetail=vNormalMapUv;
        vec3 ray=cameraPosition-vArena;
        float weight=1.-smoothstep(2.4,7.6,length(ray));
        vec2 gradX=dFdx(uvDetail),gradY=dFdy(uvDetail);
        // La pintura porosa del cemento, los barridos de arcilla y las
        // franjas de corte tienen escalas diferentes a la de los mapas normales.
        vec2 ground=vArena.xz;
        vec2 axis=mat2(.93,.367,-.367,.93)*ground;
        float worn=exp(-.37*pow(abs(abs(ground.y)-11.44),2.))*exp(-.065*ground.x*ground.x);
        vec2 rub=vec2(axis.x*.165,axis.y*1.3);
        float patchiness=texture2D(uHeight,rub).r-.5;
        float brushed=texture2D(uHeight,ground*.074).r-.5;
        float track=smoothstep(-.36,.36,sin(ground.y*1.43+brushed*.34));
        float abraded=clamp(worn*(.46+patchiness),0.,1.);
        if(uFinish>1.5){
          diffuseColor.rgb*=vec3(.96,.93,.92)+vec3(.11,.15,.10)*track;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.39,.91,.66),abraded);
        }else if(uFinish>.5){
          diffuseColor.rgb*=1.+.28*brushed+.26*patchiness+.14*abraded;
          // Granulado fino y huellas del cepillo a contraluz. Atenuar por
          // derivadas para que los granos subpíxel no titilen al correr.
          vec2 uvGrit=ground*vec2(1.72,1.41);
          float clay=texture2D(uHeight,uvGrit).r;
          float rake=texture2D(uHeight,axis*vec2(.084,1.88)).r-.5;
          float detail=weight*(1.-smoothstep(.003,.02,length(fwidth(uvGrit))));
          diffuseColor.rgb*=1.+detail*(.49*(clay-.5)+.22*rake);
          roughnessFactor+=detail*(.28*(clay-.5)-.1*rake);
        }else{
          // En cemento se pule el granulado de pintura en apoyos laterales.
          // Las frenadas siguen las dos diagonales de fondo sin repetir una
          // cuadrícula de desgaste en la zona de la red o fuera de la pista.
          vec2 lane=vec2(ground.x*sign(ground.y),abs(ground.y)-12.12);
          float brake=abs(abs(lane.x+.24*sin(2.9*lane.y))-(2.52+.31*lane.y));
          float cut=exp(-.62*brake*brake-.82*lane.y*lane.y);
          float pivot=exp(-1.9*pow(abs(abs(lane.x)-.89),2.)-2.84*lane.y*lane.y);
          float traffic=clamp(.61*cut+.72*pivot+.5*abraded,0.,1.);
          vec2 sole=vec2(lane.x+.38*lane.y,lane.y-.38*lane.x);
          float drag=texture2D(uHeight,sole*vec2(.024,.113)).r-.5;
          float paint=texture2D(uHeight,axis*vec2(.62,.83)).r-.5;
          float polish=traffic*(.8+.45*drag);
          // Medias lunas de goma, orientadas con la frenada de fondo.
          vec2 local=axis*vec2(2.14,2.65);
          vec2 pad=fract(local)-.5;
          float trackId=texture2D(uHeight,(floor(local)+.5)*.127).r;
          float arc=abs(length(pad+vec2(.03,.09))-.31);
          float rubber=(1.-smoothstep(.012,.087+fwidth(arc),arc))*smoothstep(.02,.19,pad.y)
            *smoothstep(.46,.72,trackId)*worn*(1.-smoothstep(.018,.17,fwidth(arc)));
          diffuseColor.rgb*=1.-rubber*(.32+.26*drag);
          roughnessFactor+=.16*rubber;
          roughnessFactor+=.11*paint*weight-.135*polish;
          diffuseColor.rgb*=1.+.17*brushed+.13*patchiness+.19*paint*weight;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.23,1.145,1.086),polish);
        }
        roughnessFactor=clamp(roughnessFactor-.16*abraded+.09*patchiness,.32,1.);
        float hollow=0.;
        if(weight>0. && uSteps>0.){
          float stepH=1./uSteps;
          vec2 delta=uRelief*weight*vec2(ray.x,-ray.z)/(max(ray.y,.16*length(ray))*uSteps);
          float sampleH=1.-textureGrad(uHeight,uvDetail,gradX,gradY).r;
          float z=0.,prior=sampleH;
          for(int i=0;i<10;i++){
            if(z>=sampleH)break;
            prior=sampleH-z;
            uvDetail-=delta;
            z+=stepH;
            sampleH=1.-textureGrad(uHeight,uvDetail,gradX,gradY).r;
          }
          float over=z-sampleH;
          uvDetail+=delta*over/max(.0001,over+prior);
          hollow=weight*max(0.,sampleH-.38);
          diffuseColor.rgb*=1.-.21*hollow;
          roughnessFactor=min(1.,roughnessFactor+.12*hollow);
        }
        `+T.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv','uvDetail'))
  }
  return (surface,tier)=>{
    const high=tier==='alto',on=tier!=='bajo'
    const scale=surface==='pasto'?.0037:surface==='arcilla'?.0026:.00105
    finish.value=surface==='pasto'?2:surface==='arcilla'?1:0
    const map=heights[surface]
    layers.value=high?10:on?5:0;tile.value=map
    depth.value=scale*map.repeat.x/18
    const key=on?tier+surface:'bajo'
    if(!planes.has(key)){
      const n=high?144:66,g=new T.PlaneGeometry(18,36,n,n*2)
      const {position,uv}=g.attributes,canvas=map.image,w=canvas.width,h=canvas.height
      const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data
      for(let i=0;i<position.count;i++){
        const u=Math.floor(uv.getX(i)*w*map.repeat.x)%w
        const v=Math.floor((1-uv.getY(i))*h*map.repeat.y)%h
        position.setZ(i,(pixels[4*(u+v*w)]/255-.5)*scale*.9)
      }
      g.computeVertexNormals();planes.set(key,g)
    }
    court.geometry=planes.get(key)
  }
}

// Fragmentos de césped o arcilla. Las instancias ruedan, pierden momento en
// cada choque y se asientan. El mismo conjunto se reutiliza durante el partido.
export function debris(T,scene,state,reduced){
  const count=160,pool=Array.from({length:count},()=>({life:0}))
  const obj=new T.Object3D(),mat=new T.MeshStandardMaterial({roughness:.94})
  const bits=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat,count)
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage);bits.frustumCulled=false;bits.count=0
  bits.name='Partículas de superficie';bits.receiveShadow=true
  const shade=new T.InstancedMesh(new T.CircleGeometry(1,8).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,opacity:.24,color:0x240d08,depthWrite:false}),count)
  shade.frustumCulled=false;shade.count=0;shade.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(bits,shade)
  let index=0,seed=7
  const c=new T.Color(),rnd=(a,b)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  return {
    clear(){bits.count=shade.count=index=0;for(const p of pool)p.life=0},
    emit(x,z,vx,vz,force,shear=0,at=null){
      const grass=state.surface==='pasto'
      if(reduced||state.surface==='duro'||state.gfx==='bajo'||force<1)return
      seed=(x*65536|0)^(z*71923|0)^(force*32768|0)
      const burst=Math.min(1,shear/7),speed=Math.hypot(vx,vz)||1
      const dx=vx/speed,dz=vz/speed
      const amount=Math.min(grass?25:41,5+force*(1+burst*2.8))
      for(let i=0;i<amount;i++){
        const p=pool[index++%count]
        const along=rnd(-.026,.045),across=rnd(-.026,.026)
        const jet=rnd(-.25,.8)+burst*rnd(.2,3.4),fan=rnd(-1,1)*(.56+burst*.83)
        Object.assign(p,{x:x+along*dx+across*dz,y:.009,z:z+along*dz-across*dx,at,
          vx:dx*jet+dz*fan,vy:rnd(.24,1.3)+force*rnd(.014,.084),vz:dz*jet-dx*fan,
          rot:rnd(-3,3),omega:rnd(-47,47),life:rnd(.62,1.46),grass,
          size:grass?rnd(.003,.008):rnd(.0012,.0047),shade:rnd(.52,2.1)})
      }
    },
    tick(dt,wind,time){
      let n=0,ns=0
      for(const p of pool){
        if(p.life<=0)continue
        const elapsed=p.at==null?dt:Math.max(0,time-p.at)
        p.at=null;p.life-=elapsed
        const steps=Math.ceil(elapsed*240-1e-8)
        for(let i=0;i<steps;i++){
          const h=elapsed/steps,drag=p.grass?.89:.16
          p.vx+=(wind.x*.32-p.vx)*drag*h;p.vz+=(wind.z*.32-p.vz)*drag*h
          p.vy-=9.81*h;p.x+=p.vx*h;p.y+=p.vy*h;p.z+=p.vz*h;p.rot+=p.omega*h
          if(p.y<p.size*.49){
            p.y=p.size*.49;p.vy=-.29*p.vy;p.vx*=.69;p.vz*=.69;p.omega*=.57
          }
        }
        const r=p.size*Math.min(1,Math.max(0,p.life)*5)
        obj.position.set(p.x,p.y,p.z);obj.rotation.set(p.rot,p.rot*.7,p.z)
        obj.scale.set(r*(p.grass?2.37:1.06),r*.47,r*.74);obj.updateMatrix()
        bits.setMatrixAt(n,obj.matrix)
        bits.setColorAt(n++,c.set(p.grass?0x74a343:0xb75b32).multiplyScalar(p.shade))
        if(p.y<.088){
          const k=r*(1-p.y/.088)
          obj.position.set(p.x,.002,p.z);obj.rotation.set(0,p.rot,0)
          obj.scale.set(k*(p.grass?2.3:1.45),1,k);obj.updateMatrix()
          shade.setMatrixAt(ns++,obj.matrix)
        }
      }
      shade.count=ns;shade.visible=ns>0
      if(ns)shade.instanceMatrix.needsUpdate=true
      bits.count=n;bits.visible=n>0
      if(n){bits.instanceMatrix.needsUpdate=true;bits.instanceColor.needsUpdate=true}
    }
  }
}
