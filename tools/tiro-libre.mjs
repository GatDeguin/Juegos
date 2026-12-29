import fs from 'node:fs'
import {buildSport} from './deportes.mjs'

export function buildFreeKick(options){
  const html=fs.readFileSync('tiro-libre.html','utf8').replaceAll('\r\n','\n')
  const marker='<script type="module">'
  const start=html.indexOf(marker), end=html.indexOf('</script>',start)
  if(start<0||end<0)throw Error('No se encontró el módulo de Tiro Libre')
  const head=html.slice(0,start)
    .replace('src/tiro-portada.jpg','data:image/jpeg;base64,'+fs.readFileSync('src/tiro-portada.jpg').toString('base64'))
    .replace(/<link rel="preconnect"[\s\S]*?<link [^>]*rel="stylesheet">/,'<!--FONTS-->')
    .replace(/<script type="importmap">.*?<\/script>/,'')
  const code=html.slice(start+marker.length,end)
    .replace(/^const audioFile=.*;$/m,"const audioFile=name=>asset('tiro-audio/'+name);")
    .replace(/^const stadiumFile=.*;$/m,"const stadiumFile=name=>asset('tenis/'+name);")
    .replace(/^const (?:MP|MODEL)=.*;$/gm,'')
    .replace(/const vision=await import\([^;]+;const fs=await vision\.FilesetResolver\.forVisionTasks\([^;]+;/,
      'const vision=window.vision;const fs=await poseFiles();')
    .replace('modelAssetPath:MODEL',"modelAssetPath:asset('models/pose.task')")
  if(!code.includes('await poseFiles()')||!code.includes("asset('models/pose.task')"))
    throw Error('Revisar el cargador de cámara de Tiro Libre')
  const extras=['cancha-tl.png','popular-tl.png','fibra-tl.png','cuero-tl.png','retratos-tl.png','kloppenheim_02_puresky_1k.hdr','belfast_sunset_puresky_1k.hdr','kloofendal_48d_partly_cloudy_puresky_1k.hdr',
    'kloppenheim_02_puresky_2k.hdr','belfast_sunset_puresky_2k.hdr','kloofendal_48d_partly_cloudy_puresky_2k.hdr',
    'metal_plate_diff_1k.jpg','metal_plate_rough_1k.jpg','metal_plate_nor_gl_1k.jpg',
    'concrete_wall_008_rough_1k.jpg','corrugated_iron_02_diff_1k.jpg','corrugated_iron_02_rough_1k.jpg',
    'concrete_wall_008_diff_1k.jpg','concrete_wall_008_nor_gl_1k.jpg','corrugated_iron_02_nor_gl_1k.jpg']
  buildSport({...options,name:'tiro-libre.html',portable:'Tiro-Libre-Offline.html',extras:extras.map(f=>'tenis/'+f).concat(['contactos.wav','gol.mp3','tribuna.mp3','cabecera.mp3'].map(f=>'tiro-audio/'+f)),
    fonts:[['Barlow',[500,700]],['Barlow Condensed',[600,800]]],
    head,code,tail:html.slice(end)})
}
