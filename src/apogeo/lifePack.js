import * as T from 'three'
import {metal,lit,box,rod,ring,disk,group,add,surface,silver,dark,steel,black,orange} from './hardware.js'
import {finishSurface} from './finishes.js'
import {initialAir,airPercent} from './game.js'

// Folded Beta-cloth insulation. Use suit coordinates in metres. The
// creases should keep their size across rounded shells and stitched seams.
export function insulation(){
 const m=finishSurface(metal(0xdedbcf,.053,.74),'fabric')
 m.normalScale.setScalar(.062)
 const basis=m.onBeforeCompile
 m.customProgramCacheKey=()=>'thermal'
 m.onBeforeCompile=s=>{
  basis(s)
  s.vertexShader='varying vec3 clothPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPoint=position;')
  s.fragmentShader=`
   varying vec3 clothPoint;
   float cottonHash(vec3 q){
    q=fract(q*vec3(.1031,.103,.0973));q+=dot(q,q.zyx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float cotton(vec3 p){
    vec3 i=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    vec3 x=vec3(1.,0.,0.),y=x.zxy,z=x.yzx;
    return mix(mix(mix(cottonHash(i),cottonHash(i+x),t.x),mix(cottonHash(i+y),cottonHash(i+y+x),t.x),t.y),
     mix(mix(cottonHash(i+z),cottonHash(i+z+x),t.x),mix(cottonHash(i+z+y),cottonHash(i+z+y+x),t.x),t.y),t.z);
   }
   `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 p=clothPoint*vec3(12.,18.,13.);
    float gather=cotton(p*.81);
    p.xz+=.84*gather;p.y+=.46*sin(p.x-p.z);
    float fold=abs(cotton(p*1.8)-.48);
    float ridge=abs(cotton(p*vec3(2.6,5.4,2.6)+3.*fold)-.52);
    float fibre=cotton(clothPoint*312.);
    float height=.0027*gather+.0038*fold+.00119*ridge+.000126*fibre;
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 a=cross(dy,normal),b=cross(normal,dx);
    vec3 delta=(a*dFdx(height)+b*dFdy(height))/max(.00000001,abs(dot(a,dx)));
    normal=normalize(normal-clamp(delta,vec3(-.38),vec3(.38)));
    diffuseColor.rgb*=.79+.18*gather+.26*ridge+.12*(fibre-.5);
   `)
 }
 return m
}

function plaque(g,map,x,y,z,w,h,emissive=0){
 const m=metal(0xffffff,.18,.56,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:emissive})
 const o=add(g,new T.PlaneGeometry(w,h),m,x,y,z)
 o.rotation.y=Math.PI
 return o
}
const insulator=metal(0x495358,.125,.73),paint=metal(0xbdbdb1,.25,.54)
const signal=lit(0x38cda1),amber=lit(0xff800d)
function bolt(g,x,y,z,r=.003){
 disk(g,steel,x,y,z,r*1.25,.003,12)
 disk(g,silver,x,y,z-.0018,r,.003,6)
 box(g,black,x,y,z-.0036,r*1.4,r*.19,.0005).rotation.z=Math.sin(13*x+23*y)
}
const label=surface(1024,512,(c,w,h)=>{
 c.fillStyle='#313a40';c.fillRect(0,0,w,h)
 c.fillStyle='#0b141a';c.fillRect(14,16,996,236)
 c.strokeStyle='#94afb1';c.lineWidth=3;c.strokeRect(14,16,996,236)
 c.fillStyle='#8fded4';c.font='bold 42px Consolas,monospace'
 c.fillText('PLSS    PRIMARY',44,78)
 c.font='bold 83px Consolas,monospace';c.fillText('O₂  '+airPercent(initialAir)+'%',44,187)
 c.fillStyle='#dce7e5';c.font='bold 29px Consolas,monospace'
 c.fillText('PACK',519,76);c.fillText('VENT',519,144);c.fillText('PUMP',519,212)
 for(let i=0;i<21;i++)for(let k=0;k<3;k++){
  c.fillStyle=i<(k?18-k:21*initialAir)?'#53d5b6':'#254441'
  c.fillRect(618+i*17,51+k*68,14,24)
 }
 for(let i=0;i<5;i++){
  const x=128+i*192
  c.fillStyle='#f7f3da';c.font='bold 38px Consolas,monospace';c.textAlign='center'
  c.fillText(['PWR','FAN','CO₂','H₂O','COM'][i],x,304)
  c.fillStyle='#98b5c2'
  for(let j=-6;j<=6;j++){
   const a=j*.38
   c.save();c.translate(x+Math.sin(a)*82,411-Math.cos(a)*82);c.rotate(a)
   c.fillRect(-2,-7,4,j%3===0?21:11);c.restore()
  }
 }
})
const plate=surface(1024,120,(c,w,h)=>{
 c.fillStyle='#e4e1d4';c.fillRect(0,0,w,h);c.fillStyle='#1d2732'
 c.font='bold 87px Consolas,monospace';c.fillText('APOGEO  EVA 01',29,85)
 for(let i=0;i<28;i++)c.fillRect(740+6*i,19,(i*7)%4+1,69)
 c.fillStyle='#b12d1e';c.fillRect(923,22,68,68)
})
const patch=surface(512,512,(c,w,h)=>{
 c.fillStyle='#0b1c31';c.fillRect(0,0,w,h)
 for(const [r,l,col] of [[241,10,'#b4a991'],[225,4,'#cbdfea'],[174,2,'#7699b5']]){
  c.beginPath();c.arc(256,256,r,0,2*Math.PI);c.strokeStyle=col;c.lineWidth=l;c.stroke()
 }
 c.save();c.beginPath();c.arc(256,256,173,0,2*Math.PI);c.clip()
 c.fillStyle='#154973';c.beginPath();c.arc(260,596,327,0,2*Math.PI);c.fill()
 c.lineWidth=11;c.strokeStyle='#85d9fc';c.stroke();c.restore()
 c.fillStyle='#fdffff'
 for(const [x,y,r] of [[250,155,33],[332,199,13],[161,233,10]]){
  c.beginPath();c.moveTo(x-r*.6,y);c.lineTo(x-4,y-5);c.lineTo(x,y-r);c.lineTo(x+4,y-5)
  c.lineTo(x+r*.6,y);c.lineTo(x+4,y+5);c.lineTo(x,y+r);c.lineTo(x-4,y+5);c.fill()
 }
 c.strokeStyle='#e4672c';c.lineWidth=12;c.beginPath();c.ellipse(256,257,210,42,-.42,0,Math.PI*2);c.stroke()
 c.font='bold 42px Consolas,monospace';c.textAlign='center';c.fillText('APOGEO',256,358)
})
export function missionPatch(g,x,y,z,r){
 disk(g,insulator,x,y,z,r*1.04,.006,48)
 const m=metal(0xffffff,.04,.72,{map:patch,emissive:0xffffff,emissiveMap:patch,emissiveIntensity:.18})
 const badge=add(g,new T.CircleGeometry(r,52),m,x,y,z-.0035)
 badge.rotation.y=Math.PI
 ring(g,paint,x,y,z-.0034,r,.0017)
}
export function lifePack(body){
 const g=group(body,0,-.354,-.167)
 box(g,black,0,0,.03,.307,.209,.061,.019)
 box(g,paint,0,0,.004,.302,.208,.046,.013)
 box(g,dark,0,.018,-.022,.265,.142,.014,.007)
 plaque(g,label,0,.018,-.0295,.247,.13,.39)
 plaque(g,plate,0,-.075,-.0199,.235,.026,.09)
 for(const side of [-1,1]){
  for(const y of [-.086,0,.086])bolt(g,side*.139,y,-.02)
  for(const y of [-.059,.075])box(g,steel,.143*side,y,-.026,.018,.019,.023,.003)
  for(let k=0;k<3;k++)box(g,silver,side*.152,.059-k*.026,0,.007,.014,.022,.002)
  box(g,insulator,side*.088,.102,.009,.048,.015,.045,.003)
  rod(g,silver,[side*.111,.108,.01],[side*.065,.108,.01],.005)
 }
 for(let k=-2;k<=2;k++){
  const x=k*.0464
  disk(g,black,x,-.021,-.03,.015,.007)
  ring(g,silver,x,-.021,-.034,.013,.0016)
  const knob=group(g,x,-.021,-.043)
  knob.rotation.z=k*.33-.24
  disk(knob,k===2?orange:insulator,0,0,0,.011,.015,16)
  box(knob,k===2?orange:dark,0,.001,-.01,.01,.021,.009,.002)
  box(knob,shellLabel,0,.007,-.015,.0024,.007,.001)
 }
 for(let k=0;k<3;k++)disk(g,k===2?amber:signal,-.111,.065-.017*k,-.031,.0031,.004,14)
}
const shellLabel=metal(0xebe7da,.08,.49)
export function helmetTrim(body){
 for(let k=0;k<36;k++){
  const a=k*Math.PI/18
  const g=group(body,0,-.171,.029)
  g.rotation.y=a
  if(k%3===0){
   box(g,insulator,0,0,-.166,.024,.027,.016,.004)
   bolt(g,0,.002,-.174,.0031)
  }else box(g,silver,0,0,-.166,.004,.018,.005)
 }
 for(let s of [-1,1]){
  const x=s*.115
  box(body,steel,x,-.125,-.072,.031,.023,.035,.003)
  bolt(body,x,-.125,-.09,.004)
 }
}
