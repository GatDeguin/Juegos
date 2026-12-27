import * as T from 'three'
import {pickupSize} from './game.js'
import {Sculpt,tint,TAU,random} from './geometry.js'
import {height} from './game.js'
import {jellyfish} from './jelly.js'
import {pearl} from './pearl.js'

// Steel cylinder, rubber boot, retaining straps, first stage and hose.
export function refill(make){
  const g=new Sculpt(),paint=tint(0x19ead2),boot=tint(0x10263a),metal=tint(0xbad1cf)
  const band=(y,h,r,c)=>g.tube([[0,y-h,0,r],[0,y+h,0,r]],c,32)
  g.tube([[0,-.5,0,.001],[0,-.49,0,.17],[0,-.46,0,.2],[0,.31,0,.2],
    [0,.37,0,.19],[0,.414,0,.146],[0,.44,0,.073],[0,.45,0,.001]],paint,32)
  band(-.445,.054,.207,boot)
  for(const y of [-.27,.226]){
    band(y,.04,.211,boot)
    band(y,.012,.214,metal)
  }
  band(.457,.046,.07,metal)
  g.tube([[-.13,.512,0,.045],[.13,.512,0,.045]],metal,16)
  g.tube([[.098,.512,0,.083],[.158,.512,0,.083]],tint(0xff8431),16)
  g.tube([[-.1,.512,0,.024],[-.25,.51,.006,.024],[-.31,.39,.04,.024],
    [-.32,.14,.065,.024],[-.296,-.064,.104,.024],[-.18,-.264,.09,.024]],boot,10)
  for(const [r,z,c] of [[.084,.17,boot],[.065,.19,tint(0xf6ffcc)]]){
    g.oval(0,.004,z,r,r,.05,c,20,12)
  }
  g.tube([[0,-.008,.241,.007],[.031,.032,.235,.006]],boot,6)
  return new T.Mesh(g.build(),make('MARKER'))
}

function bloom(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d'),radial=ctx.createRadialGradient(64,64,1,64,64,64)
  radial.addColorStop(0,'#fff')
  radial.addColorStop(.24,'#ffffffa8')
  radial.addColorStop(.54,'#ffffff42')
  radial.addColorStop(1,'#fff0')
  ctx.fillStyle=radial;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}

export function items(scene,make,uniforms){
  const lamps=uniforms.lamps.value
  const medusa=jellyfish(make)
  const glow=bloom()
  const gold=new T.MeshBasicMaterial({color:0xffe383})
  const white=new T.MeshBasicMaterial({color:0xfffbee})
  const halo=new T.TorusGeometry(.89,.017,7,72)
  const shard=new T.OctahedronGeometry(.105)
  function create(kind){
    const jelly=kind==='jelly',air=kind==='air'
    const group=new T.Group(),body=jelly?medusa():air?refill(make):pearl(uniforms)
    const light=new T.Sprite(new T.SpriteMaterial({
      map:glow,color:jelly?0xff1044:air?0x45fffc:0xffcb52,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,opacity:jelly?.032:air?.067:.157
    }))
    light.scale.setScalar(air?2:3.75)
    group.add(body,light)
    const spinner=new T.Group()
    if(!jelly&&!air){
      spinner.add(new T.Mesh(halo,gold))
      for(let i=0;i<4;i++){
        const a=i*TAU/4
        const star=new T.Mesh(shard,white)
        star.position.set(.89*Math.sin(a),.89*Math.cos(a),0)
        star.scale.set(.6,1.19,.6)
        star.rotation.z=-a
        spinner.add(star)
      }
      for(let i=0;i<12;i++){
        const a=i*2.4
        const star=new T.Mesh(shard,gold)
        star.position.set(Math.sin(a)*1.14,Math.cos(a)*1.14,Math.sin(2*a)*.6)
        star.scale.setScalar(.16+(i%3)*.11)
        spinner.add(star)
      }
    }
    group.add(spinner)
    scene.add(group)
    return {group,body,spinner,light}
  }
  const pool={air:[create('air')],pearl:[create('pearl')],jelly:[create('jelly'),create('jelly')]}
  return g=>{
    const {pickup}=g
    const age=pickup?(g.time-pickup.time)/.52:1
    const used={air:0,pearl:0,jelly:0}
    const goal=g.objects.find(o=>!o.done&&o.kind==='pearl')
    for(const l of lamps)l.w=0
    for(const o of g.objects){
      if(g.chest)break
      const z=g.distance-o.z
      if(o.done||z< -29||z>0)continue
      if(o.kind==='pearl'&&o!==goal)continue
      const list=pool[o.kind],index=used[o.kind]++
      const {group,body,spinner,light}=list[index]??=create(o.kind)
      const t=g.time+o.phase
      group.position.set(o.x,height(o,g.time),z)
      let size=Math.min(1,(z+29)/9,o.kind==='jelly'?-z*.74:pickupSize(o.kind,-z))
      // Keep a refill behind the current objective from occupying the same
      // sight line. Let it resolve as the diver moves off-axis or collects it.
      if(o.kind==='air'&&goal&&goal.z<o.z){
        const ratio=(goal.z-g.distance)/-z
        const clear=Math.hypot(goal.x-g.x-(o.x-g.x)*ratio,height(goal,g.time)-g.y-(group.position.y-g.y)*ratio)
        size*=T.MathUtils.smoothstep(clear,.68,1.45)
      }
      if(o.kind==='air'&&pickup?.kind==='pearl')size*=T.MathUtils.smoothstep(age,0,.36)
      group.scale.setScalar(Math.max(.001,size))
      if(o.kind==='pearl'&&!index)lamps[0].set(group.position.x,group.position.y,z,size*1.37)
      if(o.kind==='jelly'&&index<2)lamps[index+1].set(group.position.x,group.position.y,z,size*(3.25+.62*Math.sin(t*2.78)))
      if(o.kind==='jelly'){
        const seed=Math.sin(o.phase*7.74)
        body.userData.phase.value=o.phase
        body.scale.set(1+.116*seed,1-.13*seed,1+.08*seed)
        body.rotation.set(.105*Math.sin(t*.93),.22*t,.115*Math.cos(1.21*t))
      }else if(o.kind==='air')body.rotation.set(.06,.24*Math.sin(t),.1*Math.cos(.8*t))
      if(o.kind==='pearl'){
        spinner.visible=!g.immersive
        spinner.rotation.z=t*.76
        light.scale.setScalar(g.immersive?1.24:4.1+Math.sin(t*3.2)*.5)
      }
    }
    for(const kind in pool)pool[kind].forEach((o,i)=>o.group.visible=i<used[kind])
  }
}

