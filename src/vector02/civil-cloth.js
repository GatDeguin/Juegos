import * as T from 'three'

// Los números identifican cortes, no personas. La combinación con los ocho
// tintes y las siete constituciones se conserva durante todo el rescate.
const health=0,coat=1,field=2,port=3,wool=4,sport=5
const {sin,cos,PI}=Math

// El mismo programa sirve para todos los cortes y para las dos mangas.
// Filtrar las puntadas en el espacio de pantalla antes de que centelleen.
const stitches=`
  #include <color_fragment>
  float x=abs(fabricUV.x-.5),y=fabricUV.y;
  float across=.5-x;
  float aa=max(.0009,.52*fwidth(fabricUV.x));
  float ay=max(.001,.52*fwidth(y));
  float seam,band=0.;
  if(cutInfo.x<.5){
    float opening=cutInfo.y*max(0.,y-cutInfo.z);
    float bib=(1.-smoothstep(opening-aa,opening+aa,across))*smoothstep(cutInfo.z,cutInfo.z+.035,y);
    diffuseColor.rgb=mix(diffuseColor.rgb,undershirt*(1.-.56*smoothstep(.8,1.,y)),bib);
    float zip=1.-smoothstep(.004-aa,.004+aa,abs(across-opening));
    diffuseColor.rgb*=1.-.61*zip;
    diffuseColor.rgb*=.71+.29*smoothstep(.016,.064,y);
    seam=min(abs(across-.248),abs(across-opening-.012));
    seam=min(seam,abs(y-.037)*.64);
    if(cutInfo.w>.5){
      float safe=smoothstep(.009,.023,across);
      band=(1.-smoothstep(.026-ay,.026+ay,abs(y-.46)))*safe;
      band=max(band,(1.-smoothstep(.019-aa,.019+aa,abs(across-.097)))*smoothstep(.43,.47,y)*(1.-smoothstep(.84,.94,y)));
    }
  }else{
    seam=min(abs(across-.25)*.42,abs(y-.914)*.53);
    diffuseColor.rgb*=1.-.25*smoothstep(.908,.94,y);
    if(cutInfo.w>.5)band=1.-smoothstep(.04-ay,.04+ay,abs(y-.309));
  }
  float welt=1.-smoothstep(.002-aa,.002+aa,seam);
  float thread=1.-smoothstep(.001-aa,.001+aa,abs(seam-.004));
  float stitch=1.-smoothstep(.001,.006,ay);
  diffuseColor.rgb*=1.-welt*.26+thread*(.095+.23*stitch*sin(y*590.));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.68,.60),band*.86);
`

function tailor(material,arm,style,shirt,opening,edge){
  const info=new T.Vector4(arm,opening,edge,style===port?1:0)
  material.customProgramCacheKey=()=>'vz-civil-weave'
  material.onBeforeCompile=shader=>{
    shader.uniforms.cutInfo={value:info}
    shader.uniforms.undershirt={value:shirt}
    shader.vertexShader='varying vec2 fabricUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfabricUV=uv;')
    shader.fragmentShader='varying vec2 fabricUV; uniform vec4 cutInfo; uniform vec3 undershirt;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',stitches)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.45,band);')
  }
}

