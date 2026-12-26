import * as T from 'three'
import {grit} from './surfaces.js'
import {bouncedLight} from './lighting.js'

export const quayStart=885
const end=1344
const tau=Math.PI*2

// Cada módulo avanza un metro en -Z. Los perfiles de ambos extremos son
// idénticos, incluso cuando cambia la tangente de la calle. Las UV indican
// el metal y el grado de exposición al roce de cada borde.
export function casting(main,near){
  const pos=[],normals=[],finish=[],color=[],indices=[]
  const enamel=0x365c5d,black=0x1f3739,brass=0xc28a4d,band=0x946437
  const tint=new T.Color()
  const v=new T.Vector3(),w=new T.Vector3(),normal=new T.Vector3()
  // Normales por tangentes de la sección, independientes de la diagonal
  // de triangulación. Así no se corta el reflejo en juntas de un metro.
  function skin(rows,cols,point,paint,closed=false){
    const start=pos.length/3
    tint.setHex(paint)
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const [x,y,z,polish=0,ao=1]=point(j,i)
      pos.push(x,y,z)
      color.push(tint.r*ao,tint.g*ao,tint.b*ao)
      finish.push(paint===brass||paint===band?1:0,polish)
    }
    const axis=(vec,a,b)=>{
      vec.fromArray(pos,3*b)
      vec.x-=pos[3*a];vec.y-=pos[3*a+1];vec.z-=pos[3*a+2]
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const k=start+j*cols+i,next=i===cols-1?k+1-cols:k+1
      const down=j?k-cols:closed?k+(rows-1)*cols:k
      const up=j<rows-1?k+cols:closed?start+i:k
      axis(v,down,up);axis(w,i?k-1:k+cols-1,next)
      if(w.lengthSq()===0)axis(w,down+(i?-1:cols-1),down+next-k)
      normal.crossVectors(v,w).normalize()
      normals.push(normal.x,normal.y,normal.z)
      if(up!==k)indices.push(k,up,next,next,up,up+next-k)
    }
  }
  // Colada vertical o remache hacia el camino. Las cotas están en mm.
  function turn(at,profile,paint,sides,face=0,flutes=0){
    if(face>0)turn(at,profile,paint,sides,-face)
    skin(profile.length,sides,(j,i)=>{
      const [height,r,polish,ao]=profile[j],a=tau*i/sides
      const groove=height>=394&&height<=919?.5+.5*Math.cos(10*a):0
      const d=(r-flutes*groove)*.001
      const x=Math.cos(a)*d,z=Math.sin(a)*d
      if(face)return [-Math.sign(face)*height*.001,Math.abs(face)+x,Math.sign(face)*z-at,polish,ao]
      return [x,height*.001,z-at,polish,(ao??1)*(1-.079*flutes*groove)]
    },paint)
  }
  function beam(profile,paint){
    skin(2,profile.length,(j,i)=>{
      const [x,h,rub,ao]=profile[i]
      return [x*.001,h*.001,-j,rub,ao]
    },paint)
  }
  // Pasamanos ovalado sobre dos molduras. Los barrotes terminan dentro
  // del travesaño, bajo la tapa de bronce.
  beam(near?[
    [-37,1083,0,.47],[37,1083,0,.47],[42,1086,.3],[43,1091,.64],
    [40,1098,.86],[34,1105,.87],[24,1111,.93],[12,1115,1],[0,1116,1],
    [-12,1115,1],[-24,1111,.93],[-34,1105,.87],[-40,1098,.86],
    [-43,1091,.64],[-42,1086,.3]
  ]:[[-40,1083],[40,1083],[40,1101,.7],[0,1116,1],[-40,1101,.7]],brass)
  for(const y of [310,1020]){
    const section=near?[
      [-27,0,.04,.61],[27,0,.04,.61],[33,5,.32],[33,11,.48],
      [30,14,.04,.6],[30,52,.28],[36,57,.55],[36,62,.57],[31,66,.15,.63],
      [-31,66,.15,.63],[-36,62,.57],[-36,57,.55],[-30,52,.28],
      [-30,14,.04,.6],[-33,11,.48],[-33,5,.32]
    ]:[[-32,0],[32,0],[32,65,.2],[-32,65,.2]]
    beam(section.map(([x,h,...args])=>[x,h+y,...args]),enamel)
  }
  const sides=near?16:8
  const radius=main?45:36
  turn(0,near?[
    [217,55,0,.38],[295,51,.05,.68],[313,51,.25],[367,49,.03,.44],
    [376,52,.66],[383,51,.33],[394,radius,.22,.64],[411,radius,.09,.85],
    [907,radius,.2],[919,radius,.13,.53],[932,53,.54],[947,54,.26],[1027,main?46:36,0,.48]
  ]:[[217,radius],[1029,radius]],enamel,near?40:8,0,near?2.4:0)
  if(main){
    // El pie original queda encastrado en el cordón de piedra.
    turn(0,near?[[320,53,0,.4],[327,60,.26],[332,62,.73],[353,62,.54],
      [358,57,.39],[360,52,0,.4]]:[[325,57],[360,57]],band,sides)
    turn(0,near?[[919,47,0,.41],[928,60,.28],[937,64,.55],[948,64,.19],
      [952,58,0,.42],[965,58,.21],[994,67,.45],[1001,70,.63],[1010,70,.32],
      [1014,65,0,.55],[1083,65,.16],[1092,73,.63],[1101,73,.18],[1104,65,.03,.45]]
      :[[920,55],[1000,67],[1104,67]],black,sides)
    turn(0,near?[[1102,61,0,.36],[1106,72,.33],[1111,74,.79],[1116,74,.63],
      [1121,68,.35],[1125,57,.19,.49]]:[[1104,71],[1126,65,.4]],brass,sides)
    turn(0,near?[[1120,54,.1,.48],[1126,59,.25],[1132,59,.54],[1137,53,.23],
      [1140,48,.03,.63],[1153,43,.29],[1165,34,.45],[1174,23,.55],[1179,11,.64],[1180,0,.7]]
      :[[1123,58],[1156,41],[1180,0,.52]],enamel,near?20:8)
    if(near){
      turn(0,[[61,20,0,.43],[66,22,.27],[70,19,.74],[71,0,.14]],band,16,1.052)
      turn(0,[[70,12,0,.43],[76,12,.72],[79,10,.85],[79,5,.55],[77,4,.02,.16],[77,0,0,.16]],brass,6,1.052)
      turn(0,[[942,63,.12],[945,65,.7],[950,65,.42],[951,60,.1]],band,16)
    }
  }else if(near){
    turn(0,[[968,41,0,.5],[980,47,.43],[985,47,.61],[991,40,.14],[1026,39,0,.58]],black,12)
    turn(0,[[28,11,0,.44],[34,11,.25],[39,8,.6],[41,0,.81]],band,10,1.052)
  }
  for(const at of [1/3,2/3]){
    turn(at,near?[[368,20,0,.44],[389,20,.15],[397,16,.39],[1005,16,.33],
      [1014,20,.19],[1028,20,0,.33]]:[[369,17],[1027,17]],enamel,near?10:6)
    if(near)for(const h of [399,989]){
      turn(at,[[h,16,.03,.43],[h+2,21,.27],[h+6,22,.43],[h+11,21,.34],[h+14,16,.09,.4]],black,10)
    }
  }
  // Se conserva el aro de 338 mm y el paso de tres barrotes por metro.
  // El fleje se encuentra con los dos montantes a la altura de su diámetro.
  const steps=near?32:14,rim=near?8:4
  skin(steps,rim,(j,i)=>{
    const a=tau*j/steps,b=tau*i/rim,d=.156+.013*Math.sin(b)
    return [.012*Math.cos(b),.68+d*Math.sin(a),-.5+d*Math.cos(a),.28]
  },black,true)
  if(near)for(const at of [1/3,2/3]){
    turn(at,[[652,17,0,.47],[658,21,.61],[699,21,.22],[704,17,.08,.53]],black,12)
    turn(at,[[19,7,0,.4],[23,7,.4],[26,0,.65]],band,8,.68)
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['normal',normals,3],['uv',finish,2],['color',color,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(indices)
  return g
}

function foundry(lamps,trace){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.4,envMapIntensity:1.58})
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{lamps:{value:lamps},patina:{value:grit},traceEnabled:trace})
    const varyings='varying vec3 railPosition; varying vec2 finish; varying vec3 part;\n'
    // La instancia sigue el desnivel y la curva con una cizalla en Z. Su
    // inversa transpuesta mantiene el brillo perpendicular a cada moldura.
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <defaultnormal_vertex>',`
      vec3 nRail=vec3(objectNormal.xy,objectNormal.z-dot(instanceMatrix[2].xy,objectNormal.xy));
      vec3 transformedNormal=normalMatrix*nRail;
      railPosition=(instanceMatrix*vec4(position,1.)).xyz;
      finish=uv;
      part=position;
    `)
    shader.fragmentShader=varyings+bouncedLight+'uniform sampler2D patina;uniform bool traceEnabled;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        #include <opaque_fragment>
        if(traceEnabled&&metal>.8)gl_FragColor.a=4.+buff;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 p=railPosition.zy+railPosition.x*vec2(.44,-.81);
        vec4 stain=texture2D(patina,p*.73);
        vec4 pores=texture2D(patina,p*3.47);
        float metal=finish.x;
        float rub=finish.y;
        // El cepillado sigue el eje del pasamanos. Los desconchados y
        // la suciedad dependen del mundo para romper la repetición.
        vec2 brushing=vec2(railPosition.z,part.x*.65+part.y);
        vec4 fine=texture2D(patina,p*8.73);
        float scratch=texture2D(patina,brushing*vec2(.37,13.6)).b;
        float joint=1.-smoothstep(.046,.112,abs(fract(railPosition.z+.5)-.5));
        float collar=1.-smoothstep(.004,.049,min(abs(part.y-.94),abs(part.y-.385)));
        float patinaMask=smoothstep(.33,.74,.51*stain.r+.32*stain.g+.17*pores.g-.18*rub);
        float nick=smoothstep(.78,.86,.40*pores.g+.24*stain.b+.36*fine.g+.081*rub+.067*collar);
        float buff=clamp(rub*(.77+.4*stain.g)+.42*(scratch-.5)-.18*joint,0.,1.);
        vec3 iron=mix(diffuseColor.rgb,vec3(.032,.063,.055),patinaMask*.74);
        iron=mix(iron,vec3(.26,.126,.048),nick*.87);
        vec3 bronze=mix(diffuseColor.rgb,vec3(.037,.114,.085),min(1.,patinaMask+.26*joint+.12*nick));
        bronze=mix(bronze,vec3(.67,.46,.245),.46*buff);
        float scale=.57+.28*pores.r+.22*pores.b+.29*fine.b+.11*fine.a;
        diffuseColor.rgb=mix(iron,bronze,metal)*scale*(1.-.34*collar-.18*joint);
        metalnessFactor=mix(.32+.38*nick,.89-.47*patinaMask,metal);
        roughnessFactor=clamp(mix(.49,.39,metal)-.18*buff+.2*patinaMask+
          .095*(pores.g-.5)+.18*(scratch-.5)+.13*(fine.b-.5)+.055*joint,.17,.74);
        vec3 grain=vec3(fine.b-.5,fine.g-.5,scratch-.5);
        normal=normalize(normal+mat3(viewMatrix)*grain*mix(.127,.044,buff));
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        totalEmissiveRadiance+=lampLight(railPosition,inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb,roughnessFactor);
      `)
  }
  return mat
}

