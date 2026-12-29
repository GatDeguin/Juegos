import {MI,MD} from './cuerpo.js'
import {clamp,lerp} from './logica.js'

const unidad=x=>clamp(x,0,1)

// Poses de espera. Usar solo la posición presente de la pelota y de los
// jugadores. La pose no conoce el resultado de la recepción ni cambia el tiro.
// Una plataforma de recepción. Las manos comparten el marco de los
// antebrazos y el tope del brazo más corto. Limitar cada lado por separado
// abría la toma o hacía que una mano atravesara la otra cerca de la pelota.
export function plataforma(sk,v,w){
  if(!(w>0))return
  const L=12,R=32
  const hombro=s=>{
    const [x,y,z]=sk.H[sk.ix['upperarm01.'+s]]
    return [-x/sk.k,-y/sk.k,z/sk.k]
  }
  const a=hombro('L'),b=hombro('R')
  const medio=a.map((x,i)=>(x+b[i])*.5)
  const eje=medio.map((x,i)=>(v[L+i]+v[R+i])*.5-x)
  const largo=Math.max(.01,Math.hypot(...eje))
  const f=eje.map(x=>x/largo),r=Math.hypot(f[0],f[1])
  if(r<.05)return
  const lado=[f[1]/r,-f[0]/r,0]
  const apoyo=.048
  let alcance=largo
  for(const s of [-1,1]){
    const h=s<0?a:b,c=sk.c[s<0?'L':'R']
    const d=medio.map((x,i)=>x+s*apoyo*lado[i]-h[i])
    const t=d[0]*f[0]+d[1]*f[1]+d[2]*f[2]
    const max=.989*(c.l1+c.l2)/sk.k
    alcance=Math.min(alcance,Math.sqrt(Math.max(.001,max*max+t*t-d[0]**2-d[1]**2-d[2]**2))-t)
  }
  for(const s of [-1,1]){
    const o=s<0?L:R
    const escribir=(i,x)=>{v[o+i]+=(x-v[o+i])*w}
    for(let i=0;i<3;i++){
      escribir(i,medio[i]+f[i]*alcance+s*apoyo*lado[i])
      escribir(3+i,f[i]+s*.08*lado[i])
      escribir(6+i,-s*lado[i])
    }
    escribir(9,s*.38);escribir(10,-.45);escribir(11,-.87)
    const dedos=[0,71,72,73,74,-2,-24,0]
    for(let i=0;i<8;i++)escribir(12+i,dedos[i])
  }
}

export function preparar(v,P,j,velocidad) {
  if(j.vuelo||j.z>.01||j.salto||P.fase!=='saque'&&P.fase!=='juego')return
  const {t,B}=P, saque=P.fase==='saque'
  const semilla=2.39*j.i+1.71*j.e, lado=Math.sin(semilla+.84)>0?1:-1
  const ritmo=Math.sin(t*(2.44+.16*Math.cos(semilla))+semilla)
  const distancia=Math.hypot(B.p[0]-j.x,B.p[1]-j.y)
  const cerca=B.viva?unidad((6-distancia)/4):0
  const propio=saque?P.saca===j.e:P.lado!==j.e
  const leyendo=j.a==='mira'?0:1
  const entrada=saque?unidad((t-P.tf-.08*j.i)/.77):1
  const armador=P.S.por===6&&j.i===5
  const fondo=Math.abs(j.b[1])>3
  // Mientras esperan su saque los delanteros guardan la red. En el fondo
  // leen la trayectoria con el centro de masa bajo y las manos por delante.
  const red=!fondo&&!armador&&propio
  const cierre=red?unidad((P.toques-1)*.87+cerca*.51):0
  const espera=armador?.32:red?.18:fondo?.66:.46
  const carga=leyendo*unidad((.45+.55*entrada)*espera+.052*ritmo+
    .099*Math.sin(semilla)+.39*cerca+.17*unidad(velocidad/4)-.15*cierre)
  const apoyo=lado*(.015+.014*ritmo)+clamp(B.p[0]-j.x,-1,1)*cerca*.027*(j.e?-1:1)
  const alza=red?.36+.24*Math.cos(semilla)+.4*cierre:armador?.28:.03
  v[0]=apoyo
  v[1]=-.014-.087*carga
  v[2]=.959-.16*carga+.007*ritmo
  v[3]=4+17*carga
  v[5]=-lado*(3.3+ritmo)
  v[6]=8+30*carga-5*cierre
  v[7]=apoyo*108
  v[8]=lado*(armador?14:6)+ritmo*3.5
  for(const h of [MI,MD]){
    const sg=h===MI?-1:1,adelanta=sg===lado?1:0
    const listo=unidad(alza+(adelanta?.12:-.12)+.051*ritmo)
    const alcance=.23+.19*carga+.049*adelanta+.024*ritmo
    v[h]=sg*(.292-.11*cerca-.046*carga+.024*ritmo)
    v[h+1]=alcance
    v[h+2]=.979-.165*carga+.54*listo-.043*(1-adelanta)
    v[h+3]=-sg*(.2+.18*carga)
    v[h+4]=.81-listo*.47
    v[h+5]=lerp(-.36,1,listo)+.14*carga
    v[h+6]=-sg*(.92-.51*listo)
    v[h+7]=.12+.74*listo
    v[h+8]=.31*carga-.38*listo
    v[h+9]=sg*(.29+.24*listo)
    v[h+10]=-.8
    v[h+11]=-.69+.13*listo
    for(let i=0;i<5;i++)v[h+12+i]=8+4.8*i+5*ritmo-7*listo
    v[h+17]=2.2+listo*3.4
    v[h+18]=-5-4*listo
  }
}

