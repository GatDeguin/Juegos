import * as T from 'three'

// El campo y el raycast comparten centro y radio. Los anillos de presión
// recorren la esfera a partir del impacto, incluso al girar el bastidor.
export const fieldRadius=2.54,fieldHeight=1.58
export function barrierField(){
  // Conservar la onda anterior si otra bala llega antes de disiparse.
  const contacts=Array.from({length:3},()=>new T.Vector4(0,0,1,2))
  const hit=new T.Vector3()
  let cursor=0
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{contacts:{value:contacts}},
    vertexShader:`
      varying vec3 n,eye,local;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;n=normalMatrix*normal;local=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec4 contacts[3];
      varying vec3 n,eye,local;
      void main(){
        float edge=1.-clamp(dot(normalize(n),normalize(eye)),0.,1.);
        float rim=pow(edge,3.1);
        float wave=0.,flash=0.;
        vec3 at=normalize(local);
        for(int i=0;i<3;i++){
          float stage=contacts[i].w;
          if(stage>.68)continue;
          float dist=length(at-contacts[i].xyz);
          // Radio de cuerda según el arco recorrido a velocidad constante.
          float front=dist-2.*sin(stage*1.38);
          float crest=1.-smoothstep(.014,.087,abs(front));
          float tail=1.-smoothstep(.0,.042,abs(front+.119));
          wave+=(crest+.37*tail)*exp(-4.5*stage);
          flash+=exp(-dist*10.-stage*14.);
        }
        float band=1.-smoothstep(.018,.058,abs(edge-.67));
        vec3 color=vec3(.105,.72,1.)*(rim*.29+.031*band+.38*wave)
          +vec3(.51,.92,1.)*(3.*flash+.21*pow(edge,12.));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const shell=new T.Mesh(new T.SphereGeometry(fieldRadius,64,48),mat)
  shell.position.y=fieldHeight
  shell.tick=(dt,reduced)=>{
    for(const p of contacts)p.w=reduced?2:Math.min(2,p.w+dt)
  }
  shell.pressure=point=>{
    shell.worldToLocal(hit.copy(point)).normalize()
    contacts[cursor].set(hit.x,hit.y,hit.z,0)
    cursor=(cursor+1)%contacts.length
  }
  return shell
}

// Integrar las dos palas en un arco corto del intervalo de obturación.
// El disco está en el plano del rotor original y comparte su giro. En
// reposo, al perder el motor o con movimiento reducido vuelve la hélice.
export function rotorWake(limbs){
  const plane=new T.PlaneGeometry(2,2)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 blade;
      void main(){
        blade=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 blade;
      void main(){
        float r=length(blade);
        float a=atan(abs(blade.y),abs(blade.x)+.0001);
        float edge=clamp(fwidth(r),.006,.08);
        float ring=smoothstep(.09,.19,r)*(1.-smoothstep(.99-edge,1.+edge,r));
        float arc=1.-smoothstep(.18,.61,a);
        float leading=1.-smoothstep(.0,.14,a);
        float tip=1.-smoothstep(.015,.058+edge,abs(r-.895));
        float gloss=1.-smoothstep(.02,.072+edge,abs(a-.21));
        vec3 color=mix(vec3(.044,.06,.08),vec3(.21,.25,.31),gloss);
        color=mix(color,vec3(.38,.094,.036),tip);
        float opacity=ring*(.081+.54*arc+.26*leading+.075*tip);
        gl_FragColor=vec4(color,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  for(const l of limbs){
    const streak=l.streak=new T.Mesh(plane,material)
    streak.scale.setScalar(l.radius)
    streak.position.copy(l.rotor.position)
    l.rotor.parent.add(streak)
  }
  return (time,damage)=>{
    for(const {rotor,streak,side} of limbs){
      const active=!!time&&!(damage?.[side<0?'rotorL':'rotorR']>=.99)
      streak.visible=active
      rotor.visible=!active
      if(active)streak.quaternion.copy(rotor.quaternion)
    }
  }
}