// Coser cada punto al triángulo de la sarga que queda debajo. Los pesos se
// calculan una sola vez, incluso al cruzar el cierre (costura UV 1 → 0).
export function civilCloth(jacket,sleeves,variant,quality){
  const style=variant%6
  const hem=[.073,.132,.054,.012,.024,.046][style]
  const opening=[.35,.202,.26,.30,.22,.29][style],edge=[.77,.43,.65,.74,.59,.76][style]
  const shirt=new T.Color([0xdde4db,0xe2d9c8,0x293c4e,0x223345,0xd5b898,0x24303b][style])
  const tint=jacket.material.color.clone(),trim=tint.clone().multiplyScalar(.61)
  const sleeve=style===port?0x304356:style===wool?trim:tint
  const rough=[.76,.86,.81,.69,.92,.73][style]
  jacket.material.normalMap.repeat.set(7,5)
  jacket.material.normalScale.setScalar(style===wool?.73:.49)
  sleeves.material.normalScale.setScalar(.44)
  jacket.material.roughness=rough
  sleeves.material.roughness=style===port?.84:rough
  tailor(jacket.material,0,style,shirt,opening,edge)
  tailor(sleeves.material,1,style,shirt,opening,edge)
  const {radialSegments:cols,heightSegments:rows}=jacket.geometry.parameters
  const stride=cols+1,bindings=[],indices=[],colors=[],uv=[]
  const dye=new T.Color()
  // d = espesor normal, lift = altura libre sobre el cuello, free = peso
  // del extremo suelto de una prenda sobre el desplazamiento de la pelvis.
  function pin(angle,y,d,shade=1,lift=0,free=0){
    const a=(angle-Math.floor(angle))*cols,b=(1-y)*rows
    const i=Math.min(cols-1,Math.floor(a)),j=Math.min(rows-1,Math.floor(b))
    const x=a-i,z=b-j,k=j*stride+i
    if(x+z<=1)bindings.push(k*3,(k+1)*3,(k+stride)*3,1-x-z,x,z,d,lift,free)
    else bindings.push((k+stride+1)*3,(k+1)*3,(k+stride)*3,x+z-1,1-z,1-x,d,lift,free)
    uv.push(angle,y+lift*1.5)
    colors.push(dye.r*shade,dye.g*shade,dye.b*shade)
  }
  function panel(nx,ny,color,sample){
    if(!quality){
      nx=Math.max(1,Math.ceil(nx*.6))
      ny=Math.max(1,Math.ceil(ny*.6))
    }
    dye.set(color)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const n=colors.length/3
      sample(i/nx,j/ny)
      if(i<nx&&j<ny)indices.push(n,n+1,n+nx+1,n+1,n+nx+2,n+nx+1)
    }
  }
  // El borde alto deja sitio al mentón, se abre hacia los hombros y
  // sobresale más por detrás. En la lana el cuello es un pañuelo enrollado.
  const scarf=style===wool,hood=style===sport,formal=style===coat
  const knitted=variant%4?0xa04c32:0x294559
  // Desde la base de la nuca hasta el retorno interior del borde. En la
  // última fila la normal del torso ya apunta hacia arriba, por eso aquí
  // usamos el eje del cuello para modelar el grosor y el pie del cuello.
  const collar=scarf?knitted:formal?shirt:trim
  const collarShape=[]
  panel(32,8,collar,(u,v)=>{
    const a=2*PI*u,side=sin(a),front=cos(a),back=.5-.5*front
    const fold=sin(PI*v),ripple=sin(10*v+3*sin(2*a))
    const radius=.088-.038*v+.012*fold+(scarf?.023*fold+.004*ripple:hood?.009*fold:0)
    const rise=sin(PI*v*.72)
    const seat=-.047-.015*side*side
    const rim=.016+.025*back+(scarf?.01:hood?.009:0)-.012*Math.max(0,front)
    collarShape.push(side*radius,seat+(rim-seat)*rise,front*(radius*.84+.006)-.004)
    pin(u,.94+.057*v,.001,.52+.52*fold+.08*ripple)
  })
  if(hood){
    panel(14,9,trim,(u,v)=>{
      const bulge=sin(PI*u),puff=sin(PI*v)
      pin(.5+(u-.5)*(.21+.16*v),.826-.231*bulge+.032*bulge**3+v*(.128+.195*bulge),
        .004+(.075+.016*sin(u*16))*puff*bulge,.74+.34*puff+.12*cos(15*u+3*v))
    })
  }
  for(const side of [-1,1]){
    // Solapas con canto vuelto en dos alturas. La camisa queda por debajo.
    if(formal||style===field||style===health){
      panel(6,13,formal?tint:trim,(u,v)=>{
        const y=edge+(.949-edge)*v,lip=sin(PI*v)
        const width=.008+(.046*lip+.032*v)*(formal?1:.65)
        pin(side*(opening*(y-edge)-.008+width*u),y-.018*u,
          .0015+lip*(.008*(1-u)+.008*sin(PI*u)),.67+.45*sin(PI*u))
      })
      panel(5,6,formal?shirt:tint,(u,v)=>{
        pin(side*(.015+.092*u+v*(.045-.035*u)),.991-.024*u-.092*v+.061*u*v,
          .003+.008*sin(PI*v)*sin(PI*u),.74+.33*v)
      })
    }
    if(hood){
      panel(2,6,0xebdbbc,(u,v)=>pin(side*(.051-.023*v+.004*u),
        .918-v*(.216+.037*side),.012+.007*sin(PI*v),.8+.2*sin(PI*u),0,.37*v))
    }
    if(style===port||style===field||style===health){
      // Bolsillos de fuelle. Dos capas distintas en la tapeta.
      const h=style===port?.14:.21
      panel(6,6,style===health?tint:trim,(u,v)=>{
        const fullness=sin(u*PI)*sin(v*PI)
        pin(side*(.033+.11*u),h+.186*v+.014*Math.abs(2*u-1)*(1-v),
          .002+.016*fullness+.006*v,.72+.36*fullness+.15*v)
      })
      panel(4,3,tint,(u,v)=>pin(side*(.031+.114*u),
        h+.138+.055*v+.016*Math.abs(2*u-1)*(1-v),.009+.013*(1-v),.79+.24*v))
    }else{
      panel(7,2,trim,(u,v)=>pin(side*(.052+.092*u),.211+.03*v+.073*u,
        .005+.007*sin(PI*v),.65+.47*v))
    }
  }
  if(scarf){
    // El nudo se queda en el cuello, el fleco sigue con menor amplitud al
    // levantar la cadera. Desplazamiento nulo si no hay paso ni carrera.
    panel(7,11,knitted,(u,v)=>{
      const wave=sin(13*u+v*2)
      pin(-.111+.074*u+.041*v,.489+.46*v+.016*u+.014*wave*(1-v),
        .024+.009*wave+.014*v,.79+.18*wave+.13*v,0,(1-v)**2)
    })
  }
  if(formal||style===field){
    for(let j=0;j<4;j++){
      panel(4,3,formal?0x46322a:0xa18b6d,(u,v)=>{
        const p=2*u-1,q=2*v-1
        pin(.016+.008*p*(1-.27*q*q),.17+.086*j+.013*q*(1-.27*p*p),
          .005+.006*(1-q*q)*(1-p*p),.68+.5*v)
      })
    }
  }
  if(style===sport||style===field){
    // Bandolera con ribete y pasador. El asa continúa al dorso del abrigo.
    const leather=style===field?0x694432:0x293141
    const sign=variant%4<2?1:-1
    for(const back of [0,1])panel(4,20,leather,(u,v)=>{
      const a=-.199+.365*v+.049*(u-.5)
      pin(back?.5-sign*a:sign*a,.1+.843*v-.036*u,
        .013+.009*sin(PI*u),u===0||u===1?.61:1)
    })
    panel(6,5,0xada28f,(u,v)=>{
      pin(sign*(-.199+.365*(.632+.047*v)+.057*(u-.5)),.1+.843*(.632+.047*v)-.036*u,
        .026,.58+.47*v)
    })
    panel(12,8,leather,(u,v)=>pin(-sign*(.106+.235*u),.023+.232*v+.018*u,
      .004+.048*Math.min(1,u*8,v*6,(1-u)*8,(1-v)*6),.67+.4*v))
    panel(10,4,leather,(u,v)=>pin(-sign*(.111+.224*u),.158+.09*v+.018*u,
      .006+.051*Math.min(1,(1.1-v)*3,.24+u*8,.24+(1-u)*8),.79+.43*v))
  }
  if(style===health||style===port){
    const stripe=style===port?0xf5bb51:0x267572
    panel(4,3,0xe3e1d0,(u,v)=>pin(.038+.074*u,.601+.082*v,.006+.003*sin(PI*u)))
    panel(4,1,stripe,(u,v)=>pin(.038+.074*u,.661+.024*v,.011))
    if(quality)for(let line=0;line<2;line++){
      panel(2,1,0x253749,(u,v)=>pin(.047+(.04+.013*line)*u,.618+.019*line+.007*v,.011))
    }
  }
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage)
  const normals=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage)
  geo.setIndex(indices)
  geo.setAttribute('position',pos)
  geo.setAttribute('normal',normals)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const layer=new T.Mesh(geo,new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:rough,normalScale:new T.Vector2(.44,.44),
    normalMap:quality?jacket.material.normalMap:null
  }))
  layer.name='VZ02/'+['sanidad','abrigo','campaña','muelle','bufanda','capucha'][style]
  layer.castShadow=quality>0
  layer.frustumCulled=false
  jacket.add(layer)
  const weights=new Float32Array(bindings),rim=new Float32Array(collarShape)
  const body=jacket.geometry.attributes.position.array,normal=jacket.geometry.attributes.normal.array
  const p=pos.array,n=normals.array,triangles=geo.index.array
  const radialX=new Float32Array(stride),radialZ=new Float32Array(stride)
  for(let j=0;j<stride;j++){
    radialX[j]=sin(2*PI*(j%cols)/cols)
    radialZ[j]=cos(2*PI*(j%cols)/cols)
  }
  // Proteger el volumen del pantalón al inclinarse. El muslo que avanza
  // arrastra primero su paño y deja una arruga diagonal hasta la cintura.
  // Resolver antes de calcular las normales y de fijar los bolsillos.
  function fit(hip,duck,step,run){
    for(let row=1;row<=rows;row++){
      const h=1-row/rows
      const fold=sin(PI*h)**2
      const shoulder=Math.max(0,1-Math.abs(h-.86)*9)
      for(let j=0;j<stride;j++){
        const k=3*(row*stride+j),x=radialX[j],z=radialZ[j]
        const drive=Math.max(0,step*x)
        const wrinkle=fold*(.002+duck*.005+drive*.003)*sin(40*h-5*x+step*x*2.7+variant)
        body[k]+=x*(wrinkle+.011*shoulder)
        body[k+2]+=z*wrinkle
        const gather=Math.max(0,Math.min(1,(hip+.23-body[k+1])/(.303+hem)))
        const side=Math.min(1,Math.max(0,.5+1.7*x*step))
        const swing=Math.min(1,1.38*duck+run*(.57+.77*side))
        const front=Math.min(1,Math.max(0,.54+z))
        // Al correr, el bajo sube primero del lado de la pierna adelantada.
        // En cuclillas se recoge en el regazo de ambos lados.
        body[k+1]+=gather*swing*front*(hem+.124-.051*duck)
        const cover=Math.max(0,Math.min(1,(hip+.148-body[k+1])*11))
        if(!cover)continue
        const drop=Math.max(0,hip-body[k+1])
        const forward=Math.max(0,z)
        const lift=drop*forward*(.54*duck+.22*run+.32*drive)
        body[k+1]+=lift+cover*(.005*sin(6*x+variant)+.009*x*x+.004*sin(3*z+step))
        const ease=(drop-lift)*(.26+duck*1.38+run*.33+drive*.68)
        const width=.206+drop*(formal?.18:.111)+duck*.021
        const depth=.131+.033*x*x+(z>0?ease+.028*swing:.033*run*drop)
        body[k]+=.89*cover*Math.sign(x)*Math.max(0,width*Math.abs(x)-Math.sign(x)*body[k])
        body[k+2]+=.95*cover*Math.sign(z)*Math.max(0,depth*Math.abs(z)-Math.sign(z)*body[k+2])
      }
    }
  }
  function update(duck,step,run){
    const cx=.5*(body[0]+body[3*cols/2]),cy=body[1],cz=.5*(body[2]+body[3*cols/2+2])
    for(let k=0;k<rim.length;k+=3){
      p[k]=cx+rim[k]
      p[k+1]=cy+rim[k+1]-.25*duck*rim[k+2]
      p[k+2]=cz+rim[k+2]
    }
    for(let i=rim.length*3,k=rim.length;i<weights.length;i+=9,k+=3){
      const a=weights[i],b=weights[i+1],c=weights[i+2]
      const x=weights[i+3],y=weights[i+4],z=weights[i+5]
      const w=weights[i+8],d=weights[i+6]+w*(.013*run+.021*duck)
      for(let j=0;j<3;j++){
        p[k+j]=body[a+j]*x+body[b+j]*y+body[c+j]*z+
          d*(normal[a+j]*x+normal[b+j]*y+normal[c+j]*z)
      }
      p[k]+=w*.018*step
      p[k+1]+=weights[i+7]+w*(.018*duck+.009*step*step)
    }
    // Normales ponderadas por área sin reservar vectores en cada cuadro.
    n.fill(0)
    for(let i=0;i<triangles.length;i+=3){
      const a=3*triangles[i],b=3*triangles[i+1],c=3*triangles[i+2]
      const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
      const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
      const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x
      n[a]+=nx;n[b]+=nx;n[c]+=nx
      n[a+1]+=ny;n[b+1]+=ny;n[c+1]+=ny
      n[a+2]+=nz;n[b+2]+=nz;n[c+2]+=nz
    }
    for(let i=0;i<n.length;i+=3){
      const k=1/Math.sqrt(n[i]**2+n[i+1]**2+n[i+2]**2+1e-22)
      n[i]*=k;n[i+1]*=k;n[i+2]*=k
    }
    pos.needsUpdate=normals.needsUpdate=true
  }
  return {hem,sleeve,fit,update}
}
