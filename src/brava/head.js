import * as T from 'three'
import portrait from './head.json' with {type:'json'}
import {hair} from './hair.js'

// The eye strips contain the lower lid, cornea and upper fold in each
// column. Slide the upper lid down over the cornea and lift the lower rim.
// Store the travel relative to the rest mesh to keep replays seekable.
function eyelids(g){
 const position=g.attributes.position
 const travel=new T.BufferAttribute(new Float32Array(position.count*3),3)
 // Shell order in 10_head.py is skull, then eye, brow and ear per side.
 const columns=25,rows=16,sideCount=columns*rows+2+135+546
 for(const start of [position.count-sideCount*2,position.count-sideCount]){
   for(let i=0;i<columns;i++){
     const base=start+i*rows
     const line=position.getY(base+5)*.77+position.getY(base+8)*.23
     for(let j=2;j<=13;j++){
       const weight=Math.min(1,(j-1)/3,(14-j)/4)
       const y=position.getY(base+j)
       travel.setXYZ(base+j,0,weight*(line-y)*.97,-.00045*weight)
     }
   }
 }
 g.morphTargetsRelative=true
 g.morphAttributes.position=[travel]
}

// tools/brava-head exports an indexed, vertex-painted Blender mesh. Swapping
// the up and back axes changes handedness, so reverse each triangle once.
export function makeHead(parent,material){
 const data=new DataView(Uint8Array.from(atob(portrait),c=>c.charCodeAt(0)).buffer)
 const n=data.getUint32(0,true),faces=data.getUint32(4,true)
 const points=new Float32Array(3*n),colors=new Float32Array(3*n)
 const indices=new Uint16Array(3*faces),color=new T.Color()
 let p=8
 for(let i=0;i<points.length;i+=3,p+=9){
   points[i]=data.getInt16(p,true)*.0001
   points[i+1]=data.getInt16(p+4,true)*.0001
   points[i+2]=data.getInt16(p+2,true)*.0001
   color.setRGB(data.getUint8(p+6)/255,data.getUint8(p+7)/255,data.getUint8(p+8)/255,T.SRGBColorSpace)
   color.toArray(colors,i)
 }
 for(let i=0;i<indices.length;i+=3,p+=6){
   indices[i]=data.getUint16(p,true)
   indices[i+1]=data.getUint16(p+4,true)
   indices[i+2]=data.getUint16(p+2,true)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(points,3))
 g.setAttribute('color',new T.BufferAttribute(colors,3))
 g.setIndex(new T.BufferAttribute(indices,1));g.computeVertexNormals()
 eyelids(g)
 const skin=material(0xe9efee,12)
 skin.userData.tissue=.62
 skin.vertexColors=true
 const shade=skin.onBeforeCompile
 skin.customProgramCacheKey=()=>'brava-portrait'
 skin.onBeforeCompile=shader=>{
   shade(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float auricle=smoothstep(.072,.086,abs(localSurface.x));
     float scatter=max(0.,-dot(worldN,L))*(1.-.72*seal);
     vec3 complexion=vColor.rgb;
     float beard=smoothstep(.055,.104,-localSurface.y);
     outgoingLight=mix(outgoingLight,complexion*(.23+1.16*max(0.,dot(worldN,L))),.3);
     float shade=smoothstep(-.095,-.045,localSurface.z);
     float orbit=exp(-pow(abs(abs(localSurface.x)-.032)*44.,2.)-pow(abs(localSurface.y-.003)*72.,2.));
     float temples=1.-smoothstep(-.02,.034,localSurface.y);
     outgoingLight*=1.-.29*beard-.39*shade*temples-.17*orbit;
     outgoingLight+=vec3(.014,.03,.036)*max(0.,worldN.x)*temples;
     outgoingLight+=vec3(.38,.068,.012)*scatter*(.14*rim+.52*auricle);
     outgoingLight*=1.-.33*smoothstep(.008,.069,localSurface.y);
     #include <opaque_fragment>
   `)
 }
 const face=new T.Mesh(g,skin)
 face.name='portrait'
 parent.add(face)
 return {locks:hair(parent),face}
}
