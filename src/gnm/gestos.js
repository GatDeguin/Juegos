// Google GNM Head OpenXR v4. Campo frontal de desplazamientos, en metros.
// Se calcula una sola vez por geometría, antes de construir la SkinnedMesh.
import {gnmField,gnmScale} from './campo.js'

const loaded=new WeakSet()
const expressions=['blink','breath','focus','strain','smile']
const field=Int8Array.from(atob(gnmField),c=>c.charCodeAt(0))
function fade(x){
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}
function sample(i,u,v){
  const a=field[i]*(1-u)+field[i+15]*u
  i+=53*15
  return a*(1-v)+(field[i]*(1-u)+field[i+15]*u)*v
}

// Cada entrada indica el gesto, su intensidad y qué proporción del gesto
// original conservar. No se cambia la cara neutra ni la pose de los huesos.
export function gnmRetarget(geo,eye,[sx,sy],mix,{zUp=false,forward=1,skin=null}={}){
  if(loaded.has(geo))return
  const pos=geo.attributes.position
  const targets=geo.morphAttributes.position??=[]
  if(targets.length&&!geo.morphTargetsRelative)throw Error('GNM requiere deltas relativos')
  geo.morphTargetsRelative=true
  const channels=mix.map(([name,amount,keep=1],index)=>{
    const id=expressions.indexOf(name)
    if(id<0)throw Error('Gesto GNM desconocido '+name)
    if(!targets[index]){
      targets[index]=new pos.constructor(new Float32Array(pos.count*3),3)
      targets[index].name='gnm_'+name
    }
    return {id,weight:amount*gnmScale[id],keep,data:targets[index].array}
  })
  for(let i=0;i<pos.count;i++){
    if(skin&&!skin(i))continue
    const y=pos.getY(i)-eye[1],z=pos.getZ(i)-eye[2]
    const a=((pos.getX(i)-eye[0])*1000/sx+78)/3
    const b=((zUp?z:y)*1000/sy+126)/3
    const depth=(zUp?-y:z)*forward*1000/sx
    if(a<=0||a>=52||b<=0||b>=64||depth<=-48||depth>=72)continue
    const mask=fade((depth+48)/40)*fade((72-depth)/24)*fade(Math.min(a,52-a,b,64-b)/6)
    const x0=Math.floor(a),y0=Math.floor(b),u=a-x0,v=b-y0,j=i*3
    for(const {id,weight,keep,data} of channels){
      const base=((y0*53+x0)*5+id)*3,s=mask*weight,k=1-mask*(1-keep)
      const dx=s*sx*sample(base,u,v),dy=s*sy*sample(base+1,u,v),dz=forward*s*sx*sample(base+2,u,v)
      data[j]=k*data[j]+dx
      data[j+1]=k*data[j+1]+(zUp?-dz:dy)
      data[j+2]=k*data[j+2]+(zUp?dy:dz)
    }
  }
  loaded.add(geo)
}
