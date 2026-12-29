import * as THREE from 'three'

// Cantos, contrahuellas y pasillos sobre los dos anillos del escenario.
// Cada fila avanza 82 cm y sube 46 cm en la malla de s_estadio.
export function gradas(g){
  const tramos=[]
  const hormigon=[.049,.067,.096],metal=[.21,.25,.29],banda=[.83,.525,.14]
  const lampara=[3.9,2.46,.82]
  for(let f=0;f<22;f++){
    const d=11.2+f*.82+(f>10?.8:0),z=.525+f*.46+(f>10?1.6:0)
    const inicio=f===0||f===11
    for(const lado of [-1,1])for(const fondo of [false,true]){
      const frente=d+(fondo?5.4:0)-.454
      const l=(fondo?10.8:17)+f*.4
      const pieza=(r,t,h,a,b,c,color)=>{
        const x=lado*(frente+r)
        tramos.push([fondo?t:x,fondo?x:t,h,fondo?b:a,fondo?a:b,c,color])
      }
      pieza(0,0,z-.228,.024,2*l,.45,hormigon)
      pieza(-.012,0,z-.036,.043,l*2,.072,[.158,.174,.19])
      if(inicio){
        pieza(-.036,0,z+.67,.048,l*2,.046,metal)
        pieza(-.036,0,z+.28,.033,l*2,.028,hormigon)
        for(let t=-l+.16;t<l;t+=1.94)pieza(-.04,t,z+.33,.052,.052,.71,metal)
      }
      if(!fondo){
        for(const t of [-8.5,8.5]){
          // Dos peldaños por fila. Luz empotrada al ras del escalón.
          pieza(-.208,t,z-.344,.40,1.18,.22,hormigon)
          pieza(-.41,t,z-.248,.039,1.19,.034,banda)
          pieza(-.04,t,z-.017,.048,1.19,.034,banda)
          pieza(-.045,t,z-.126,.036,.273,.05,lampara)
          if(f%2===0)pieza(-.02,t+.55,z+.38,.046,.046,.81,metal)
        }
      }
    }
  }
  const mat=new THREE.MeshStandardMaterial({roughness:.67})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vGrada;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vGrada=(instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader='varying vec3 vGrada;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=abs(vGrada.xy);
      float altura=exp(-.105*vGrada.z);
      float luz=exp(-2.28*abs(p.y-8.5))*smoothstep(10.,11.,p.x);
      float junta=smoothstep(.002,.009,abs(fract((max(p.x,p.y-5.4)*.35+min(p.x,p.y))*.33)-.5));
      float led=step(2.,diffuseColor.r);
      float grano=fract(sin(dot(floor(vGrada.xy*157.)+vGrada.z,vec2(4.14,18.42)))*39176.);
      outgoingLight=(outgoingLight*.29+diffuseColor.rgb*(vec3(.16,.24,.45)*altura+
        vec3(1.,.61,.32)*luz+.08))*(.82+.18*junta)*(.91+.13*grano);
      outgoingLight=mix(outgoingLight,diffuseColor.rgb,led);
      #include <opaque_fragment>`)
  }
  const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,tramos.length)
  const mat4=new THREE.Matrix4(),color=new THREE.Color()
  tramos.forEach(([x,y,z,a,b,c,rgb],i)=>{
    m.setMatrixAt(i,mat4.makeScale(a,b,c).setPosition(x,y,z))
    m.setColorAt(i,color.setRGB(...rgb))
  })
  m.name='Escalones y luces de pasillo'
  g.add(m)
}