// Dos tipos de poste y dos niveles de detalle. En una curva no se desplazan
// los extremos de las piezas contiguas. Se actualiza solo al cruzar un metro.
export function balustrade(scene,lamps,trace={value:false}){
  const material=foundry(lamps,trace),sets=[]
  const transforms=Array.from({length:end-quayStart},()=>[])
  function add(s,x,X,y,Y){
    transforms[s-quayStart].push(new T.Matrix4().set(
      1,0,x-X,x, 0,1,y-Y,y, 0,0,1,-s, 0,0,0,1))
  }
  for(const near of [false,true])for(const main of [true,false]){
    const mesh=new T.InstancedMesh(casting(main,near),material,near?28:212)
    mesh.name='Baranda del Moldava'
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    sets.push({mesh,near,main});scene.add(mesh)
  }
  let previous
  function draw(r,low){
    const metre=Math.floor(r.s),key=metre*2+Number(low)
    if(previous===key)return
    previous=key
    const split=metre+(low?9:18)
    for(const {mesh,near,main} of sets){
      const from=Math.max(quayStart,metre-(near?8:26))
      const to=Math.min(end,near?split:metre+(low?114:186))
      let count=0
      for(let s=from;s<to;s++){
        if((s%2===0)!==main||(!near&&s>=metre-8&&s<split))continue
        for(const m of transforms[s-quayStart])mesh.setMatrixAt(count++,m)
      }
      mesh.visible=count>0
      mesh.count=count
      if(count)mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {add,draw}
}
