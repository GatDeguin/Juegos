import * as T from 'three'
import {Sculpt,tint,TAU,random} from './geometry.js'
import {height} from './game.js'
import {fragments} from './fracture.js'
import {jellyfish} from './jelly.js'
import {pearl} from './pearl.js'

function refill(){
  return new T.Mesh(new T.SphereGeometry(.61,42,28),new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec3 N;
      void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 N;uniform float time;
      void main(){
        vec3 n=normalize(N);
        float rim=max(.0,1.-abs(n.z));
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float light=max(0.,dot(n,normalize(vec3(-.49,.58,.8))));
        float secondary=max(0.,dot(n,normalize(vec3(.36,-.75,.58))));
        float shine=1.6*pow(light,70.)+.26*pow(light,11.)+.36*pow(secondary,57.);
        float ripple=sin(r.x*19.+sin(6.*r.z+time*.75)+1.8*sin(r.y*8.));
        float sky=smoothstep(.22,.78,r.y+.036*ripple);
        float film=rim*rim;
        vec3 c=mix(vec3(.025,.44,.54),vec3(.47,1.,.85),film+sky*.21)+shine;
        gl_FragColor=vec4(c,.195+.72*film+.36*sky+shine);
      }`
  }))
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
  const pieces=fragments(scene),medusa=jellyfish(make)
  const glow=bloom()
  const gold=new T.MeshBasicMaterial({color:0xffe383})
  const white=new T.MeshBasicMaterial({color:0xfffbee})
  const halo=new T.TorusGeometry(.89,.017,7,72)
  const shard=new T.OctahedronGeometry(.105)
  function create(kind){
    const jelly=kind==='jelly',air=kind==='air'
    const group=new T.Group(),body=jelly?medusa():air?refill():pearl(uniforms)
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
    if(air){
      const g=new Sculpt(),c=tint(0xb1fff6)
      for(const e of [-1,1])g.tube([[e*.24,0,.62,.05],[0,0,.62,.05],[0,e*.24,.62,.05]],c,8)
      spinner.add(new T.Mesh(g.build(),new T.MeshBasicMaterial({color:0xdcfffc,side:T.DoubleSide})))
    }
    group.add(spinner)
    scene.add(group)
    return {group,body,spinner,light}
  }
  const pool={air:[create('air')],pearl:[create('pearl')],jelly:[create('jelly'),create('jelly')]}
  // Keep a brief spray of light where the pearl was when it was picked up.
  const sparks=new T.InstancedMesh(shard,white.clone(),36)
  sparks.frustumCulled=false
  const spark=new T.Object3D()
  scene.add(sparks)
  return g=>{
    const {pickup}=g
    const age=pickup?(g.time+(g.chest?.time||0)-pickup.time)/.52:1
    pieces(pickup,age)
    sparks.visible=age<1
    if(sparks.visible){
      sparks.material.color.setHex(pickup.kind==='air'?0x98fff4:0xffe491)
      sparks.position.set(pickup.x,pickup.y,-1.65)
      for(let i=0;i<sparks.count;i++){
        const angle=i*2.4,r=(.25+(i%7)*.14)*Math.sqrt(age)
        spark.position.set(r*Math.cos(angle),r*Math.sin(angle)+age*.24,r*.33*Math.cos(i*5))
        spark.rotation.z=angle+age
        spark.scale.set(.37,.14,.13).multiplyScalar((1-age)**2)
        spark.updateMatrix()
        sparks.setMatrixAt(i,spark.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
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
      let size=Math.min(1,(z+29)/9,-z*.74)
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
      }else if(o.kind==='air')body.material.uniforms.time.value=t
      if(o.kind==='pearl'){
        spinner.rotation.z=t*.76
        light.scale.setScalar(4.1+Math.sin(t*3.2)*.5)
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
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const uniforms={t:{value:0},z:{value:0},scale:{value:700}}
  const mat=new T.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`uniform float t,z,scale;
      attribute float size;varying float opacity;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+6.+t*size*11.,16.)-6.;
        p.x+=.22*sin(t+p.y);
        p.z=-mod(-p.z-z,32.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        opacity=smoothstep(.2,1.4,-v.z)*(1.-smoothstep(9.,26.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(size*scale/-v.z,1.,14.);
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.66,.94,1.,opacity*.68*(1.-smoothstep(.12,.5,d)));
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
  function update(t,distance,h){
    uniforms.t.value=t;uniforms.z.value=distance;uniforms.scale.value=h
  }
  return {seeds,update}
}
