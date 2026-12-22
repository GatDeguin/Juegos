import * as T from 'three'
import {count,packed} from './tail.js'
import {smooth,mix} from './surf.mjs'

// A continuous support surface bridges the two narrow drainage channels.
// Use the very same arch and raised kick as the Blender panels.
const width=[[.274,.131],[.302,.167],[.355,.182],[.55,.179],[.705,.166],[.802,.151],[.876,.135],[.904,.113]]
export function support(x,z){
 if(z<.274||z>.904)return 0
 let i=1
 while(width[i][0]<z)i++
 const [a,wa]=width[i-1],[b,wb]=width[i]
 const w=mix(wa,wb,(z-a)/(b-a))
 if(Math.abs(x)>w)return 0
 const arch=.006*Math.max(0,1-(x/.049)**2)**2
 return .007+arch+.026*smooth(.794,.88,z)-.006*smooth(.88,.904,z)
}

export function traction(parent,mat,contact){
 const data=new DataView(Uint8Array.from(atob(packed),c=>c.charCodeAt(0)).buffer)
 const pos=[],colors=[],index=[]
 for(let i=0;i<7*count;i+=7){
   pos.push(data.getInt16(i,true)/1e5,data.getUint16(i+2,true)/4e5,data.getUint16(i+4,true)/6e4)
   const ao=data.getUint8(i+6)/255
   colors.push(ao,ao,ao)
 }
 for(let i=7*count;i<data.byteLength;i+=2)index.push(data.getUint16(i,true))
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(index);geometry.computeVertexNormals()
 const eva=mat(0x162329,17)
 eva.vertexColors=true
 eva.specular.set(0x131c22)
 const coat=eva.onBeforeCompile
 eva.customProgramCacheKey=()=>'brava-eva'
 eva.onBeforeCompile=shader=>{
   coat(shader)
   shader.uniforms.contact=contact
   shader.fragmentShader='uniform vec2 contact;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
     // A pair of diagonal cuts in the foam. Filter the ridges before they
     // become smaller than a pixel at the far end of the chase camera.
     vec2 deck=localSurface.xz;
     vec2 cells=vec2(deck.x+.69*deck.y,deck.x-.69*deck.y)*65.;
     vec2 p=fract(cells)-.5;
     vec2 rate=fwidth(cells);
     float width=max(.04,max(rate.x,rate.y)*.42);
     float grid=max(abs(p.x),abs(p.y));
     float ridge=(1.-smoothstep(.31-width,.31+width,grid));
     float weight=1.-smoothstep(.33,.95,width);
     vec2 cut=normalize(p+vec2(.0001))*sin(6.283*grid);
     vec3 localN=vec3(.21*(cut.x+cut.y),0.,.18*(cut.x-cut.y));
     normal=normalize(normal+normalMatrixEVA*localN*weight);
     float tip=smoothstep(.787,.796,deck.y);
     diffuseColor.rgb*=.42+.87*mix(.52,ridge,weight)+.19*tip;
     vec2 badge=vec2(deck.x,deck.y-.848);
     if(abs(badge.x)<.029&&abs(badge.y-.8*abs(badge.x))<.003)
       diffuseColor.rgb=vec3(.78,.61,.4);
     #include <normal_fragment_maps>
   `).replace('#include <opaque_fragment>',`
     vec2 rear=deck-vec2(.003,.515);
     float foot=length(vec2(.199*rear.x+.98*rear.y,-.98*rear.x+.199*rear.y)/vec2(.089,.208));
     outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.75,1.35,1.65),.33);
     outgoingLight*=vec3(.75,.88,.95)*(1.-contact.y*.86*(1.-smoothstep(.22,1.44,foot)));
     outgoingLight+=vec3(.009,.014,.016)*tip;
     #include <opaque_fragment>
   `)
   shader.vertexShader='varying mat3 normalMatrixEVA;\n'+shader.vertexShader.replace('localSurface=position;','normalMatrixEVA=normalMatrix;localSurface=position;')
   shader.fragmentShader='varying mat3 normalMatrixEVA;\n'+shader.fragmentShader
 }
 const piece=new T.Mesh(geometry,eva)
 piece.name='EVA'
 parent.add(piece)
}
