import fs from 'node:fs'
import {buildSport} from './deportes.mjs'

export function buildFreeKick(options){
  const html=fs.readFileSync('tiro-libre.html','utf8').replaceAll('\r\n','\n')
  const marker='<script type="module">'
  const start=html.indexOf(marker), end=html.indexOf('</script>',start)
  if(start<0||end<0)throw Error('No se encontró el módulo de Tiro Libre')
  const head=html.slice(0,start)
    .replace(/<link rel="preconnect"[\s\S]*?<link [^>]*rel="stylesheet">/,'<!--FONTS-->')
    .replace(/<script type="importmap">.*?<\/script>/,'')
  const code=html.slice(start+marker.length,end)
    .replace(/^const (?:MP|MODEL)=.*;$/gm,'')
    .replace(/const vision=await import\([^;]+;const fs=await vision\.FilesetResolver\.forVisionTasks\([^;]+;/,
      'const vision=window.vision;const fs=await poseFiles();')
    .replace('modelAssetPath:MODEL',"modelAssetPath:asset('models/pose.task')")
  if(!code.includes('await poseFiles()')||!code.includes("asset('models/pose.task')"))
    throw Error('Revisar el cargador de cámara de Tiro Libre')
  buildSport({...options,name:'tiro-libre.html',portable:'Tiro-Libre-Offline.html',
    fonts:[['Barlow',[500,700]],['Barlow Condensed',[600,800]]],
    head,code,tail:html.slice(end)})
}
