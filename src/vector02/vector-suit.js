import * as T from 'three'
import {geometry} from './plates.js'

// Los materiales de la cámara de Zero y el equipo en primera persona
// parten de las mismas muestras de cerámica, laca y metal de Blender.
const channels=`
 varying vec4 coat;
 varying vec3 localPlate;
 uniform vec3 linkPower;
 uniform float windClock,rainFilm;
`
export const fabricMotion=`
 // El cuello permanece sujeto al traje. El pulso llega a la cola con retardo.
 float d=clamp((-clothPoint.z-.103)/.312,0.,1.);
 float k=11.999*d;
 int a=int(k);
 vec3 shift=mix(flight[a],flight[a+1],fract(k));
 float puff=windClock*6.9-18.*d+clothPoint.y*14.;
 vec3 flightDelta=shift+d*vec3(.009*sin(puff),.004*sin(1.46*puff),.009*cos(.86*puff));
 #ifdef VZ_COVER
   flightDelta*=.57;
 #endif
 transformed+=flightDelta;

`
const grain=`
 float grainHash(vec3 p){
   vec3 cell=fract(p*vec3(.1031,.1030,.0973));
   cell+=dot(cell,cell.yzx+33.33);
   return fract((cell.x+cell.y)*cell.z);
 }
 // El desconchado sigue las juntas de las placas y deja metal a la vista.
 float patchField(vec2 p){
   vec2 a=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
   return mix(mix(grainHash(vec3(a,2.)),grainHash(vec3(a+vec2(1.,0.),2.)),f.x),
     mix(grainHash(vec3(a+vec2(0.,1.),2.)),grainHash(vec3(a+1.,2.)),f.x),f.y);
 }
 // Perlas de agua en la superficie. La posición en el objeto evita
 // que las gotas sigan la cámara cuando el agente gira la cabeza.
 vec3 beads(vec2 p){
   vec2 tile=floor(p);
   float seed=grainHash(vec3(tile,5.47));
   vec2 q=fract(p)-.5+.51*(vec2(seed,fract(91.3*seed))-.5);
   q.y*=.42+.52*fract(seed*13.);
   float radius=.039+.097*fract(seed*242.1);
   float e=length(q);
   float wet=(1.-smoothstep(radius*.64,radius,e))*smoothstep(.61,.68,seed);
   return vec3(q*wet/radius,wet);
 }
`
const pigment=`
 #include <color_fragment>
 float footprint=max(.0001,length(fwidth(localPlate)));
 vec3 loc=localPlate*1000.;
 float fine=(grainHash(floor(loc*2.6))-.5)*(1.-smoothstep(.00042,.002,footprint));
 float coatWet=0.,abrasion=0.,rim=0.;
 vec2 dropSlope=vec2(0.);
 #ifdef VZ_FABRIC
   vec2 weave=vec2(loc.x+loc.z*.59+loc.y,loc.y-loc.z+.32*loc.x)*4.6;
   vec2 threads=sin(weave)*(1.-smoothstep(vec2(.9),vec2(3.),fwidth(weave)));
   float creases=.46*patchField(vec2(loc.z*.062+loc.x*.021,loc.y*.15+loc.x*.042));
   float pleat=patchField(vec2(loc.z*.023,loc.y*.13-.082*loc.z+loc.x*.054+creases));
   diffuseColor.rgb*=.40+creases+fine*.26+pleat*.39+.09*(threads.x+threads.y);
 #elif defined(VZ_SKIN)
   float flesh=smoothstep(.03,.24,diffuseColor.r);
   float underside=smoothstep(-.071,-.018,localPlate.y);
   diffuseColor.rgb*=(1.+fine*.081)*(1.-.38*underside);
 #else
   float ivory=1.-smoothstep(.01,.033,abs(coat.y-.28));
   float enamel=ivory+1.-smoothstep(.01,.029,abs(coat.y-.39));
   vec2 uv=vec2(loc.z-loc.x*.71,loc.y+loc.x*.35);
   float cutter=uv.y+uv.x*.71+patchField(uv*.15)*.89;
   float pits=patchField(uv*.36)+.43*patchField(uv*1.27)+.1*fine;
   float runs=patchField(vec2(.16*uv.x,.62*cutter));
   float chipped=pits+.18*runs+.11*smoothstep(.89,.98,abs(sin(.26*cutter)));
   abrasion=smoothstep(1.38,1.51,chipped)*enamel;
   rim=smoothstep(1.34,1.405,chipped)*enamel-abrasion;
   float cuts=grainHash(vec3(floor(cutter*.89),floor(uv.x*.12),3.));
   float wear=smoothstep(.917,.986,cuts)*(1.-smoothstep(.029,.17+footprint*70.,abs(fract(cutter*.89)-.53)));
   wear*=.48*enamel*(1.-smoothstep(.00048,.0017,footprint));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.061,.048,.051),max(wear*.71,abrasion));
   diffuseColor.rgb+=rim*vec3(.23,.21,.19);
   diffuseColor.rgb*=.86+.15*runs;
   abrasion=max(abrasion,wear*.47);
   diffuseColor.rgb*=1.+fine*.087;
   vec2 film=vec2(loc.z+loc.x*.71,loc.y+.035*loc.x);
   vec3 drop=beads(film*.119);
   // La gota grande resbala en un surco. Las pequeñas quedan adheridas.
   float lane=floor(film.x*.061);
   float delay=grainHash(vec3(lane,9.,7.));
   vec2 path=vec2(film.x*.061,film.y*.031+windClock*(.25+delay*.57)+delay*13.);
   path.x+=.06*sin(film.y*.31+lane);
   vec3 runner=beads(path);
   if(runner.z>drop.z)drop=runner;
   coatWet=rainFilm*drop.z;
   dropSlope=rainFilm*drop.xy;
 #endif
`
const reflections=`
 vec3 sightLine=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
 vec3 bounce=reflect(-sightLine,normal);
 float fres=pow(1.-clamp(dot(normal,sightLine),0.,1.),3.);
 float edgeSky=smoothstep(.08,.81,bounce.y);
 float tube=exp(-31.*abs(bounce.y-.46+.21*bounce.x));
 float redRim=pow(max(0.,dot(normal,normalize(vec3(.93,.12,-.24)))),3.);
 #ifdef VZ_FABRIC
   totalEmissiveRadiance+=diffuseColor.rgb*(.068+.36*fres+.18*redRim);
 #elif defined(VZ_SKIN)
   // La visera proyecta una sombra cálida y una línea de luz sobre el pómulo.
   float returnLight=exp(-64.*abs(localPlate.y+.032));
   totalEmissiveRadiance+=diffuseColor.rgb*(.27+.18*fres)*flesh;
   totalEmissiveRadiance+=vec3(.08,.009,.008)*returnLight*flesh;
 #else
   float gloss=1.-smoothstep(.33,.68,coat.x);
   vec3 reflection=vec3(.23,.37,.62)*(.21*edgeSky+.48*tube+.78*fres);
   reflection+=vec3(.36,.023,.011)*redRim;
   totalEmissiveRadiance+=reflection*(.12+.7*gloss);
   float wetGlint=pow(max(dot(dropSlope,vec2(-.62,.78))+.14,0.),5.);
   totalEmissiveRadiance+=vec3(.73,1.,1.41)*coatWet*(.043+.32*tube+2.5*wetGlint);
   totalEmissiveRadiance+=diffuseColor.rgb*linkPower*coat.z;
   #ifdef VZ_HELM
     // Reflejo del horizonte en el vidrio negro que envuelve los ojos.
     float skyline=exp(-26.*abs(bounce.y+.35*bounce.x-.15));
     totalEmissiveRadiance+=coat.w*vec3(.22,.41,.69)*(.51*skyline+.35*fres);
     float line=abs(localPlate.y+.020-.2*abs(localPlate.x)-.132*(.14-localPlate.z));
     totalEmissiveRadiance+=vec3(.26,.002,.001)*exp(-line*241.)*smoothstep(.01,.091,localPlate.z);
   #elif defined(VZ_ARM)
     totalEmissiveRadiance+=diffuseColor.rgb*(.17+.24*ivory)+vec3(.079,.13,.21)*tube;
   #endif
 #endif
`
const types={vhelm:'VZ_HELM',vchest:'VZ_CHEST',vface:'VZ_SKIN',vscarf:'VZ_FABRIC',vbracer:'VZ_ARM',vhinge:'VZ_ARM',vrivet:'VZ_ARM',vnick:'VZ_ARM',vwear:'VZ_ARM'}
export function vectorPlate(parent,id,clock={value:0},rain={value:0}){
 const fabricPart=id==='vscarf',skin=id==='vface'
 const mat=new T.MeshPhysicalMaterial({vertexColors:true,
   clearcoat:fabricPart||skin?0:.33,clearcoatRoughness:.22,
   sheen:fabricPart?.28:0,sheenColor:0xfa4e47,sheenRoughness:.69,
   side:fabricPart||skin?T.DoubleSide:T.FrontSide})
 mat.defines[types[id]]=1
 const light=mat.userData.light={value:new T.Color(1,1,1)}
 mat.userData.rainFilm=rain
 mat.userData.windClock=clock
 mat.onBeforeCompile=shader=>{
   if(fabricPart)shader.uniforms.flight={value:mat.userData.nodes}
   shader.uniforms.windClock=clock
   shader.uniforms.rainFilm=rain
   shader.uniforms.linkPower=light
   shader.vertexShader=channels+'uniform vec3 flight[13];attribute vec4 finish;\n'+shader.vertexShader
     .replace('#include <begin_vertex>',`
       #include <begin_vertex>
       localPlate=position;coat=finish;

     `+(fabricPart?'vec3 clothPoint=position;\n'+fabricMotion:skin?`
        if(abs(finish.x-.39)<.001 && position.x<-.023 && position.z>.094){
          float tip=smoothstep(.025,.084,-position.y);
          transformed.z+=tip*.0032*sin(4.72*windClock+position.x*65.);
          transformed.x+=tip*.0021*cos(4.72*windClock);
        }`:''))
   shader.fragmentShader=channels+grain+shader.fragmentShader
     .replace('#include <color_fragment>',pigment)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(coat.x+.12*fine+.18*abrasion-.19*coatWet,.07,1.);')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(coat.y,.74,abrasion);')
     .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(.23*dropSlope,0.)+vec3(.027,-.016,.012)*fine);
        #ifdef VZ_FABRIC
          normal=normalize(normal+vec3(.042*threads,.013*fine));
        #endif
     `)
     .replace('#include <emissivemap_fragment>',reflections)
     .replace('#include <tonemapping_fragment>',`
       #include <tonemapping_fragment>
       #ifdef VZ_SKIN
         float shade=smoothstep(-.069,-.02,localPlate.y)*flesh;
         vec3 complexion=gl_FragColor.rgb*mix(vec3(.82,.81,.75),vec3(.63,.55,.57),shade);
         vec3 hair=gl_FragColor.rgb*(coat.x>.78?.082:.47)+vec3(.003,.005,.009)*(.76+normal.y*.6);
         float temple=smoothstep(.016,.1,localPlate.x)*smoothstep(-.092,-.067,localPlate.y);
         vec3 jet=beads(vec2(loc.x+loc.z*.71,loc.y*.57)*.12);
         complexion+=vec3(.158,.22,.33)*max(0.,jet.y)*temple*rainFilm;
         float dripX=loc.x*.76+loc.z+loc.y*.255;
         float cell=floor(dripX*.072);
         float trickle=grainHash(vec3(cell,5.42,3.8));
         float wavy=sin(.23*loc.y+cell*4.)*.044+sin(loc.y*.47)*.017;
         float path=fract(dripX*.072)-.12-.73*trickle+wavy;
         float tail=fract(.021*loc.y+windClock*(.14+trickle*.36)+trickle*21.);
         float streak=smoothstep(.41,.93,tail)*(1.-smoothstep(.96,1.,tail));
         float sparkle=exp(-342.*path*path)*streak;
         sparkle+=.44*exp(-187.*(path+.12)*(path+.12))*smoothstep(.51,.93,tail);
         complexion+=rainFilm*(vec3(.27,.26,.24)*sparkle-vec3(.046,.032,.021)*exp(-149.*(path-.065)*(path-.065))*streak);
         complexion+=vec3(.18,.39,.53)*fres*smoothstep(.29,.93,-normal.x);
         gl_FragColor.rgb=mix(hair,complexion,flesh);
       #elif defined(VZ_FABRIC)
         float valley=1.-smoothstep(.14,.56,gl_FragColor.r);
         vec3 ink=gl_FragColor.rgb*vec3(.91,.56,.54);
         ink*=.55+.51*smoothstep(.16,.51,pleat+normal.y*.27-valley*.1);
         ink+=vec3(.061,.014,.019)*smoothstep(.05,.7,fres);
         float hem=smoothstep(.36,.75,fres);
         vec2 bead=beads(vec2(loc.x*.9-loc.z+.6*loc.y,loc.y)*.095).xy;
         gl_FragColor.rgb=ink+rainFilm*(.21*hem+.56)*vec3(.5,.34,.3)*pow(max(0.,bead.y+.16),4.);
         gl_FragColor.rgb+=vec3(.17,.011,.013)*hem*smoothstep(-.16,.77,normal.y);
       #elif defined(VZ_HELM) || defined(VZ_CHEST)
         // Desgaste y respuesta de cada acabado, ligados al espacio local.
         vec3 lit=gl_FragColor.rgb;
         float silver=pow(max(0.,dot(normal,normalize(vec3(-.83,.57,-.18)))),3.);
         float glaze=1.-smoothstep(.10,.53,redRim);
         float pits2=patchField(uv*.61+.41)*.33+.67*pits;
         float chips=smoothstep(1.146,1.28,pits2+.09*abs(fine));
         vec3 porcelain=lit*vec3(.705,.617,.737);
         vec3 lacquer=lit*vec3(.89,.085,.115)+vec3(.055,.001,.001);
         vec3 panel=mix(porcelain,lacquer,enamel-ivory);
         panel*=.98+fine*.118-.12*patchField(uv*.121);
         panel=mix(panel,vec3(.029,.018,.019)+.024*runs,chips*.92);
         panel+=vec3(.065,.119,.23)*smoothstep(.2,.76,tube)*gloss;
         panel+=vec3(.57,.79,1.)*min(1.,coatWet*wetGlint);
         vec3 metal=lit*.56+vec3(.009,.008,.015)*(.84+normal.y*.63);
         metal=mix(metal,lit*vec3(.17,.26,.31)+vec3(.008,.004,.007),coat.w);
         gl_FragColor.rgb=mix(metal,panel,enamel);
         float cold=smoothstep(.06,.9,-normal.x)*fres;
         gl_FragColor.rgb+=vec3(.11,.43,.91)*(silver+.81*cold)*(.13+.87*smoothstep(.02,.28,coat.y));
         gl_FragColor.rgb+=vec3(.21,.47,.8)*smoothstep(.15,.57,cold)*enamel;
         gl_FragColor.rgb+=vec3(.13,.006,.014)*(1.-glaze)*(.47+.53*ivory);
       #endif
       #ifdef VZ_HELM
         if(coat.z>4.){
           float lensGlow=exp(-line*165.);
           float detail=.04*sin(localPlate.z*1890.)+.033*fine;
           float sweep=exp(-340.*abs(localPlate.z-.078));
           vec3 band=vec3(.68+.29*lensGlow+detail,.0015+.003*lensGlow,.003)
              *(.44+.45*linkPower.r)+vec3(.26,.044,.006)*sweep+vec3(.12*coatWet);
           float plasma=smoothstep(.076,.121,localPlate.z);
           float pulse=.24+.76*pow(max(0.,normal.z),2.3);
           float optics=exp(-196.*abs(localPlate.z-.091-.004*sin(.91*windClock)));
           gl_FragColor.rgb=band*mix(.24,1.,pulse)+vec3(.22,.052,.007)*optics+vec3(.036,.001,.0)*plasma;
         }
       #endif
     `)
 }
 const mesh=new T.Mesh(geometry(id),mat)
 mesh.name='Vector/'+id
 parent.add(mesh)
 return mesh
}
