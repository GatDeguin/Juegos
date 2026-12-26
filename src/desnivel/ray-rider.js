import {Vector3} from 'three'

// Aproximación para un reflejo rugoso. Actualizar sólo 19 puntos evita
// reconstruir el árbol de la ciudad al pedalear, saltar o separar la bici.
export function riderRig(){
  const value=Array.from({length:19},()=>new Vector3())
  return {
    value,
    update(wheels,back,front,frame,bar,person,hip,torso,helmet,joints){
      const world=(point,node)=>point.applyQuaternion(node.quaternion).add(node.position)
      world(value[0].copy(back.position),wheels)
      world(value[1].copy(front.position),wheels)
      value[2].set(1,0,0).applyQuaternion(wheels.quaternion)
      const bike=p=>world(p.add(frame.position),frame.parent)
      bike(value[3].copy(bar.position))
      bike(value[4].set(0,.75,.21))
      bike(value[5].set(0,.35,.1))
      world(value[6].copy(hip),person)
      world(world(value[7].set(0,.445,0),torso),person)
      world(world(value[8].copy(helmet.position),torso),person)
      let k=9
      for(const joint of joints)
        for(const point of [joint.shoulder,joint.elbow,joint.hand,joint.knee,joint.ankle])
          world(value[k++].copy(point),person)
    }
  }
}

export const riderShader=`
uniform vec3 rig[19];
float sphereHit(vec3 p,vec3 dir,float radius){
  float b=dot(p,dir),h=b*b-dot(p,p)+radius*radius;
  if(h<0.||-b+sqrt(h)<0.)return 100.;
  return max(.001,-b-sqrt(h));
}
float capsule(vec3 o,vec3 d,vec3 a,vec3 b,float radius){
  vec3 axis=b-a,p=o-a;
  float l=dot(axis,axis),u=dot(axis,d),v=dot(axis,p);
  float A=l-u*u,B=l*dot(p,d)-u*v,C=l*(dot(p,p)-radius*radius)-v*v;
  float h=B*B-A*C;
  if(h<0.)return 100.;
  float t=(-B-sqrt(h))/max(A,1e-8);
  float along=v+t*u;
  if(along>0.&&along<l)return t>0.?t:100.;
  return sphereHit(o-(along<=0.?a:b),d,radius);
}
// Marcha local sobre el toro del neumático dentro de su esfera envolvente.
float tyreHit(vec3 o,vec3 d){
  float t=sphereHit(o,d,.37);
  if(t>6.)return 100.;
  for(int i=0;i<10;i++){
    vec3 p=o+t*d;
    float ax=dot(p,rig[2]);
    float gap=length(vec2(length(p-ax*rig[2])-.329,ax))-.038;
    if(gap<.002)return t;
    t+=gap;
  }
  return 100.;
}
void part(float t,vec3 paint,inout float best,inout vec3 color){
  if(t>0.&&t<best){best=t;color=paint;}
}
bool riderHit(vec3 o,vec3 d,inout float best,out vec3 color){
  color=vec3(0.);
  float limit=best;
  vec3 dark=vec3(.022,.024,.031),red=vec3(.61,.052,.016);
  vec3 hub=(rig[0]+rig[1])*.5;
  if(length(o-hub)<6.&&sphereHit(o-hub,d,1.14)<best){
    part(tyreHit(o-rig[0],d),dark,best,color);
    part(tyreHit(o-rig[1],d),dark,best,color);
    part(capsule(o,d,rig[0],rig[5],.044),dark,best,color);
    part(capsule(o,d,rig[1],rig[3],.057),vec3(.18,.099,.037),best,color);
    part(capsule(o,d,rig[3],rig[5],.054),red,best,color);
    part(capsule(o,d,rig[3],rig[4],.04),dark,best,color);
    part(capsule(o,d,rig[4],rig[5],.038),dark,best,color);
  }
  if(length(o-rig[6])<6.&&sphereHit(o-rig[6],d,1.27)<best){
    part(capsule(o,d,rig[6],rig[7],.18),red,best,color);
    part(sphereHit(o-rig[8],d,.153),vec3(.44,.41,.39),best,color);
    for(int j=9;j<19;j+=5){
      part(capsule(o,d,rig[j],rig[j+1],.081),red,best,color);
      part(capsule(o,d,rig[j+1],rig[j+2],.065),red,best,color);
      part(capsule(o,d,rig[6],rig[j+3],.11),dark,best,color);
      part(capsule(o,d,rig[j+3],rig[j+4],.073),dark,best,color);
    }
  }
  return best<limit;
}
`
