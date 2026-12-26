import * as T from 'three'
import {TAU,random} from './geometry.js'
import {Metalwork,gold,gem,bronze} from './metalwork.js'
import {pearl} from './pearl.js'
import {goal} from './game.js'

const {sin,cos,PI,pow,abs}=Math
const bright=gold(0xffdc73),warm=gold(0xd38a25),dark=bronze(0x81441a)

function mint(root,material,rand){
  const g=new Metalwork()
  g.disc(0,0,0,.076,.016,warm,18)
  g.disc(0,0,.008,.065,.004,gold(0xe9ae3c),18)
  g.rim(0,0,.008,.068,.004,bright,18)
  for(let i=0;i<8;i++)g.at(0,0,.011,0,0,i*PI/4,()=>{
    g.face([[-.01,.009,0],[0,i%2?.038:.055,0],[0,0,.005]],bright)
    g.face([[.01,.009,0],[0,i%2?.038:.055,0],[0,0,.005]],warm)
  })
  const n=490,pose=new T.Object3D(),tint=new T.Color()
  const coins=new T.InstancedMesh(g.build(),material,n)
  root.add(coins)
  let count=0
  function coin(x,y,z,rx,ry,s,value){
    pose.position.set(x,y,z)
    pose.rotation.set(rx-PI/2,ry,rand()*TAU,'YXZ')
    pose.scale.setScalar(s)
    pose.updateMatrix()
    coins.setMatrixAt(count,pose.matrix)
    coins.setColorAt(count++,tint.setRGB(value,value*(.83+.25*rand()),value))
  }
  for(const side of [-1,1]){
    for(const [a,b,num] of [[.86,-.15,15],[.73,-.24,10],[.91,.078,10],[.65,.011,8],[.56,.26,6]]){
      const x=side*a,z=b+rand()*.056
      const s=.85+rand()*.19
      const top=1.07+num*.013
      for(let i=0;i<num;i++)coin(x+rand()*.013,top-.021*i*s,z+rand()*.012,.03,.02,s,.93-.02*i)
    }
  }
  // Cover the bottom of the pile with overlapping pieces before scattering
  // the top layer, so the corners are full even from steep viewing angles.
  for(let i=0;i<11;i++)for(let j=0;j<18;j++){
    const x=(j-8.5)*.119+rand()*.02,z=(i-5)*.111
    const y=.994+.045*rand()+.069*(1.-x*x)
    coin(x,y,z,.12+rand()*.42,.24*x,1.09+rand()*.19,.69+.27*rand())
  }
  while(count<n){
    const x=(rand()-.5)*1.98,z=(rand()-.5)*1.047
    const y=1.12-.143*x*x-.36*z*z+.126*rand()
    const a=rand()*TAU,lean=.05+rand()**1.76*.98
    coin(x,y,z,lean*cos(a)+.44*z,lean*sin(a),.75+.48*rand(),.64+.42*rand())
  }
}

