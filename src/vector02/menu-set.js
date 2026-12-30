import * as T from 'three'

// El encuadre de Vector gira sobre el visor. Zero conserva sus cuatro
// articulaciones y puede volar entre el objetivo y el agente.
function shot(vector,x,y,scale,pitch,yaw,roll,front,key,tint,light){
 return {vector,drone:{x,y,scale,pitch,yaw,roll,front},key,tint,light}
}
export const framing={
 select:shot([1190,278,1.17,.085,.095,-.079],1085,652,2.09,.145,-.68,.34,true,0xffc181,'#bb4835','#ffb361'),
 archive:shot([1245,335,1.28,-.053,-.104,.05],1058,142,1.42,-.27,.15,.08,true,0x88c6ff,'#434195','#bea9ff'),
 editor:shot([1219,318,1.16,.138,.53,-.31],963,147,1.56,-.14,-.81,-.07,true,0xffb869,'#94263e','#ff7450'),
 settings:shot([1160,281,1.07,.058,1.022,-.19],1183,657,1.8,.09,-.40,.185,true,0xddfff0,'#157689','#80fff2'),
 controls:shot([1223,173,1.23,.045,.10,.026],981,210,1.14,-.145,.108,.23,true,0x88b8fd,'#17458f','#64d4ff'),
 pair:shot([1342,109,1.21,-.13,.007,.06],1015,195,1.6,.184,-.027,-.11,true,0x88daff,'#176774','#55fff8'),
 confirm:shot([1195,304,1.29,-.135,.085,.10],989,685,1.68,.26,-.81,.255,true,0xff9667,'#861423','#ff6236'),
 result:shot([1179,307,1.16,.14,.055,-.107],864,147,1.27,-.24,-.765,.36,true,0xffffb0,'#d66a5d','#fff0a1'),
 practice:shot([1219,275,1.21,-.056,.79,-.291],1052,525,1.65,.07,-.252,.41,true,0xf4fff6,'#336c8d','#deffad'),
 pause:shot([1122,303,1.07,.022,0,0],808,159,1.45,-.19,-.085,.31,false,0xffded5)
}

