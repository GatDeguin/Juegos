import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const src='qa/rasante/rsi13/',out='informes/rasante/RSI13/'
const concepts='propuestas/rasante/capturas/'
const files=fs.readdirSync(concepts).filter(x=>/^\d\d-.+\.jpg$/.test(x)).sort()
const scenes=[
 ['menu','Portada','La ilustración de menú y la cornisa mantienen el contraste amarillo sobre azul. Se sumó el acceso a trajes y duelo. El piloto de la portada es ilustrativo y no cambia con la selección.'],
 ['calibration','Calibración','Se conserva la guía de brazos a la derecha y el texto grande. La lectura de la cabeza ajusta la zona neutra por persona. Esta captura usa una entrada de prueba estática, no un jugador.'],
 ['0-pov','El salto','La cámara de casco mira al valle con los guantes cerca del borde inferior. La roca ocupa más cuadro que en la referencia. La mayor apertura deja ver los laterales y acentúa la profundidad.'],
 ['55-chase','Caída libre','La cámara sigue al piloto por detrás. El cauce queda muy abajo entre planos de roca y bruma. La diferencia de escala entre el piloto y la ladera se percibe mejor en movimiento.'],
 ['1495-pov','La grieta','La línea de vuelo cruza las paredes azules. En el concepto el hielo tiene más capas de nieve. El suelo jugable conserva juntas angulosas y la textura todavía se ve plana en sectores de sombra.'],
 ['1652-chase','Ojo de Hielo','El arco enmarca la cima cálida, con la cascada a la izquierda. Se distinguen capas de presión y zonas de nieve. La abertura es más angosta y el piloto ocupa más pantalla que en la referencia.'],
 ['1652-pov','Dentro del arco','Mismo instante desde el casco. La cámara permite leer el borde del arco y las muñecas anticipan la curva. Las manos quedan simétricas en vuelo recto y todavía se estiran algunas vetas.'],
 ['1907-chase','El espejo','El reflejo del piloto deja ver cuánto se acerca al hielo. El nuevo vidrio tiene menos distorsión. La superficie es más especular que en el concepto y cuesta separar las botas de su reflejo.'],
 ['2095-pov','La cascada','En la salida al valle el salto de agua ocupa el centro izquierdo. El vapor responde al paso, aunque la cortina se ve más uniforme y el arcoíris del concepto pierde presencia.'],
 ['3100-chase','Las lengas','El bosque rojizo enmarca la aguja y el arroyo. La punta quebrada rompe la silueta de cono. Se repiten algunas copas y la orilla del arroyo aún queda muy marcada.'],
 ['4000-chase','Sobre el lago','El concepto muestra la llegada con resultados. Acá comparamos el instante jugable bajo la vela, a los 2,5 segundos de abrir. El cuadro queda limpio hasta el final del descenso. La tarjeta se muestra más abajo.'],
 ['1915-front','La repetición','La cámara frontal deja ver el visor y la sombra bajo el ala. Se muestra el motor sin controles para comparar la postura. La visera refleja un cielo más cálido que el entorno en sombra.']
]
assert.equal(files.length,scenes.length)
fs.mkdirSync(out+'tomas',{recursive:true})
const shots=new Set(scenes.map(x=>x[0]))
for(const file of fs.readdirSync(src)){
 if(/^([AB]-\d+-(chase|pov|front)|[AB]-(menu|calibration)|B-(wardrobe-1280|replay|finish1|brake0|result1-390|start0))\.jpg$/.test(file))
  fs.copyFileSync(src+file,out+'tomas/'+file)
}
const rows=scenes.map(([key,title,line],i)=>({
 title,line,shots:['../../../'+concepts+files[i],...['A','B'].map(t=>'tomas/'+t+'-'+key+'.jpg')]
}))
for(const key of shots)for(const tag of ['A','B'])assert(fs.existsSync(out+'tomas/'+tag+'-'+key+'.jpg'))
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex')
for(const [dir,name] of [['motionA','Antes'],['motionB','Ahora'],['film','Vuelo']]){
 const input=src+dir+'/',movie=input+'Rasante.mp4',proof=JSON.parse(fs.readFileSync(input+'clip.json'))
 assert.equal(sha(movie),proof.hash)
 assert.equal(sha(dir==='motionA'?src+'base.html':'Rasante-Offline.html'),proof.build)
 fs.copyFileSync(movie,out+name+'.mp4')
 fs.copyFileSync(input+'clip.json',out+name+'.json')
}
const template=fs.readFileSync('tools/rasante-triptych.html','utf8')
fs.writeFileSync(out+'index.html',template.replace('/*DATA*/[]',JSON.stringify(rows)))
console.log('12 conceptos · 24 estados A/B · 3 secuencias dobles · 1 montaje con audio')