export function particles(scene){
  const rand=random(11),positions=[],sizes=[]
  for(let i=0;i<1800;i++){
    positions.push(rand()*25-12.5,rand()*16-6,-rand()*32)
    sizes.push(rand()**4*.027+.007)
  }
  // Negative radii identify sediment, with an independent distribution.
  const sand=random(9211)
  for(let i=0;i<460;i++){
    positions.push(6*sand()-3,sand(),-sand()*8)
    sizes.push(-(.007+sand()**2*.024))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const uniforms={t:{value:0},z:{value:0},scale:{value:700},stroke:{value:0},surge:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`uniform float t,z,scale,stroke,surge;
      attribute float size;varying float opacity,dust;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+6.+t*size*11.,16.)-6.;
        p.x+=.22*sin(t+p.y);
        p.z=-mod(-p.z-z,32.);
        dust=step(size,0.);
        if(dust>.5){
          float lift=fract(position.y+t*.58);
          float swell=sin(lift*3.14159);
          p.z=mod(position.z+z,8.)-8.;
          p.x=cameraPosition.x+position.x+.31*swell*sin(5.*p.z+t*2.);
          p.y=-4.13+surge*swell*(1.73+position.y);
        }
        vec4 v=modelViewMatrix*vec4(p,1.);
        float nearby=1.-smoothstep(.28,2.13,length(v.xyz));
        v.x+=nearby*.16*sin(stroke+v.y*3.);
        v.y+=nearby*.13*cos(stroke+v.x*5.);
        opacity=smoothstep(.2,1.4,-v.z)*(1.-smoothstep(9.,26.,-v.z));
        if(dust>.5)opacity*=surge*.58*smoothstep(-4.1,-3.58,p.y)*(1.-smoothstep(4.,7.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(abs(size)*scale/max(.1,-v.z),1.,14.);
      }`,
    fragmentShader:`varying float opacity,dust;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(vec3(.66,.94,1.),vec3(.87,.71,.49),dust),opacity*.68*(1.-smoothstep(.12,.5,d)));
      }`
  })
  const cloud=new T.Points(geo,mat)
  scene.add(cloud)
  // Keep the original positions and size distribution separate from the suspended dust.
  const seeds=[]
  for(let i=0;i<65;i++){
    const r=.02+rand()**2*.12
    seeds.push((i%2?1:-1)*(2.45+rand()*2.7),rand()*12,-rand()*17,r)
  }
  function update(t,distance,h,g){
    uniforms.stroke.value=g.stroke
    const low=T.MathUtils.smoothstep(-g.y,.97,2.35)
    uniforms.surge.value=g.chest?0:low*Math.min(.98,.15*g.speed+.008*Math.hypot(g.vx,g.vy))
    uniforms.t.value=t;uniforms.z.value=distance;uniforms.scale.value=h
  }
  return {seeds,update}
}
