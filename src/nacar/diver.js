import * as T from 'three'
import {Sculpt,tint,TAU} from './geometry.js'
import {sewGlove} from './glove.js'
import {tankDuration,maxAir} from './game.js'

export const accents={gold:[1,.69,.174],aqua:[.22,1.,.82],ember:[1.,.31,.27],pearl:[1.,.94,.81]}
export function glove(watch,lifting=false){
  const g=new Sculpt()
  const rubber=tint(0x10192a),black=tint(0x080e1a),teal=tint(0x215061),trim=tint(0xffae29)
  const steel=tint(0x486b77),glass=tint(0x041728),light=tint(0x8cfff6)
  // Local axes: the wrist is the origin, fingers point down -Z, back of hand faces +Y.
  const along=(path,c,n=16)=>g.tube(path,c,n,[0,1,0])
  // Bias the folds toward the bent part of the wrist. A smoother upper panel
  // catches the light, while the elastic seam runs down the outside.
  const forearm=g.pos.length/3
  g.patch(46,56,(s,t)=>{
    const a=-s*TAU,z=.59*(1-t)**1.42-.029
    const u=Math.max(0,z)
    const y=-.039*(1-Math.exp(-u*5.1))-.017*u
    const fold=94*u+1.35*Math.sin(a*2)+Math.sin(35*u+3*a)
    const strain=Math.exp(-((u-.133)**2)/.012)
    const relief=Math.pow(.5+.5*Math.cos(fold),3)
    const w=.043+.148*u-.042*u*u+strain*(.0041*relief-.0018)
    return [-Math.cos(a)*w,y+Math.sin(a)*(w*.912-.003),z,teal]
  })
  const endSleeve=g.pos.length/3
  along([[0,0,.089,.056,.052],[0,0,.063,.054,.05],[0,0,.025,.05,.043]],rubber)
  for(const z of [.032,.067])along([[0,0,z+.008,.058,.054],[0,0,z,.058,.053]],trim)
  const hand=sewGlove(g)
  let needle=0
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
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      g.oval(.042*Math.cos(a),.052,.057+.042*Math.sin(a),.002,.002,.002,steel,7,5)
    }
    g.oval(0,.067,.057,.003,.002,.003,light)
    needle=g.pos.length/3
    g.tube([[-.006,.066,.057,.0019],[.003,.066,.057,.0023],[.027,.066,.057,.0009]],trim,8)
  }
  const geometry=g.build()
  hand.bind(geometry)
  const parts=geometry.attributes.panel
  for(let i=forearm;i<endSleeve;i++)parts.setX(i,-1)
  if(watch)for(let i=needle;i<parts.count;i++)parts.setX(i,-2)
  const material=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,defines:lifting?{LIFTING:1}:{},
    uniforms:{oxygen:{value:1},accent:{value:new T.Vector3(1,.69,.174)},joints:{value:hand.joints},bones:{value:hand.bones}},
    vertexShader:`varying vec3 N,C,P;
    varying vec4 cloth;
    uniform vec3 accent;
    uniform vec4 joints[5],bones[5];
    uniform float oxygen;
    attribute vec4 panel;
    mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
    void main(){
      P=position;C=color.r>.94&&color.b<.32?accent:color;cloth=panel;
      vec3 p=position,n=normal;
      if(panel.x< -1.5){
        mat2 spin=turn(-1.36+4.68*oxygen);
        p.xz=spin*(p.xz-vec2(0.,.057))+vec2(0.,.057);
        n.xz=spin*n.xz;
        if(oxygen<.24)C=vec3(1.,.28,.13);
      }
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
      if(abs(cloth.x+1.)<.01){
        float z=max(0.,P.z);
        float h=P.y+.039*(1.-exp(-z*5.1))+.017*z;
        float a=atan(h,P.x);
        float r=.043+.148*z-.042*z*z;
        float edge=(abs(a-1.75)-1.07-.14*cos(z*28.))*r;
        float aa=clamp(fwidth(edge),.00025,.0038);
        float grain=noise(floor(P.xy*1280.+P.z*1430.))-.5;
        vec3 dye=mix(vec3(.086,.142,.207),vec3(.095,.286,.342),1.-smoothstep(-aa,aa,edge));
        float join=line(edge,.00175,aa);
        float thread=line(abs(edge)-.0038,.00055,aa)*smoothstep(-.16,.45,sin(z*1187.+a));
        float ridge=line(abs(edge)-.0079,.0013,aa);
        float elastic=smoothstep(.095,.105,z)*(1.-smoothstep(.173,.19,z));
        float rib=.5+.5*cos(569.*z+7.*a);
        dye*=1.+.12*grain-.43*join+.13*ridge+elastic*(.104*pow(rib,3.)-.08);
        dye+=vec3(.134,.202,.178)*thread;
        float glint=pow(max(dot(n,normalize(vec3(-.32,.73,.65))),0.),14.);
        vec3 clothLight=pow(dye,vec3(2.2))*(.49+1.26*l);
        clothLight+=vec3(.016,.037,.049)*(l*l*.6+glint*(.78+.39*grain)+rim);
        gl_FragColor=vec4(clothLight,1.);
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

export function diver(camera,gem,bottle){
  const hands=[glove(true),glove(false)]
  const {smoothstep:ramp,lerp}=T.MathUtils
  const contact=new T.Vector3(),start=new T.Vector3(),offset=new T.Vector3(),gripPose=new T.Quaternion(),sleeve=new T.Vector3(),handAngles=new T.Euler()
  camera.add(...hands,gem,bottle)
  return (g,t,fast,accent,still,lower=0)=>{
    const aspect=camera.aspect
    const f=Math.tan(camera.fov*Math.PI/360)
    const pick=g.pickup,tank=pick?.kind==='air'
    const age=pick?t-pick.time:Infinity
    const end=tank?tankDuration:1.12
    const sideOfPick=pick?.side||((pick?.x||0)<-.05?-1:1)
    gem.visible=bottle.visible=false
    hands.forEach((mesh,i)=>{
      mesh.visible=lower<1
      if(!mesh.visible)return
      mesh.material.uniforms.oxygen.value=g.air/maxAir
      mesh.material.uniforms.accent.value.fromArray(accents[accent]||accents.gold)
      const side=i===0?-1:1
      // Alternate catch, sweep and return. The phase is integrated from swim
      // speed so pressing boost never skips part of a stroke.
      const a=g.stroke+i*Math.PI
      const pull=(1-Math.cos(a))*.5,sweep=Math.sin(a)
      const strength=still?.38:fast?1.12:1
      const active=side===sideOfPick&&age<end+.26
      const extend=active?ramp(age,0,.275)*(1-ramp(age,end,end+.26)):0
      const grip=active?ramp(age,.19,.37)*(1-ramp(age,end,end+.15)):0
      const lift=active?ramp(age,.32,.62):0
      const stow=active?ramp(age,end-.29,end):0
      const h=g.palms?.[i],alpha=(h?.weight||0)*(1-extend)*(1-lower)
      mesh.userData.pose(pull*(1-extend),grip,a,h?.fingers,alpha)
      const scale=Math.min(1,aspect*1.44)
      mesh.scale.set(-side*scale,scale,scale)
      const width=.46*f*Math.min(1.9,aspect)
      const x=width*(.61+strength*(.17*sweep+.10*pull))
      const y=-.46*f*(.76+strength*(.19*pull-.088*sweep)+lower*1.4)
      const z=-.48-.079*strength*Math.cos(a)
      mesh.position.set(side*lerp(x,width*(.22+.135*lift+.13*stow),extend),
        lerp(y,-.46*f*(.34+.1*lift+1.35*stow),extend),lerp(z,-.585+.19*lift,extend))
      mesh.rotation.set(lerp(.18-.23*pull*strength,.35+.12*lift,extend),
        side*lerp(.33*Math.min(aspect,1.6)+.19*sweep*strength,.37,extend),
        side*lerp(.63+.41*sweep*strength,2.14+1.11*lift,extend),'YXZ')
      if(alpha>.001){
        const wx=f*Math.min(aspect,1.75)
        const wz=-.50-.117*h.depth
        // Coordenadas del espejo. Las mangas vuelven al hombro aunque se
        // crucen las muñecas. La perspectiva sale de la cámara activa.
        let px=wx*(-wz)*T.MathUtils.clamp((h.x-.5)*2.13,-.83,.83)
        const py=f*(-wz)*T.MathUtils.clamp((.5-h.y)*1.91-.12,-.88,.42)
        const other=g.palms[1-i]
        const sep=other?.fresh?Math.hypot(h.x-other.x,h.y-other.y):2
        const zOffset=(1-ramp(sep,.04,.22))*side*.077
        offset.set(px,py,wz+zOffset)
        sleeve.set(.256*side,-.32,.028).sub(offset).normalize()
        gripPose.setFromEuler(handAngles.set(-Math.asin(sleeve.y),Math.atan2(sleeve.x,sleeve.z),side*.59+.55*h.roll,'YXZ'))
        mesh.position.lerp(offset,alpha)
        mesh.quaternion.slerp(gripPose,alpha)
      }
      if(!active||age>=end)return
      // Carry the same silhouette from the pickup plane to the closing palm.
      // Once caught, the object follows the wrist even during lateral steering.
      const item=tank?bottle:gem
      const catchUp=ramp(age,0,.372)
      start.set(pick.x,pick.y,Math.min(-.1,pick.z))
      contact.set(tank?.039:.024,tank?-.068:-.054,tank?-.139:-.118).multiply(mesh.scale)
        .applyQuaternion(mesh.quaternion).add(mesh.position)
      item.visible=true
      item.position.lerpVectors(start,contact,catchUp)
      item.position.y+=Math.sin(catchUp*Math.PI)*.048
      item.scale.setScalar(lerp(pick.scale??Math.max(.001,Math.min(1,-pick.z*.74)),scale*(tank?.226:.083),catchUp))
      item.rotation.set(.18*lift,-.22*side*lift,-side*catchUp*(.28+.54*lift))
      if(!tank){
        offset.set(.001,-.008,-.076).multiply(mesh.scale).applyQuaternion(mesh.quaternion)
          .add(mesh.position).sub(item.position).normalize()
        gem.material.uniforms.palm.value.set(offset.x,offset.y,offset.z,grip*catchUp)
      }
    })
  }
}
