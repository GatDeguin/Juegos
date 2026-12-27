import * as T from 'three'
import {ALTO,LUGARES,radioPalo} from './fisica.js'

const {smoothstep:suave,lerp}=T.MathUtils
export const CICLO=2.54
// Eje Y en dirección al pozo, Z vertical. La boca del mural empieza a
// 60 cm. Levantar sólo lo imprescindible para que pase la pala de 14 cm.
export function mecanismo(t){
  const barrido=suave(t,.74,1.31)-suave(t,1.38,1.86)
  return {
    y:lerp(17.55,19.67,barrido),
    z:lerp(.84,.081,suave(t,0,.35)-suave(t,1.86,2.24)),
    cierre:suave(t,.27,.43)-suave(t,2.12,2.25),
    subir:.2*(suave(t,.45,.71)-suave(t,1.89,2.12)),
    retiro:.48*(1-suave(t,0,.27)+suave(t,2.25,CICLO)),
    entrega:.48*(1-suave(t,1.41,1.87))
  }
}

// El carro está separado de la pala. Cada mordaza sigue el desplazamiento
// real del palo después del impacto, incluso si quedó fuera de su marca.
export function crearMaquina(j){
  const grupo=new T.Group,barra=new T.Group
  const acero=j.simple([.41,.45,.44],.32,.76)
  const laca=j.simple([.018,.17,.18],.34)
  const rojo=j.simple([.72,.05,.022],.32)
  const goma=j.simple([.028,.025,.022],.75)
  const ambar=j.simple([.93,.42,.045],.31,.18)
  const cubo=new T.BoxGeometry(1,1,1)
  function pieza(padre,material,x,y,z,w,l,h){
    const m=new T.Mesh(cubo,material)
    m.scale.set(w,l,h)
    m.position.set(x,y,z)
    padre.add(m)
    return m
  }
  grupo.add(barra)
  pieza(barra,laca,0,0,0,1.44,.05,.14)
  pieza(barra,rojo,0,-.026,.01,1.44,.006,.023)
  pieza(barra,goma,0,0,-.066,1.44,.062,.018)
  for(const x of [-.7,.7])pieza(barra,acero,x,0,.4,.03,.03,.75)
  const pinzas=LUGARES.map(()=>{
    const eje=new T.Group
    grupo.add(eje)
    pieza(eje,acero,0,0,.34,.023,.028,.38)
    pieza(eje,laca,0,0,.155,.148,.067,.04)
    pieza(eje,ambar,0,-.035,.155,.088,.006,.019)
    const manos=[-1,1].map(lado=>{
      const brazo=new T.Group
      eje.add(brazo)
      pieza(brazo,acero,0,0,.074,.015,.035,.144)
      pieza(brazo,ambar,0,0,.018,.019,.045,.044)
      pieza(brazo,goma,-lado*.011,0,.004,.01,.039,.024)
      return brazo
    })
    return {eje,manos}
  })
  grupo.visible=false
  j.m.maquina=grupo
  j.m.esc.add(grupo)
  return {grupo,barra,pinzas,materiales:[acero,laca,rojo,goma,ambar]}
}

export function moverMaquina(j){
  const {t,parados,nuevo,faltan}=j.bar
  const {barra,pinzas}=j.maquina,estado=mecanismo(t)
  barra.position.set(0,estado.y,estado.z)
  const h=ALTO(j.chico),cuello=h*.65
  const separacion=radioPalo(cuello,j.chico)+.016+.028*(1-estado.cierre)
  // Siempre desde las poses de la simulación, sin acumular desplazamientos.
  j.verPalos()
  for(let i=0;i<10;i++){
    const p=j.m.palos[i],{eje,manos}=pinzas[i]
    const colocar=nuevo&&t>=1.41&&!faltan.includes(i)
    eje.visible=colocar||(!nuevo&&parados.includes(i))
    if(eje.visible){
      if(colocar){
        p.visible=true
        p.position.set(...LUGARES[i],.0004+estado.entrega)
        p.quaternion.identity()
      }else{
        p.quaternion.slerp(identidad,suave(t,.1,.42))
        p.position.z=lerp(p.position.z,.0004,suave(t,.27,.43))
      }
      p.position.z+=estado.subir
      eje.position.copy(p.position)
      eje.position.z+=cuello+estado.retiro
      manos[0].position.x=-separacion
      manos[1].position.x=separacion
    }else if(t>1.31)p.visible=false
    else if(t>.74&&p.visible){
      // La base no es el extremo delantero de un palo volteado hacia la pala.
      const q=p.quaternion,dy=2*(q.y*q.z-q.w*q.x)
      const borde=.033+Math.max(.061,-dy*(h-.035)+.035)
      p.position.y=Math.max(p.position.y,estado.y+borde)
      p.position.z-=.6*suave(p.position.y,19.34,19.68)
    }
  }
}
const identidad=new T.Quaternion()
