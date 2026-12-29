import * as T from 'three'
import {clamp} from './route.js'

export function randomSource(x=513042){
  return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)
}

const noise=new Float32Array(256*256)
const rand=randomSource(6091)
for(let i=0;i<noise.length;i++)noise[i]=rand()
function cell(x,y,n){
  return noise[((x&(n-1))&255)+(((y&(n-1))&255)<<8)]
}
const cubic=x=>x*x*(3-2*x)
export function value(x,y,n=256){
  const a=Math.floor(x),b=Math.floor(y)
  const u=cubic(x-a),v=cubic(y-b)
  return (1-v)*((1-u)*cell(a,b,n)+u*cell(a+1,b,n))+v*((1-u)*cell(a,b+1,n)+u*cell(a+1,b+1,n))
}
export function fbm(x,y){
  return .52*value(x,y)+.28*value(x*2,y*2)+.14*value(x*4,y*4)+.06*value(x*8,y*8)
}
// F2 - F1 da la distancia aproximada al borde de cada bloque de arenisca.
function joint(x,y){
  let d=8,e=8
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const a=Math.floor(x)+i,b=Math.floor(y)+j
    const u=a+.13+.74*cell(a,b,4)-x,v=b+.13+.74*cell(a+2,b+1,4)-y
    const q=u*u+v*v
    if(q<d){e=d;d=q}else if(q<e)e=q
  }
  return clamp((Math.sqrt(e)-Math.sqrt(d))*14)
}
function tile(data,size,srgb=false){
  const map=new T.DataTexture(data,size,size,T.RGBAFormat)
  if(srgb)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
  return map
}
export function relief(field,n,k=1){
  const data=new Uint8ClampedArray(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,p=(a,b)=>field[(a&(n-1))+n*(b&(n-1))]
    const dx=(p(x-1,y)-p(x+1,y))*k,dy=(p(x,y-1)-p(x,y+1))*k
    const f=127/Math.hypot(1,dx,dy)
    data[4*i]=128+dx*f;data[4*i+1]=128+dy*f;data[4*i+2]=128+f;data[4*i+3]=255
  }
  return tile(new Uint8Array(data.buffer),n)
}
function textures(rock){
  const n=512,height=new Float32Array(n*n),rng=randomSource(827)
  const diffuse=new Uint8ClampedArray(n*n*4),orm=new Uint8ClampedArray(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=x+y*n,j=4*i
    const f=k=>value(u*k,v*k,k)-.5
    const grain=(rng()+rng()+rng()-1.5),stain=f(4)*.6+f(16)*.3+f(32)*.1
    let h,albedo,occlusion,rough
    if(rock){
      const bend=.064*f(4)+.014*f(16)+.005*f(64)
      const band=value(8*u,(v+bend)*64,64)
      const fissure=1-joint(4*(u+bend),4*(v+bend))
      const ridge=clamp((band-.45)*5)
      const seam=fissure*clamp(.73+f(4)*1.4+.55*f(32))
      h=.52+stain*.5+band*.19+ridge*.075+grain*.044+.09*f(128)-seam*.32
      albedo=172+stain*90+band*44+grain*21+ridge*9-73*seam
      occlusion=1-.4*seam-.18*(1-ridge)
      rough=.81+grain*.066
    }else{
      const tire=Math.cos(u*Math.PI*8+.35*f(4))
      const pits=Math.max(0,-grain-.41)
      const grit=.47*grain+.25*f(128)+.18*f(64)
      h=.5+.21*grit-.35*pits+.11*stain
      albedo=205+grain*34+stain*41+f(64)*18-pits*58-tire*10
      rough=.82+stain*.29+grit*.18-tire*.045
      occlusion=.98-pits*.32
    }
    height[i]=h
    diffuse[j]=albedo;diffuse[j+1]=albedo;diffuse[j+2]=albedo;diffuse[j+3]=255
    orm[j]=255*occlusion;orm[j+1]=255*rough;orm[j+2]=0;orm[j+3]=255
  }
  const packed=tile(new Uint8Array(orm.buffer),n)
  return {map:tile(new Uint8Array(diffuse.buffer),n,true),aoMap:packed,
    normalMap:relief(height,n,rock?3.6:1.18),roughness:1,roughnessMap:packed}
}
// Relieve fino exclusivo del corte de arenisca. Una misma altura alimenta
// el mapa de normales y la oclusión de las grietas en la piedra.
function sandstone(){
  const n=512,height=new Float32Array(n*n),rng=randomSource(4177)
  const color=new Uint8ClampedArray(n*n*4),orm=new Uint8ClampedArray(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+y*n,j=i*4,s=x/n,t=y/n
    const u=s+.040*(value(4*s,4*t,4)-.5)+.009*(value(16*s,16*t,16)-.5)
    const v=t+.041*(value(4*s+3,4*t,4)-.5)+.009*(value(16*s+5,16*t,16)-.5)
    const f=k=>value(u*k,v*k,k)-.5
    const body=f(8),flake=f(16),sand=f(32),grain=f(64),grit=f(128)
    const minerals=.49*body+.28*flake+.12*sand+.07*grain+.04*grit
    const chip=clamp((.46-Math.abs(sand+.41*flake+.21*grain))*3.7)
    const seam=(1-joint(u*4,v*4))**2*clamp(.45+1.52*body+.75*sand)
    const pore=Math.max(0,.3-chip)+Math.max(0,-grit-.29)
    const dust=rng()+rng()-1
    height[i]=.53+.41*minerals+.13*flake+.11*sand+.073*grain+.063*grit+.03*dust-.35*seam-.20*pore
    const tone=202+106*minerals+40*sand+36*grain+26*grit+21*dust-89*seam-pore*74
    color[j]=tone;color[j+1]=tone+minerals*24;color[j+2]=tone+minerals*34;color[j+3]=255
    orm[j]=248-136*seam-153*pore;orm[j+1]=221+33*minerals+grain*22;orm[j+3]=255
  }
  const packed=tile(new Uint8Array(orm.buffer),n)
  return {map:tile(new Uint8Array(color.buffer),n,true),aoMap:packed,roughnessMap:packed,
    normalMap:relief(height,n,3.65)}
}
export function surfaces(){
  const material=options=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...options})
  const stone=textures(true),road=textures(false)
  // Wind cuts through adjoining strata. Use the actual altitude of the wall
  // rather than restarting the bedding at every 100 m mesh boundary.
  const bluff=material(sandstone())
  bluff.customProgramCacheKey=()=>'coastal-beds'
  bluff.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 headlandPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nheadlandPos=position;')
    shader.fragmentShader='varying vec3 headlandPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 pCliff=headlandPos;
      vec2 sediment=vec2(.49*pCliff.x-.85*pCliff.z,pCliff.y+.086*pCliff.z+.052*pCliff.x);
      float erosion=texture2D(map,sediment*vec2(.066,.243)).r;
      vec3 grains=texture2D(map,vMapUv.yx*vec2(2.14,1.47)+erosion*.069).rgb;
      float bed=sediment.y*1.9+.54*erosion+.145*grains.g+.21*sin(sediment.x*.82);
      float span=min(.7,fwidth(bed));
      float weathered=1.-smoothstep(.06,.52,span);
      float seam=abs(fract(bed)-.5);
      float shelf=(1.-smoothstep(.019,.074+span,seam))*weathered;
      float lip=(1.-smoothstep(.022,.12+span,abs(fract(bed)-.63)))*weathered;
      float mica=smoothstep(.43,.83,grains.b+.12*erosion);
      float rust=smoothstep(.18,.84,erosion+.087*sin(bed*2.41)+.16*grains.r);
      diffuseColor.rgb*=mix(vec3(.75,.71,.68),vec3(1.18,1.26,1.39),rust);
      diffuseColor.rgb*=.79+.41*grains-.40*shelf+.23*lip*mica;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.15*shelf-.19*mica*lip,.54,1.);
    `)
  }
  // Dos escalas independientes de desgaste. Las rodadas se orientan en
  // coordenadas de ruta para acompañar las curvas, también sobre la pintura.
  const pavement=(paint=false)=>{
    const strength=paint?.36:.53
    const mat=material({...road,roughness:paint?.94:1,normalScale:new T.Vector2(strength,strength)})
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float s=vMapUv.y*4.,x=(vMapUv.x-1.)*4.15;
        float dirt=texture2D(map,vMapUv*vec2(.31,.083)).r;
        // A ras del piso se distinguen el árido y los poros de la mezcla.
        float nearMix=1.-smoothstep(.53,3.1,length(vViewPosition));
        float fine=texture2D(map,vMapUv*7.31).r;
        diffuseColor.rgb*=1.+nearMix*clamp(.97*(fine-.58),-.58,.38);
        float tyre=abs(abs(x+.085*sin(.37*s)+.13*sin(.122*s))-1.98);
        float track=1.-smoothstep(.035,.28,abs(tyre-.79));
        float wear=smoothstep(.21,.78,.52+.28*sin(s*.202)+.25*cos(s*.313));
        float line=x-1.92*sin(.106*s+.4)-.68;
        float skid=(1.-smoothstep(.036,.128,abs(abs(line)-.66)))*smoothstep(.54,.94,sin(s*.192));
        diffuseColor.rgb*=clamp(.91+.18*dirt-.23*track*wear-.32*skid,.44,1.1);
        // Las juntas siguen la ruta. La profundidad del betún y el agregado
        // dependen de la distancia de la cámara y del ancho en pantalla.
        float erosion=texture2D(map,vMapUv*vec2(2.8,.47)).r;
        // Space repairs irregularly in road coordinates. Never seed with screen
        // pixels or the moving camera. Both lanes share the same seam.
        float cell=floor(s/17.);
        float age=fract(52.982*fract(cell*.06711+.317));
        float span=fract(31.752*fract(cell*.08654+.142));
        float dist=s-17.*cell-(3.+10.*age);
        float meander=.16*sin(2.42*x+cell)+.083*sin(8.03*x+age*25.)+.12*erosion+.017*fine;
        float repair=abs(dist+meander+.41*(span-.5)*x);
        float shoulder=smoothstep(.14,.74,span+.24*sin(.49*s+1.13*x));
        float joint=1.-smoothstep(.016,.16,repair);
        float repaved=(1.-smoothstep(1.14,1.26,abs(dist+.17*erosion+.04*fine)))
          *(1.-smoothstep(.81,.94,abs(x-5.*(span-.5)+.17*erosion)))*step(.67,age);
        float roadAA=clamp(fwidth(s),.001,.45);
        float tar=(1.-smoothstep(.006,.019+roadAA,repair))*(1.-smoothstep(.028,.21,roadAA));
        float gravel=smoothstep(.48,.85,erosion)*smoothstep(2.43,4.08,abs(x));
        // Desgranado en el borde del parche. Sólo se ven las fracturas
        // con ancho suficiente a la escala del fragmento.
        vec2 aggregate=texture2D(map,vMapUv*vec2(1.43,.85)+.063*erosion).rg;
        float fault=aggregate.x+.31*aggregate.y+.13*erosion-.82;
        float aaFault=fwidth(fault);
        float broken=(1.-smoothstep(.002,.013+aaFault,abs(fault)))*
            (1.-smoothstep(.052,.21,aaFault))*smoothstep(.32,.83,wear+.28*gravel+.38*joint);
        tar*=shoulder;
        float chip=broken*(.74+.26*fine);
        diffuseColor.rgb*=1.-.52*chip-.17*gravel*(1.-dirt);
        diffuseColor.rgb*=1.-.38*tar-.065*wear+.32*gravel-.19*repaved-.085*joint*shoulder;
        diffuseColor.rgb+=vec3(.047,.037,.025)*gravel*(1.-skid);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,1.02,.96),gravel);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.076+.12*gravel-.059*track*wear-.13*tar-.073*repaved+.048*(dirt-.45),.68,.985);
      `)
    }
    return mat
  }
  return {
    road:pavement(),
    paint:pavement(true),
    cliff:material(stone),
    sandstone:bluff,
    ground:material({roughness:.87}),
    shingle:new T.MeshStandardMaterial({roughness:.9,vertexColors:true}),
    steel:material({metalness:.69,roughness:.39}),
    cones:material({roughness:.54}),
    lamp:new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  }
}

