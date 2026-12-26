import * as T from 'three'
import {Sculpt,tint,TAU} from './geometry.js'
import {sewGlove} from './glove.js'

export const accents={gold:[1,.69,.174],aqua:[.22,1.,.82],ember:[1.,.31,.27],pearl:[1.,.94,.81]}
export function glove(watch,lifting=false){
  const g=new Sculpt()
  const rubber=tint(0x10192a),black=tint(0x080e1a),teal=tint(0x215061),trim=tint(0xffae29)
  const steel=tint(0x486b77),glass=tint(0x041728),light=tint(0x8cfff6)
  // Local axes: the wrist is the origin, fingers point down -Z, back of hand faces +Y.
  const along=(path,c,n=16)=>g.tube(path,c,n,[0,1,0])
  along([...(lifting?[[0,-.07,1.25,.143,.14]]:[]),[0,-.035,.32,.086,.078],[0,-.025,.19,.069,.064],[0,-.005,.062,.051,.044],
    [0,0,0,.044,.036],[0,0,-.03,.043,.031]],(t,s)=>s>.72?teal:black)
  along([[0,0,.089,.056,.052],[0,0,.063,.054,.05],[0,0,.025,.05,.043]],rubber)
  for(const z of [.032,.067])along([[0,0,z+.008,.058,.054],[0,0,z,.058,.053]],trim)
  const hand=sewGlove(g)
  if(watch){
    along([[0,0,.083,.059,.053],[0,0,.032,.056,.049]],black)
    const ring=(r,y,c)=>{
      g.tube([[0,y-.007,.057,r],[0,y,.057,r],[0,y+.001,.057,.001]],c,32)
    }
    ring(.044,.05,rubber);ring(.04,.055,steel);ring(.036,.061,glass)
    for(let i=0;i<24;i++){
      const a=i*TAU/24
      const p=r=>[Math.cos(a)*r,.065,.057+Math.sin(a)*r,.0014]
      g.tube([p(.031),p(i%3===0?.024:.028)],i<6?trim:light,5)
    }
    g.tube([[0,.066,.057,.002],[.018,.066,.046,.0013]],trim)
    g.oval(0,.065,.057,.003,.002,.003,light)
  }
  const geometry=g.build()
  hand.bind(geometry)
  const material=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,defines:lifting?{LIFTING:1}:{},
    uniforms:{accent:{value:new T.Vector3(1,.69,.174)},joints:{value:hand.joints},bones:{value:hand.bones}},
    vertexShader:`varying vec3 N,C,P;
    varying vec4 cloth;
    uniform vec3 accent;
    uniform vec4 joints[5],bones[5];
    attribute vec4 panel;
    mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
    void main(){
      P=position;C=color.r>.94&&color.b<.32?accent:color;cloth=panel;
      vec3 p=position,n=normal;
      if(panel.x>.5&&panel.x<5.5){
        int i=int(panel.x)-1;
        vec4 root=bones[i],pose=joints[i];
        float u=panel.y;
        float thumb=i==4?.36:0.;
        p-=root.xyz;
        p.xz=turn(thumb)*p.xz;
        n.xz=turn(thumb)*n.xz;
        float d=.745*root.w;
        mat2 tip=turn(pose.z*smoothstep(.675,.81,u));
        p.yz=tip*(p.yz+vec2(0.,d))-vec2(0.,d);
        d=(i==4?.49:.445)*root.w;
        mat2 middle=turn(pose.y*smoothstep(.37,.53,u));
        p.yz=middle*(p.yz+vec2(0.,d))-vec2(0.,d);
        mat2 base=turn(pose.x*smoothstep(.0,.14,u));
        mat2 fan=turn(-thumb-pose.w*smoothstep(.0,.21,u));
        p.yz=base*p.yz;
        p.xz=fan*p.xz;
        n.yz=base*middle*tip*n.yz;
        n.xz=fan*n.xz;
        p+=root.xyz;
      }
      N=normalMatrix*n;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`uniform vec3 accent;
    varying vec3 N,C,P;
    varying vec4 cloth;
    float line(float d,float r,float aa){return 1.-smoothstep(r-aa,r+aa,abs(d));}
    float noise(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    vec3 fabric(vec3 n,float l,float rim){
      float u=cloth.y;
      float pad=smoothstep(.12,.78,cloth.z);
      float aa=clamp(fwidth(P.z)+.4*fwidth(P.x),.00018,.0018);
      float seam,stitch,mark=0.,crease=0.,cuff=1.;
      vec3 color=mix(vec3(.055,.105,.148),vec3(.118,.304,.357),pad);
      if(cloth.x>5.5){
        cuff=smoothstep(-.01,.05,u);
        float border=.032+.006*sin((u-.048)*52.)-.012*smoothstep(.075,.107,u);
        vec2 sides=vec2(abs(P.x+.002)-border,abs(u-.063)-.033+.28*abs(P.x));
        float panelEdge=max(sides.x,sides.y)-.006+length(max(vec2(0.),min(sides-sides.yx,vec2(0.))+.006));
        panelEdge=max(panelEdge,.04*(.37-cloth.z));
        seam=line(panelEdge,.00081,aa);
        stitch=line(panelEdge+.0021,.00044,aa)*smoothstep(-.18,.48,sin((P.x+P.z)*1365.));
        color=mix(vec3(.053,.108,.15),color,cuff);
        color=mix(color,vec3(.134,.328,.381),1.-smoothstep(-aa,aa,panelEdge));
        // Screen-printed chevrons follow the curved dorsal panel.
        float x=abs(P.x+.002);
        for(int i=0;i<3;i++){
          float dist=u-(.055+float(i)*.009)+.43*x;
          mark=max(mark,line(dist,.0019,aa)*(1.-smoothstep(.010,.012,x)));
        }
        mark*=pad;
      }else{
        float border=.665+.08*sin(5.*u)-.12*smoothstep(.7,1.,u);
        float edge=abs(cloth.w)-border;
        seam=line(edge,.072,.054)*pad;
        stitch=line(edge+.107,.041,.04)*pad*smoothstep(-.1,.6,sin(u*106.));
        float fold=u-(cloth.x>4.5?.49:.445);
        crease=.42*line(fold+.061,.018,.014)+.31*line(fold-.055,.019,.014);
        if(cloth.x<4.5)crease+=.29*line(u-.70,.018,.015);
        crease*=.77*pad;
        color*=1.-.15*exp(-u*8.);
        color=mix(color,vec3(.054,.094,.134),smoothstep(.78,.89,u+.052*abs(cloth.w)));
        stitch*=1.-smoothstep(.72,.83,u);
      }
      float grain=noise(floor(P.xz*1320.+P.y*740.))-.5;
      float weave=sin((P.x+P.z)*1680.)*sin((P.x-P.z)*1720.);
      color*=1.+.076*grain+.046*weave;
      color*=1.-.46*seam-.68*crease;
      color+=vec3(.128,.21,.213)*stitch;
      color=mix(color,accent,mark);
      vec3 halfVector=normalize(vec3(-.35,.86,.82));
      float sheen=pow(max(dot(n,halfVector),0.),13.);
      vec3 lit=pow(max(color,vec3(0.)),vec3(2.2))*(.57+.94*l);
      lit+=vec3(.011,.035,.048)*(.17*l+.86*l*l+sheen*(.38+.22*grain));
      lit+=vec3(.021,.082,.104)*rim*(.73+.21*grain);
      return lit*(1.-.24*crease);
    }
    void main(){
      vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
      float l=max(0.,dot(n,normalize(vec3(.33,.91,-.36))));
      float rim=pow(max(0.,1.-abs(n.z)),2.5);
      #ifdef LIFTING
        l+=.4+.61*max(0.,dot(n,normalize(vec3(-.26,.52,1.))));
      #endif
      if(cloth.x>.5){
        gl_FragColor=vec4(fabric(n,l,rim),1.);
        return;
      }
      float weave=sin((P.x+P.z)*1580.)*sin((P.x-P.z)*1450.);
      float roughness=.68+.16*weave;
      vec3 lit=pow(C,vec3(2.2))*(.48+.85*l)+vec3(.008,.03,.047)*l*l;
      lit+=vec3(.023,.12,.155)*rim*(1.-.5*roughness);
      lit*=1.+.068*weave;
      gl_FragColor=vec4(lit,1.);
    }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.userData.pose=hand.pose
  return mesh
}

export function diver(camera){
  const hands=[glove(true),glove(false)]
  camera.add(...hands)
  return (t,fast,reach,accent,lower=0)=>{
    const aspect=camera.aspect
    const f=Math.tan(camera.fov*Math.PI/360)
    hands.forEach((mesh,i)=>{
      mesh.visible=lower<1
      if(!mesh.visible)return
      mesh.material.uniforms.accent.value.fromArray(accents[accent]||accents.gold)
      const side=i===0?-1:1
      const a=t*2.16+i*.64
      const pull=(1-Math.cos(a))*.5
      const extend=reach*(i===1?1:.08)
      mesh.userData.pose(pull,extend,a)
      const scale=Math.min(1,aspect*1.2)
      mesh.scale.set(-side*scale,scale,scale)
      mesh.position.set(side*.46*f*aspect*(.68+.084*pull-.28*extend),
        -(.79+.17*pull+.08*fast-.32*extend+lower*1.4)*.46*f,-.46-.024*Math.cos(a)-extend*.16)
      mesh.rotation.set(.18-.12*pull,.31*side*Math.min(aspect,1.6),.65*side+.15*Math.sin(a),'YXZ')
    })
  }
}
