import * as THREE from 'three'
import {azar} from './logica.js'

// Un texel cada 1,875 cm. El canal rojo guarda el relieve firmado alrededor
// de 128. Se escribe sólo en los apoyos, sin recorrer las marcas por píxel.
const W=640,H=1152,esc=W/12
export class Huellas {
  constructor(escena){
    this.datos=new Uint8Array(W*H)
    this.mapa=new THREE.DataTexture(this.datos,W,H,THREE.RedFormat)
    this.mapa.magFilter=this.mapa.minFilter=THREE.LinearFilter
    this.mapa.needsUpdate=true
    this.granos=granulado()
    escena.add(this.granos)
    this.iniciar()
  }
  iniciar(){
    this.pies=[]
    this.historia=[]
    this.ultima=null
    this.ver(this.historia,0,true)
  }
  pisar(i,t,x,y,dx,dy,h,vel){
    const ant=this.pies[i]
    if(h>.044){this.pies[i]=null;return}
    if(h>.02||vel<.45)return
    if(ant&&(t-ant.t<.21||Math.hypot(x-ant.x,y-ant.y)<.21))return
    const m={x,y,t,dx,dy,f:Math.min(.85,.38+.12*vel)}
    this.pies[i]=m
    this.anotar(m)
  }
  pique(e){
    const [x,y,z]=e.p,[vx,vy]=e.deriva,d=Math.hypot(vx,vy)||1
    if(e.normal<1.35)return
    this.anotar({x,y,z:z-.105,t:e.t,dx:vx/d,dy:vy/d,f:Math.min(1,e.normal/10),pelota:true})
  }
  anotar(m){
    // Cada cuadro de la repetición sólo retiene la referencia a la lista
    // vigente. Al volver atrás tampoco quedan huellas de jugadas futuras.
    this.historia=[...this.historia.slice(-127),m]
  }
  estampar(m){
    const cx=W*.5+m.x*esc-.5,cy=H*.5+m.y*esc-.5
    const dx=m.dx||(!m.dy?1:0),dy=m.dy
    for(let y=Math.max(0,Math.floor(cy)-11);y<=Math.min(H-1,cy+11);y++){
      for(let x=Math.max(0,Math.floor(cx)-11);x<=Math.min(W-1,cx+11);x++){
        const i=x+W*y
        const u=((x-cx)*dx+(y-cy)*dy)/esc,v=((y-cy)*dx-(x-cx)*dy)/esc
        const grano=.06*Math.sin(5.1*x+7.76*y)+.04*Math.cos(3.8*y+x)
        const r=grano+(m.pelota?Math.hypot(u/.107,v/.094):
          Math.min(Math.hypot((u+.075)/.067,v/.049),Math.hypot((u-.049)/.097,v/.065)))
        if(r>1.42)continue
        const surco=m.pelota?1:.87+.13*Math.sin(155*u)
        const z=29*Math.exp(-((r-1.04)**2)/.042)-111*surco*Math.exp(-1.67*r*r)
        this.datos[i]=THREE.MathUtils.clamp(this.datos[i]+z*m.f,10,190)
      }
    }
  }
  ver(lista,t,efectos){
    if(lista!==this.ultima){
      const viejo=this.ultima
      let desde=0
      if(viejo&&viejo.length<lista.length&&lista[viejo.length-1]===viejo.at(-1))desde=viejo.length
      else this.datos.fill(128)
      for(let i=desde;i<lista.length;i++)this.estampar(lista[i])
      this.mapa.needsUpdate=true
      this.ultima=lista
      this.golpe=lista.findLast(m=>m.pelota)
    }
    const m=this.golpe,g=this.granos
    g.visible=!!(efectos&&m&&t>=m.t&&t-m.t<.65)
    if(!g.visible)return
    const u=g.material.uniforms
    u.t.value=t-m.t
    u.f.value=m.f
    u.dir.value.set(m.dx,m.dy)
    g.position.set(m.x,m.y,m.z+.006)
    g.geometry.setDrawRange(0,efectos===2?192:96)
  }
}

function granulado(){
  const r=azar(467),geom=new THREE.BufferGeometry()
  const p=[]
  for(let i=0;i<192;i++){
    const a=2*Math.PI*r()
    p.push(Math.cos(a),Math.sin(a),r())
  }
  geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{t:{value:0},dir:{value:new THREE.Vector2()},f:{value:0}},
    vertexShader:`
      uniform float t,f;
      uniform vec2 dir;
      varying float alpha,tono;
      void main(){
        vec2 radial=position.xy;
        float k=position.z;
        tono=fract(k*172.);
        float tiempo=max(0.,t-.018*tono);
        float vel=.25+f*(.25+k*2.5);
        vec2 desplazamiento=radial*.089+vel*(radial+.53*dir)*tiempo;
        float z=(.55+1.95*tono)*f*tiempo-4.91*tiempo*tiempo;
        vec4 pos=modelViewMatrix*vec4(desplazamiento,z,1.);
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp((1.4+3.4*fract(k*56.))/max(.1,-pos.z),1.,12.);
        alpha=(1.-smoothstep(.32,.62,tiempo))*smoothstep(-.018,.002,z)*.92;
      }`,
    fragmentShader:`
      varying float alpha,tono;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p*vec2(.84,1.16));
        vec3 arena=mix(vec3(.26,.14,.058),vec3(1.48,.91,.43),tono);
        gl_FragColor=vec4(arena*(1.-.7*p.y),alpha*(1.-smoothstep(.21,.5,d)));
      }`
  })
  const g=new THREE.Points(geom,mat)
  g.frustumCulled=false
  g.renderOrder=5
  return g
}
