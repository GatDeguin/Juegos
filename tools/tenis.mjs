import fs from 'node:fs'
import path from 'node:path'
import {buildSport} from './deportes.mjs'

const read = file => fs.readFileSync(file,'utf8')
const addons = ['objects/Sky','postprocessing/EffectComposer','postprocessing/RenderPass',
  'postprocessing/UnrealBloomPass','postprocessing/OutputPass','postprocessing/GTAOPass',
  'loaders/RGBELoader','postprocessing/ShaderPass']

// Keep the standalone game's Three.js r160 separate from the other games' r180.
export function buildTennis({modules,esbuild,pack}) {
  const original = read('tenis-pov.html').replaceAll('\r\n','\n')
  const marker = '<script type="module">'
  const begin = original.indexOf(marker)
  const end = original.indexOf('</script>',begin)
  if (begin<0 || end<0) throw Error('No se encontró el módulo de Tenis')
  let code = original.slice(begin+marker.length,end)
  function swap(from,to) {
    const updated=code.replace(from,()=>to)
    if(updated===code)throw Error('Cambió el cargador de Tenis. Revisar '+from)
    code=updated
  }
  swap(/let THREE,Sky,[\s\S]*?(?=try\{await Promise.race\(\[document.fonts.ready)/,'')
  swap(/^const MODEL=.*;$/m,'')
  swap(/^const MP=.*;$/m,'')
  swap(/const PH='[^']+',TL=/,'const TL=')
  swap("TL.load(PH+id+'/'+id+'_'+k+'_1k.jpg',","TL.load(asset('tenis/'+id+'_'+k+'_1k.jpg'),")
  swap(/rgbe\.load\(`https:[^`]+`,/,"rgbe.load(asset('tenis/'+id+'.hdr'),")
  swap(/const \{FilesetResolver,PoseLandmarker\}=await import\(MP[^\n]+/,
    'const {PoseLandmarker}=window.vision;const fs=await poseFiles();')
  swap('modelAssetPath:MODEL',"modelAssetPath:asset('models/pose.task')")
  swap("}catch(e){setStatus('No se pudo cargar el detector:",
    "}catch(e){video.srcObject?.getTracks().forEach(track=>track.stop());video.srcObject=null;setStatus('No se pudo cargar el detector:")
  swap('Cielo procedural','Cielo procedural de respaldo')
  swap('no se pudo descargar el HDRI','no se pudo cargar el HDRI')
  swap('else{hdr=null;scene.backgroundIntensity=1;', "else{$('#skyMsg').classList.add('hide');hdr=null;scene.backgroundIntensity=1;")
  const imports = ["import * as THREE from 'three'"]
  for(const module of addons) imports.push("import {"+path.basename(module)+"} from 'three/addons/"+module+".js'")
  const head=original.slice(0,begin)
    .replace(/<link rel="preconnect"[\s\S]*?<\/script>/,'<!--FONTS-->')
    .replace('#tag0{left:2vw;', '#tag0{right:calc(50% + 2vw);')
    .replace('#hint:empty{', `body:has(#split:not(.hide)) #hint{bottom:calc(4vh + clamp(29px,3.4vw,53px))}
body:has(#menu:not(.hide)) #photoBtn{display:none}
#hint:empty{`)
    .replace('Descargando cielo HDRI…','Cargando cielo HDRI…')
  buildSport({modules,esbuild,pack,name:'Tenis.html',portable:'Tenis-Offline.html',
    fonts:[['Barlow',[400,600]],['Barlow Condensed',[600,700,800]]],stadium:true,
    head,code:[...imports,code].join('\n'),tail:original.slice(end)})
}