// Después del silbato unos miran la caída y otros levantan la mano
// o buscan al compañero. El gesto no consume la semilla del partido.
export function trasElPunto(v,P,j) {
  const turno=P.pts[0]+P.pts[1]+P.nset*3
  const tipo=(j.i+turno+2*j.e)%5
  const lado=j.x*(j.e?-1:1)<0?1:-1
  const t=P.t-j.tc-.052*((3*j.i+turno)%6)
  const pulso=x=>unidad(x)**2*(3-2*unidad(x))
  const soltar=pulso((t+.04)/.26)
  const vuelve=pulso((t-.67-tipo*.10)/.55)
  const gesto=soltar*(1-vuelve)
  const mira=tipo===0||tipo===2
  const respira=Math.sin(t*3.9+tipo)
  const peso=tipo===2?.064:tipo===3?.03:.013
  v[0]+=(tipo===3?-1:1)*lado*(.018+.031*gesto)
  v[1]-=peso*gesto
  v[2]-=peso*gesto
  v[3]+=peso*123*gesto
  v[5]+=lado*(1+4*gesto)
  v[6]+=4+(tipo===2?31:tipo===3?11:2)*gesto+1.3*respira
  v[7]+=lado*(tipo===3?-6:3)*gesto
  v[8]+=lado*(tipo===0?14:tipo===1?9:4)*soltar
  v[9]=lado*lerp(.11,mira?.31:1.48,soltar)
  v[10]=1.94
  v[11]=lerp(1.55,mira?.17:1.79,gesto)+.11*respira
  for(const h of [MI,MD]){
    const s=h===MI?-1:1
    const activo=lado===s
    // Brazos sueltos, flexión creciente hacia el meñique.
    v[h]=s*(.29+.017*respira)
    v[h+1]=.143+.037*s*respira
    v[h+2]=.91+.018*respira
    v[h+9]=s*.37
    v[h+10]=-.88
    v[h+11]=-.35
    for(let i=0;i<5;i++)v[h+12+i]=13+5.2*i+4*gesto
    v[h+17]=1.4
    const mover=(x,y,z,fx,fy,fz,px,py,pz)=>{
      v[h]=lerp(v[h],s*x,gesto)
      v[h+1]=lerp(v[h+1],y,gesto)
      v[h+2]=lerp(v[h+2],z,gesto)
      v[h+3]=lerp(v[h+3],s*fx,gesto)
      v[h+4]=lerp(v[h+4],fy,gesto)
      v[h+5]=lerp(v[h+5],fz,gesto)
      v[h+6]=lerp(v[h+6],s*px,gesto)
      v[h+7]=lerp(v[h+7],py,gesto)
      v[h+8]=lerp(v[h+8],pz,gesto)
    }
    if(tipo===2)mover(.244,.331,.70,-.17,.56,-.69,-.41,-.69,-.45)
    else if(tipo===3&&activo)mover(.239,.081,1.056,-.493,.13,-.84,-.97,.14,.38)
    else if(tipo===0&&activo)mover(.171,.315,1.318,-.52,.16,-.19,-.17,-.84,.22)
    else if(tipo===1&&activo){
      mover(.335,.374,1.046,-.06,.88,.17,-.3,.05,.97)
      for(let i=0;i<5;i++)v[h+12+i]*=1-.67*gesto
    }
  }
}