// Crown and pavilion are separate flat facets, with a small bevel at the girdle.
function jewel(g,x,y,z,r,color,angle,rand){
  g.at(x,y,z,-.41+rand()*.66,rand()-.5,angle,()=>{
    const point=(i,h,rho)=>{
      const a=i*TAU/9
      return [r*rho*cos(a),r*h,r*rho*sin(a)]
    }
    const table=[]
    for(let i=0;i<9;i++){
      const v=point(i,.089,1),w=point(i+1,.089,1),a=point(i+.5,.576,.52),b=point(i+1.5,.576,.52)
      g.face([v,w,a],gem(color,.87+rand()*.49))
      g.face([w,b,a],gem(color,.74+rand()*.33))
      g.face([v,w,point(i,-.66,.001)],gem(color,.56+rand()*.49))
      table.push(a)
    }
    g.face(table,gem(color,.99))
  })
}
function diadem(group,material,uniforms){
  const g=new Metalwork()
  // Raised fluting and a scalloped outer lip on a concave, gilt shell.
  const ribs=15
  function fan(u,t){
    const wave=sin(PI*u*ribs),f=2*u-1
    const a=f*1.177,crest=wave*wave
    const length=(1.142-.397*pow(abs(f),2.16)+.029*crest)*t
    const x=.952*length*sin(a),y=length*cos(a)
    const z=.23*f*f*t-.179*sin(t*PI)+.049*crest*t+.0026*sin(t*128)*t
    return [x,y,z,gold(0xf1ae44,(.64+.36*crest+.109*t)*(.85+.13*sin(4*t)))]
  }
  g.patch(ribs*16,42,(u,t)=>fan(u,t),false)
  const lip=[]
  for(let i=0;i<=ribs*12;i++){
    const [x,y,z]=fan(i/(ribs*12),1)
    lip.push([x,y,z,.015])
    if(i%12===6)g.oval(x*.927,y*.927,z-.007,.02,.02,.021,bright)
  }
  g.tube(lip,bright,10,[0,0,1])
  for(let i=1;i<ribs;i++){
    const path=[]
    for(let j=0;j<=21;j++){
      const [x,y,z]=fan(i/ribs,.05+j*.045)
      path.push([x,y,z,.005+.00024*j])
    }
    g.tube(path,gold(0xffca5c),7)
  }
  g.disc(0,.532,-.024,.312,.073,dark,48)
  g.rim(0,.532,.032,.302,.014,bright,58)
  g.rim(0,.532,.046,.262,.027,warm,58)
  for(let i=0;i<44;i++){
    const a=i*TAU/44
    g.oval(.266*sin(a),.532+.266*cos(a),.065,.014,.014,.013,bright,8,6)
  }
  // One large central pearl and four on either side, matching the nine pickups.
  const nacre=pearl(uniforms)
  for(let i=0;i<goal;i++){
    const p=i===0?nacre:nacre.clone(),j=Math.ceil(i/2),side=i%2?1:-1
    const x=(.175+.154*j)*side,y=.373-.056*j+.048*cos(j*1.64),z=.175+.034*j
    const r=.094-.0065*j
    if(i===0){
      p.position.set(0,.534,.131)
      p.scale.setScalar(.234/.49)
    }else{
      p.position.set(x,y,z)
      p.scale.setScalar(r/.49)
      g.disc(x,y,z-.033,r*1.28,.082,warm,25)
      g.rim(x,y,z,r*1.12,.011,bright,26)
    }
    group.add(p)
  }
  for(const side of [-1,1]){
    const chain=[]
    for(let j=0;j<26;j++){
      const t=j/25,x=(.01+.804*t)*side,y=.36-.272*t+.045*cos(8*t)
      chain.push([x,y,.098+.201*t,.027])
      if(j%2)g.oval(x,y-.043,.138+.212*t,.024,.024,.023,bright,10,7)
    }
    g.tube(chain,warm,10)
  }
  // The lower valve curves around the foot of the setting.
  g.patch(ribs*10,22,(u,v)=>{
    const [x,y,z,c]=fan(u,v)
    return [x*.89,.244-.236*v-z*.44,y*.439,c]
  },false)
  g.mesh(group,material)
}

