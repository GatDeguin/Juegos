import {moonlight} from './luna.js'
import * as T from 'three'
import {blend} from './flight.mjs'
import {noise} from './range.js'

// A separate relief mesh for the far massif. The untouched image is Masa
// Sakano's Mount Fitz Roy at Sunset, CC BY-SA 2.0. See in-game credits.
// These anchors bracket the skyline in source pixels. Find the individual
// spires inside that band from the change in colour at each column.
const profile=[[0,464],[18,448],[42,472],[70,520],[111,585],[149,558],[168,504],[192,511],[221,581],
 [257,483],[283,436],[307,380],[321,329],[348,285],[357,291],[369,273],[384,293],[404,367],
 [413,358],[424,380],[428,363],[455,395],[469,391],[482,411],[526,299],[547,263],[568,229],
 [581,224],[591,235],[636,191],[650,184],[668,164],[685,153],[703,158],[728,173],[744,204],
 [758,237],[778,269],[795,262],[807,301],[827,370],[851,412],[879,483],[899,532],[924,497],
 [936,510],[948,471],[963,506],[986,492],[1008,506],[1026,473],[1045,495],[1073,467],
 [1102,485],[1126,432],[1156,438],[1173,460],[1190,522],[1212,534],[1235,494],[1252,519],[1280,503]]
export function massifSky(scene,map){
 const c=document.createElement('canvas')
 c.width=1280;c.height=746
 const g=c.getContext('2d')
 g.drawImage(map.image,0,0,c.width,c.height)
 const d=g.getImageData(0,0,c.width,c.height).data
 const mesh=new T.PlaneGeometry(1,1,640,44)
 const {position:p,uv}=mesh.attributes
 let k=1
 for(let i=0;i<=640;i++){
  const x=2*i
  while(profile[k][0]<x)k++
  const [l,a]=profile[k-1],[r,b]=profile[k]
  const h=Math.round(a+(b-a)*(x-l)/(r-l))
  const px=(y,channel)=>d[4*(Math.min(1279,x)+y*1280)+channel]
  // The granite is warm on its sun-facing side and dark on its west face.
  let crest=h
  for(let y=h-25;y<h+30;y++){
   const blue=px(y,2),red=px(y,0)
   if(blue<86||red-blue>109||red<94){crest=y+2;break}
  }
  const u=i/640,az=(.38+.362*u-.474)/.47
  for(let j=0;j<=44;j++){
   const id=j*641+i,t=j/44,y=crest+(745-crest)*t
   const alt=(.943-.538*y/746-.728)/.97
   // Recess the saddle between Poincenot and Fitz Roy. The toe of
   // the massif is nearer the viewer and disappears into valley haze.
   const saddle=blend(u,.284,.358)*(1-blend(u,.375,.46))
   const distance=22300+1450*saddle-4920*t*t+590*noise(u*26,t*5)+175*noise(u*112,t*27)
   p.setXYZ(id,distance*Math.cos(alt)*Math.sin(az),distance*Math.sin(alt),-distance*Math.cos(alt)*Math.cos(az))
   uv.setXY(id,u,1-y/746)
  }
 }
 const m=new T.Mesh(mesh,new T.ShaderMaterial({
  uniforms:{moonlight,panorama:{value:map}},depthWrite:false,transparent:true,forceSinglePass:true,side:T.DoubleSide,
  vertexShader:`
   varying vec2 tc;
   varying float elevation;
   void main(){
    tc=uv;
    vec3 dir=normalize(position-cameraPosition);
    elevation=dir.y;
    vec3 view=mat3(viewMatrix)*dir;
    gl_Position=projectionMatrix*vec4(view*1910.,1.);
   }`,
  fragmentShader:`
   uniform bool moonlight;
   uniform sampler2D panorama;
   varying vec2 tc;
   varying float elevation;
   void main(){
    vec3 s=texture2D(panorama,tc).rgb;
    float glow=smoothstep(.14,.84,s.r);
    float light=1.26+.34*glow;
    vec3 granite=vec3(light*s.r+.14*s.g,.226*s.r+1.44*s.g,.039*s.r+1.93*s.b);
    granite+=vec3(.05,.083,.132)*(.21+.58*(1.-glow));
    float air=1.-smoothstep(-.071,.163,elevation);
    granite=mix(granite,mix(vec3(.14,.215,.32),vec3(.42,.33,.32),glow),.53*air);
    float coverage=smoothstep(.015,.225,tc.y)*smoothstep(0.,.15,tc.x)*(1.-smoothstep(.81,.997,tc.x));
    if(moonlight){
     float peak=dot(s,vec3(.41,.43,.16));
     granite=mix(vec3(.015,.029,.058),vec3(.21,.32,.53),peak);
     granite=mix(granite,vec3(.018,.042,.078),air*.42);
    }
    gl_FragColor=vec4(granite,coverage);
    #include <colorspace_fragment>
   }`
 }))
 m.frustumCulled=false;m.renderOrder=-36
 scene.add(m)
}
