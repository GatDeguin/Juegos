import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {moduleOn} from './plates.js'

// Bastidor de intervención ferroviaria. Una cámara cardánica y cuatro
// patas de carga comparten los anclajes de la misma viga de torsión.
export function warden(variant,quality){
  const root=new T.Group(),cradle=new T.Group(),head=new T.Group()
  root.add(cradle);cradle.add(head)
  const {sin,cos,PI}=Math
  const steel=0x75808a,edge=0xabb9bf,black=0x111921,iron=0x2a373f
  const type=variant%3,queen=type===1,icarus=type===2
  const stripe=[0xc36b22,0xe4e6df,0x8c1517][type]
  const optic=icarus?0xf31535:0xff3518,led=queen?0x48e7ef:icarus?0xfe1029:0xffaf50,bone=icarus?0x48545b:0xcac9c1
  const state={value:new T.Vector3()}
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.57,roughness:.37})
  material.onBeforeCompile=s=>{
    s.uniforms.drive=state
    s.vertexShader='attribute float beacon;varying float lamp;varying vec3 brushed;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlamp=beacon;brushed=position;')
    s.fragmentShader='varying float lamp;varying vec3 brushed;uniform vec3 drive;\n'+s.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float score=dot(brushed,vec3(49.,144.,41.));
        float rub=(.55*sin(score)+.35*sin(score*.43+brushed.x*76.))*(1.-smoothstep(.12,1.9,fwidth(score)));
        roughnessFactor=clamp(roughnessFactor+rub*.18,.23,.72);
        diffuseColor.rgb*=.93+.071*rub;
      `).replace('#include <opaque_fragment>',`
        float roll=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        outgoingLight+=vec3(.031,.051,.074)*roll;
        outgoingLight+=drive.y*vec3(1.,.38,.048)*(.12+.65*roll);
        outgoingLight+=lamp*(.38+1.68*drive.x+.26*drive.z)*diffuseColor.rgb;
        #include <opaque_fragment>`)
  }
  let batch=[]
  function add(geo,x,y,z,paint,rx,ry,rz){
    const g=geo.index?geo.toNonIndexed():geo
    g.rotateX(rx||0);g.rotateY(ry||0);g.rotateZ(rz||0);g.translate(x,y,z)
    const n=g.attributes.position.count,rgb=new T.Color(paint)
    const color=new T.Float32BufferAttribute(new Float32Array(3*n),3)
    for(let i=0;i<n;i++)color.setXYZ(i,rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',color)
    g.setAttribute('beacon',new T.Float32BufferAttribute(new Float32Array(n).fill(paint===optic||paint===led?1:0),1))
    batch.push(g)
  }
  function box(x,y,z,w,h,d,c,r=0,angle=0){
    add(quality&&r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,0,0,angle)
  }
  const disc=(x,y,z,r,depth,c,facets=20)=>add(new T.CylinderGeometry(r,r*1.04,depth,quality?facets:10),x,y,z,c,PI/2)
  const hoop=(r,w,z,c)=>add(new T.TorusGeometry(r,w,quality?8:4,quality?48:24),0,0,z,c)
  function attach(parent,x=0,y=0,z=0){
    const mesh=new T.Mesh(mergeGeometries(batch),material)
    mesh.position.set(x,y,z);mesh.castShadow=quality>0;mesh.receiveShadow=quality===2
    parent.add(mesh)
    for(const geo of batch)geo.dispose()
    batch=[]
    return mesh
  }
  // El eje del muñón atraviesa la viga. Detrás de cada cassette se ve
  // el mazo de alimentación doblado y el dorso del blindaje.
  const stations=[]
  box(0,-.18,-.18,2.28,1.22,1.23,iron,.111)
  box(0,-.62,-.03,2.42,.37,1.12,black,.074)
  box(0,.26,-.15,2.3,.34,1.1,bone,.083)
  for(const s of [-1,1]){
    box(s*.88,.54,-.22,.532,.65,.78,iron,.068)
    disc(s*.974,.584,.174,.242,.216,steel)
    disc(s*.974,.584,.247,.21,.175,black)
    const lift=new T.Group()
    cradle.add(lift);lift.position.set(s*(queen?1.087:.974),queen?.63:.584,.282)
    const shell=moduleOn(lift,['loader','hive','quench'][type],0,queen?.186:.108,0,queen?1.18:1)
    shell.castShadow=quality>0;shell.receiveShadow=quality===2
    stations.push({s,lift,shell})
    const chassis=batch
    batch=[]
    if(queen){
      // Cuna basculante de recarga, cerámica blanca con patín protector.
      for(let k=0;k<3;k++){
        box(s*(.26+.055*k),.04+k*.155,-.132,.313,.138,.26,bone,.032,-s*.25)
        box(s*(.29+.055*k),.041+k*.155,.005,.205,.023,.023,led,0,-s*.25)
      }
      attach(lift)
    }else if(icarus){
      // Las aletas se abren en abanico para purgar calor en cada descarga.
      for(let k=0;k<3;k++){
        const tilt=-s*(.15+.22*k)
        box(s*(.161+.111*k),.19,-.147,.111,.817,.264,iron,.03,tilt)
        box(s*(.17+.119*k),.24,-.008,.055,.502,.028,stripe,0,tilt)
      }
      attach(lift)
    }
    batch=chassis
    if(quality)for(let i=0;i<3;i++){
      const x=s*(.82+.068*i)
      const curve=new T.CatmullRomCurve3([
        new T.Vector3(x,.63,-.14),new T.Vector3(x,.964+.04*i,-.135),
        new T.Vector3(x,.984+.04*i,.108),new T.Vector3(x,.74,.298)])
      add(new T.TubeGeometry(curve,12,.028,7),0,0,0,i===1?stripe:black)
    }
    box(s*1.14,.056,-.32,.244,1.111,.68,stripe,.067)
    box(s*1.19,.227,.049,.107,.369,.079,led)
    box(s*.54,-.725,.48,.65,.14,.18,stripe,.018)
    if(!queen&&!icarus){
      for(let j=-2;j<=2;j++)box(s*.54+j*.112,-.726,.579,.046,.14,.018,black,0,-.427)
    }else for(let j=-2;j<=2;j++){
      disc(s*.54+j*.112,-.726,.567,.044,.052,black,6)
      disc(s*.54+j*.112,-.726,.594,.025,.012,steel,6)
    }
    if(quality)for(let i=0;i<7;i++)box(s*.946,-.379+i*.048,.451,.277,.031,.027,steel,0,-s*.21)
    // Placas elevadas y labios de refrigeración del último bastidor.
    if(icarus)for(let i=0;i<3;i++){
      const x=s*(.71+i*.189)
      box(x,.82,-.46,.144,.67+i*.054,.52,black,.028,-s*.26)
      box(x+s*.084,1.114+i*.027,-.47,.149,.075,.533,stripe,.016,-s*.26)
    }
  }
  attach(cradle)
  const plates={armL:[],armR:[],legL:[],legR:[],rearL:[],rearR:[]}
  for(const s of [-1,1]){
    box(0,0,0,.31,.41,.054,bone,.013)
    for(let j=-1;j<=1;j++)box(0,.084*j,.031,.242,.044,.017,iron)
    plates[s<0?'armL':'armR'].push(attach(cradle,s*1.105,.02,.48))
  }
  box(0,0,0,.394,.177,.072,iron,.022)
  for(let j=-1;j<=1;j++)box(.095*j,0,.044,.063,.123,.026,stripe,0,-.46)
  plates.head=[attach(cradle,0,-.722,.614)]
  // La lente física retrocede contra los retenes. Los pétalos no cruzan
  // la región roja, que coincide con la zona vulnerable del encuentro.
  for(const [r,z,c] of [[.72,-.09,black],[.624,.02,bone],[.551,.104,iron],[.461,.142,steel],[.419,.186,black]]){
    disc(0,0,z,r,.142,c,48)
  }
  hoop(.542,.024,.203,edge);hoop(.43,.021,.264,stripe)
  hoop(.291,icarus?.026:.015,.296,queen?led:optic)
  disc(0,0,.309,.244,.086,optic,40)
  disc(0,0,.364,icarus?.21:.157,.026,black,queen?6:40)
  disc(0,0,.381,queen?.122:.093,.029,optic,queen?6:36)
  if(icarus)for(const s of [-1,1]){
    box(s*.135,0,.394,.097,.308,.033,black,.014)
    box(s*.094,0,.405,.015,.196,.017,led)
  }
  for(let j=0;j<24;j++){
    const a=PI*j/12
    box(.226*cos(a),.226*sin(a),.355,.061,.013,.013,j%3?iron:edge,0,a+.47)
    if(!(j%2))box(.35*cos(a),.35*sin(a),.292,.076,.026,.033,steel,0,a-.4)
  }
  for(let j=0;j<12;j++){
    const a=PI*j/6
    disc(.51*cos(a),.51*sin(a),.207,.032,.044,edge,6)
    disc(.51*cos(a),.51*sin(a),.235,.017,.015,black,6)
    if(queen&&j%2===0){
      box(.438*cos(a),.438*sin(a),.267,.189,.284,.088,bone,.038,a)
      box(.43*cos(a),.43*sin(a),.313,.045,.178,.021,led,0,a)
    }
    if(icarus){
      box(.414*cos(a),.414*sin(a),.272,.223,.106,.095,iron,.021,a+.55)
      box(.412*cos(a),.412*sin(a),.328,.138,.018,.025,j%3?stripe:led,0,a+.55)
    }
  }
  attach(head)
  const lens=new T.Mesh(new T.SphereGeometry(.247,32,18),new T.ShaderMaterial({
    uniforms:{drive:state},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 n,eye,local;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;n=normalMatrix*normal;local=position;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 n,eye,local;
      uniform vec3 drive;
      void main(){
        vec3 N=normalize(n),V=normalize(eye),r=reflect(-V,N);
        vec2 ray=local.xy+.044*refract(-V,N,.66).xy;
        float strips=smoothstep(.31,.49,r.y)*(1.-smoothstep(.025,.093,abs(fract(r.x*3.8)-.5)));
        float soft=pow(max(0.,dot(r,normalize(vec3(-.47,.53,.76)))),12.);
        float glint=pow(max(0.,dot(r,normalize(vec3(.27,.53,.81)))),117.);
        float halo=pow(1.-max(0.,dot(N,V)),2.);
        float iris=length(ray);
        float red=exp(-241.*iris*iris)*(.62+drive.x*2.7);
        float shutter=1.-smoothstep(.09,.117,iris);
        vec3 glaze=vec3(.019,.025,.034)+vec3(.56,.81,1.)*(.6*soft+glint+strips*.16+halo*.43);
        float spokes=pow(.5+.5*sin(atan(ray.y,ray.x)*24.+iris*28.),5.);
        float ring=exp(-104.*abs(iris-(.132-drive.x*.033)));
        glaze+=vec3(1.7,.16,.014)*(red+ring*(.51+.49*spokes));
        gl_FragColor=vec4(glaze,.41+.24*shutter+.32*soft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  lens.scale.z=.38;lens.position.z=.345
  head.add(lens)
  for(let j=0;j<12;j++){
    const a=PI*j/6
    box(.645*cos(a),.645*sin(a),.144,.144,.252,.136,j%3?iron:stripe,.024,a)
    box(.655*cos(a),.655*sin(a),.218,.018,.142,.015,j%3?edge:optic,0,a)
  }
  hoop(.646,.019,.171,iron)
  const rotor=attach(head)
  plates.core=[rotor]
  const muzzles=[],tools=[],legs=[]
  for(const side of [-1,1]){
    box(0,-.095,0,.52,.57,.96,steel,.092)
    disc(0,0,.246,.267,.743,iron)
    disc(0,0,.608,.211,.123,stripe)
    disc(0,0,.697,.159,.094,black)
    const tool=attach(cradle,1.365*side,-.181,.12)
    disc(0,0,.694,.149,.137,steel)
    if(queen){
      disc(0,0,.821,.159,.238,bone,6)
      disc(0,0,.943,.119,.036,black,6)
      disc(0,0,.963,.05,.018,optic,6)
      for(let j=0;j<6;j++){
        const a=j*PI/3
        disc(.088*cos(a),.088*sin(a),.964,.019,.013,led,10)
      }
    }else if(icarus){
      for(const sign of [-1,1]){
        box(sign*.077,0,.845,.126,.236,.249,black,.021)
        box(sign*.078,0,.973,.036,.152,.014,led)
        box(sign*.137,0,.899,.017,.201,.131,stripe)
      }
    }else for(let k=0;k<5;k++){
      const a=k*2*PI/5,x=.112*cos(a),y=.112*sin(a)
      disc(x,y,.808,.069,.269,steel,10)
      if(quality)disc(x,y,.893,.072,.067,iron,10)
      disc(x,y,.947,.052,.034,black,10)
      disc(x,y,.964,.018,.017,optic,10)
    }
    const breech=attach(tool)
    const muzzle=new T.Object3D()
    muzzle.position.z=.99;tool.add(muzzle);muzzles.push(muzzle)
    tools.push({side,tool,breech,muzzle})
    for(const fore of [-1,1]){
      box(0,-.47,0,.353,.964,.396,iron,.068)
      box(side*.116,-.49,.136,.266,.78,.189,stripe,.054)
      box(0,-.51,.195,.073,.791,.072,edge)
      disc(0,-.93,.07,.211,.386,black)
      disc(0,-.93,.24,.177,.105,steel)
      disc(0,-.93,.301,.099,.058,iron,8)
      for(let j=0;j<6;j++){
        disc(.129*cos(PI*j/3),-.93+.129*sin(PI*j/3),.305,.019,.043,black,8)
        disc(.129*cos(PI*j/3),-.93+.129*sin(PI*j/3),.331,.011,.023,edge,6)
      }
      box(side*.116,-.49,.238,.164,.496,.02,iron)
      for(let j=-2;j<=2;j++)box(side*.116,-.49+.087*j,.253,.133,.034,.029,steel,0,.31*side)
      if(quality){
        for(const y of [-.155,-.802])disc(side*.116,y,.226,.04,.05,steel,6)
        const pipe=new T.CatmullRomCurve3([new T.Vector3(-side*.19,-.11,.079),
          new T.Vector3(-side*.27,-.24,.17),new T.Vector3(-side*.242,-.64,.19),
          new T.Vector3(-side*.098,-.86,.224)])
        add(new T.TubeGeometry(pipe,11,.032,7),0,0,0,black)
      }
      const thigh=attach(root)
      box(0,-.438,0,.246,.942,.261,black,.051)
      for(const sign of [-1,1]){
        box(sign*.13,-.472,.068,.106,.763,.118,edge,.036)
        box(sign*.13,-.656,.068,.153,.406,.177,steel,.041)
      }
      const shin=attach(root)
      box(0,-.68,.139,.316,.443,.157,bone,.051)
      box(0,-.571,.215,.247,.052,.042,iron)
      plates[(fore<0?'rear':'leg')+(side<0?'L':'R')].push(attach(shin))
      box(0,-.066,.042,.493,.176,.64,black,.045)
      box(0,.032,.034,.46,.168,.59,iron,.04)
      box(0,.036,.241,.497,.143,.29,stripe,.024)
      if(quality)for(let j=-2;j<=2;j++){
        box(j*.088,-.04,.339,.063,.074,.121,iron)
        disc(j*.088,.053,.381,.018,.023,steel,6)
      }
      const foot=attach(root)
      legs.push({thigh,shin,foot,side,fore,plant:new T.Vector3(),start:new T.Vector3(),goal:new T.Vector3(),phase:1})
    }
  }
  const axis=new T.Vector3(0,-1,0),dir=new T.Vector3(),joint=new T.Vector3(),pole=new T.Vector3()
  function link(m,a,b){
    m.position.copy(a);dir.subVectors(b,a)
    m.scale.y=dir.length()/.93
    m.quaternion.setFromUnitVectors(axis,dir.normalize())
  }
  // Un pie en carga conserva su contacto mundial aunque el bastidor gire.
  // La diagonal libre adelanta el punto de apoyo según la velocidad real.
  const home=new T.Vector3(),last=new T.Vector3(),inverse=new T.Quaternion()
  let pair=1,swing=0,ready=false,load=0,travel=0,spin=0
  let retreat=0,velocity=0,priorFlash=0
  function step(dt,t,drop,collapse){
    inverse.copy(root.quaternion).invert()
    const dx=root.position.x-last.x,dz=root.position.z-last.z
    const speed=Math.hypot(dx,dz)/Math.max(dt,.001)
    const reset=!ready||!t||drop>0||Math.hypot(dx,dz)>.83
    ready=!!t;last.copy(root.position)
    if(reset){swing=load=travel=0}
    for(const leg of legs){
      const {side,fore,foot,plant}=leg
      if(!foot.visible)continue
      home.set(side*(1.06+.27*drop),0,.753*fore).applyQuaternion(root.quaternion).add(root.position)
      if(reset){
        leg.phase=1;plant.copy(home)
      }else if(!swing&&plant.distanceToSquared(home)>.029){
        // Tras una amputación una diagonal puede quedar sin apoyos.
        if(!legs.some(l=>l.foot.visible&&l.side*l.fore===pair))pair=-pair
        swing=pair
        const seconds=T.MathUtils.clamp(.33/(1+speed*.65),.104,.297)
        const ahead=Math.min(.48,seconds*1.36*speed)*(1-collapse)/Math.max(.0001,Math.hypot(dx,dz))
        for(const leg of legs)if(leg.side*leg.fore===pair&&leg.foot.visible){
          leg.phase=0;leg.duration=seconds;leg.start.copy(leg.plant)
          leg.goal.set(leg.side*1.06,0,leg.fore*.753).applyQuaternion(root.quaternion).add(root.position)
          leg.goal.x+=dx*ahead;leg.goal.z+=dz*ahead
        }
        break
      }
    }
    let lift=0
    for(const leg of legs){
      const {foot,plant,start,goal}=leg
      if(!foot.visible)continue
      if(leg.phase<1){
        leg.phase=Math.min(1,leg.phase+dt/leg.duration)
        plant.lerpVectors(start,goal,T.MathUtils.smoothstep(leg.phase,0,1))
      }
      const arc=Math.sin(PI*leg.phase)
      lift=Math.max(lift,arc)
      foot.position.subVectors(plant,root.position).applyQuaternion(inverse)
      foot.position.y=.155+arc*.168
      foot.rotation.x=arc*cos(PI*leg.phase)*.32
    }
    if(swing&&!legs.some(l=>l.foot.visible&&l.phase<1)){
      load=1;pair=-swing;swing=0
    }
    load*=Math.exp(-dt*13)
    travel+=(lift*(swing||pair)-travel)*(1-Math.exp(-dt*19))
  }
  function update({duck=0,warn=0,flash=0,hit=0,fall=0,damage,zone,drop:loss=0,collapse=0},dt,t){
    dt=Math.min(.083,dt)
    const drop=T.MathUtils.smoothstep(fall,0,1)
    step(dt,t,drop,collapse)
    if(!t)retreat=velocity=spin=0
    if(t&&flash>priorFlash+.2)velocity+=4.4
    priorFlash=flash
    for(let left=dt;left>0;left-=1/120){
      const h=Math.min(left,1/120)
      velocity-=(retreat*582+velocity*31)*h
      retreat+=velocity*h
    }
    const recoil=T.MathUtils.clamp(retreat,-.015,.102)
    const lock=Math.max(warn,flash)
    spin+=t?dt*(.16+lock*(icarus?3.72:queen?2.35:1.56)+Math.max(0,retreat)*51):0
    const limping=Math.max(damage?.legL||0,damage?.rearL||0)-Math.max(damage?.legR||0,damage?.rearR||0)
    const pitchLoad=Math.sign((damage?.legL||0)+(damage?.legR||0)-(damage?.rearL||0)-(damage?.rearR||0))
    const kick=hit*(zone?.endsWith('L')?-1:1)
    const ballast=Number(damage?.armR>=1)-Number(damage?.armL>=1)
    const roll=ballast*(.047+.042*hit)*(1-drop)*(1-.66*collapse)
    state.value.set(lock*(1-drop),hit,.61+.39*sin(t*5.33))
    for(const station of stations){
      const {s,lift,shell}=station
      const hurt=damage?.[s<0?'armL':'armR']||0
      const active=(1-hurt)*(1-drop)
      const target=lock*active
      const prev=station.open||0
      const open=station.open=t?prev+(target-prev)*(1-Math.exp(-dt*(target>prev?16:5))):target
      lift.rotation.set(-.04+.24*hurt-.61*recoil,-s*(.03+.17*open),
        s*(hurt*.23-(queen?.21+.58*open:icarus?.12+.29*open:.097*open)))
      shell.material.userData.light.value.setScalar(active*(.42+.91*open))
    }
    cradle.position.set(.042*travel+.07*limping*collapse,2.36-.34*duck-1.39*drop-.037*load-.046*lock-loss*(1-drop),-.09*hit-.78*recoil)
    cradle.rotation.set(-.107*hit+.084*collapse*pitchLoad-.68*recoil,.17*sin(t*.82)*(1-lock)+.13*kick-.74*roll,drop*.124+.104*limping+roll+.032*travel)
    head.position.set(0,.007*sin(t*4.6),.66-.073*hit+.053*warn)
    head.rotation.set(.08+.036*cos(t*1.79),.12*sin(t*1.46)*(1-warn),0)
    if(rotor.parent===head)rotor.rotation.z=spin*(queen?-1:1)
    for(const {side,tool,breech,muzzle} of tools){
      if(!tool.visible)continue
      const slack=damage?.[side<0?'armL':'armR']||0
      const fire=rig.muzzle===muzzle?recoil:0
      const track=stations[side<0?0:1].open
      if(slack>=1){
        const {beacon,color}=breech.geometry.attributes
        for(let i=0;i<beacon.count;i++)if(beacon.getX(i)){
          beacon.setX(i,0)
          color.setXYZ(i,.025,.017,.012)
        }
        beacon.needsUpdate=color.needsUpdate=true
      }
      tool.rotation.y=-side*(.141+.19*(1-track))
      tool.rotation.x=.07+.42*(1-track)+.31*drop+.46*slack*(1-track)-fire*.58
      tool.position.z=.12+.31*track-.085*hit-.51*fire
      breech.rotation.z=side*(icarus?.22*track:spin*(queen?1.16:2.6))
      breech.position.z=-fire
      muzzle.position.z=.99-fire
    }
    for(const {thigh,shin,foot,side,fore} of legs){
      thigh.position.set(side*.803,-.57,.373*fore).applyQuaternion(cradle.quaternion).add(cradle.position)
      // Cargar el peso sobre los apoyos que conservan la transmisión.
      if(!shin.visible){
        joint.set(.18*side,-1,.13*fore+.18*hit).setLength(.93).add(thigh.position)
        link(thigh,thigh.position,joint)
        shin.position.copy(joint)
        continue
      }
      dir.subVectors(foot.position,thigh.position)
      const half=dir.length()*.5
      dir.normalize()
      pole.set(side*.69,.06,fore*.91+.34*duck).addScaledVector(dir,-pole.dot(dir)).normalize()
      joint.lerpVectors(thigh.position,foot.position,.5)
      joint.addScaledVector(pole,Math.sqrt(Math.max(.0001,.93*.93-half*half)))
      link(thigh,thigh.position,joint);link(shin,joint,foot.position)
    }
  }
  const rig={root,update,muzzle:muzzles[variant%2],muzzles,carry:head,feet:legs.map(l=>l.foot),
    shutdown(){
      state.value.set(0,0,0)
      for(const {shell} of stations)shell.material.userData.light.value.setScalar(0)
    },
    bones:{body:cradle,head,plates,limbs:legs,tools,stations}}
  return rig
}
