// node tools/comparar-graficos.mjs carpeta-con-antes-y-despues [qa/detalle]
import fs from 'node:fs'
import path from 'node:path'
const [dir,out='qa/detalle']=process.argv.slice(2)
if(!dir)throw Error('Indicá la carpeta de capturas')
const descriptions=[
 ['es','Esgrima','La máscara tiene un borde moldeado, el guante marca los dedos y los pies proyectan sombras de contacto sobre la pista. La sala suma estandartes de satén.'],
 ['pi','Pique','La pelota tiene grano en relieve y distintos brillos. El barniz del parquet y el sudor de los jugadores responden a la luz.'],
 ['fe','Feria Nocturna','Las ocho casetas tienen luces, remaches y estrellas. Cuando acertás, saltan fragmentos de corcho.'],
 ['ve','Vector Zero','Las balizas se reflejan en la pista mojada. Los drones recogen franjas de luz a medida que cambian de orientación.'],
 ['vu','Vuelo Salvaje','El lago dibuja ondas y el viento mueve el jardín. El contraluz recorta las plumas sin perder el aspecto pintado.'],
 ['te','Tenis','El desgaste de la cancha cambia entre pasto, arcilla y pista dura. El marco de grafito y el antivibrador se ven de cerca en la raqueta.'],
 ['tl','Tiro Libre','El corte del césped cambia con la dirección de la luz. La lluvia deja ondas. La cámara aprovecha la profundidad de la escena para enfocar y evita repetir las sombras.'],
 ['gf','Golf','Las pasadas de la cortadora dejan bandas en el césped y el viento mueve la hierba por zonas.'],
 ['tt','Tercer Toque','Los paneles de la pelota tienen costuras y una superficie de cuero más detallada. Los jugadores respiran y tensan el rostro.'],
 ['po','Polvareda','La grava tiene relieve y sombras de distinta intensidad a lo largo del trazado.'],
 ['ur','La Última Ronda','Tornillos de latón en el aro de la diana, textura de piel en la mano y reacciones del público.'],
 ['ch','Chuza','Las vetas del aceite cambian los reflejos de la pista. La bola tiene un acabado de resina nacarada.'],
 ['pu','Pulso','Los guantes tienen pliegues y costuras doradas. El rival reacciona a los golpes y muestra la fatiga en la mandíbula y las cejas.'],
 ['fi','FILO','El hielo refracta la luz en las grietas y la nieve tiene ondulaciones finas.'],
 ['pe','Peralte','Se distinguen las reparaciones del asfalto y el brillo de las zonas húmedas.'],
 ['li','Liza','La hoja muestra desgaste por pulido y humedad. El acabado Forja suma grabados dorados. El rival expresa tensión y dolor.'],
 ['br','Brava','La luz atraviesa la espuma y sigue la curva de la ola.'],
 ['de','Desnivel','Los adoquines reflejan la humedad y tienen manchas de liquen.'],
 ['ra','Rasante','El hielo tiene capas a distintas profundidades. Se desplazan entre sí al cambiar el ángulo de vuelo.'],
 ['to','Torrente','Las microburbujas atrapan la luz dentro de la espuma de los rápidos.'],
 ['na','Nácar','El agua filtra el color y las capas de la perla producen reflejos iridiscentes.'],
 ['ap','Apogeo','Se distinguen el relieve de las nubes, el resplandor de la atmósfera y la luz de las ciudades.']
]
const gnm=new Set(['te','tl','gf','tt','pi','ur','li','pu'])
const games=descriptions.map(([id,name,note])=>{
 const [before,after]=['antes','despues'].map(folder=>{
  const src=path.join(dir,folder),dest=path.join(out,folder)
  fs.mkdirSync(dest,{recursive:true})
  const file=id+'.json',record=JSON.parse(fs.readFileSync(path.join(src,file),'utf8'))
  if(record.id!==id||record.errors.length||!record.metrics.size||!record.metrics.fps)throw Error(file)
  for(const item of [file,id+'.jpg',id+'-2.jpg'])fs.copyFileSync(path.join(src,item),path.join(dest,item))
  return record
 })
 if(before.width!==after.width||before.height!==after.height)throw Error('Dimensiones diferentes en '+id)
 const webTest=path.join(dir,'web',id+'.json')
 let web=null
 if(fs.existsSync(webTest)){
  const result=JSON.parse(fs.readFileSync(webTest,'utf8'))
  if(result.id!==id||result.errors.length||!result.metrics.fps)throw Error(webTest)
  web=result.metrics.fps
  fs.mkdirSync(path.join(out,'web'),{recursive:true})
  fs.copyFileSync(webTest,path.join(out,'web',id+'.json'))
 }
 const link=path.relative(out,after.file+'.html').replaceAll('\\','/')
 return {id,name,note,link,web,gnm:gnm.has(id),before:before.metrics.fps,after:after.metrics.fps}
})
const template=fs.readFileSync(new URL('./comparar-graficos.html',import.meta.url),'utf8')
fs.writeFileSync(path.join(out,'index.html'),template.replace('/*JUEGOS*/',()=>JSON.stringify(games)))
console.log(games.length,'juegos ·',4*games.length,'capturas ·',out)
