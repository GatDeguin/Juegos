import * as T from 'three'
import {clamp} from './course.mjs'
import {object} from './land.js'
import {drysuitSleeve,sleeveMaterial} from './sleeve.js'

const V=(...p)=>new T.Vector3(...p)
const forearm=.343,humerus=.378
const forward=V(0,0,1)
const outside=V(1,0,0)
const normal=V(0,1,0)

// Las dos presas controlan los extremos de la cadena. La escápula puede
// acompañar el recorrido sin alargar el antebrazo ni despegar la muñeca.
export function codo(hombro,codo,muneca,lado,carga,eje,polo){
 eje.subVectors(muneca,hombro)
 const distance=eje.length()
 eje.normalize()
 const d=clamp(distance,.225,forearm+humerus-.006)
 hombro.addScaledVector(eje,distance-d)
 polo.set(lado<0?-.77-.40*carga:-.44-.19*carga,-1,.34)
 polo.addScaledVector(eje,-polo.dot(eje)).normalize()
 const avance=(d*d+humerus**2-forearm**2)/(2*d)
 codo.copy(hombro).addScaledVector(eje,avance).addScaledVector(polo,Math.sqrt(Math.max(0,humerus**2-avance**2)))
}

export function brazos(rig,ropa,grip,carbon,neopreno){
 const tela=sleeveMaterial(ropa)
 const tira=new T.MeshStandardMaterial({...ropa,color:0xe35b21,roughness:.49})
 const cinta=new T.MeshStandardMaterial({color:0xbcc5ba,roughness:.45,metalness:.17})
 const junta=new T.MeshStandardMaterial({...ropa,color:0x10191c,roughness:.39})
 const ovalo=new T.SphereGeometry(1,20,14)
 function molde(root,m,x,y,z,w,h,d){
  const p=object(root,ovalo,m)
  p.position.set(x,y,z);p.scale.set(w,h,d)
  return p
 }
 function aro(root,z,r,w,m){
  const p=object(root,new T.CylinderGeometry(r,r*.986,w,36),m)
  p.position.z=z;p.rotation.x=Math.PI/2
  return p
 }
 function brazo(lado){
  const flex=drysuitSleeve(rig,tela,lado)
  const puno=new T.Group(),mano=new T.Group()
  rig.add(puno,mano)
  mano.name=lado<0?'Mano sobre la empuñadura':'Mano de tracción'
  const press=lado<0
  for(const [z,r,w,m] of [[.003,.044,.058,neopreno],[.033,.052,.038,grip],[.049,.055,.028,junta],[.065,.056,.006,cinta],[.078,.06,.021,carbon],[.088,.061,.006,tira]])aro(puno,z,r,w,m)
  for(const z of [.019,.056,.074,.089])aro(puno,z,.001+(z<.03?.05:z<.06?.055:.061),.0018,junta)
  const hebilla=object(puno,new T.BoxGeometry(.039,.014,.023),grip)
  hebilla.position.set(0,.051,.043)
  molde(puno,junta,0,.057,.044,.013,.003,.008)
  const r=press?.022:.018
  // Presa cilíndrica. Los dedos envuelven el eje X y el pulgar se
  // opone desde abajo. El dorso se estrecha hasta el cierre estanco.
  molde(mano,neopreno,0,.008,.035,.058,.039,.036)
  molde(mano,neopreno,.002,-.01,.066,.052,.038,.047)
  molde(mano,grip,.003,.015,.058,.046,.027,.029)
  molde(mano,junta,-.007,.019,.065,.038,.023,.025)
  const apoyos=[]
  for(let i=0;i<4;i++){
   const signo=press?-1:1,x=signo*(i-1.5)*.0258
   const grosor=[.0139,.0144,.0137,.0123][i]
   const base=(i-.9)*.037
   for(let j=0;j<3;j++){
    const a=base+[.44,1.36,2.26][j],d=r+grosor*.93
    const falange=molde(mano,neopreno,x,Math.cos(a)*d,-Math.sin(a)*d,grosor,grosor,.0215-j*.0017)
    falange.rotation.x=a
    if(j<2){
     const costura=molde(mano,junta,x,Math.cos(a+.43)*(d+grosor),-Math.sin(a+.43)*(d+grosor),grosor*.9,.002,.0018)
     costura.rotation.x=a+.43
    }
   }
   const nudillo=molde(mano,grip,x,.042,.014,.0123,.0106,.022)
   apoyos.push(nudillo)
   molde(mano,carbon,x,.050,.013,.0097,.0035,.015)
   molde(mano,tira,x,.049,.029,.0096,.0021,.0022)
   molde(mano,junta,x,.023,.028,.014,.018,.032)
  }
  const dir=press?1:-1
  molde(mano,neopreno,.05*dir,-.011,.019,.021,.024,.05).rotation.y=dir*.18
  molde(mano,neopreno,.029*dir,-.03,-.009,.034,.016,.017).rotation.y=dir*.5
  molde(mano,grip,.049*dir,-.03,.003,.014,.009,.021).rotation.y=dir*.28
  const h=V(),c=V(),m=V(),eje=V(),polo=V(),x=V(),y=V(),z=V(),mat=new T.Matrix4()
  return (pose,lugar,shaft,esfuerzo,gesto)=>{
   mano.position.copy(lugar)
   // El mango transversal queda perpendicular al mástil.
   if(press)x.crossVectors(shaft,normal).normalize()
   else x.copy(shaft)
   if(press&&x.x<0)x.negate()
   h.set(lado*(.228+.032*esfuerzo),-.251-.03*esfuerzo,(press?.014:-.084)-gesto*lado*.036)
   z.subVectors(h,lugar);z.y-=press?.162:.56
   z.addScaledVector(x,-x.dot(z)).normalize()
   y.crossVectors(z,x).normalize()
   mano.quaternion.setFromRotationMatrix(mat.makeBasis(x,y,z))
   if(press)pose.quaternion.setFromUnitVectors(outside,x)
   m.copy(lugar).addScaledVector(z,.083).addScaledVector(y,-.012)
   codo(h,c,m,lado,esfuerzo,eje,polo)
   flex(m,c,h)
   puno.position.copy(m)
   puno.quaternion.setFromUnitVectors(forward,eje.subVectors(c,m).normalize())
   for(let i=0;i<4;i++)apoyos[i].rotation.x=-.19+.025*i-.19*esfuerzo
   // El pliegue de la base de la palma cubre la unión en extensión.
   mano.userData.muneca=m;mano.userData.codo=c;mano.userData.hombro=h
  }
 }
 const alta=brazo(-1),baja=brazo(1)
 const barra=new T.Group()
 rig.add(barra)
 for(const [x,r,w,mat] of [[0,.0215,.162,neopreno],[-.074,.022,.012,grip],[.074,.022,.012,grip],[-.066,.0218,.004,tira],[.066,.0218,.004,tira]]){
  const p=object(barra,new T.CylinderGeometry(r,r,w,28),mat)
  p.position.x=x;p.rotation.z=-Math.PI/2
 }
 for(const x of [-.081,.081])molde(barra,junta,x,0,0,.006,.019,.019)
 return (pole,axis,volante,carga,giro)=>{
  barra.position.copy(pole.position).addScaledVector(axis,-volante)
  alta(barra,barra.position,axis,carga,giro)
  baja(null,pole.position,axis,carga,giro)
 }
}