function lightInWater(root,rand,uniforms){
  const beams=new T.BufferGeometry(),positions=[],attr=[]
  for(let i=0;i<19;i++){
    const angle=(rand()-.5)*1.91,w=.024+.23*rand(),z=-.21+.48*rand(),h=1.15+1.46*rand()
    const x=(rand()-.5)*1.38
    for(const [side,t] of [[-1,0],[1,0],[-1,1],[1,0],[1,1],[-1,1]]){
      positions.push(x+sin(angle)*t*h+side*w*(.25+t),1.03+cos(angle)*h*t,z)
      attr.push(side,t,i)
    }
  }
  beams.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  beams.setAttribute('ray',new T.Float32BufferAttribute(attr,3))
  const state={time:uniforms.time,amount:{value:0}}
  const glow={uniforms:state,transparent:true,blending:T.AdditiveBlending,depthWrite:false}
  const shafts=new T.Mesh(beams,new T.ShaderMaterial({...glow,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec3 ray; varying vec3 uvw; uniform float time;
      void main(){
        uvw=ray;
        vec3 p=position;
        p.x+=sin(.78*time+ray.z*4.)*ray.y*.149;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 uvw; uniform float amount,time;
      void main(){
        float f=pow(max(0.,1.-abs(uvw.x)),2.)*(1.-uvw.y)*(1.-uvw.y);
        f*=.83+.37*sin(2.15*time+uvw.z);
        gl_FragColor=vec4(1.,.595,.108,amount*f*.56);
      }`
  }))
  root.add(shafts)
  const glints=new T.BufferGeometry(),stars=[],offsets=[]
  for(let i=0;i<69;i++){
    stars.push((rand()-.5)*1.99,1.086+rand()*.27,(rand()-.5)*.98)
    offsets.push(rand()*6,rand(),i<15?0:1)
  }
  glints.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  glints.setAttribute('seed',new T.Float32BufferAttribute(offsets,3))
  const sparks=new T.Points(glints,new T.ShaderMaterial({...glow,
    vertexShader:`attribute vec3 seed;uniform float time,amount;
      varying float value,star;
      void main(){
        float a=fract(seed.x+time*(.185+seed.y*.186));
        vec3 p=position;
        p.y+=seed.z*(a*1.92-.16);
        p.x+=.056*sin(seed.y*48.+2.*time)*seed.z;
        vec4 v=modelViewMatrix*vec4(p,1.);
        star=1.-seed.z;
        value=amount*mix(pow(max(0.,sin(a*3.14159)),16.),sin(a*3.14159),seed.z);
        gl_Position=projectionMatrix*v;
        gl_PointSize=(star*26.+4.+seed.y*7.)*value*2.48/-v.z;
      }`,
    fragmentShader:`varying float value,star;
      void main(){
        vec2 d=abs(gl_PointCoord-.5);
        float r=length(d);
        float k=pow(max(.0,1.-r*2.),3.);
        k+=star*exp(-53.*min(d.x,d.y))*(1.-smoothstep(.0,.49,r));
        gl_FragColor=vec4(2.4,1.58,.355,k*value);
      }`
  }))
  root.add(sparks)
  return k=>{state.amount.value=k;shafts.visible=sparks.visible=k>.01}
}

export function hoard(root,material,uniforms){
  const rand=random(9817),treasure=new T.Group(),relic=new T.Group()
  root.add(treasure)
  treasure.add(relic)
  const coins=material.clone()
  coins.uniforms=material.uniforms
  mint(treasure,coins,rand)
  const g=new Metalwork()
  g.plate(0,.852,0,2.247,.205,1.284,.023,bronze(0x331c11))
  const colors=[0x00edce,0x1683fe,0xe32450,0x9229d6,0x11c28d,0xb70024]
  for(let i=0;i<34;i++){
    const x=(i%2?1:-1)*(.27+rand()*.717),z=rand()*.969-.476
    const y=1.206-.138*x*x-.36*z*z
    jewel(g,x,y,z,.046+rand()*.055,colors[i%6],rand()*PI,rand)
  }
  for(const side of [-1,1]){
    jewel(g,side*.745,1.217,.172,.146,side===1?0xb41846:0x17d5b6,.42*side,rand)
    jewel(g,side*.414,1.157,.492,.093,side===1?0x068fcd:0xe30d4a,.4,rand)
  }
  g.mesh(treasure,material)
  diadem(relic,material,uniforms)
  const rays=lightInWater(treasure,rand,uniforms)
  return (time,lift,angle)=>{
    treasure.visible=angle>.001
    const u=T.MathUtils.smoothstep(time,.37,1.91)
    const flash=Math.exp(-3.7*(time-1.34)**2)
    relic.position.set(0,.87+.212*u,-.05+.057*u)
    relic.rotation.x=-1.34+1.05*u
    relic.scale.setScalar(.63+.37*u)
    rays(.15*lift+angle*(.55+flash*.92))
  }
}