// La misma geometría local para cada mata. La matriz conserva la pendiente
// de su base y el rectángulo del atlas se decide por instancia.
export function meadow(){
  const items=[]
  return {
    push(left,right,h,color,uv){items.push({left,right,h,color,uv})},
    build(group,map,time){
      const geo=new T.PlaneGeometry(1,1,1,2).translate(0,.5,0)
      const atlas=new Float32Array(items.length*4)
      const mat=new T.MeshStandardMaterial({map,alphaTest:.33,side:T.DoubleSide,roughness:.91})
      const obj=new T.InstancedMesh(geo,mat,items.length)
      const up=new T.Vector3(0,1,0),m=new T.Matrix4()
      items.forEach(({left,right,h,color,uv},i)=>{
        const base=right.clone().sub(left)
        m.makeBasis(base,new T.Vector3(0,h,0),base.clone().cross(up).normalize())
        m.setPosition(left.clone().lerp(right,.5))
        obj.setMatrixAt(i,m);obj.setColorAt(i,new T.Color(color))
        atlas.set(uv,i*4)
      })
      geo.setAttribute('patchUV',new T.InstancedBufferAttribute(atlas,4))
      const motion=shader=>{
        shader.uniforms.elapsed=time
        shader.vertexShader='attribute vec4 patchUV;uniform float elapsed;\n'+shader.vertexShader
          .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=patchUV.xy+uv*patchUV.zw;')
          .replace('#include <begin_vertex>',`#include <begin_vertex>
            float seed=dot(instanceMatrix[3].xz,vec2(1.39,.74));
            transformed.x+=uv.y*uv.y*(.057*sin(elapsed*2.6+seed)+.035*sin(elapsed*4.+seed*.3));`)
      }
      mat.onBeforeCompile=shader=>{
        motion(shader)
        // Transmisión difusa de las hojas a contraluz, modelo delgado.
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float through=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),3.);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.82,.31)*(.31+1.5*through)*(.35+.65*abs(normal.y));
          #include <opaque_fragment>`)
      }
      obj.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.33,side:T.DoubleSide})
      obj.customDepthMaterial.onBeforeCompile=motion
      obj.castShadow=obj.receiveShadow=true
      group.add(obj)
    }
  }
}
