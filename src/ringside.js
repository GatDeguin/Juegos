import * as T from 'three'

// A staggered lower stand between the apron and the high, painted gallery.
// One instanced draw. A reaction propagates from ringside to the rear rows.
export function ringside(scene){
  const base=new T.SphereGeometry(1,9,7)
  let seed=92
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const choose=l=>l[Math.floor(random()*l.length)]
  const skin=[0xe9b298,0x784836,0xf2cfaa,0x935a41,0xbe7e5f,0xe2a77a]
  const clothes=[0x53678a,0x304872,0x653a37,0x74665c,0x203344,0x918a7e,0x444450,0x192133,0x294453]
  const anchor=[],body=[],tint=[]
  for(let row=0;row<4;row++){
    const radius=8.46+.51*row
    for(let j=-21;j<=21;j++){
      if(Math.abs(j)===11||random()<.09)continue
      const angle=(j+.43*(row%2)+random()*.41)*.074
      const y=.45+row*.378+random()*.36
      const mask=choose(skin),coat=choose(clothes),hair=choose([0x201e22,0x312422,0x1c1717,0x716056])
      const size=.71+random()*.32,time=random()*64,amplitude=random()
      const side=Math.sin(angle),front=Math.cos(angle)
      function part(id,color){
        anchor.push(radius*side,y,3.7-radius*front,angle)
        body.push(id,size,time,amplitude)
        const c=new T.Color(color)
        tint.push(c.r,c.g,c.b)
      }
      part(0,coat);part(1,mask)
      if(random()<.91)part(2,hair)
      for(const k of [-1,1]){
        part(k*3,coat);part(k*4,mask);part(k*5,mask)
      }
    }
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',base.attributes.position)
  g.setIndex(base.index)
  for(const [name,v,n] of [['anchor',anchor,4],['body',body,4],['tint',tint,3]])
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(v),n))
  g.instanceCount=body.length/4
  const uniforms={clock:{value:0},reaction:{value:0},energy:{value:0},mood:{value:new T.Color()}}
  const mat=new T.ShaderMaterial({uniforms,
    vertexShader:`
    uniform float clock,reaction,energy;
    uniform vec3 mood;
    attribute vec4 anchor,body;
    attribute vec3 tint;
    varying vec3 vColor,vFace;
    void main(){
      float id=abs(body.x),s=sign(body.x),p=body.z,t=clock*(.91+body.w*.53)+p;
      float lag=.084+.11*fract(p)+.09*anchor.y;
      float u=max(0.,reaction-lag);
      float clap=energy*(1.-exp(-13.*u))*exp(-1.96*u)*(.21+1.25*body.w);
      float cheer=clap+.46*smoothstep(.93,.999,sin(t*1.21))*body.w;
      float lean=.041*sin(t)+.042*(body.w-.5);
      vec3 center=vec3(0.),r=vec3(.174+.054*body.w,.34,.123+.042*body.w);
      if(id==1.||id==2.){
        center=vec3(lean,.401,.069+.041*cos(t));
        r=vec3(.075+.021*body.w,.112+.012*fract(p),.097);
        if(id==2.){
          float longHair=smoothstep(.69,.9,fract(.14*p));
          center+=vec3(0.,.073-.061*longHair,-.038-.033*longHair);
          r=vec3(.1+.016*body.w,.056+.028*body.w+.085*longHair,.117);
        }
      }
      vec3 local;
      if(id>=3.){
        float gesture=cheer+.12*cos(p+t+s);
        vec3 a=vec3(s*.171,.161,.018);
        vec3 b=vec3(s*(.227+.045*gesture),-.106+.38*gesture,.19);
        vec3 c=vec3(s*(.102+.07*sin(t*5.)+.139*gesture),.069+.59*gesture,.33-.18*gesture);
        vec3 from=id==3.?a:b,to=id==3.?b:c;
        vec3 axis=normalize(to-from),across=normalize(cross(axis,vec3(1.,0.,0.)));
        float radius=id==3.?.067:.046;
        local=mix(from,to,.5+.54*position.y)+radius*(position.x*across+position.z*cross(axis,across));
        if(id==5.)local=c+position*vec3(.052,.071,.05);
      }else{
        vec3 shape=position;
        if(id==0.)shape.x*=1.+.32*position.y;
        if(id==1.)shape.x*=.94+.15*position.y;
        local=center+r*shape;
      }
      local.x+=lean*.52;
      local.y+=.022*sin(t*1.86)+.24*cheer;
      float co=cos(anchor.w),si=sin(anchor.w);
      local.xz=mat2(co,si,-si,co)*local.xz;
      vec3 pt=anchor.xyz+local*body.y;
      float light=.008+.16*pow(max(0.,dot(position,vec3(-.42,.8,.42))),2.);
      float sectionLight=.52+.44*cos(2.5*anchor.x+anchor.y);
      vColor=(tint*light+vec3(.017,.025,.055)*max(0.,position.y))*(.31+.65*sectionLight)*(.83+.33*cheer);
      vColor*=vec3(.66,.74,.98);
      vFace=vec3(position.xy,id==1.?position.z:-1.);
      float faceLine=smoothstep(.1,.6,position.z);
      if(id==1.){
        float brow=1.-smoothstep(.05,.24,length(vec2(abs(position.x)-.36,position.y-.08)));
        float chin=1.-smoothstep(.04,.18,length(vec2(position.x*.51,position.y+.34)));
        vColor*=1.-faceLine*(.84*brow+.56*chin);
      }
      vColor+=mood*(.009+.005*anchor.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }`,
    fragmentShader:`varying vec3 vColor,vFace;
      void main(){
        vec3 col=vColor*.65;
        if(vFace.z>.12){
          vec2 p=vec2(abs(vFace.x),vFace.y);
          float sockets=1.-smoothstep(.06,.21,length((p-vec2(.38,.08))*vec2(.74,1.26)));
          float lips=1.-smoothstep(.025,.13,length((p-vec2(.0,-.42))*vec2(.43,1.)));
          float bridge=1.-smoothstep(.03,.19,length((p-vec2(0.,-.12))*vec2(1.1,.56)));
          col=col*(1.-.82*sockets-.66*lips+.48*bridge)+vec3(.002,.001,.0008)*vFace.z;
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`})
  const spectators=new T.Mesh(g,mat)
  spectators.name='Platea de Pulso';spectators.frustumCulled=false
  scene.add(spectators)
  return (w,f,reduced)=>{
    spectators.visible=!!f&&!w.inGym&&w.arena.root.visible&&w.quality!==0
    if(!spectators.visible)return
    const a=f.duel.last,b=f.duel.homeHit
    const hit=!a||b?.frame>a.frame?b:a
    uniforms.clock.value=reduced?0:f.frame/60
    uniforms.mood.value.set([0x4967a3,0x984997,0xad5934][w.arenaId]||0x4967a3)
    uniforms.reaction.value=hit?(f.frame-hit.frame)/60:10
    uniforms.energy.value=!hit||reduced?0:Math.min(1.12,hit.force*(hit.blocked?.23:1))
  }
}
