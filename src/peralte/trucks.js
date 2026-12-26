import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {AXLE,FLOOR,LENGTH,RADIUS,TRACK} from './longboard.js'

// Perfil radial de una rueda de labio redondeado con buje desplazado.
function lathe(points){
  return new T.LatheGeometry(points.map(([x,r])=>new T.Vector2(r,x)),48).rotateZ(-Math.PI/2)
}
function tire(){
  const shape=lathe([[-.023,.015],[-.026,.018],[-.028,.032],[-.0278,.035],[-.026,.0368],
    [-.023,.03727],[-.020,.0374],[-.019,.0374],[-.017,.03745],[-.014,.03748],
    [-.007,RADIUS],[-.002,RADIUS],[.009,RADIUS],[.017,.03747],[.018,.03747],
    [.020,.03744],[.024,.03735],[.0267,.0364],[.028,.0349],[.028,.031],
    [.0272,.0302],[.0272,.029],[.028,.0285],[.0276,.025],[.026,.023],[.021,.018],[.021,.015]])
  const color=[],p=shape.attributes.position,c=new T.Color()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),a=Math.atan2(p.getY(i),p.getZ(i)),r=Math.hypot(p.getY(i),p.getZ(i))
    const used=Math.abs(x)<.0235&&r>.0368
    const scuff=.78+.13*Math.cos(753*x)+.06*Math.sin(383*x)+.028*Math.cos(7*a)+.02*Math.sin(15*a+142*x)
    c.setHex(used?0xcd6839:r<.023?0x7d2112:0xf15b1f)
    c.multiplyScalar((used?scuff:1)*(.69+.31*Math.min(1,(x+.028)*28)))
    color.push(c.r,c.g,c.b)
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(color,3))
  return shape
}
function hanger(){
  const pieces=[new T.CylinderGeometry(.008,.008,.21,14).rotateZ(Math.PI/2),
    new T.CylinderGeometry(.016,.02,.108,12).rotateZ(Math.PI/2),
    new T.CylinderGeometry(.014,.018,.025,12).translate(0,.011,0)]
  for(const side of [-1,1]){
    pieces.push(new T.CylinderGeometry(.011,.011,.008,20).rotateZ(Math.PI/2).translate(.14*side,0,0))
    pieces.push(new T.CylinderGeometry(.007,.007,.008,6).rotateZ(Math.PI/2).translate(.146*side,0,0))
  }
  const g=mergeGeometries(pieces)
  for(const part of pieces)part.dispose()
  return g
}
export function trucks(frame,plank){
  const urethane=new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
  const aluminium=new T.MeshStandardMaterial({color:0xa9acaa,metalness:.76,roughness:.36})
  const composite=new T.MeshStandardMaterial({color:0x242630,metalness:.23,roughness:.55})
  const axle=hanger(),wheel=tire()
  const bush=new T.CylinderGeometry(.013,.014,.02,14)
  const plate=new T.BoxGeometry(.059,.009,.084)
  const bearing=lathe([[-.018,.006],[-.022,.016],[.025,.016],[.026,.0125],[.025,.006]])
  const trucks=[]
  for(const sign of [1,-1]){
    const z=sign>0?-AXLE:AXLE-LENGTH
    const group=new T.Group(),tires=[]
    const mount=new T.Mesh(plate,composite)
    mount.position.set(0,-.018,z);plank.add(mount)
    const joint=new T.Mesh(bush,composite)
    joint.position.y=.029
    group.add(joint,new T.Mesh(axle,aluminium))
    group.position.set(0,FLOOR+RADIUS,z)
    frame.add(group)
    for(const side of [-1,1]){
      const rubber=new T.Mesh(wheel,urethane),core=new T.Mesh(bearing,composite)
      rubber.add(core)
      rubber.position.x=side*TRACK/2
      rubber.rotation.y=side<0?Math.PI:0
      group.add(rubber)
      tires.push({rubber,side})
    }
    trucks.push({sign,group,tires})
  }
  return ({steering,angle})=>{
    for(const {sign,group,tires} of trucks){
      group.rotation.y=-sign*steering
      for(const {rubber,side} of tires)rubber.rotation.x=-angle+side*.61
    }
  }
}

// Sombra de contacto en el mismo plano tangente que los cuatro neumáticos.
// La parte difusa permanece dentro de la galería.
export function contact(frame){
  const uniforms={turn:{value:0},light:{value:new T.Vector2()},strength:{value:1}}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`varying vec2 pt;
      void main(){
        pt=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 pt;
      uniform vec2 light;
      uniform float turn,strength;
      float deck(vec2 p,float k){
        float d=length(vec2(p.x,max(0.,abs(p.y+.49)-.35)));
        return 1.-smoothstep(.083-k,.109+k,d);
      }
      void main(){
        float c=cos(turn),s=sin(turn);
        vec2 q=pt+vec2(0.,.85);
        vec2 tire=mat2(c,-s,s,c)*q;
        tire.x=abs(tire.x)-.112;
        float contact=exp(-dot(tire*vec2(23.,38.),tire*vec2(23.,38.)));
        vec2 tirePoint=pt+light*.42+vec2(0.,.85);
        float wheels=1.-smoothstep(.023,.059,length(vec2(max(0.,abs(tirePoint.x)-.107),tirePoint.y)));
        float a=.53*deck(pt,.069)+.43*strength*max(wheels,deck(pt+light,.024));
        a+=.71*contact;
        gl_FragColor=vec4(.045,.029,.031,min(a,.86));
      }`
  })
  const plane=new T.PlaneGeometry(1.6,2).rotateX(-Math.PI/2).translate(0,FLOOR,-.58)
  frame.add(new T.Mesh(plane,mat))
  return (steering,sun,shade)=>{
    uniforms.turn.value=steering
    uniforms.light.value.set(sun.x,sun.z).multiplyScalar(-FLOOR/Math.max(.24,sun.y))
    uniforms.strength.value=1-shade
  }
}