// La cámara corta conserva la escala de los dos actores. La cámara larga
// mueve los decorados completos en su propia banda de profundidad sin una
// segunda pasada, composición por imagen ni texturas de fondo.
export function menuSet(scene,page,time){
 const {tint,light}=framing[page]
 let seed=1170+Object.keys(framing).indexOf(page)*82
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const root=new T.Group()
 root.name='Entorno/'+page+'/estructura'
 scene.add(root)
 const camera=new T.PerspectiveCamera(2*Math.atan(.5)*180/Math.PI,16/9,.6,390)
 root.add(camera)
 const dawn=page==='result'
 const [cx,cy]=({
   select:[825,488],archive:[937,431],controls:[923,397],pair:[1015,194],
   editor:[853,390],settings:[1183,657],confirm:[896,391],result:[917,370],practice:[912,421]
 })[page]
 camera.setViewOffset(1600,900,800-cx,450-cy,1600,900)
 const uniforms={
   lens:{value:new T.Matrix4()},eye:{value:camera.position},
   mist:{value:new T.Color(tint)},strip:{value:new T.Color(light)},
   day:{value:dawn?1:0},time
 }
 const project=`
   uniform mat4 lens;
   uniform vec3 eye,mist,strip;
   uniform float day,time;
   vec4 projectSet(vec3 p){
     vec4 q=lens*vec4(p,1.);
     q.z=.80*q.w+.199*q.z;
     return q;
   }
 `
 const atmosphere=`
   float hash(vec2 p){
     vec3 k=fract(p.xyx*vec3(.1031,.11369,.13787));
     k+=dot(k,k.yzx+19.19);
     return fract((k.x+k.y)*k.z);
   }
   float noise2(vec2 p){
     vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),
                mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
   }
   vec3 haze(vec3 dir){
     float band=exp(-4.1*abs(dir.y));
     float scatter=exp(-2.8*length(dir.xy-vec2(.02,.048)));
     return vec3(.003,.009,.022)+mist*band*.48+strip*scatter*(.21+day*.29);
   }
 `
 const sky=new T.Mesh(new T.SphereGeometry(325,28,18),new T.ShaderMaterial({
   side:T.BackSide,uniforms,
   vertexShader:project+`
     varying vec3 point;
     void main(){point=position;gl_Position=projectSet(point);}
   `,
   fragmentShader:project+atmosphere+`
     varying vec3 point;
     void main(){
       vec3 dir=normalize(point-eye);
       vec2 p=dir.xy*vec2(5.,32.)+vec2(time*.014,0.);
       float cloud=.59*noise2(p)+.27*noise2(p*2.6)+.14*noise2(p*6.4);
       float d=length(dir.xy-vec2(.006,.061));
       vec3 color=haze(dir)*(.45+cloud*.99);
       color+=mix(strip,vec3(1.,.53,.18),day)*(.14+.86*day)*exp(-12.*d);
       color+=day*vec3(1.,.96,.67)*(1.-smoothstep(.053,.055,d));
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
       gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.027;
     }
   `
 }))
 sky.name='Entorno/'+page+'/atmósfera'
 sky.frustumCulled=false;sky.renderOrder=-30
 root.add(sky)
 const solid=new T.ShaderMaterial({
   uniforms,
   vertexShader:project+`
     attribute float finish;
     varying vec3 point,N,albedo;
     varying float kind;
     void main(){
       point=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
       N=normalize(mat3(modelMatrix*instanceMatrix)*normal);
       albedo=instanceColor;kind=finish;
       gl_Position=projectSet(point);
     }
   `,
   fragmentShader:project+atmosphere+`
     varying vec3 point,N,albedo;
     varying float kind;
     void main(){
       vec3 n=normalize(N),dir=normalize(point-eye);
       float dist=length(point-eye);
       float key=max(dot(n,normalize(vec3(-.5,.84,.21))),0.);
       float edge=pow(1.-abs(dot(n,dir)),3.);
       float spec=pow(max(0.,dot(reflect(dir,n),normalize(vec3(.23,.82,.3)))),14.);
       vec3 c=albedo*(.32+key*.83+strip*.32)+strip*(.022*edge+.134*spec);
       if(kind>1.5){
         c=strip*(1.+.065*sin(time*3.1+point.y))*.9+vec3(.28);
       }else if(kind>.5){
         // Paños de vidrio y oficinas sobre las caras de cada torre.
         vec2 grid=vec2(abs(n.x)>.6?point.z:point.x,point.y)*vec2(1.8,1.54);
         vec2 uv=abs(fract(grid)-.5),aa=min(fwidth(grid)*.57,.24);
         vec2 glass=1.-smoothstep(vec2(.34,.16)-aa,vec2(.35,.17)+aa,uv);
         float on=hash(floor(grid)+floor(point.z*.1));
         vec3 win=mix(strip,vec3(1.,.58,.25),step(.86,on));
         c+=glass.x*glass.y*(.011+step(.59,on)*on*on*.47)*win;
         c+=edge*.08*strip;
       }
       float fog=1.-exp(-dist*(kind>1.5?.007:.014));
       c=mix(c,haze(dir),fog*fog);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
       gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.024;
     }
   `
 })
 const boxes=[],barrels=[],lamps=[]
 const ink=0x0a1726,blue=0x1b3047,steel=0x344d60
 const item=new T.Object3D()
 function add(list,x,y,z,w,h,d,c,a,b,r,finish){
   item.position.set(x,y,z);item.scale.set(w,h,d)
   item.rotation.set(a,b,r,'YXZ');item.updateMatrix()
   list.push([item.matrix.clone(),new T.Color(c),finish])
 }
 function box(x,y,z,w,h,d,c=ink,r=0,b=0,a=0,f=0){
   add(boxes,x,y,z,w,h,d,c,a,b,r,f)
 }
 function cyl(x,y,z,r,d,c=blue,f=0){
   add(barrels,x,y,z,r,d,r,c,Math.PI/2,0,0,f)
 }
 function beam(x,y,z,X,Y,Z,width,c=ink,f=0){
   const d=Math.hypot(X-x,Y-y,Z-z)
   box((x+X)/2,(y+Y)/2,(z+Z)/2,width,width,d,c,0,Math.atan2(X-x,Z-z),-Math.asin((Y-y)/d),f)
 }
 function lamp(x,y,z,size=.064){
   box(x,y,z,size*1.7,size,size*.6,0xffffff,0,0,0,2)
   lamps.push(x,y,z+size*.5,size)
 }
 function ring(x,y,z,r,w,d,c,from=0,to=2*Math.PI,count=54,lit=false){
   const span=(to-from)/count
   for(let i=0;i<count;i++){
     const a=from+(i+.5)*span
     box(x+r*Math.cos(a),y+r*Math.sin(a),z,w,2*(r+w*.5)*Math.tan(span*.5),d,c,a,0,0,lit?2:0)
   }
 }
 function city(through=false){
   for(const distance of [119,81,53]){
     let x=-distance*1.3
     while(x<distance){
       const w=1.6+random()*6.5,z=-distance-random()*11
       const h=distance*(.39+random()*.32),top=h-distance*.56
       if(through&&Math.abs(x)<6+w*.5){x+=w+.41;continue}
       box(x,top-h*.5-5,z,w,h+10,5,random()<.45?ink:blue,0,.13,0,1)
       box(x,top+.3,z,w*.63,.86,3,ink)
       const aerial=random()*4+.92
       if(random()>.34){
         box(x+.4,top+aerial*.5,z,.12,aerial,.12,steel)
         lamp(x+.4,top+aerial,z,.15)
       }
       x+=w+.41
     }
   }
 }
 function viaduct(height,depth,slope){
   const y=x=>height+slope*x
   for(let x=-24;x<24;x+=2.8){
     const b=x+2.8
     beam(x,y(x),depth,b,y(b),depth,.42,ink)
     beam(x,y(x)+1.24,depth,b,y(b)+1.24,depth,.07,blue)
     beam(x,y(x)+.2,depth,b,y(b)+1.17,depth,.055,blue)
     beam(x,y(x)-.27,depth,b,y(b)-.27,depth,.047,steel)
     box(x,y(x)+.57,depth,.075,1.4,.075)
     box(x,y(x)-5,depth,.44,9.74,.85)
     lamp(x,y(x)+1.27,depth,.055)
   }
 }
 function platform(){
   box(0,-2.31,-34,18,.36,68,ink)
   for(const s of [-1,1]){
     for(const k of [1.13,1.29,2.21,4.79]){
       box(s*k,-2.085,-34,.08,.09,68,steel,0,0,0,k===2.21?2:0)
     }
     for(let i=0;i<34;i++)box(s*3.58,-2.118,-i*2-1,2.49,.055,1.95,blue)
   }
 }

 function metroway(){
   const train=page==='select'
   city(true);platform()
   for(let i=0;i<17;i++){
     const z=-4.2-3.9*i
     if(train){
       ring(0,0,z,3.91,.26,.35,blue,0,Math.PI,28)
       ring(0,0,z+.16,3.78,.032,.075,steel,.36,Math.PI-.36,23,true)
     }else{
       box(0,2.92,z,4,.28,.39,blue)
       box(0,2.76,z,3.6,.042,.13,steel,0,0,0,2)
     }
     for(const s of [-1,1]){
       if(!train){
         beam(s*1.95,2.92,z,s*3.77,1.18,z,.28,blue)
         box(s*3.75,.51,z,.32,1.55,.42)
         box(s*3.56,.51,z,.05,1.42,.09,steel,0,0,0,2)
       }
       box(s*3.9,-1.1,z,.34,2.42,.41,blue)
       box(s*3.9,-1.79,z,.55,.58,.63,ink)
       lamp(s*3.9,.041,z+.24,.109)
       box(s*3.85,-.9,z,.08,.08,4.3)
     }
   }
   for(let i=-5;i<=5;i++){
     const x=train?3.92*Math.sin(i*.26):i*.39
     const y=train?3.92*Math.cos(i*.26):2.99
     box(x,y,-34,.09,.14,68,ink)
   }
   box(0,-2.31,-115,10,.36,94,ink)
   for(const s of [-1,1])box(s*2.21,-2.085,-115,.08,.09,94,steel,0,0,0,2)
 }
 function observatory(){
   city()
   if(page==='result'){
     viaduct(-5.2,-14.5,.21)
   }else if(page==='archive'){
     viaduct(-1.5,-12,-.117)
     // Tensores del tramo elevado.
     for(const x of [-6,2.37,10.74]){
       box(x,0,-12,.26,10,.37,blue)
       for(const s of [-1,1])for(let j=1;j<=4;j++){
         const k=x+s*j
         beam(x,4.9,-12,k,-1.5-.117*k,-12,.033,steel)
       }
       lamp(x,5,-12,.09)
     }
   }else if(page==='confirm'){
     for(const s of [-1,1]){
       const x=s*.98
       for(const dx of [-.19,.19])box(x+dx,-3,-9,.078,11,.16,blue)
       for(let j=0;j<19;j++){
         const y=2.53-j*.48
         beam(x-.19,y,-9,x+.19,y-.47,-9,.055,steel)
         box(x,y,-9,.43,.035,.14)
       }
       box(x,2.52,-9,.56,.15,.56)
       lamp(x,2.7,-9,.128)
       box(x,1.8,-9,.043,2.2,.043,steel)
     }
     viaduct(-3.1,-9,.015)
   }else{
     viaduct(-5,-15,-.094)
     // Vestíbulo acristalado frente al paso de trenes.
     for(let x=-11;x<=10;x+=1.84){
       box(x,0,-8,.108,9,.32,blue)
       box(x+.062,0,-7.9,.02,9,.035,steel,0,0,0,2)
     }
     for(let i=0;i<9;i++){
       box(0,2.36,-4.2-i*.77,23,.24,.34,blue,.064)
       box(0,2.225,-4.2-i*.77,23,.012,.05,ink,.064,0,0,2)
       lamp(.71,2.24,-4.2-i*.77,.094)
     }
   }
 }
 function lab(){
   const link=page==='pair'
   const r=link?1.42:2.17
   for(let i=-10;i<=10;i++){
     box(i*1.07,0,-13,1.042,21,.29,blue)
     for(let j=-5;j<=5;j++){
       box(i*1.07,j*1.34,-12.82,.88,1.19,.1,random()>.4?blue:ink)
       box(i*1.07,j*1.34+.45,-12.756,.47,.011,.05,steel,0,0,0,random()>.89?2:0)
     }
   }
   if(link){
     for(let i=0;i<6;i++){
       const z=-5.15-i*1.11
       for(const s of [-1,1]){
         box(s*r,0,z,.11,1.96,.23,blue)
         for(const t of [-1,1]){
           beam(s*r,t*.94,z,s*.87,t*r,z,.13,steel)
           box(s*.59,t*r,z,.62,.095,.21,ink)
           lamp(s*r,t*.91,z+.15,.054)
           box(s*(r-.068),t*.7,z,.014,.44,.079,steel,0,0,0,2)
         }
       }
     }
     for(const s of [-1,1])box(s*1.46,0,-8.28,.17,.21,7.23,steel)
   }else{
     for(const a of [.91,3.02,5.12]){
       const x=Math.cos(a),y=Math.sin(a)
       beam(x*2,y*2,-6.9,x*9,y*9,-6.9,.29,blue)
       beam(x*2,y*2,-6.73,x*9,y*9,-6.73,.033,steel,2)
     }
     for(let j=0;j<5;j++){
       const z=-6.1-.68*j
       ring(0,0,z,r,.18,.33,blue)
       ring(0,0,z+.19,r-.053,.021,.085,steel,0,Math.PI*2,72,true)
       for(let i=0;i<28;i++){
         const a=i*Math.PI/14+j*.051
         box(Math.cos(a)*r,Math.sin(a)*r,z+.24,.268,.023,.112,steel,a)
       }
     }
     cyl(0,0,-10,1.92,.44,blue)
     cyl(0,0,-9.72,1.06,.16,steel,2)
   }
 }
 function range(){
   platform()
   for(let i=0;i<10;i++){
     const z=-4.3-3*i
     box(0,2.69,z,8.6,.23,.34,blue)
     for(const s of [-1,1]){
       box(s*4.17,.35,z,.19,5.06,.32,steel)
       box(s*4.04,.02,z,.055,4.16,.08,blue,0,0,0,2)
       box(s*1.84,2.52,z,.94,.042,.072,steel,0,0,0,2)
     }
   }
   for(const [x,y,z,r] of [[-.14,-.1,-16,.91],[1.16,.66,-8,.76],[-1.43,-.75,-5.4,.81]]){
     box(x,2.56,z,.14,.15,31,steel)
     box(x,(y+2.56)/2,z,.07,2.56-y,.08,blue)
     cyl(x,y,z,r,.14,ink)
     for(let j=1;j<=5;j++)ring(x,y,z+.081,r*(j-.45)/5,j===2?.043:.015,.016,blue,0,Math.PI*2,32,true)
     lamp(x,y,z+.12,.046)
   }
 }
 if(page==='select'||page==='controls')metroway()
 else if(page==='settings'||page==='pair')lab()
 else if(page==='editor')range()
 else observatory()

 function instances(list,geometry){
   const pieces=new T.InstancedMesh(geometry,solid,list.length)
   const finishes=new Float32Array(list.length)
   list.forEach(([m,c,f],i)=>{pieces.setMatrixAt(i,m);pieces.setColorAt(i,c);finishes[i]=f})
   geometry.setAttribute('finish',new T.InstancedBufferAttribute(finishes,1))
   pieces.frustumCulled=false;pieces.renderOrder=-32
   root.add(pieces)
 }
 instances(boxes,new T.BoxGeometry(1,1,1))
 if(barrels.length)instances(barrels,new T.CylinderGeometry(1,1,1,54))
 // Halos centrados en las bombillas. El test de profundidad oculta los
 // focos tapados por el dron, el traje o el propio armazón.
 if(lamps.length){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(lamps.filter((_,i)=>i%4!==3),3))
   geometry.setAttribute('radius',new T.Float32BufferAttribute(lamps.filter((_,i)=>i%4===3),1))
   const glow=new T.Points(geometry,new T.ShaderMaterial({
     uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
     vertexShader:project+`
       attribute float radius;
       void main(){gl_Position=projectSet(position);gl_PointSize=min(210.,radius*11300./gl_Position.w);}
     `,
     fragmentShader:project+`
       void main(){
         vec2 p=2.*gl_PointCoord-1.;
         float d=dot(p,p);
         gl_FragColor=vec4(strip,.30*exp(-5.*d)+.48*exp(-32.*d));
         #include <colorspace_fragment>
       }
     `
   }))
   glow.frustumCulled=false
   root.add(glow)
 }
 return {
   update(x,y){
     camera.position.set(.205*x,.116*y,.038*Math.sin(.64*time.value))
     camera.rotation.set(-.004*y,.009*x,0)
     camera.updateMatrixWorld()
     uniforms.lens.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   },
   dispose(){
     root.removeFromParent()
     for(const part of root.children){
       part.geometry?.dispose()
       if(part.material!==solid)part.material?.dispose()
       if(part.isInstancedMesh)part.dispose()
     }
     solid.dispose()
   }
 }
}
