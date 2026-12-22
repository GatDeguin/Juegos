import {center,half,elevation} from './race.mjs'
import {Vector3,MeshDepthMaterial,DoubleSide,RGBADepthPacking} from 'three'

// La copa y la proyección de sus sombras comparten la misma deformación.
// La fase depende del lugar y del instante en la repetición, nunca de los fps.
export function breeze(material){
  const clock={value:0}
  const depth=new MeshDepthMaterial({map:material.map,alphaTest:material.alphaTest,
    side:DoubleSide,depthPacking:RGBADepthPacking})
  for(const m of [depth,material]){
    const base=m.onBeforeCompile.bind(m)
    m.customProgramCacheKey=()=>'praga-rama-'+m.type
    m.onBeforeCompile=shader=>{
      base(shader)
      shader.uniforms.windTime=clock
      shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wave=sin(windTime*1.85+dot(position.xz,vec2(.32,.24)));
        float flutter=sin(5.7*windTime+position.y*2.3+position.z*1.73);
        transformed.x+=.049*wave+.016*flutter;
        transformed.z+=.011*wave;
        transformed.y+=.012*flutter+.008*wave;
      `)
    }
  }
  material.userData.foliage={depth,clock}
}

// Local seeds keep the order of the existing buildings and race assets stable.
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function leaves(c,w,h){
  const rand=random(4982)
  for(let i=0;i<138;i++){
    const a=i*2.39996,r=Math.sqrt(rand())*(.347+.067*Math.cos(5*a)+.035*Math.sin(9*a))
    const x=w*(.5+r*Math.sin(a)),y=h*(.5+r*Math.cos(a))
    const hue=58+rand()*29,sun=10*Math.cos(i*2)
    for(let j=0;j<35;j++){
      const b=j*2.4,dist=rand()*.09
      const xx=x+w*dist*Math.cos(b),yy=y+h*dist*Math.sin(b)
      const tone=9+rand()*21+(1-yy/h)*21+sun
      const tint=hue+rand()*8
      c.save()
      c.translate(xx,yy);c.rotate(a+b);c.scale(2+rand()*3,5+rand()*6)
      c.fillStyle='hsl('+tint+' 43% '+tone+'%)'
      c.beginPath();c.moveTo(0,-1)
      c.bezierCurveTo(-.2,-.68,-1.05,-.23,-.94,.36)
      c.bezierCurveTo(-.85,.82,-.24,1,0,.76)
      c.bezierCurveTo(1.28,1.25,1.36,-.36,0,-1)
      c.fill()
      c.fillStyle=j%3===0?'#ffe38930':'#1435113d'
      c.beginPath();c.moveTo(0,-1);c.bezierCurveTo(1.36,-.36,1.28,1.25,0,.76);c.fill()
      c.restore()
    }
  }
}
export function bark(c,w,h){
  const rand=random(786)
  c.fillStyle='#665044';c.fillRect(0,0,w,h)
  c.lineCap='round'
  for(let i=0;i<4600;i++){
    const x=rand()*w,y=rand()*h,L=6+rand()**2*170,r=rand()**3*5+.5
    const phase=x*.135+y*.021
    for(const offset of [0,-h]){
      if(offset&&y+L<h)continue
      c.beginPath()
      for(let j=0;j<=6;j++){
        const b=y+L*j/6
        c.lineTo(x+5*Math.sin(phase+.038*b)+2*Math.cos(phase+.161*b),b+offset)
      }
      c.lineWidth=r
      c.strokeStyle=['#1f1a1570','#ae8e635e','#cba67d41','#2e261dc0','#87834e66'][i%5]
      c.stroke()
    }
  }
}

// Ramas con hojas lobuladas para formar cortinas de hiedra sin juntas rectas.
export function ivy(c,w,h){
  const rand=random(381)
  for(let k=0;k<46;k++){
    const first=.09+.82*rand(),length=.28+rand()*.61,phase=rand()*6.28
    let x=first*w,y=0
    for(let i=0;i<27;i++){
      const t=i/26
      const nx=w*(first+.035*Math.sin(phase+t*7)),ny=h*length*t
      c.lineWidth=4-3*t;c.strokeStyle='#55462b'
      c.beginPath();c.moveTo(x,y);c.lineTo(nx,ny);c.stroke()
      x=nx;y=ny
      const size=(9+rand()*16)*(1.23-.63*t)
      const light=12+rand()*22+9*Math.cos(phase)
      c.save()
      c.translate(x,y);c.rotate((i%2?-1:1)*(.42+rand()*1.62));c.scale(size,size)
      c.fillStyle='hsl('+(66+rand()*43)+' 48% '+light+'%)'
      c.beginPath();c.moveTo(0,.17)
      for(const [u,v] of [[-.78,.04],[-.58,.48],[-.92,.91],[-.37,.85],[0,1.51],[.37,.85],[.92,.91],[.58,.48],[.78,.04]])c.lineTo(u,v)
      c.fill()
      c.lineWidth=.05;c.strokeStyle='#ffe7a95e';c.beginPath()
      for(const [u,v] of [[-.68,.75],[0,1.26],[.68,.75]]){c.moveTo(0,.13);c.lineTo(u,v)}
      c.stroke();c.restore()
    }
  }
}
// Hacer el corte perpendicular a la rama incluso cuando cruza la cámara.
function branch(g,start,end,r1,r2,n=7){
  const axis=new Vector3(...end).sub(new Vector3(...start))
  const span=axis.length()
  axis.normalize()
  if(n===14)axis.set(0,1,0)
  const u=new Vector3(Math.abs(axis.z)>.85?1:0,0,Math.abs(axis.z)>.85?0:1).cross(axis).normalize()
  const v=axis.clone().cross(u)
  function ring(p,r,k){
    const a=k*2*Math.PI/n,dist=r*(1+.083*Math.cos(a*5+.53))
    return new Vector3(...p).addScaledVector(u,dist*Math.cos(a)).addScaledVector(v,dist*Math.sin(a)).toArray()
  }
  for(let i=0;i<n;i++){
    g.quad('bark',ring(start,r1,i),ring(start,r1,i+1),ring(end,r2,i+1),ring(end,r2,i),
      0xfff4e1,[i/n,0,(i+1)/n,span/(3+8*r1)])
  }
}
export function linden(g,s,side){
  const rand=random(6841+s*739+side*61)
  const x=center(s)+side*(half(s)+(s===153?3.8:1.84)),y=elevation(s),z=-s
  const old=s===322||s===287||s===7
  const scale=(.89+rand()*.32)*(s>=780&&s<=852?.56:old?1.18:s===153?.76:1)
  const pt=(i,h,k)=>[x+i*scale,y+h*scale,z+k*scale]
  const fork=pt(.16*side,3.25,-.28)
  const girth=scale*(old?1.43:1)
  const ankle=pt(-.19*side,.51,0),waist=pt(-.24*side,1.52,-.09)
  branch(g,pt(0,-1.5,0),ankle,.68*girth,.41*girth,14)
  branch(g,ankle,waist,.41*girth,.34*girth,14)
  branch(g,waist,fork,.34*girth,.29*girth,14)
  for(let j=0;j<7;j++){
    const a=j*2.399+s,off=Math.sin(a),dz=Math.cos(a)
    branch(g,pt(off*.18,.86,dz*.18),pt(off*1.02,-.08,dz*1.24),.23*girth,.085*girth)
  }
  const rotation=rand()*6.28
  const colors=[0xd8edba,0xffebae,0xeff8d9,0xd1dcb9]
  const tone=colors[Math.floor(rand()*colors.length)]
  // Las ramas que cubren el camino salen de la horqueta por encima de la bici.
  // Los pequeños grupos dejan huecos de sol sobre las piedras.
  if([7,153,188,287,322,789].includes(s)){
    const mid=[x-2.42*side,y+4.96,z+1.12],end=[x-5.42*side,y+5.88,z+(s===322?5.48:2.59)]
    branch(g,fork,mid,.206,.147)
    branch(g,mid,end,.148,.057)
    for(let k=0;k<12;k++){
      if(s===153&&k%2===1)continue
      const t=k/11,dir=k*2.399
      const base=mid.map((a,j)=>a+(end[j]-a)*t)
      const tip=[base[0]+.91*Math.sin(dir),base[1]+.8*Math.cos(dir*2)+.72,base[2]+Math.cos(dir)*1.64]
      branch(g,base,tip,.059,.018,5)
      for(let j=0;j<4;j++){
        const a=dir+j*1.74,r=1.03+.41*Math.sin(k*57+j)
        const p=(u,h)=>[tip[0]+Math.sin(a)*r*u,tip[1]+r*(h*.63+u*.31),tip[2]+Math.cos(a)*u*r+.63*h]
        g.quad('crown',p(-1,-1),p(1,-1),p(1,1),p(-1,1),j%2?tone:0xf4eb95)
      }
    }
  }
  for(let i=0;i<11;i++){
    const a=rotation+i*2.399,sin=Math.sin(a),cos=Math.cos(a)
    const v=pt(sin*1.08,3.83+rand()*1.56,cos)
    const reach=(i<8?2.4+rand()*1.68:1.3)*scale*(old?1.35:1)
    const height=(i<8?5.42:7.75)+rand()*2-(old?.8:0)
    const tip=pt(sin*reach/scale,height,cos*reach/scale)
    const joint=pt(sin*1.77,4.13+(height-4.1)*.36,cos*1.88)
    branch(g,fork,v,.19*girth,.13*girth);branch(g,v,joint,.14*girth,.09*girth)
    branch(g,joint,tip,.095*girth,.036*girth)
    for(let j=0;j<4;j++){
      const dir=a+j*2.11,R=(1.08+rand()*.87)*scale
      const start=j===3?joint:tip
      const X=start[0]+Math.sin(dir)*R*.69,Y=start[1]+(.15+rand()*.55)*R,Z=start[2]+Math.cos(dir)*R*.76
      branch(g,start,[X,Y,Z],.043*girth,.014*girth,4)
      for(let k=0;k<3;k++){
        const q=dir+k*2.09,tilt=rand()*.9-.45
        const p=(d,h)=>[X+Math.sin(q)*d*R,Y+h*R*(.59+.14*k)+d*tilt*R,Z+Math.cos(q)*d*R+(.61-.36*k)*R*h]
        g.quad('crown',p(-1,-1),p(1,-1),p(1,1),p(-1,1),j===3?0xafbf90:tone)
      }
    }
  }
}

// La franja entre vía y fachada admite árboles de copa podada, de 1,58 m
// de fondo. Escalar cada punta y cada rama con la misma transformación.
export function streetTrees(g,side){
  for(let i=0;i<3;i++){
    const s=758+i,from=center(s)+side*(half(s)+1.84)
    const x=side*(8.72+5.6*i),k=.53+.053*i
    const place=([u,v,w])=>[x+(u-from)*.46,39+(v-elevation(s))*k,-758.78+.79*Math.tanh((w+s)*.31)]
    linden({quad(m,a,b,c,d,...values){g.quad(m,place(a),place(b),place(c),place(d),...values)}},s,side)
    g.box(x,39.076,-758.78,1.7,.17,1.25,0x7c705f,'stone')
    g.box(x,39.16,-758.78,1.41,.038,1.04,0x433328)
  }
}

// Sotobosque junto a las rejas. Las ramas bajas permanecen detrás del cordón.
export function hedge(g,s,side){
  const rand=random(s*3133+side*1949)
  for(let j=0;j<4;j++){
    const t=s+rand()*2,x=center(t)+side*(half(t)+.92+rand()*.68)
    const y=elevation(t),r=.56+rand()*.81,h=r*(.65+rand()*.75)
    const tint=[0xbcc38a,0x9ba978,0xf8df84,0xdce7aa][j]
    for(let i=0;i<3;i++){
      const a=i*1.17+rand()*.64
      const p=(d,b)=>[x+d*r*Math.cos(a)+side*b*.28,y-.29+b*h,-t+d*r*Math.sin(a)+.41*b]
      g.quad('crown',p(-1,0),p(1,0),p(1,1.37),p(-1,1.37),tint)
    }
  }
}
