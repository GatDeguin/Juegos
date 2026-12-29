// Escenografía modular. Se comparte una sola tanda de geometría por material y sede.
import {arquitectura} from './tenis-cubiertas.js'
export const venues={
 central:{name:'Central',wall:0x103d48,trim:0x154433,seat:0x154031,fans:[0xedece2,0x507965,0xbdb092],accent:0xe0f83c,fill:0x98aacb,tint:[1,1,1]},
 bahia:{name:'Costa Azul',wall:0x075366,trim:0x12767c,seat:0x178a95,fans:[0x64c4db,0xedece2,0xe98157],accent:0x62ffe1,fill:0x6bd8df,tint:[1.02,1.017,.997]},
 andes:{name:'Los Andes',wall:0x233c38,trim:0x754b33,seat:0x6e3529,fans:[0x864832,0x38423c,0xbb8a60],accent:0xffc77c,fill:0xc1daff,tint:[1.032,1.012,.982]},
 ciudad:{name:'Distrito Sur',wall:0x291d46,trim:0x512452,seat:0x5c3367,fans:[0x342957,0xb65277,0x6686b6],accent:0xf898ce,fill:0xbb9ce9,tint:[.994,.988,1.041]}
}
export function createVenues({T,scene,layer,merge,rod,sign,grainN,knitN,lampMat}){
  const V=(...a)=>new T.Vector3(...a),roots=new Map()
  const time={value:0},night={value:0},wind={value:0}
  const store=new Map(),sails=[]
  let root,batch,seed,current
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const rnd=(a,b)=>a+(b-a)*random()
  function material(color,opts={}){
    const key=JSON.stringify([color,opts])
    if(!store.has(key))store.set(key,new T.MeshStandardMaterial({color,roughness:.82,...opts}))
    return store.get(key)
  }
  function attach(g,m,parent=root){
    const obj=new T.Mesh(g,m)
    obj.layers.set(layer);parent.add(obj);return obj
  }
  function part(g,m){
    if(!batch.has(m))batch.set(m,[])
    batch.get(m).push(g)
  }
  function box(x,y,z,w,h,d,m,angle=0){
    part(new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),m)
  }
  const pole=(a,b,r,m)=>part(rod(V(...a),V(...b),r,r,7),m)
  const steel=material(0x364451,{metalness:.52,roughness:.4}),cream=material(0xe1d5b7)
  const timber=material(0x75472e),bark=material(0x463631)
  const panes=material(0x495869,{metalness:.38,roughness:.27})
  const glow=material(0xecd09b,{emissive:0xffc180})
  const neon=material(0x713761,{emissive:0xfe5185})
  function board(label,bg,fg){
    const c=document.createElement('canvas');c.width=2048;c.height=192
    const x=c.getContext('2d')
    x.fillStyle=bg;x.fillRect(0,0,c.width,c.height)
    x.fillStyle=fg;x.font='800 112px "Barlow Condensed", sans-serif'
    x.textAlign='center';x.textBaseline='middle';x.fillText(label,1024,94,1580)
    for(let i=0;i<3;i++)for(const s of [-1,1]){
      x.beginPath();x.ellipse(1024+s*(897-35*i),96,11,51,.48,0,2*Math.PI);x.fill()
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return new T.MeshStandardMaterial({map,roughness:.83,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.32})
  }
  function fence(config){
    const paint=material(config.wall)
    const title=board(config.name.toUpperCase()+'   /   OPEN  2026','#'+config.wall.toString(16).padStart(6,'0'),'#'+config.accent.toString(16))
    for(const s of [1,-1]){
      box(0,.52,s*18.62,30,1.04,.29,paint)
      box(0,1.046,s*18.62,30,.052,.32,steel)
      for(const d of [1,-1]){
        // Carteles laterales y pantalla de fondo sobre un bastidor independiente.
        const logo=attach(new T.PlaneGeometry(10.42,.98),title)
        logo.position.set(9.3*d,.531,s*18.415);logo.rotation.y=s>0?Math.PI:0
        const post=d*10.15
        pole([post,1,s*18.78],[post,4.32,s*18.78],.044,steel)
        box(post,4.3,s*18.78,.18,.11,.18,cream)
      }
      for(const side of [-1,1])box(4.2*side,1.086,s*18.54,.26,.18,.14,steel)
      const x=s*7.4
      box(x,2.24,s*19,3.94,2.14,.22,steel)
      const m=attach(new T.PlaneGeometry(3.74,1.87),sign)
      m.position.set(x,2.24,s*18.875);m.rotation.y=s>0?Math.PI:0
      for(const d of [-1,1])box(x+d*1.62,.65,s*19,.142,1.3,.15,steel)
    }
  }
  // Dos crestas separadas en profundidad. La nieve se apoya en la pendiente y se
  // retira en las caras más verticales. El ruido conserva continuidad entre filas.
  function ridge(z,width,height,alpine,far){
    const cols=188,rows=32
    const g=new T.PlaneGeometry(width,1,cols,rows)
    const pos=g.attributes.position,col=[]
    const phase=rnd(0,11),side=Math.sign(z)
    const cliff=new T.Color(far?0x596d84:alpine?0x465057:0x48604f)
    const base=new T.Color(alpine?0x213946:0x243f44),snow=new T.Color(0xf4f4ee)
    for(let i=0;i<pos.count;i++){
      const u=(i%(cols+1))/cols,v=1-Math.floor(i/(cols+1))/rows
      const x=width*(u-.5),a=u*14+phase+.27*Math.sin(5*v+u*25)
      const peak=.37+.24*Math.abs(Math.sin(a*1.14))+.121*Math.sin(a*2.32)+.044*Math.sin(a*5.6)+.017*Math.sin(17*a)
      const y=height*(v**1.4*(peak+.03*random()))-1
      pos.setXYZ(i,x,y,z+side*(v*height*.48+height*.053*Math.sin(a*4)+rnd(-.8,.8)))
    }
    for(let i=0;i<g.index.count;i+=3){
      if(side>0){const a=g.index.array;[a[i],a[i+1]]=[a[i+1],a[i]]}
    }
    g.computeVertexNormals()
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i)/height,slope=g.attributes.normal.getY(i)
      const c=base.clone().lerp(cliff,Math.min(1,Math.max(0,y*3)))
      if(alpine)c.lerp(snow,T.MathUtils.smoothstep(y+.119*slope+rnd(-.05,.045),.61,.72))
      c.multiplyScalar(rnd(.82,1.1)).toArray(col,i*3)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(col,3))
    const rock=material(0xffffff,{vertexColors:true,side:T.DoubleSide})
    rock.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 vRock;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvRock=position;')
      sh.fragmentShader=`
        varying vec3 vRock;
        float peakHash(vec2 p){
          vec3 u=fract(p.xyx*vec3(.1031,.1073,.1097));
          u+=dot(u,u.yzx+33.33);
          return fract((u.x+u.y)*u.z);
        }
        float peakNoise(vec2 p){
          vec2 r=floor(p),a=fract(p);
          a=a*a*(3.-2.*a);
          return mix(mix(peakHash(r),peakHash(r+vec2(1.,0.)),a.x),
            mix(peakHash(r+vec2(0.,1.)),peakHash(r+vec2(1.)),a.x),a.y);
        }
      `+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 ridge=vRock.xy+vRock.z*.37;
        vec2 q=vec2(ridge.x*.23+.046*ridge.y,ridge.y*.065);
        q.x+=1.5*peakNoise(ridge*.095)+.27*peakNoise(ridge*.34);
        float strata=peakNoise(q),scree=peakNoise(q*3.1),grit=peakNoise(ridge*.67);
        float ravine=smoothstep(.28,.72,.61*strata+.24*scree+.15*grit);
        diffuseColor.rgb*=.69+.39*ravine;
        float altitude=smoothstep(22.,61.,vRock.y);
        vec3 face=normalize(cross(dFdx(vRock),dFdy(vRock)));
        float snowLine=altitude+.38*face.y+.43*(ravine-.5)+.23*(grit-.5);
        float field=smoothstep(.68,1.08,snowLine)*(1.-.77*smoothstep(.6,.93,abs(face.x)));
        vec3 ice=mix(vec3(.52,.61,.78),vec3(.92,.95,.99),.48+.52*face.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,ice,field*.87);
      `)
    }
    attach(g,rock)
  }
  // Cada abeto usa dos planos cruzados con un recorte de ramas y agujas.
  // El mapa se genera una vez por variante sin cargar texturas externas.
  function firTone(i){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=768
    const ctx=canvas.getContext('2d')
    ctx.lineCap='round'
    function twig(x,y,dx,dy,length,color){
      ctx.strokeStyle=color
      ctx.lineWidth=length;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke()
    }
    twig(192,21,0,742,11,'#3a3127')
    for(let k=107;k>=0;k--){
      const t=(k+1)/108,y=8+t*640+rnd(-4,4),d=k%2?1:-1
      const w=d*(7+169*t**.78)*rnd(.54,1),sag=t*rnd(23,87)
      const L=rnd(14,24)+(1-t)*8,hue=142+i*9+rnd(-18,9)
      for(let j=0;j<17;j++){
        const p=j/17,x=192+w*p,a=y+sag*Math.sin(p*1.53)-p**4*13
        const hueL=L+5*p
        twig(x,a,w*.069,2,5,'hsl('+hue+',26%,'+(L-5)+'%)')
        for(let u=-1;u<2;u++){
          const dx=w*.17*rnd(.35,1),dy=rnd(-19,8)+u*rnd(12,25)*t
          const green='hsl('+hue+',31%,'+(hueL-u*3+rnd(-5,5))+'%)'
          twig(x,a,dx,dy,3.5,green)
          for(let q=0;q<7;q++){
            const v=q/7
            twig(x+v*dx,a+v*dy,d*rnd(-4,6),rnd(-11,8),1.7,green)
          }
        }
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
    const m=new T.MeshStandardMaterial({map,alphaTest:.36,roughness:.98,side:T.DoubleSide})
    return m
  }
  let pines
  function alpine(s){
    ridge(s*135,420,108,true,true);ridge(s*81,246,53,true,false)
    box(0,.06,s*71,165,.14,104,material(0x35452f))
    pines??=[0,1,2].map(firTone)
    for(let i=0;i<218;i++){
      const x=rnd(-57,57),z=s*rnd(28,75),h=rnd(4.5,12.8)*(Math.abs(x)<6?.63:1)
      const m=pines[i%3],yaw=rnd(-.66,.66)
      for(const turn of [0,Math.PI*.5]){
        part(new T.PlaneGeometry(h*rnd(.38,.58),h).rotateY(yaw+turn).translate(x,h*.5,z),m)
      }
    }
    const X=9*s,Z=26*s,roof=material(0x353339)
    box(X,2.6,Z,10,5.2,6,timber)
    for(const q of [-1,1]){
      box(X+q*2.9,6.25,Z,6.48,.26,7.6,roof,-q*.435)
      box(X+q*2.9,6.38,Z,6.5,.09,7.63,cream,-q*.435)
    }
    for(let i=0;i<13;i++){
      const h=(6-Math.abs(i-6))*.352
      box(X+(i-6)*.78,5.19+h*.5,Z,.78,.09+h,6,timber)
    }
    box(X+2.95,6.8,Z,.74,3.32,.89,steel)
    for(let i=-4;i<=4;i++)for(const h of [1.34,3.9]){
      box(X+i*1.02,h,Z-3*s,.85,1.45,.11,random()<.36?glow:panes)
      box(X+i*1.02,h,Z-3.08*s,.043,1.54,.072,timber)
    }
    box(X,2.64,Z-3.46*s,10.65,.23,1.58,timber)
    box(X,3.64,Z-4.2*s,10.65,.105,.105,bark)
    for(let i=-16;i<=16;i++)box(X+i*.32,3.17,Z-4.18*s,.055,.91,.076,bark)
  }
  // Palma con copa de arcos y folíolos separados, agrupados en una malla.
  function palm(x,z,h){
    const dx=rnd(-1.3,1.3)
    let end=V(x,0,z)
    for(let i=1;i<=12;i++){
      const t=i/12,next=V(x+dx*Math.sin(t*2),h*t,z+t*.65)
      part(rod(end,next,.21-.092*t,.225-.092*t,9),timber)
      part(rod(next.clone().lerp(end,.08),next,.224-.092*t,.218-.092*t,9),bark)
      end=next
    }
    const green=[0x315325,0x4a6a23,0x244426,0x6a802e]
    for(let i=0;i<18;i++){
      const a=i*2.399,l=rnd(2.2,3.85),e=.53+i*.086
      const D=V(Math.sin(a),0,Math.cos(a)),W=V(-D.z,0,D.x),vs=[],is=[]
      function pt(t){return end.clone().addScaledVector(D,t*l).add(V(0,l*t*(e-1.19*t),0))}
      for(let j=0;j<19;j++){
        const t=j/19,A=pt(t),B=pt(t+.076),spread=(.16+.53*Math.sin(t*3.05))*(1-t*.54)
        for(const q of [-1,1]){
          const C=B.clone().addScaledVector(W,spread*q).addScaledVector(D,.08+t*.23)
          C.y-=spread*rnd(.67,1.27)
          const k=vs.length/3;vs.push(...A,...B,...C);is.push(k,k+1,k+2)
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(is);g.computeVertexNormals()
      const leaf=material(green[i%4],{side:T.DoubleSide})
      leaf.onBeforeCompile=sh=>{
        Object.assign(sh.uniforms,{oceanClock:time,breeze:wind})
        sh.vertexShader='uniform float oceanClock,breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float gust=sin(position.x*1.16+position.y*.62+oceanClock*2.);
          transformed.x+=breeze*(.123*gust+.036*sin(3.*gust+position.z*3.+oceanClock*4.));
          transformed.y+=breeze*.095*cos(gust+position.z+oceanClock*1.7);
        `)
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          float trans=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
          outgoingLight+=diffuseColor.rgb*vec3(.61,.76,.25)*trans;
          #include <opaque_fragment>
        `)
      }
      part(g,leaf)
    }
  }
  // Paños de vela con baluma curva, sables y una franja de color por casco.
  function rigging(boat,index){
    const sail=new T.PlaneGeometry(1,1,9,13)
    const pieces=[]
    for(const d of [-1,1]){
      const g=sail.clone(),p=g.attributes.position,uv=g.attributes.uv
      for(let k=0;k<p.count;k++){
        const u=uv.getX(k),v=uv.getY(k)
        const chord=(1.-v)*(d===1?2.8:2.14)+.33*Math.sin(v*Math.PI)
        const belly=Math.sin(Math.PI*u)*chord*.21
        p.setXYZ(k,d*(.095+chord*u),1.19+v*(d===1?5.82:4.49)+u*chord*.069,belly+chord*u*.13)
        uv.setX(k,d*u)
      }
      g.computeVertexNormals()
      pieces.push(g)
    }
    const cloth=material(index%3?0xf4f1da:0xf3783d,{roughness:.87,side:T.DoubleSide})
    cloth.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{oceanClock:time,breeze:wind})
      sh.vertexShader='uniform float breeze,oceanClock;varying vec2 panel;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        panel=uv;
        transformed.z+=breeze*.12*abs(uv.x)*sin(3.7*oceanClock+position.y*3.);
      `)
      sh.fragmentShader='varying vec2 panel;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float f=1.-smoothstep(.046,.06,abs(panel.y-.66));
        float seam=1.-smoothstep(.0,.059,abs(fract(panel.y*6.+.5)-.5));
        diffuseColor.rgb*=1.-.23*seam;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.023,.148,.25),max(f,step(.951,abs(panel.x))));
      `)
    }
    attach(merge(pieces),cloth,boat)
    attach(merge([new T.BoxGeometry(4.8,.16,1.25).translate(0,.39,0),
      new T.BoxGeometry(1.85,.39,.98).translate(-.1,.58,0),
      rod(V(0,1.16,0),V(2.9,1.27,.38),.039,.035,5)]),cream,boat)
  }
  // Oleaje de gravedad de varias longitudes de onda con refracción en el bajo.
  function bay(s){
    ridge(s*151,440,13,false,true)
    for(const d of [-1,1]){
      for(let i=0;i<5;i++)palm(d*(8+i*2.7)+rnd(-.8,.8),s*rnd(23,31),rnd(5.1,11.4))
      box(d*18,.35,s*26,23,.75,11,cream)
      for(let i=0;i<15;i++){
        const h=rnd(3.5,10),x=d*rnd(32,65),z=s*rnd(60,87)
        box(x,h*.5,z,5,h,6,cream)
        for(let j=1;j<h;j+=2)box(x,j,z-s*3,4,.96,.3,panes)
      }
    }
    for(let i=0;i<6;i++){
      const boat=new T.Group();root.add(boat)
      boat.position.set((i-2.5)*13+rnd(-2,2),.24,s*rnd(58,108))
      boat.rotation.y=rnd(-.8,.8)
      boat.scale.setScalar(.74+.31*(.5+.5*Math.sin(4.1*i+s)))
      const hull=attach(new T.SphereGeometry(1,14,7),material(i%2?0x15416a:0x34343a),boat)
      hull.scale.set(3.1,.47,.74)
      const mast=attach(new T.CylinderGeometry(.041,.06,7,6),steel,boat);mast.position.y=3.6
      rigging(boat,i)
      sails.push(boat)
    }
    const sea=new T.MeshPhysicalMaterial({color:0x087686,metalness:.13,roughness:.21,clearcoat:.72,clearcoatRoughness:.17,envMapIntensity:.5})
    sea.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{oceanClock:time,breeze:wind,afterDark:night})
      sh.vertexShader='uniform float oceanClock;uniform float breeze; varying vec2 water;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        water=position.xz;
        float A=.072+breeze*.055;
        float t=oceanClock*(1.+breeze*.2);
        transformed.y+=A*(sin(dot(water,vec2(.43,.84))+3.04*t)+.47*sin(dot(water,vec2(-1.23,.64))+3.68*t));
      `)
      sh.fragmentShader='uniform float oceanClock;uniform float afterDark;varying vec2 water;\n'+sh.fragmentShader
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 coord=water*vec2(1.4,2.13);
          float t=oceanClock;
          vec2 a=coord+.7*sin(coord.yx*1.18-t)+.23*sin(coord*3.+t*.55);
          vec3 n=normalize(vec3(.076*sin(a.x*2.+t),1.,.126*cos(a.y*2.5+t)+.077*cos(a.x*3.6-t)));
          vec3 refracted=refract(normalize(vec3(water.x,.23,water.y)-cameraPosition),n,1./1.333);
          float depth=.38+smoothstep(22.,73.,abs(water.y))*6.;
          vec2 bottom=water+refracted.xz*depth/max(.1,-refracted.y);
          float rays=pow(max(0.,1.-abs(sin(bottom.x*3.+a.x+t*.37)+cos(bottom.y*2.+a.y-t*.48))*.67),10.);
          vec3 seabed=vec3(.052,.52,.48)+vec3(.24,.39,.33)*rays;
          diffuseColor.rgb=mix(diffuseColor.rgb,seabed,exp(-.46*depth)*(1.-afterDark));
          diffuseColor.rgb*=1.-.62*afterDark;
          normal=normalize(mat3(viewMatrix)*n);
        `)
    }
    attach(new T.PlaneGeometry(260,152,144,112).rotateX(-Math.PI/2).translate(0,.23,s*95.2),sea)
  }
  function district(s){
    // Puente atirantado y fachadas con ventanas agrupadas por piso.
    const buildings=[0x47526a,0x293548,0x4c4662,0x656475,0x778194].map(c=>material(c))
    for(let i=-16;i<=16;i++){
      const x=i*6.5+rnd(-.6,.6),z=s*rnd(77,128),h=rnd(8,24)+(Math.abs(i)%4===1?24:0)
      const m=buildings[Math.floor(random()*5)]
      box(x,h*.5,z,6.12,h,7,m);box(x,h+.5,z,3.8,1,3,steel)
      if(i%4===1){box(x,h+3,z,.15,6,.15,steel);box(x,h+6,z,.33,.35,.33,neon)}
      for(let j=1;j<h;j+=1.85){
        const lit=random()<.12
        for(let k=-2;k<=2;k++)box(x+k*1.06,j,z-3.54*s,.76,.96,.086,lit||random()<.19?glow:panes)
      }
      if(i%3===0)box(x-2.94,h*.53,z-3.66*s,.15,h*.94,.2,neon)
    }
    box(0,.05,s*72,202,.18,105,steel)
    box(0,4,s*41,105,1.2,6,steel);box(0,4.54,s*37.91,105,.085,.114,neon)
    for(let i=-5;i<=5;i++){
      box(i*10,1.64,s*41,1.23,3.4,3.6,steel)
      pole([i*10,4.4,s*38],[i*10,7,s*38],.062,steel)
      box(i*10,7,s*38,.24,.21,.32,glow)
    }
    for(const d of [-1,1]){
      pole([d*11,0,s*39],[d*16,19,s*39],.48,cream)
      for(let j=-8;j<=8;j++)pole([d*15.9,18.7-Math.abs(j)*.54,s*39],[d*(13.8+j*1.54),4.64,s*39],.039,cream)
    }
  }
  function load(k){
    if(roots.has(k))return
    seed=109+Object.keys(venues).indexOf(k);batch=new Map()
    root=new T.Group();root.name='Sede · '+venues[k].name
    roots.set(k,root);scene.add(root)
    if(k!=='central'){
      fence(venues[k])
      for(const s of [-1,1])({andes:alpine,bahia:bay,ciudad:district})[k](s)
    }
    arquitectura(k,{T,box,part,pole,material,steel,cream,glow,neon,grainN,knitN,lampMat})
    const title=board(venues[k].name.toUpperCase()+'    •    TENIS','#0d2132','#ffffff')
    for(const d of [-1,1]){
      for(const z of [-11.7,11.7]){
        const logo=attach(new T.PlaneGeometry(9.6,.92),title)
        logo.rotation.y=-d*Math.PI/2;logo.position.set(d*10.006,1.51,z)
      }
    }
    for(const [m,list] of batch){
      const shell=attach(merge(list),m)
      shell.receiveShadow=true
      for(const g of list)g.dispose()
    }
    batch.clear()
  }
  return {
    set(k){
      load(k);current=k
      for(const [id,g] of roots)g.visible=id===k
    },
    update(t,flood,gust){
      time.value=t;night.value=flood;wind.value=gust
      glow.emissiveIntensity=.12+flood*1.82;neon.emissiveIntensity=.36+flood*3.75
      if(current==='bahia')sails.forEach((boat,i)=>{
        boat.position.y=.29+.116*Math.sin(t*2+i)
        boat.rotation.z=(.029+.027*gust)*Math.cos(t*1.8+i)
      })
    }
  }
}
